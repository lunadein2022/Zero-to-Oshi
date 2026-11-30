import '../mini.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { cue } from './cue';
import { emit } from '../core/bus';
import { BALANCE } from '../data/balance';
import { RHYTHM, judgeOffset, randomChart, rhythmScore, type Chart } from '../game/rhythm';
import { PHRASES, PUZZLE, makePuzzle, puzzleScore } from '../game/puzzle';

export type MiniResult = { score: number; grade: 'S' | 'A' | 'B' | 'C'; detail: string };
type MiniProps = {
  topic: 'talk' | 'game' | 'song';
  skillLv: number;
  char: 'luna' | 'momo' | 'mint';
  onDone: (r: MiniResult) => void;
  onCancel: () => void;
};
type StageProps = {
  active: boolean;
  elapsed: number;
  skillLv: number;
  onProgress: (score: number, detail: string) => void;
};
type Phase = 'intro' | 'play' | 'finish';
const DURATION = RHYTHM.duration; // 미니게임 길이 (balance.json rhythm.duration)
const TITLES = {
  song: { icon: '♫', title: '두근두근 리듬 라이브', short: 'RHYTHM LIVE', instruction: '노트가 판정선에 닿을 때 레인을 톡! 두 개가 같이 오면 동시에' },
  game: { icon: '✦', title: '반짝반짝 버그 슈팅', short: 'STAR SHOOTER', instruction: '좌우로 드래그! 발사는 자동, 빨간 탄은 피해요' },
  talk: { icon: '♡', title: '와글와글 채팅 퍼즐', short: 'CHAT PUZZLE', instruction: '흩어진 글자를 문장 순서대로 톡톡! (띄어쓰기 없음)' },
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const level = (n: number) => clamp(Number.isFinite(n) ? n : 1, 1, 10);
function resultOf(score: number, detail: string): MiniResult {
  const n = Math.round(clamp(Number.isFinite(score) ? score : 0, 0, 100));
  return { score: n, grade: n >= 90 ? 'S' : n >= 70 ? 'A' : n >= 45 ? 'B' : 'C', detail };
}

/** Changing the topic/character starts a clean session. No parent game state is modified. */
export function MiniGame(props: MiniProps): JSX.Element {
  return <MiniSession key={`${props.topic}-${props.char}-${props.skillLv}`} {...props} />;
}

// 리듬 게임은 곡 길이만큼. 곡 파일을 받는 데 걸리는 시간을 감안해 여유를 두고, 곡이 끝나면 스스로 끝낸다
const SONG_SLACK = 3;
function MiniSession(props: MiniProps): JSX.Element {
  const chart = useMemo(() => (props.topic === 'song' ? randomChart(Math.random()) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const total = chart ? chart.song.duration + SONG_SLACK : DURATION; // 세션 타이머 상한
  const shownTotal = chart ? Math.ceil(chart.song.duration) : DURATION; // 화면에 보이는 길이
  useEffect(() => { if (chart?.song.file) emit('song:preload', { file: chart.song.file }); }, [chart]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [countdown, setCountdown] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<MiniResult | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;
  const latest = useRef(resultOf(0, '아직 시작하지 않았어요'));
  const finished = useRef(false);
  const cancelled = useRef(false);
  const delivered = useRef(false);
  const frame = useRef(0);
  const deliveryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meta = TITLES[props.topic];

  const report = useCallback((points: number, detail: string) => {
    if (finished.current || cancelled.current) return;
    latest.current = resultOf(points, detail);
    setScore(current => current === latest.current.score ? current : latest.current.score);
  }, []);
  const finish = useCallback(() => {
    if (finished.current || cancelled.current) return;
    finished.current = true;
    cancelAnimationFrame(frame.current);
    const final = latest.current;
    setScore(final.score);
    setResult(final);
    setPhase('finish');
    cue('grade', final.grade);
    deliveryTimer.current = setTimeout(() => {
      if (cancelled.current || delivered.current) return;
      delivered.current = true;
      callbacks.current.onDone(final);
    }, 1200);
  }, []);
  const cancel = () => {
    if (cancelled.current || delivered.current) return;
    cancelled.current = true;
    cancelAnimationFrame(frame.current);
    if (deliveryTimer.current !== null) clearTimeout(deliveryTimer.current);
    cue('tap');
    callbacks.current.onCancel();
  };

  useEffect(() => {
    cancelled.current = false;
    const started = performance.now();
    let lastPaint = 0;
    let playing = false;
    let lastCount = 3;
    const tick = (now: number) => {
      if (finished.current || cancelled.current) return;
      const age = (now - started) / 1000;
      if (age < 3) {
        const nextCount = Math.max(1, 3 - Math.floor(age));
        if (lastCount !== nextCount) { lastCount = nextCount; setCountdown(nextCount); cue('tap'); }
      } else {
        if (!playing) { playing = true; setPhase('play'); cue('live'); }
        const seconds = Math.min(total, age - 3);
        if (seconds >= total) { setElapsed(total); finish(); return; }
        if (now - lastPaint >= 1000 / 30) { setElapsed(seconds); lastPaint = now; }
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      cancelled.current = true;
      cancelAnimationFrame(frame.current);
      if (deliveryTimer.current !== null) clearTimeout(deliveryTimer.current);
    };
  }, [finish, total]);

  const active = phase === 'play';
  const left = Math.max(0, shownTotal - elapsed);
  const stageProps = { active, elapsed, skillLv: props.skillLv, onProgress: report };
  return (
    <section className={`mg-root mg-${props.topic}`} aria-label={meta.title} data-sfx="off" /* 레인 · 글자는 각자 판정 소리를 낸다 */>
      <div className="mg-sparkles" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ '--mg-i': i, left: `${(i * 31 + 7) % 100}%`, top: `${(i * 23 + 9) % 100}%` } as CSSProperties}>{i % 3 === 0 ? '♡' : '✦'}</span>)}
      </div>
      <header className="mg-hud">
        <div className="mg-scorebox"><small>SCORE</small><strong>{score.toString().padStart(3, '0')}</strong></div>
        <div className={`mg-clock ${left <= 5 ? 'mg-clock-urgent' : ''}`}><small>TIME</small><strong>{Math.ceil(left)}<span>s</span></strong></div>
        <button type="button" className="mg-close" onClick={cancel} aria-label="미니게임 닫기">×</button>
      </header>
      <div className="mg-time-track" aria-label="전체 남은 시간"><span style={{ width: `${(left / shownTotal) * 100}%` }} /></div>
      <div className="mg-game-label"><span>{meta.icon}</span> {meta.short} <span>{meta.icon}</span></div>
      {props.topic === 'song' && chart && <SongStage {...stageProps} chart={chart} onFinish={finish} />}
      {props.topic === 'game' && <ShooterStage {...stageProps} char={props.char} onFinish={finish} />}
      {props.topic === 'talk' && <TalkStage {...stageProps} />}
      {phase === 'intro' && <div className="mg-overlay mg-intro" role="status">
        <div className="mg-intro-emblem">{meta.icon}</div>
        <div className="mg-intro-kicker">{chart ? `♫ ${chart.song.title} · ${shownTotal}초` : `${DURATION}초의 반짝이는 도전!`}</div>
        <h2>{meta.title}</h2>
        <p>{meta.instruction}</p>
        <strong className="mg-count" key={countdown}>{countdown}</strong>
        <span className="mg-ready">READY…</span>
      </div>}
      {phase === 'finish' && <div className="mg-overlay mg-finish" role="status" aria-live="polite">
        <div className="mg-finish-burst" aria-hidden="true">✦</div>
        <strong className="mg-finish-title">FINISH!</strong>
        <div className="mg-finish-score">{result?.score ?? score}<small>POINTS</small></div>
        <p>반짝이는 방송, 수고했어요!</p>
      </div>}
    </section>
  );
}

// ===================== 리듬: 곡 3개 × 채보 3개 중 무작위 =====================
type Note = { id: number; lane: number; at: number; state: 'pending' | 'perfect' | 'great' | 'miss' };
type Judgement = { id: number; lane: number; text: 'PERFECT' | 'GREAT' | 'MISS'; at: number };
function SongStage({ active, elapsed, onProgress, chart, onFinish }: StageProps & { chart: Chart; onFinish: () => void }): JSX.Element {
  const SONG_END = chart.song.duration;
  const notes = useMemo<Note[]>(() => chart.notes.map((n, id) => ({ id, lane: n.lane, at: n.at, state: 'pending' })), [chart]);
  const stats = useRef({ perfect: 0, great: 0, miss: 0, combo: 0, best: 0 });
  const [combo, setCombo] = useState(0);
  const [judgements, setJudgements] = useState<Judgement[]>([]);
  const [flash, setFlash] = useState<number[]>([-9, -9, -9, -9]);
  const serial = useRef(0);
  // 판정 시계 = 곡 시계: 첫 박이 실제로 들리는 순간(스피커 지연 포함)부터 잰다. 화면 그리기 주기와 상관없이 누른 순간의 시각을 쓴다
  const songStart = useRef<number | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const songNow = () => (songStart.current === null ? -1 : Math.min(SONG_END + 1, (performance.now() - songStart.current) / 1000));
  // 곡: 플레이가 시작되는 순간부터 연주, 끝나거나 닫으면 멈춤
  useEffect(() => {
    if (!active) return;
    emit('song:play', { songId: chart.song.id, file: chart.song.file, seconds: SONG_END + 0.5, onStart: (t) => { songStart.current = t; } });
    return () => emit('song:stop', {});
  }, [active, chart]);
  // 노트가 부드럽게 움직이도록 매 프레임 다시 그린다
  const [, setFrame] = useState(0);
  useEffect(() => { if (!active) return; let raf = 0; const step = () => { setFrame(f => f + 1); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); }, [active]);
  const reportSong = useCallback(() => {
    const s = stats.current;
    onProgress(rhythmScore(s.perfect, s.great, notes.length, s.best), `${chart.song.title} · ${chart.name} 채보 · PERFECT ${s.perfect} · GREAT ${s.great} · MISS ${s.miss} · 최대 ${s.best}콤보`);
  }, [chart, notes.length, onProgress]);
  const judge = useCallback((note: Note, kind: 'perfect' | 'great' | 'miss', now: number) => {
    note.state = kind;
    const s = stats.current;
    s[kind]++;
    if (kind === 'miss') { s.combo = 0; cue('miss'); }
    else { s.combo++; s.best = Math.max(s.best, s.combo); if (s.combo % 10 === 0) cue('combo', s.combo / 10); }
    setCombo(s.combo);
    setJudgements(old => [...old.filter(j => now - j.at < 0.6), { id: ++serial.current, lane: note.lane, text: kind.toUpperCase() as Judgement['text'], at: now }].slice(-6));
    reportSong();
  }, [reportSong]);
  const tapLane = useCallback((lane: number) => {
    if (!activeRef.current) return;
    const now = songNow();
    if (now < 0) return;
    setFlash(f => f.map((v, i) => (i === lane ? now : v)));
    const closest = notes.filter(n => n.lane === lane && n.state === 'pending' && Math.abs(n.at - now) <= RHYTHM.great)
      .sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now))[0];
    if (closest) judge(closest, judgeOffset(closest.at - now) ?? 'great', now);
  }, [judge, notes]);
  useEffect(() => {
    if (!active) return;
    const now = songNow();
    for (const note of notes) if (note.state === 'pending' && now - note.at > RHYTHM.great) judge(note, 'miss', now);
    if (now >= SONG_END + 0.4) onFinish(); // 곡이 끝나면 끝
    reportSong();
  }, [active, elapsed, judge, notes, reportSong, onFinish, SONG_END]);
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      const lane = ['a', 's', 'd', 'f'].indexOf(event.key.toLowerCase());
      if (lane !== -1 && !event.repeat && !event.ctrlKey && !event.metaKey) { event.preventDefault(); tapLane(lane); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, tapLane]);
  // 원근 트랙: 레인을 바닥에 눕혀 멀리서 다가오게 한다 (가로 화면에서도 노트가 오는 거리가 길다)
  const travel = RHYTHM.travel;
  const LINE = 93; // 트랙 위 판정선 위치(%)
  const t = songNow();
  return <div className="mg-song-body">
    <div className="mg-song-title">♫ {chart.song.title} <small>{chart.name} 채보 · {chart.song.bpm} BPM · {notes.length}노트</small></div>
    {combo >= 2 && <div className="mg-combo" key={combo}><strong>{combo}</strong><span>COMBO</span></div>}
    <div className="mg-highway">
      <div className="mg-track" aria-hidden="true">
        {[0, 1, 2, 3].map(lane => <div key={lane} className={`mg-lane mg-lane-${lane} ${t - flash[lane] < 0.12 ? 'mg-lane-flash' : ''}`} />)}
        <div className="mg-judgement-line" style={{ top: `${LINE}%` }} />
        {t >= 0 && notes.filter(n => n.state === 'pending' && n.at - t < travel && t - n.at < RHYTHM.great + 0.02).map(n => <span key={n.id}
          className={`mg-note mg-note-${n.lane}`} style={{ left: `${n.lane * 25 + 12.5}%`, top: `${LINE - (n.at - t) / travel * LINE}%` }} />)}
      </div>
      <div className="mg-tapzones">
        {[0, 1, 2, 3].map(lane => <button type="button" key={lane} className={`mg-tap mg-lane-${lane}`} aria-label={`${lane + 1}번 레인`} disabled={!active}
          onPointerDown={event => { event.preventDefault(); tapLane(lane); }}
          onClick={event => { if (event.detail === 0) tapLane(lane); }}>
          <span className="mg-lane-key">{['A', 'S', 'D', 'F'][lane]}</span>
        </button>)}
        {judgements.filter(j => t - j.at < 0.6).map(j => <span key={j.id} className={`mg-judgement mg-judgement-${j.text.toLowerCase()}`} style={{ left: `${j.lane * 25 + 12.5}%` }}>{j.text}</span>)}
      </div>
    </div>
  </div>;
}

// ===================== 슈팅: 적 4종 · 웨이브 · 시간이 갈수록 빨라짐 =====================
// 0 일반 · 1 지그재그 · 2 단단함(3번 맞혀야) · 3 사수(빨간 탄을 쏜다)
type Enemy = { id: number; x: number; y: number; baseX: number; speed: number; kind: number; hp: number; born: number; nextShot: number };
type Shot = { id: number; x: number; y: number; vx?: number; vy?: number };
type Burst = { id: number; x: number; y: number; at: number; text: string };
type ShooterModel = {
  x: number; hp: number; kills: number; killPts: number; spawnPts: number; hearts: number; nextEnemy: number; nextHeart: number; nextShot: number; wave: number;
  last: number; invincibleUntil: number; enemies: Enemy[]; bullets: Shot[]; enemyShots: Shot[]; heartsOnField: Shot[]; bursts: Burst[];
};
const SH = BALANCE.shooter; // 슈팅 수치 (public/data/balance.json 의 shooter)
const ENEMY = SH.enemies;
function ShooterStage({ active, elapsed, skillLv, char, onProgress, onFinish }: StageProps & { char: MiniProps['char']; onFinish: () => void }): JSX.Element {
  const field = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  const model = useRef<ShooterModel>({ x: 50, hp: SH.hp, kills: 0, killPts: 0, spawnPts: 0, hearts: 0, nextEnemy: 0.5, nextHeart: SH.heartEvery, nextShot: 0, wave: 0, last: 0, invincibleUntil: 0, enemies: [], bullets: [], enemyShots: [], heartsOnField: [], bursts: [] });
  const [view, setView] = useState<ShooterModel>(() => ({ ...model.current }));
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointer: number; start: number; x: number } | null>(null);
  const shotGap = Math.max(SH.shotGapMin, SH.shotGap - (level(skillLv) - 1) * SH.shotGapPerLv); // 분야 레벨이 높으면 조금 빨리 쏜다

  useEffect(() => {
    if (!active) return;
    const m = model.current;
    const dt = Math.min(0.075, Math.max(0, elapsed - m.last));
    m.last = elapsed;
    const heat = 1 + elapsed / DURATION * SH.heat; // 끝으로 갈수록 빠르고 많아진다
    const spawn = (kind: number, x: number) => {
      const d = ENEMY[kind];
      m.enemies.push({ id: ++serial.current, x, baseX: x, y: -6, speed: d.speed * heat, kind, hp: d.hp, born: elapsed, nextShot: elapsed + 0.8 });
      m.spawnPts += d.pts;
    };
    if (elapsed >= m.nextShot) { m.nextShot = elapsed + shotGap; m.bullets.push({ id: ++serial.current, x: m.x, y: 82 }); }
    if (elapsed >= m.nextEnemy && elapsed < DURATION - 1.5) {
      m.nextEnemy += Math.max(SH.spawnGap.min, SH.spawnGap.base / heat);
      const r = Math.random();
      const kind = elapsed < 4 ? (r < 0.75 ? 0 : 1) : r < 0.45 ? 0 : r < 0.7 ? 1 : r < 0.85 ? 2 : 3;
      spawn(kind, 8 + Math.random() * 84);
    }
    // 8초 · 16초 웨이브: 한 줄로 몰려온다
    if (m.wave < SH.waves.length && elapsed >= SH.waves[m.wave]) {
      m.wave++;
      for (let i = 0; i < SH.waveSize; i++) spawn(m.wave >= 2 && i % 2 ? 3 : 0, 10 + i * (80 / Math.max(1, SH.waveSize - 1)));
      m.bursts.push({ id: ++serial.current, x: 50, y: 30, at: elapsed, text: `WAVE ${m.wave}!` });
    }
    if (elapsed >= m.nextHeart && elapsed < DURATION - 3) { m.nextHeart += SH.heartEvery; m.heartsOnField.push({ id: ++serial.current, x: 12 + Math.random() * 76, y: -4 }); }
    for (const b of m.bullets) b.y -= SH.bulletSpeed * dt;
    for (const e of m.enemies) {
      e.y += e.speed * dt;
      if (e.kind === 1) e.x = clamp(e.baseX + Math.sin((elapsed - e.born) * 4) * 14, 6, 94);
      if (e.kind === 3 && elapsed >= e.nextShot && e.y > 4 && e.y < 70) {
        e.nextShot = elapsed + SH.enemyShotGap / heat;
        const dx = m.x - e.x, dy = 86 - e.y, len = Math.hypot(dx, dy) || 1;
        m.enemyShots.push({ id: ++serial.current, x: e.x, y: e.y + 3, vx: dx / len * SH.enemyShotSpeed, vy: dy / len * SH.enemyShotSpeed });
      }
    }
    for (const s of m.enemyShots) { s.x += (s.vx ?? 0) * dt; s.y += (s.vy ?? 30) * dt; }
    for (const h of m.heartsOnField) h.y += 16 * dt;
    const burst = (x: number, y: number, text: string) => m.bursts.push({ id: ++serial.current, x: clamp(x, 8, 92), y: clamp(y, 8, 92), at: elapsed, text }); // 판 안쪽에만
    for (const e of m.enemies) {
      const b = m.bullets.find(b => b.y > -10 && Math.abs(b.x - e.x) < (e.kind === 2 ? 8 : 6.5) && Math.abs(b.y - e.y) < 4.5);
      if (!b) continue;
      b.y = -100; e.hp--;
      if (e.hp <= 0) { burst(e.x, e.y, '✦'); e.y = 130; m.kills++; m.killPts += ENEMY[e.kind].pts; cue('hit', 1); }
      else burst(e.x, e.y, '·');
    }
    const hurt = () => {
      if (elapsed < m.invincibleUntil) return;
      m.hp = Math.max(0, m.hp - 1); m.invincibleUntil = elapsed + 1; burst(m.x, 80, 'OUCH!'); cue('block');
    };
    for (const e of m.enemies) {
      if (e.y > 110) continue;
      if (Math.abs(e.x - m.x) < 9 && Math.abs(e.y - 86) < 5) { e.y = 130; hurt(); }
      else if (e.y > 98) { e.y = 130; hurt(); } // 놓친 적도 아프다
    }
    for (const s of m.enemyShots) if (Math.abs(s.x - m.x) < 5 && Math.abs(s.y - 86) < 4) { s.y = 130; hurt(); }
    for (const h of m.heartsOnField) if (Math.abs(h.x - m.x) < 11 && Math.abs(h.y - 86) < 7) { h.y = 130; m.hp = Math.min(SH.hp, m.hp + 1); m.hearts++; burst(m.x, 76, '♥ +1'); cue('coin'); }
    m.enemies = m.enemies.filter(e => e.y < 105);
    m.bullets = m.bullets.filter(b => b.y > -8);
    m.enemyShots = m.enemyShots.filter(s => s.y < 105 && s.y > -10 && s.x > -5 && s.x < 105);
    m.heartsOnField = m.heartsOnField.filter(h => h.y < 105);
    m.bursts = m.bursts.filter(b => elapsed - b.at < 0.7);
    // 점수: 생존 30 + 격파(나온 적 대비, 점수 가중) 70
    const points = elapsed / DURATION * 30 + Math.min(1, m.killPts / Math.max(1, m.spawnPts * 0.85)) * 70 * Math.min(1, elapsed / 6);
    onProgress(points, `격파 ${m.kills}마리 · 생존 ${Math.min(DURATION, elapsed).toFixed(1)}초 · 하트 ${m.hearts}개 · HP ${m.hp}/${SH.hp}`);
    setView({ ...m, enemies: [...m.enemies], bullets: [...m.bullets], enemyShots: [...m.enemyShots], heartsOnField: [...m.heartsOnField], bursts: [...m.bursts] });
    if (m.hp <= 0) onFinish();
  }, [active, elapsed, onFinish, onProgress, shotGap]);

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!active || !field.current || drag.current?.pointer !== event.pointerId) return;
    const width = field.current.getBoundingClientRect().width;
    model.current.x = clamp(drag.current.x + (event.clientX - drag.current.start) / Math.max(1, width) * 100, 6, 94);
  };
  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null; setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return <div className="mg-shooter-body">
    <div className="mg-shooter-stats"><span className="mg-hp" aria-label={`체력 ${view.hp} / ${SH.hp}`}>{Array.from({ length: SH.hp }, (_, i) => i).map(i => <i key={i} className={i < view.hp ? '' : 'mg-hp-empty'}>♥</i>)}</span><span>✦ 격파 <b>{view.kills}</b></span></div>
    <div className={`mg-space-field ${elapsed < view.invincibleUntil ? 'mg-space-hit' : ''}`} ref={field}
      role="application" aria-label="좌우로 드래그하여 버그를 격파하고 빨간 탄을 피하세요" tabIndex={active ? 0 : -1}
      onPointerDown={event => { if (!active) return; event.preventDefault(); drag.current = { pointer: event.pointerId, start: event.clientX, x: model.current.x }; event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={() => { drag.current = null; setDragging(false); }}
      onKeyDown={event => { if (active && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); model.current.x = clamp(model.current.x + (event.key === 'ArrowLeft' ? -6 : 6), 6, 94); } }}>
      {view.bullets.map(b => <span className="mg-bullet" key={b.id} style={{ left: `${b.x}%`, top: `${b.y}%` }} />)}
      {view.enemyShots.map(s => <span className="mg-enemy-shot" key={s.id} style={{ left: `${s.x}%`, top: `${s.y}%` }} />)}
      {view.enemies.map(e => <span className={`mg-enemy mg-enemy-${e.kind}`} key={e.id} style={{ left: `${e.x}%`, top: `${e.y}%` }} aria-hidden="true">{ENEMY[e.kind].icon}{e.kind >= 2 && <i className="mg-enemy-hp" style={{ width: `${e.hp / ENEMY[e.kind].hp * 100}%` }} />}</span>)}
      {view.heartsOnField.map(h => <span className="mg-heart-item" key={h.id} style={{ left: `${h.x}%`, top: `${h.y}%` }} aria-hidden="true">♥</span>)}
      {view.bursts.map(b => <span className={'mg-space-burst' + (b.text.startsWith('WAVE') ? ' mg-wave' : '')} key={b.id} style={{ left: `${b.x}%`, top: `${b.y}%` }}>{b.text}</span>)}
      <div className={`mg-player ${elapsed < view.invincibleUntil ? 'mg-player-invincible' : ''} ${dragging ? 'mg-player-moving' : ''}`} style={{ left: `${view.x}%` }}>
        <img src={`${import.meta.env.BASE_URL}assets/avatar_${char}_happy.webp`} alt={`${char} 플레이어`} draggable={false} />
      </div>
      {!dragging && elapsed < 3 && <div className="mg-drag-tutorial">← 손가락으로 좌우 드래그 →</div>}
    </div>
  </div>;
}

// ===================== 잡담: 채팅 글자 퍼즐 =====================
function TalkStage({ active, elapsed, onProgress }: StageProps): JSX.Element {
  const order = useMemo(() => [...PHRASES].sort(() => Math.random() - 0.5), []);
  const [index, setIndex] = useState(0);
  const phrase = order[index % order.length];
  const puzzle = useMemo(() => makePuzzle(phrase, Math.random), [phrase]);
  const [pos, setPos] = useState(0); // 맞힌 글자 수
  const [used, setUsed] = useState<number[]>([]);
  const [shake, setShake] = useState<{ id: number; at: number } | null>(null);
  const stats = useRef({ correct: 0, wrong: 0, done: 0, timeouts: 0, started: 0, penalty: 0 });
  const left = Math.max(0, Math.min(PUZZLE.phraseTime - (elapsed - stats.current.started) - stats.current.penalty, DURATION - elapsed));
  const report = useCallback(() => {
    const s = stats.current;
    onProgress(puzzleScore(s.correct, s.wrong), `완성 ${s.done}문장 · 맞힌 글자 ${s.correct} · 틀림 ${s.wrong} · 시간초과 ${s.timeouts}회`);
  }, [onProgress]);
  const next = useCallback((timeout: boolean) => {
    const s = stats.current;
    if (timeout) s.timeouts++; else s.done++;
    s.started = elapsed; s.penalty = 0;
    setIndex(i => i + 1); setPos(0); setUsed([]);
    report();
  }, [elapsed, report]);
  useEffect(() => { if (active && left <= 0 && elapsed < DURATION) { cue('miss'); next(true); } }, [active, left, elapsed, next]);
  const tap = (tileId: number, ch: string) => {
    if (!active || used.includes(tileId)) return;
    const s = stats.current;
    if (ch === puzzle.target[pos]) {
      s.correct++; cue('hit', pos + 1);
      setUsed(u => [...u, tileId]);
      if (pos + 1 >= puzzle.target.length) { cue('combo', 1); next(false); } else setPos(pos + 1);
    } else {
      s.wrong++; s.penalty += PUZZLE.wrongPenalty; cue('miss');
      setShake({ id: tileId, at: elapsed });
    }
    report();
  };
  return <div className="mg-talk-body">
    <div className="mg-puzzle-target" aria-label={`만들 문장: ${phrase}`}>
      <span className="mg-puzzle-hint">{phrase}</span>
      <div className="mg-puzzle-slots">{puzzle.target.map((ch, i) => <span key={`${index}-${i}`} className={i < pos ? 'on' : i === pos ? 'now' : ''}>{i < pos ? ch : ''}</span>)}</div>
      <div className="mg-phrase-time"><span style={{ width: `${left / PUZZLE.phraseTime * 100}%` }} /></div>
    </div>
    <div className="mg-puzzle-field">
      {puzzle.tiles.map(tile => !used.includes(tile.id) && (
        <button type="button" key={`${index}-${tile.id}`} className={'mg-tile' + (shake?.id === tile.id && elapsed - shake.at < 0.35 ? ' mg-tile-wrong' : '')}
          style={{ left: `${tile.x}%`, top: `${tile.y}%`, '--mg-d': `${(tile.id % 5) * -0.6}s` } as CSSProperties}
          disabled={!active} onPointerDown={event => { event.preventDefault(); tap(tile.id, tile.ch); }} onClick={event => { if (event.detail === 0) tap(tile.id, tile.ch); }}>{tile.ch}</button>
      ))}
    </div>
    <div className="mg-talk-metrics"><span>완성 <b>{stats.current.done}</b></span><span>맞힌 글자 <b>{stats.current.correct}</b></span><span>틀림 <b>{stats.current.wrong}</b></span></div>
  </div>;
}
