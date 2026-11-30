import '../mini.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { cue } from './cue';
import { emit } from '../core/bus';
import { RHYTHM, judgeOffset, randomChart, rhythmScore, type Chart } from '../game/rhythm';
import { PHRASES, PUZZLE, makePuzzle, puzzleScore } from '../game/puzzle';
import { GOODS, MATCH, adjacent, findMove, matchScore, newBoard, play, type Board, type Gem, type Pos } from '../game/match3';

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
  game: { icon: '✦', title: '와르르 굿즈 맞추기', short: 'GOODS MATCH', instruction: '같은 굿즈 3개를 한 줄로! 옆 칸으로 쓱 밀면 자리가 바뀌어요' },
  talk: { icon: '♡', title: '와글와글 채팅 퍼즐', short: 'CHAT PUZZLE', instruction: '흩어진 글자를 문장 순서대로 톡톡! (띄어쓰기 없음)' },
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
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
  const plain = props.topic === 'game' ? MATCH.duration : DURATION; // 굿즈 맞추기는 조금 더 길게
  const total = chart ? chart.song.duration + SONG_SLACK : plain; // 세션 타이머 상한
  const shownTotal = chart ? Math.ceil(chart.song.duration) : plain; // 화면에 보이는 길이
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
      {props.topic === 'game' && <MatchStage {...stageProps} />}
      {props.topic === 'talk' && <TalkStage {...stageProps} />}
      {phase === 'intro' && <div className="mg-overlay mg-intro" role="status">
        <div className="mg-intro-emblem">{meta.icon}</div>
        <div className="mg-intro-kicker">{chart ? `♫ ${chart.song.title} · ${shownTotal}초` : `${plain}초의 반짝이는 도전!`}</div>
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

// ===================== 게임: 굿즈 맞추기 (3매치 퍼즐) =====================
// 두 엄지로: 굿즈를 이웃 칸 쪽으로 밀거나, 하나 누르고 옆 칸을 누르면 자리를 바꾼다
type Fx = { id: number; r: number; c: number; text: string; big?: boolean };
const STEP_MS = 230; // 터짐 · 떨어짐 한 단계 시간
function MatchStage({ active, elapsed, onProgress }: StageProps): JSX.Element {
  const [board, setBoard] = useState<Board>(() => newBoard(Math.random));
  const [pick, setPick] = useState<Pos | null>(null);
  const [popping, setPopping] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<[Pos, Pos] | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const stats = useRef({ points: 0, moves: 0, best: 0, specials: 0, lastMove: 0 });
  const drag = useRef<{ pointer: number; x: number; y: number; p: Pos } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const serial = useRef(0);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  const report = useCallback(() => {
    const s = stats.current;
    onProgress(matchScore(s.points), `굿즈 맞추기 ${s.points.toLocaleString()}점 · ${s.moves}수 · 최대 ${s.best}연쇄 · 특수 굿즈 ${s.specials}개`);
  }, [onProgress]);
  const where = (g: Gem, b: Board): Pos | null => { for (let r = 0; r < b.length; r++) { const c = b[r].findIndex(x => x.id === g.id); if (c >= 0) return { r, c }; } return null; };
  const tryMove = (a: Pos, z: Pos) => {
    if (!active || busy || !adjacent(a, z)) return;
    setPick(null);
    const res = play(board, a, z, Math.random);
    stats.current.lastMove = elapsed;
    if (!res) {
      // 안 터지면 바꿨다가 되돌린다
      cue('miss'); setBad([a, z]); setBusy(true);
      later(260, () => { setBad(null); setBusy(false); });
      return;
    }
    const s = stats.current;
    s.moves++;
    setBusy(true);
    // 바꾸는 모습 → 단계마다: 터짐 표시 → 다음 판
    const swappedBoard = board.map(row => [...row]);
    [swappedBoard[a.r][a.c], swappedBoard[z.r][z.c]] = [swappedBoard[z.r][z.c], swappedBoard[a.r][a.c]];
    setBoard(swappedBoard.map(row => row.map(g => ({ ...g, fall: 0 }))));
    let prev: Board = swappedBoard;
    res.steps.forEach((step, i) => {
      const t = 140 + i * STEP_MS * 2;
      later(t, () => {
        setPopping(new Set(step.cleared.map(g => g.id)));
        s.points += step.points; s.best = Math.max(s.best, step.chain); s.specials += step.made.length;
        const spot = step.cleared.map(g => where(g, prev)).filter((p): p is Pos => !!p);
        const mid = spot[Math.floor(spot.length / 2)] ?? { r: 2, c: 3 };
        setFx(f => [...f.slice(-5), { id: ++serial.current, r: mid.r, c: mid.c, text: step.chain >= 2 ? `${step.chain}연쇄! +${step.points}` : `+${step.points}`, big: step.chain >= 3 || step.made.length > 0 }]);
        cue(step.chain >= 2 ? 'combo' : 'hit', step.chain);
        report();
      });
      later(t + STEP_MS, () => { setPopping(new Set()); prev = res.boards[i]; setBoard(res.boards[i]); });
    });
    const end = 140 + res.steps.length * STEP_MS * 2;
    if (res.boards.length > res.steps.length) later(end, () => { setBoard(res.board); setFx(f => [...f, { id: ++serial.current, r: 2, c: 3, text: 'SHUFFLE!', big: true }]); });
    later(end + 40, () => { setBusy(false); });
  };
  const cellAt = (x: number, y: number): Pos | null => {
    const rect = grid.current?.getBoundingClientRect();
    if (!rect) return null;
    const c = Math.floor((x - rect.left) / rect.width * board[0].length), r = Math.floor((y - rect.top) / rect.height * board.length);
    return r >= 0 && c >= 0 && r < board.length && c < board[0].length ? { r, c } : null;
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!active || busy) return;
    e.preventDefault();
    const p = cellAt(e.clientX, e.clientY);
    if (!p) return;
    if (pick && adjacent(pick, p)) { tryMove(pick, p); return; }
    setPick(p); cue('tap');
    drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, p };
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !grid.current) return;
    const size = grid.current.getBoundingClientRect().width / board[0].length;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < size * 0.35) return;
    drag.current = null;
    const z = Math.abs(dx) > Math.abs(dy) ? { r: d.p.r, c: d.p.c + Math.sign(dx) } : { r: d.p.r + Math.sign(dy), c: d.p.c };
    tryMove(d.p, z);
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => { if (drag.current?.pointer === e.pointerId) drag.current = null; };
  // 가만히 있으면 둘 수 있는 곳을 살짝 알려 준다
  const hint = active && !busy && elapsed - stats.current.lastMove > MATCH.hintAfter ? findMove(board) : null;
  const isHint = (r: number, c: number) => !!hint && hint.some(p => p.r === r && p.c === c);
  const isBad = (r: number, c: number) => !!bad && bad.some(p => p.r === r && p.c === c);
  const rows = board.length, cols = board[0].length;
  const shown = fx.filter(f => serial.current - f.id < 4);
  return <div className="mg-match-body">
    <div className="mg-match-board" style={{ '--rows': rows, '--cols': cols } as CSSProperties}
      role="application" aria-label="같은 굿즈 3개 이상을 줄 세우세요. 굿즈를 옆으로 밀거나 두 칸을 차례로 누르면 자리를 바꿉니다"
      ref={grid} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {board.map((row, r) => row.map((g, c) => {
        const swapTo = bad && isBad(r, c) ? (bad[0].r === r && bad[0].c === c ? bad[1] : bad[0]) : null;
        return <span key={g.id}
          className={'mg-gem' + (g.sp ? ` mg-sp-${g.sp}` : '') + (popping.has(g.id) ? ' mg-pop' : '') + (pick?.r === r && pick?.c === c ? ' mg-picked' : '') + (isHint(r, c) ? ' mg-hint' : '') + (g.nu ? ' mg-fall' : '')}
          style={{ '--r': swapTo ? swapTo.r : r, '--c': swapTo ? swapTo.c : c, '--fall': g.fall ?? 0 } as CSSProperties}>
          <i>{g.sp === 'star' ? '🌈' : GOODS[g.k]}</i>
        </span>;
      }))}
      {shown.map(f => <span key={f.id} className={'mg-match-fx' + (f.big ? ' big' : '')} style={{ '--r': f.r, '--c': f.c } as CSSProperties}>{f.text}</span>)}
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
