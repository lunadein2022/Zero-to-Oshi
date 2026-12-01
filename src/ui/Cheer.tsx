// 응원 커맨드 화면 (규칙: src/game/cheer.ts). 곡 · 박은 리듬 게임과 같은 채보 데이터를 쓴다.
// 왼손: 방향 4개 (← ↓ ↑ →) · 오른손: ♥ 마무리. 키보드는 방향키 + 스페이스
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MiniEvent } from './Mini';
import type { Chart } from '../game/rhythm';
import { CHEER, DIR_ICON, adaptOffset, cheerScore, judgeFinish, makeRounds, roundPoints, type CheerGrade, type Dir } from '../game/cheer';
import { emit } from '../core/bus';
import { loadMeta } from '../game/store';
import { cue } from './cue';

type Props = { active: boolean; rand: () => number; chart: Chart; onProgress: (score: number, detail: string) => void; onEvent: (e: MiniEvent) => void; onFinish: () => void };
type Shown = { id: number; text: string; sub?: string; grade: CheerGrade };
const KEY: Record<string, Dir> = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

export const CheerStage = memo(function CheerStage({ active, rand, chart, onProgress, onEvent, onFinish }: Props): JSX.Element {
  const SONG_END = chart.song.duration;
  const beats = useMemo(() => chart.song.beats ?? [], [chart]);
  const rounds = useMemo(() => makeRounds(beats, chart.song.bpm, SONG_END, rand), [chart]); // eslint-disable-line react-hooks/exhaustive-deps
  const { sync, vis } = useMemo(() => { const st = loadMeta().settings; return { sync: (st.rhythmSync ?? 0) / 1000, vis: (st.rhythmVisual ?? 0) / 1000 }; }, []);
  // ===== 곡 시계 (리듬 게임과 같은 방식: 들리는 소리 기준, 화면 · 판정 따로 보정) =====
  const songStart = useRef<number | null>(null), heard = useRef<(() => number) | null>(null), startEst = useRef<number | null>(null);
  const syncClock = () => {
    if (songStart.current === null) return;
    const h = heard.current ? heard.current() : songStart.current;
    if (startEst.current === null || Math.abs(h - startEst.current) > 40) startEst.current = h; else startEst.current += (h - startEst.current) * 0.08;
  };
  const rawNow = (at = performance.now()) => (startEst.current === null ? -1 : (at - startEst.current) / 1000);
  useEffect(() => {
    if (!active) return;
    emit('song:play', { songId: chart.song.id, file: chart.song.file, seconds: SONG_END + 0.5, onStart: (t, h) => { songStart.current = t; heard.current = h ?? null; startEst.current = null; syncClock(); } });
    return () => emit('song:stop', {});
  }, [active, chart]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 진행 상태 =====
  const g = useRef({ ri: 0, pos: 0, dirty: false, combo: 0, best: 0, points: 0, dts: [] as number[], count: { perfect: 0, great: 0, good: 0, miss: 0 } });
  const [shown, setShown] = useState<Shown | null>(null);
  const [wrong, setWrong] = useState(0);
  const [pressed, setPressed] = useState<{ d: Dir | 'fin'; id: number } | null>(null);
  const serial = useRef(0);
  const [, setFrame] = useState(0);
  const report = useCallback(() => {
    const s = g.current, c = s.count;
    onProgress(cheerScore(s.points, rounds), `${chart.song.title} · 응원 커맨드 · PERFECT ${c.perfect} · GREAT ${c.great} · GOOD ${c.good} · MISS ${c.miss} · 최대 ${s.best}콤보`);
  }, [rounds, chart, onProgress]);
  /** 한 마디 끝: 판정 · 점수 · 콤보 · 피버, 다음 마디로 */
  const settle = useCallback((grade: CheerGrade, dt?: number, why?: string) => {
    const s = g.current, r = rounds[s.ri];
    if (!r) return;
    s.count[grade]++;
    if (grade === 'miss') { s.combo = 0; cue('rMiss'); onEvent({ kind: 'miss', combo: 0 }); }
    else {
      s.combo++; s.best = Math.max(s.best, s.combo);
      const fever = s.combo >= CHEER.feverAt;
      s.points += roundPoints(r.cmd.length, grade, fever);
      cue('toon', `tap:${grade === 'perfect' ? 1 : 0.7}`);
      if (s.combo === CHEER.feverAt) cue('slam'); else if (grade === 'perfect') cue('smack');
      onEvent(s.combo >= CHEER.feverAt && s.combo % 5 === 0 ? { kind: 'combo', combo: s.combo, text: s.combo >= 10 ? '응원봉 파도!!!' : '피버 타임!!!', silent: true } : { kind: grade === 'perfect' ? 'nice' : 'good', combo: s.combo });
    }
    const ms = dt === undefined ? undefined : Math.round(dt * 1000);
    setShown({ id: ++serial.current, grade, text: grade.toUpperCase(), sub: ms === undefined ? why : grade === 'perfect' ? undefined : `${ms > 0 ? 'SLOW' : 'FAST'} ${Math.abs(ms)}ms` });
    s.ri++; s.pos = 0; s.dirty = false;
    report();
  }, [rounds, onEvent, report]);

  /** 판정 시계: 리듬 싱크 + 치는 동안 따라가는 내 평균 어긋남 */
  const judgeNow = (at?: number) => { const t = rawNow(at); return t < 0 ? -1 : t - sync - adaptOffset(g.current.dts); };
  const press = useCallback((d: Dir | 'fin', at?: number) => {
    if (!active) return;
    setPressed({ d, id: ++serial.current });
    const s = g.current, r = rounds[s.ri], t = judgeNow(at);
    if (!r || t < 0 || t < r.show - 0.05) return;
    if (d === 'fin') {
      if (s.pos < r.cmd.length) { settle('miss', undefined, '커맨드를 다 치고 ♥'); return; }
      const raw = t + adaptOffset(s.dts) - r.finish; // 보정 전 어긋남을 기록해 다음 판정에 반영
      const dt = t - r.finish;
      let grade = judgeFinish(dt);
      if (grade !== 'miss') s.dts.push(raw);
      if (s.dirty && grade === 'perfect') grade = 'great'; // 틀린 방향이 있었던 마디는 GREAT 까지
      settle(grade, dt);
      return;
    }
    if (s.pos >= r.cmd.length) return;
    if (d === r.cmd[s.pos]) { s.pos++; cue('pop'); }
    else { s.dirty = true; setWrong(++serial.current); cue('tWrong'); }
  }, [active, rounds, settle]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 매 프레임: 시계 맞추기 · 늦은 마디 놓침 · 곡 끝 =====
  const done = useRef(false);
  const logic = useRef({ settle, onFinish });
  logic.current = { settle, onFinish };
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const step = () => {
      syncClock();
      const t = judgeNow(), s = g.current, r = rounds[s.ri];
      if (r && t > r.finish + CHEER.judge.good) logic.current.settle('miss', undefined, s.pos < r.cmd.length ? '커맨드를 다 못 쳤어요' : '마디 끝 박에 ♥ 를!');
      if (rawNow() > SONG_END + 0.3 && !done.current) { done.current = true; report(); window.setTimeout(() => logic.current.onFinish(), 900); }
      setFrame((f) => (f + 1) % 1e6);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, rounds]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key in KEY) { e.preventDefault(); press(KEY[e.key], e.timeStamp); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press('fin', e.timeStamp); }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [active, press]);

  // ===== 그리기 (화면 시계: 들리는 박에 커서가 ♥ 에 닿게) =====
  const s = g.current, r = rounds[s.ri];
  const tv = rawNow() - vis;
  const span = r ? r.finish - r.show : 1;
  const xOf = (time: number) => (r ? Math.max(0, Math.min(1, (time - r.show) / span)) * 100 : 0);
  const near = r ? Math.abs(tv - r.finish) < CHEER.judge.great : false;
  const fever = s.combo >= CHEER.feverAt;
  const beatNo = beats.findIndex((b) => b > tv) - 1;
  const visible = !!r && tv >= r.show - 0.05;
  const handle = (d: Dir | 'fin') => (e: React.PointerEvent) => { e.preventDefault(); press(d, e.timeStamp); };
  return <div className={'cheer' + (fever ? ' fever' : '')}>
    <div className="ch-title">♫ {chart.song.title} <small>{chart.song.bpm} BPM · 응원 커맨드</small></div>
    <div className="ch-stage">
      {fever && <div className="ch-fever" aria-hidden="true">FEVER ×{CHEER.feverMul}</div>}
      <div className={'ch-cmd' + (wrong ? ' shake' : '')} key={'w' + wrong} aria-label="커맨드">
        {visible ? r!.cmd.map((d, i) => <span key={s.ri + '-' + i} className={'ch-arrow' + (i < s.pos ? ' ok' : i === s.pos ? ' now' : '')}>{DIR_ICON[d]}</span>)
          : <span className="ch-wait">{r ? '준비…' : '끝!'}</span>}
      </div>
      <div className={'ch-bar' + (near ? ' near' : '')} aria-hidden="true">
        {visible && r!.beats.map((b, i) => <i key={i} className={'ch-tick' + (beatNo >= 0 && Math.abs(beats[beatNo] - b) < 0.001 ? ' on' : '')} style={{ left: `${xOf(b)}%` }} />)}
        {visible && <b className="ch-cursor" style={{ left: `${xOf(tv)}%` }} />}
        <em className={'ch-heart' + (visible && s.pos >= r!.cmd.length ? ' ready' : '')}>♥</em>
      </div>
      {shown && <div key={shown.id} className={'ch-judge ch-' + shown.grade}><b>{shown.text}</b>{shown.sub && <small>{shown.sub}</small>}</div>}
      {s.combo >= 2 && <div className="ch-combo"><small>COMBO</small><b key={s.combo}>{s.combo}</b></div>}
    </div>
    <div className="ch-pad">
      <div className="ch-dirs">
        {([0, 1, 2, 3] as Dir[]).map((d) => <button key={d} type="button" className="ch-key" aria-label={['왼쪽', '아래', '위', '오른쪽'][d]} onPointerDown={handle(d)} onContextMenu={(e) => e.preventDefault()}>{DIR_ICON[d]}{pressed?.d === d && <i key={pressed.id} className="ch-ripple" />}</button>)}
      </div>
      <button type="button" className="ch-key ch-fin" aria-label="마무리" onPointerDown={handle('fin')} onContextMenu={(e) => e.preventDefault()}>♥<small>마디 끝 박에!</small>{pressed?.d === 'fin' && <i key={pressed.id} className="ch-ripple" />}</button>
    </div>
  </div>;
});
