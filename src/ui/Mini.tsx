import '../mini.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { sfx } from './sound';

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
const DURATION = 25;
const TITLES = {
  song: { icon: '♫', title: '두근두근 리듬 라이브', short: 'RHYTHM LIVE', instruction: '노트가 내려오면 같은 색 레인을 톡!' },
  game: { icon: '✦', title: '반짝반짝 버그 슈팅', short: 'STAR SHOOTER', instruction: '손가락을 좌우로! 발사는 자동이에요' },
  talk: { icon: '♡', title: '와글와글 타자 챌린지', short: 'CHAT CHALLENGE', instruction: '문장을 똑같이 입력하고 제출해요!' },
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const level = (n: number) => clamp(Number.isFinite(n) ? n : 1, 1, 10);
function resultOf(score: number, detail: string): MiniResult {
  const n = Math.round(clamp(Number.isFinite(score) ? score : 0, 0, 100));
  return { score: n, grade: n >= 90 ? 'S' : n >= 70 ? 'A' : n >= 45 ? 'B' : 'C', detail };
}
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

/** Changing the topic/character starts a clean session. No parent game state is modified. */
export function MiniGame(props: MiniProps): JSX.Element {
  return <MiniSession key={`${props.topic}-${props.char}-${props.skillLv}`} {...props} />;
}

function MiniSession(props: MiniProps): JSX.Element {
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
    sfx.grade(final.grade);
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
    sfx.tap();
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
        if (lastCount !== nextCount) { lastCount = nextCount; setCountdown(nextCount); sfx.tap(); }
      } else {
        if (!playing) { playing = true; setPhase('play'); sfx.live(); }
        const seconds = Math.min(DURATION, age - 3);
        if (seconds >= DURATION) { setElapsed(DURATION); finish(); return; }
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
  }, [finish]);

  const active = phase === 'play';
  const stageProps = { active, elapsed, skillLv: props.skillLv, onProgress: report };
  return (
    <section className={`mg-root mg-${props.topic}`} aria-label={meta.title}>
      <div className="mg-sparkles" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ '--mg-i': i, left: `${(i * 31 + 7) % 100}%`, top: `${(i * 23 + 9) % 100}%` } as CSSProperties}>{i % 3 === 0 ? '♡' : '✦'}</span>)}
      </div>
      <header className="mg-hud">
        <div className="mg-scorebox"><small>SCORE</small><strong>{score.toString().padStart(3, '0')}</strong></div>
        <div className={`mg-clock ${DURATION - elapsed <= 5 ? 'mg-clock-urgent' : ''}`}><small>TIME</small><strong>{Math.ceil(Math.max(0, DURATION - elapsed))}<span>s</span></strong></div>
        <button type="button" className="mg-close" onClick={cancel} aria-label="미니게임 닫기">×</button>
      </header>
      <div className="mg-time-track" aria-label="전체 남은 시간"><span style={{ width: `${(1 - elapsed / DURATION) * 100}%` }} /></div>
      <div className="mg-game-label"><span>{meta.icon}</span> {meta.short} <span>{meta.icon}</span></div>
      {props.topic === 'song' && <SongStage {...stageProps} />}
      {props.topic === 'game' && <ShooterStage {...stageProps} char={props.char} onFinish={finish} />}
      {props.topic === 'talk' && <TalkStage {...stageProps} />}
      {phase === 'intro' && <div className="mg-overlay mg-intro" role="status">
        <div className="mg-intro-emblem">{meta.icon}</div>
        <div className="mg-intro-kicker">25초의 반짝이는 도전!</div>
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

type Note = { id: number; lane: number; at: number; state: 'pending' | 'perfect' | 'great' | 'miss' };
type Judgement = { id: number; lane: number; text: 'PERFECT' | 'GREAT' | 'MISS'; at: number };
function makeNotes(skillLv: number): Note[] {
  const rand = seeded(120819);
  const density = 0.56 + (level(skillLv) - 1) * 0.018;
  const notes: Note[] = [];
  // 120 BPM, 250 ms eighth-note grid. No chords, with generous breathing gaps.
  let lastLane = -1;
  for (let beat = 0; beat < 87; beat++) {
    const keep = rand() < density;
    let lane = Math.floor(rand() * 4);
    if (lane === lastLane) lane = (lane + 1) % 4;
    if (!keep && beat % 4 !== 0) continue;
    notes.push({ id: notes.length, lane, at: 2 + beat * 0.25, state: 'pending' });
    lastLane = lane;
  }
  return notes;
}
function SongStage({ active, elapsed, skillLv, onProgress }: StageProps): JSX.Element {
  const notes = useMemo(() => makeNotes(skillLv), [skillLv]);
  const stats = useRef({ perfect: 0, great: 0, miss: 0, combo: 0, best: 0, points: 0 });
  const [combo, setCombo] = useState(0);
  const [judgements, setJudgements] = useState<Judgement[]>([]);
  const [flash, setFlash] = useState<{ lane: number; at: number } | null>(null);
  const inputClock = useRef({ elapsed, wall: performance.now(), active });
  inputClock.current = { elapsed, wall: performance.now(), active };
  const serial = useRef(0);
  const reportSong = useCallback(() => {
    const s = stats.current;
    onProgress(s.points / notes.length * 100, `PERFECT ${s.perfect} · GREAT ${s.great} · MISS ${s.miss} · 최대 ${s.best}콤보`);
  }, [notes.length, onProgress]);
  const judge = useCallback((note: Note, kind: 'perfect' | 'great' | 'miss', now: number) => {
    note.state = kind;
    const s = stats.current;
    s[kind]++;
    if (kind === 'miss') { s.combo = 0; sfx.miss(); }
    else {
      s.combo++;
      s.best = Math.max(s.best, s.combo);
      s.points += kind === 'perfect' ? 1 : 0.78;
      sfx.hit(s.combo);
      if (s.combo % 10 === 0) sfx.combo(s.combo / 10);
    }
    setCombo(s.combo);
    setJudgements(old => [...old.filter(j => now - j.at < 0.7), { id: ++serial.current, lane: note.lane, text: kind.toUpperCase() as Judgement['text'], at: now }].slice(-5));
    reportSong();
  }, [reportSong]);
  const tapLane = useCallback((lane: number) => {
    const clock = inputClock.current;
    if (!clock.active) return;
    const now = Math.min(DURATION, clock.elapsed + (performance.now() - clock.wall) / 1000);
    setFlash({ lane, at: now });
    const closest = notes.filter(n => n.lane === lane && n.state === 'pending' && Math.abs(n.at - now) <= 0.22)
      .sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now))[0];
    if (closest) judge(closest, Math.abs(closest.at - now) <= 0.1 ? 'perfect' : 'great', now);
    else sfx.tap();
  }, [judge, notes]);
  useEffect(() => {
    if (!active) return;
    for (const note of notes) if (note.state === 'pending' && elapsed - note.at > 0.22) judge(note, 'miss', elapsed);
    reportSong();
  }, [active, elapsed, judge, notes, reportSong]);
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      const lane = ['a', 's', 'd', 'f'].indexOf(event.key.toLowerCase());
      if (lane !== -1 && !event.repeat && !event.ctrlKey && !event.metaKey) { event.preventDefault(); tapLane(lane); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, tapLane]);
  const travel = 1.7;
  return <div className="mg-song-body">
    <div className="mg-stage-lights" aria-hidden="true"><i /><i /><i /></div>
    <div className="mg-combo" aria-live="off"><strong>{combo}</strong><span>COMBO</span></div>
    <div className="mg-rhythm-board">
      {[0, 1, 2, 3].map(lane => <button type="button" key={lane}
        className={`mg-lane mg-lane-${lane} ${flash?.lane === lane && elapsed - flash.at < 0.13 ? 'mg-lane-flash' : ''}`}
        aria-label={`${lane + 1}번 레인 탭`} disabled={!active}
        onPointerDown={event => { event.preventDefault(); tapLane(lane); }}
        onClick={event => { if (event.detail === 0) tapLane(lane); }}>
        <span className="mg-lane-streak" /><span className="mg-lane-target">{lane % 2 === 0 ? '♥' : '★'}</span>
        <span className="mg-lane-key">{['A', 'S', 'D', 'F'][lane]}</span>
      </button>)}
      <div className="mg-judgement-line"><span>HIT!</span></div>
      {notes.filter(n => n.state === 'pending' && n.at - elapsed < travel && elapsed - n.at < 0.23).map(n => <span key={n.id}
        className={`mg-note mg-note-${n.lane}`} style={{ left: `${n.lane * 25 + 12.5}%`, top: `${83 - (n.at - elapsed) / travel * 83}%` }} aria-hidden="true">{n.id % 2 === 0 ? '♥' : '★'}</span>)}
      {judgements.filter(j => elapsed - j.at < 0.7).map(j => <span key={j.id} className={`mg-judgement mg-judgement-${j.text.toLowerCase()}`} style={{ '--mg-hit-x': `${j.lane * 25 + 12.5}%` } as CSSProperties}>{j.text}<i>✦</i></span>)}
    </div>
    <div className="mg-bottom-hint">♥ 판정선에 맞춰 톡! <span>★ 120 BPM</span></div>
  </div>;
}

type Enemy = { id: number; x: number; y: number; speed: number; kind: number };
type Bullet = { id: number; x: number; y: number };
type Heart = { id: number; x: number; y: number };
type Burst = { id: number; x: number; y: number; at: number; text: string };
type ShooterModel = {
  x: number; hp: number; kills: number; hearts: number; nextEnemy: number; nextHeart: number; nextShot: number;
  last: number; invincibleUntil: number; enemies: Enemy[]; bullets: Bullet[]; heartsOnField: Heart[]; bursts: Burst[];
};
function ShooterStage({ active, elapsed, skillLv, char, onProgress, onFinish }: StageProps & { char: MiniProps['char']; onFinish: () => void }): JSX.Element {
  const field = useRef<HTMLDivElement>(null);
  const random = useRef(seeded(91735));
  const serial = useRef(0);
  const model = useRef<ShooterModel>({ x: 50, hp: 3, kills: 0, hearts: 0, nextEnemy: 0.65, nextHeart: 6, nextShot: 0, last: 0, invincibleUntil: 0, enemies: [], bullets: [], heartsOnField: [], bursts: [] });
  const [view, setView] = useState<ShooterModel>(() => ({ ...model.current }));
  const [dragging, setDragging] = useState(false);
  const enemyInterval = 0.82 - (level(skillLv) - 1) * 0.01;
  const killTarget = Math.floor((DURATION - 0.65) / enemyInterval);
  const drag = useRef<{ pointer: number; start: number; x: number } | null>(null);

  useEffect(() => {
    if (!active) return;
    const m = model.current;
    const dt = Math.min(0.075, Math.max(0, elapsed - m.last));
    m.last = elapsed;
    if (elapsed >= m.nextShot) {
      m.nextShot = elapsed + 0.19;
      m.bullets.push({ id: ++serial.current, x: m.x, y: 82 });
    }
    if (elapsed >= m.nextEnemy && elapsed < 23) {
      m.nextEnemy += enemyInterval;
      m.enemies.push({ id: ++serial.current, x: 8 + random.current() * 84, y: -5, speed: 11 + random.current() * 4 + level(skillLv) * 0.1, kind: Math.floor(random.current() * 4) });
    }
    if (elapsed >= m.nextHeart && elapsed < 22) {
      m.nextHeart += 7;
      m.heartsOnField.push({ id: ++serial.current, x: 12 + random.current() * 76, y: -4 });
    }
    for (const bullet of m.bullets) bullet.y -= 72 * dt;
    for (const enemy of m.enemies) enemy.y += enemy.speed * dt;
    for (const heart of m.heartsOnField) heart.y += 15 * dt;
    const burst = (x: number, y: number, text: string) => m.bursts.push({ id: ++serial.current, x, y, at: elapsed, text });
    // World coordinates are percentages, adjusted to the narrow portrait arena.
    for (const enemy of m.enemies) {
      const hit = m.bullets.find(b => b.y > -10 && Math.abs(b.x - enemy.x) < 7 && Math.abs(b.y - enemy.y) < 4.5);
      if (hit) {
        burst(enemy.x, enemy.y, '✦');
        hit.y = -100; enemy.y = 120; m.kills++; sfx.hit(1);
      }
    }
    for (const enemy of m.enemies) {
      if (enemy.y > 100) continue;
      const collision = Math.abs(enemy.x - m.x) < 10 && Math.abs(enemy.y - 86) < 5;
      const escaped = enemy.y > 98;
      if (collision || escaped) {
        enemy.y = 120;
        if (elapsed >= m.invincibleUntil) {
          m.hp = Math.max(0, m.hp - 1);
          m.invincibleUntil = elapsed + 1.1;
          burst(m.x, 82, 'OUCH!');
          sfx.block();
        }
      }
    }
    for (const heart of m.heartsOnField) {
      if (Math.abs(heart.x - m.x) < 12 && Math.abs(heart.y - 86) < 7) {
        heart.y = 120; m.hp = Math.min(3, m.hp + 1); m.hearts++; burst(m.x, 78, '♥ +1'); sfx.coin();
      }
    }
    m.enemies = m.enemies.filter(e => e.y < 105);
    m.bullets = m.bullets.filter(b => b.y > -8);
    m.heartsOnField = m.heartsOnField.filter(h => h.y < 105);
    m.bursts = m.bursts.filter(b => elapsed - b.at < 0.65);
    const points = elapsed / DURATION * 40 + Math.min(1, m.kills / killTarget) * 60 + Math.min(3, m.hearts) * 2;
    onProgress(points, `격파 ${m.kills}마리 · 생존 ${Math.min(DURATION, elapsed).toFixed(1)}초 · 하트 ${m.hearts}개 · HP ${m.hp}/3`);
    setView({ ...m, enemies: [...m.enemies], bullets: [...m.bullets], heartsOnField: [...m.heartsOnField], bursts: [...m.bursts] });
    if (m.hp <= 0) onFinish();
  }, [active, elapsed, enemyInterval, killTarget, onFinish, onProgress, skillLv]);

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!active || !field.current || drag.current?.pointer !== event.pointerId) return;
    const width = field.current.getBoundingClientRect().width;
    model.current.x = clamp(drag.current.x + (event.clientX - drag.current.start) / Math.max(1, width) * 100, 8, 92);
  };
  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return <div className="mg-shooter-body">
    <div className="mg-shooter-stats"><span className="mg-hp" aria-label={`체력 ${view.hp} / 3`}>{[0, 1, 2].map(i => <i key={i} className={i < view.hp ? '' : 'mg-hp-empty'}>♥</i>)}</span><span>✦ 격파 <b>{view.kills}</b></span></div>
    <div className={`mg-space-field ${elapsed < view.invincibleUntil ? 'mg-space-hit' : ''}`} ref={field}
      role="application" aria-label="좌우로 드래그하여 버그를 격파하고 하트를 모으세요" tabIndex={active ? 0 : -1}
      onPointerDown={event => { if (!active) return; event.preventDefault(); drag.current = { pointer: event.pointerId, start: event.clientX, x: model.current.x }; event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={() => { drag.current = null; setDragging(false); }}
      onKeyDown={event => { if (active && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); model.current.x = clamp(model.current.x + (event.key === 'ArrowLeft' ? -6 : 6), 8, 92); } }}>
      <div className="mg-orbit mg-orbit-one" /><div className="mg-orbit mg-orbit-two" />
      <div className="mg-space-stars" aria-hidden="true" />
      {view.bullets.map(b => <span className="mg-bullet" key={b.id} style={{ left: `${b.x}%`, top: `${b.y}%` }} />)}
      {view.enemies.map(e => <span className={`mg-enemy mg-enemy-${e.kind}`} key={e.id} style={{ left: `${e.x}%`, top: `${e.y}%` }} aria-hidden="true">{['👾', '🐛', '😈', '🦠'][e.kind]}</span>)}
      {view.heartsOnField.map(h => <span className="mg-heart-item" key={h.id} style={{ left: `${h.x}%`, top: `${h.y}%` }} aria-hidden="true">♥</span>)}
      {view.bursts.map(b => <span className="mg-space-burst" key={b.id} style={{ left: `${b.x}%`, top: `${b.y}%` }}>{b.text}</span>)}
      <div className={`mg-player ${elapsed < view.invincibleUntil ? 'mg-player-invincible' : ''} ${dragging ? 'mg-player-moving' : ''}`} style={{ left: `${view.x}%` }}>
        <span className="mg-player-aura" /><img src={`${import.meta.env.BASE_URL}assets/avatar_${char}_happy.webp`} alt={`${char} 플레이어`} draggable={false} /><span className="mg-player-flame">✦</span>
      </div>
      {!dragging && elapsed < 3 && <div className="mg-drag-tutorial">← 손가락으로 좌우 드래그 →</div>}
    </div>
    <div className="mg-bottom-hint">자동 발사 중! <span>♥ 하트로 체력 충전</span></div>
  </div>;
}

const PHRASES = [
  '오늘도 방송 켰어요', '구독 좋아요 알림설정', '치킨 먹고 싶다', '다들 어서 와요',
  '오늘 텐션 완전 최고', '잠깐 물 마시고 올게', '내 최애는 바로 너', '이거 완전 럭키잖아',
  '채팅창 왜 이렇게 빨라', '우리 내일 또 만나요', '지금부터 찐막이에요', '오히려 좋아',
];
function editDistance(a: string, b: string): number {
  const x = Array.from(a); const y = Array.from(b);
  let row = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    row = next;
  }
  return row[y.length];
}
function TalkStage({ active, elapsed, onProgress }: StageProps): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const [value, setValue] = useState('');
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; good: boolean; id: number }>({ text: '띄어쓰기도 똑같이 입력해요!', good: true, id: 0 });
  const stats = useRef({ correct: 0, completed: 0, errors: 0, startedPhrase: 0, timeouts: 0, attempts: 0 });
  const submitGuard = useRef(0);
  const phrase = PHRASES[index % PHRASES.length];
  const phraseLimit = 8;
  const remaining = Math.max(0, Math.min(phraseLimit - (elapsed - stats.current.startedPhrase), DURATION - elapsed));
  const denominator = stats.current.correct + stats.current.errors;
  const accuracy = denominator ? Math.round(stats.current.correct / denominator * 100) : 100;
  const speed = elapsed > 0 ? Math.round(stats.current.correct / elapsed * 60) : 0;
  const reportTalk = useCallback(() => {
    const s = stats.current;
    const ratio = s.correct / Math.max(1, s.correct + s.errors);
    // Roughly six short sentences / 65 characters earn full speed points.
    const points = s.correct === 0 ? 0 : 100 * Math.min(1, s.correct / 65) * (0.65 + 0.35 * ratio);
    onProgress(points, `정답 ${s.completed}문장 · 정확도 ${Math.round(ratio * 100)}% · ${Math.round(s.correct / Math.max(1, elapsed) * 60)}자/분 · 시간초과 ${s.timeouts}회`);
  }, [elapsed, onProgress]);
  useEffect(() => {
    if (active) input.current?.focus({ preventScroll: true });
    else input.current?.blur();
  }, [active]);
  useEffect(() => { if (active) reportTalk(); }, [active, reportTalk]);
  useEffect(() => {
    if (!active || elapsed - stats.current.startedPhrase < phraseLimit) return;
    const s = stats.current;
    s.timeouts++; s.errors += Array.from(phrase).length;
    s.startedPhrase = elapsed;
    setIndex(i => i + 1);
    setValue('');
    setFeedback(old => ({ text: '다음 문장으로! 천천히 다시 도전해요', good: false, id: old.id + 1 }));
    sfx.miss(); reportTalk();
  }, [active, elapsed, phrase, reportTalk]);
  const submit = () => {
    if (!active || composing.current || !input.current) return;
    const now = performance.now();
    if (now - submitGuard.current < 150) return;
    const typed = input.current.value.normalize('NFC');
    if (!typed.trim()) return;
    submitGuard.current = now;
    const s = stats.current;
    s.attempts++;
    if (typed === phrase.normalize('NFC')) {
      s.correct += Array.from(phrase).length; s.completed++; s.startedPhrase = elapsed;
      setIndex(i => i + 1); setValue('');
      setFeedback(old => ({ text: s.completed % 3 === 0 ? '채팅 천재! 콤보가 반짝반짝 ✦' : '정답! 다음 문장도 가보자 ♡', good: true, id: old.id + 1 }));
      sfx.hit(s.completed);
    } else {
      s.errors += editDistance(typed, phrase);
      setFeedback(old => ({ text: '앗! 띄어쓰기와 글자를 확인해요', good: false, id: old.id + 1 }));
      sfx.miss();
    }
    reportTalk(); input.current.focus({ preventScroll: true });
  };
  return <div className="mg-talk-body">
    <div className="mg-talk-topline"><span>♡ 채팅 미션 <b>{stats.current.completed + 1}</b></span><span>정확도 <b>{accuracy}%</b></span></div>
    <div className="mg-prompt-card">
      <span className="mg-prompt-badge">똑같이 입력해 주세요!</span>
      <p className="mg-prompt-text" lang="ko">{Array.from(phrase).map((letter, i) => <span key={`${index}-${i}`} className={!composing.current && value[i] ? (value[i] === letter ? 'mg-letter-correct' : 'mg-letter-wrong') : ''}>{letter}</span>)}</p>
      <div className="mg-phrase-time"><span style={{ width: `${remaining / phraseLimit * 100}%` }} /></div>
      <small>이 문장 남은 시간 <b>{Math.ceil(remaining)}초</b></small>
    </div>
    <form className="mg-type-form" onSubmit={event => { event.preventDefault(); submit(); }}>
      <label className="mg-sr-only" htmlFor="mg-chat-input">제시된 문장을 입력하세요</label>
      <input ref={input} id="mg-chat-input" className="mg-type-input" type="text" value={value} disabled={!active}
        placeholder="여기에 문장을 입력해요" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        enterKeyHint="send" maxLength={80} lang="ko" onChange={event => setValue(event.target.value)}
        onCompositionStart={() => { composing.current = true; }} onCompositionEnd={event => { composing.current = false; setValue(event.currentTarget.value); }}
        onKeyDown={event => { if (event.key === 'Enter' && (composing.current || event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault(); }} />
      <button className="mg-submit" type="submit" disabled={!active}>제출 <span>↵</span></button>
    </form>
    <div className={`mg-type-feedback ${feedback.good ? 'mg-feedback-good' : 'mg-feedback-bad'}`} key={feedback.id} role="status">{feedback.text}</div>
    <div className="mg-talk-metrics"><div><strong>{stats.current.completed}</strong><span>정답 문장</span></div><div><strong>{speed}</strong><span>자 / 분</span></div><div><strong>{accuracy}<small>%</small></strong><span>정확도</span></div></div>
    <div className="mg-talk-mascot" aria-hidden="true"><span>♡</span><div>톡! 톡!<br />팬들이 기다려요</div><span>✦</span></div>
  </div>;
}
