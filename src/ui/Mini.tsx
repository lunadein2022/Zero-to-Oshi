import '../mini.css';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { cue } from './cue';
import { CheerStage } from './Cheer';
import { emit } from '../core/bus';
import { loadMeta } from '../game/store';
import { RHYTHM, judgeOffset, pickNote, randomChart, rhythmScore, subdivision, type Chart } from '../game/rhythm';
import { PHRASES, PUZZLE, makePuzzle, puzzleScore } from '../game/puzzle';
import { GOODS, MATCH, adjacent, comboMul, findMove, matchScore, newBoard, nextCombo, play, type Board, type Gem, type Pos } from '../game/match3';

export type MiniResult = { score: number; grade: 'S' | 'A' | 'B' | 'C'; detail: string; maxCombo: number };
type MiniProps = {
  topic: 'talk' | 'game' | 'song';
  skillLv: number;
  char: 'luna' | 'momo' | 'mint';
  onDone: (r: MiniResult) => void;
  onCancel: () => void;
  /** 실시간 합방: 같은 문제(곡 · 판 · 문장)를 내도록 같은 수를 넣는다 */
  seed?: number;
  /** 리듬 게임에서 나올 수 있는 곡 수 (방송인 레벨로 열림). 합방은 공정하게 전부 */
  songs?: number;
  /** 실시간 합방: 상대의 지금 점수 (위 막대에 작게) */
  opp?: { name: string; score: number; combo: number; playing: boolean; done?: number };
  /** 실시간 합방: 내 점수 · 콤보가 바뀔 때 */
  onLive?: (score: number, combo: number) => void;
};
/** 같은 seed 면 같은 순서의 난수 (합방 상대와 같은 문제) */
function seeded(seed: number) {
  let x = seed >>> 0 || 1;
  return () => { x = (Math.imul(x ^ (x >>> 15), 2246822507) + 0x9e3779b9) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
}
/** 판에서 생긴 일: 옆 시청자 반응 · 가운데 큰 글씨 · 최대 콤보 기록에 쓴다 */
/** combo: 지금 콤보(끊기면 0) · text: 콤보 배지에 잠깐 띄우는 말 · quiet: 시청자 반응 없이 콤보만 알림 */
export type MiniEvent = { kind: 'nice' | 'good' | 'miss' | 'combo' | 'big' | 'clear'; combo?: number; text?: string; quiet?: boolean; silent?: boolean }; // silent: 배지 말만, 폭발 효과음 없이
type StageProps = {
  /** 문제를 만드는 난수 (합방이면 상대와 같은 순서) */
  rand: () => number;
  active: boolean;
  elapsed: number;
  skillLv: number;
  onProgress: (score: number, detail: string) => void;
  onEvent: (e: MiniEvent) => void;
};
type Phase = 'intro' | 'play' | 'finish';
const DURATION = RHYTHM.duration; // 미니게임 길이 (balance.json rhythm.duration)
const TITLES = {
  song: { icon: '♫', title: '두근두근 리듬 라이브', short: 'RHYTHM LIVE', instruction: '노트가 판정선에 닿을 때 레인을 톡! 길쭉한 노트는 꾹, 화살표 노트는 옆으로 쓱' },
  game: { icon: '✦', title: '와르르 굿즈 맞추기', short: 'GOODS MATCH', instruction: '같은 굿즈 3개를 한 줄로! 옆 칸으로 쓱 밀면 자리가 바뀌어요' },
  talk: { icon: '♡', title: '와글와글 채팅 퍼즐', short: 'CHAT PUZZLE', instruction: '흩어진 글자를 문장 순서대로 톡톡! (띄어쓰기 없음)' },
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
function resultOf(score: number, detail: string, maxCombo = 0): MiniResult {
  const n = Math.round(clamp(Number.isFinite(score) ? score : 0, 0, 100));
  return { score: n, grade: n >= 90 ? 'S' : n >= 70 ? 'A' : n >= 45 ? 'B' : 'C', detail, maxCombo };
}

// ===== 옆 시청자 반응 (게임 영역 양옆) =====
const VIEWERS: [string, string][] = [['별빛단', '#ff9ec4'], ['새벽두시', '#9fc7ff'], ['딸기우유', '#ffb3a7'], ['초코칩', '#e2b48c'], ['구름빵', '#b9d8ff'], ['민트초코', '#8fdcc0'],
  ['고양이발', '#ffc98a'], ['오늘도출첵', '#c9b3ff'], ['라면한그릇', '#ffd27a'], ['퇴근길', '#a8e0ff'], ['솜사탕', '#ffb8e6'], ['밤하늘', '#b5c0ff'], ['귤껍질', '#ffc28a'], ['햇살한줌', '#ffe08a']];
const AMBIENT: Record<MiniProps['topic'], string[]> = {
  song: ['박자감 미쳤다', '손가락이 춤춘다ㅋㅋ', '이 노래 너무 좋아', '라이브 맛집', '♪♪♪', '귀 호강 중', '리듬 천재 등장', '떼창 가능?'],
  game: ['저기 줄 보인다!', '아래쪽 봐요 아래!', '와 손 빠르다', '굿즈 다 내 거', '퍼즐 고수 인정', '두뇌 풀가동ㅋㅋ', '연쇄 가자', '눈이 바쁘다'],
  talk: ['타자왕 등극', '오타 없음 실화?', '글자 사냥꾼', '읽는 속도 뭐야', '침착하게~', '문장 완성 가즈아', '받아쓰기 만점각'],
};
const COMMON = ['ㅋㅋㅋㅋㅋ', '오오오', '가보자고', '응원해요!', '집중력 보소', '👏👏👏', '최애 화이팅', '💜💜💜', '오늘 폼 미쳤다'];
const REACT: Record<MiniEvent['kind'], string[]> = {
  nice: ['나이스!!', '완벽해', '소름', '와 미쳤다', '찢었다', '깔끔 그 자체'],
  good: ['오 좋아', '굿굿', '그렇지!', '좋다 좋아'],
  miss: ['아깝다ㅠ', '괜찮아 괜찮아', '다음 거!', '앗…', '힘내요!!', 'ㅠㅠ 아까비'],
  combo: ['콤보 미쳤다', '멈추지 마!!', '불타오른다🔥', '이게 되네', '레전드 각', '손 안 보임ㅋㅋ'],
  big: ['와르르ㅋㅋㅋ', '대박 연쇄', '화면 터진다', '클립 각!!', '이거 실화냐', '🎉🎉🎉'],
  clear: ['완성!!', '천재다', '박수 쳐 드려요👏', '술술 풀리네'],
};
type Crowd = { id: number; side: 0 | 1; who: string; color: string; text: string; hot?: boolean };
const pickOf = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Changing the topic/character starts a clean session. No parent game state is modified. */
export function MiniGame(props: MiniProps): JSX.Element {
  return <MiniSession key={`${props.topic}-${props.char}-${props.skillLv}`} {...props} />;
}

// 리듬 게임은 곡 길이만큼. 곡 파일을 받는 데 걸리는 시간을 감안해 여유를 두고, 곡이 끝나면 스스로 끝낸다
const SONG_SLACK = 3;
function MiniSession(props: MiniProps): JSX.Element {
  const rand = useMemo(() => (props.seed !== undefined ? seeded(props.seed) : Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
  const chart = useMemo(() => (props.topic === 'song' ? randomChart(rand(), props.songs) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const cheerMode = useMemo(() => (loadMeta().settings.rhythmMode ?? 'cheer') === 'cheer', []); // 노래 미니게임: 응원 커맨드(기본) · 노트 리듬
  const plain = props.topic === 'game' ? MATCH.duration : DURATION; // 굿즈 맞추기는 조금 더 길게
  const total = chart ? chart.song.duration + SONG_SLACK : plain; // 세션 타이머 상한
  const shownTotal = chart ? Math.ceil(chart.song.duration) : plain; // 화면에 보이는 길이
  useEffect(() => { if (chart?.song.file) emit('song:preload', { file: chart.song.file }); }, [chart]);
  // 큰 글씨 글꼴을 미리 받아 둔다 (처음 터질 때 밋밋한 글꼴로 나오지 않게)
  useEffect(() => { document.fonts?.load('60px "Bagel Fat One"', '팡좋술완').catch(() => {}); }, []);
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
  const maxCombo = useRef(0);
  const [crowd, setCrowd] = useState<Crowd[]>([]);
  const [combo, setCombo] = useState(0); // 위 막대의 콤보 배지 (판을 가리지 않는다)
  const [word, setWord] = useState<{ id: number; text: string } | null>(null);
  const wordTimer = useRef(0);
  const serial = useRef(0);
  const lastSay = useRef(0);
  const say = useCallback((text: string, hot = false) => {
    const [who, color] = pickOf(VIEWERS);
    const side = (serial.current % 2) as 0 | 1;
    setCrowd(c => [...c.slice(-9), { id: ++serial.current, side, who, color, text, hot }]);
  }, []);

  const report = useCallback((points: number, detail: string) => {
    if (finished.current || cancelled.current) return;
    latest.current = resultOf(points, detail, maxCombo.current);
    setScore(current => current === latest.current.score ? current : latest.current.score);
  }, []);
  /** 판에서 생긴 일 → 최대 콤보 · 옆 시청자 반응 · 가운데 큰 글씨(text 가 있을 때) */
  const onEvent = useCallback((e: MiniEvent) => {
    if (finished.current || cancelled.current) return;
    if (e.combo !== undefined) setCombo(e.combo);
    if (e.combo) { maxCombo.current = Math.max(maxCombo.current, e.combo); latest.current = { ...latest.current, maxCombo: maxCombo.current }; }
    if (e.quiet) return;
    if (e.text) {
      // 콤보 배지 안에서만 잠깐 반짝 (판 가운데를 가리지 않는다)
      const id = ++serial.current;
      setWord({ id, text: e.text });
      window.clearTimeout(wordTimer.current);
      wordTimer.current = window.setTimeout(() => setWord(w => (w?.id === id ? null : w)), 1100);
      if (!e.silent) cue('burst', e.combo ?? 2);
    }
    const now = performance.now();
    const loud = e.kind === 'big' || e.kind === 'combo' || e.kind === 'clear';
    if (loud || now - lastSay.current > 650) {
      lastSay.current = now;
      say(e.kind === 'combo' && e.combo && Math.random() < 0.4 ? `${e.combo}콤보 가즈아!!` : pickOf(REACT[e.kind]), loud);
      if (e.kind === 'big') say(pickOf(REACT.big), true);
    }
  }, [say]);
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
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => { if (performance.now() - lastSay.current > 900) say(pickOf(Math.random() < 0.6 ? AMBIENT[props.topic] : COMMON)); }, 1100);
    return () => clearInterval(id);
  }, [active, say, props.topic]);
  const left = Math.max(0, shownTotal - elapsed);
  const stageProps = { rand, active, elapsed, skillLv: props.skillLv, onProgress: report, onEvent };
  // 합방: 내 점수 · 콤보를 알린다
  useEffect(() => { callbacks.current.onLive?.(score, combo); }, [score, combo]);
  return (
    <section className={`mg-root mg-${props.topic}`} aria-label={meta.title} data-sfx="off" /* 레인 · 글자는 각자 판정 소리를 낸다 */>
      <div className="mg-sparkles" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ '--mg-i': i, left: `${(i * 31 + 7) % 100}%`, top: `${(i * 23 + 9) % 100}%` } as CSSProperties}>{i % 3 === 0 ? '♡' : '✦'}</span>)}
      </div>
      <header className="mg-hud">
        <div className="mg-scorebox"><small>SCORE</small><strong>{score.toString().padStart(3, '0')}</strong></div>
        <div className={'mg-combo-pill' + (combo >= 2 ? ' on' : '') + (word ? ' hot' : '')} aria-live="polite" aria-label={`${combo} 콤보`}>
          <b key={`n${combo}`}>{combo}</b>
          {word ? <em key={`w${word.id}`}>{word.text}</em> : <small key="c">COMBO</small>}
        </div>
        {props.opp && <div className={'mg-opp' + (props.opp.score > score ? ' ahead' : '')} aria-label={`상대 ${props.opp.name} ${props.opp.score}점`}>
          <small>VS {props.opp.name}</small><b>{props.opp.done ?? props.opp.score}</b>{props.opp.done !== undefined ? <i>끝</i> : props.opp.combo >= 2 ? <i>{props.opp.combo}콤보</i> : null}
        </div>}
        <div className={`mg-clock ${left <= 5 ? 'mg-clock-urgent' : ''}`}><small>TIME</small><strong>{Math.ceil(left)}<span>s</span></strong></div>
        <button type="button" className="mg-close" onClick={cancel} aria-label="미니게임 닫기">×</button>
      </header>
      <div className="mg-time-track" aria-label="전체 남은 시간"><span style={{ width: `${(left / shownTotal) * 100}%` }} /></div>
      <div className="mg-game-label"><span>{meta.icon}</span> {meta.short} <span>{meta.icon}</span></div>
      <div className="mg-stage-row">
        <CrowdSide list={crowd} side={0} />
        <div className="mg-stage-main">
          {props.topic === 'song' && chart && (cheerMode
            ? <CheerStage active={active} rand={rand} onProgress={report} onEvent={onEvent} chart={chart} onFinish={finish} />
            : <SongStage active={active} onProgress={report} onEvent={onEvent} chart={chart} onFinish={finish} />)}
          {props.topic === 'game' && <MatchStage {...stageProps} />}
          {props.topic === 'talk' && <TalkStage {...stageProps} />}
        </div>
        <CrowdSide list={crowd} side={1} />
      </div>
      {phase === 'intro' && chart && <div className="mg-overlay mg-songcard" role="status">
        {/* 곡 시작 제목 카드: 레이저 빛줄기가 쏟아지고 가운데 띠에 곡 제목 */}
        <div className="mg-lasers" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ['--i' as string]: i } as CSSProperties} />)}</div>
        <div className="mg-songcard-band">
          <small>♫ {cheerMode ? 'CHEER COMMAND · 응원 커맨드' : `RHYTHM LIVE · ${chart.name} 채보`}</small>
          <h2>{chart.song.title}</h2>
          <p>{chart.song.bpm} BPM · {shownTotal}초{cheerMode ? '' : ` · ${chart.notes.length}노트${chart.notes.some((n) => n.flick) ? ' · ◀▶ 플릭' : ''}${chart.notes.some((n) => n.hold) ? ' · 롱노트' : ''}`}</p>
        </div>
        {cheerMode ? <>
          <p className="mg-songcard-how">뜬 화살표를 순서대로 톡톡 (시간 안에만 치면 돼요) → 마디 끝 박에 ♥ 마무리!</p>
          <p className="mg-songcard-how small">틀려도 처음부터 다시 안 해요 · 콤보 {5}부터 피버 · 커서가 ♥ 에 닿을 때가 마디 끝 박</p>
        </> : <>
          <p className="mg-songcard-how">판정선에 닿을 때 톡! · 길쭉한 노트는 꾹 · 화살표 노트는 누르고 옆으로 쓱</p>
          <p className="mg-songcard-how small">흐르는 가로선 = 한 박 · 굵은 선 = 마디 · 가운데 흰 줄 노트 = 정박 (판정선이 박마다 두근)</p>
        </>}
        {loadMeta().settings.rhythmSync === undefined && <small className="mg-sync-hint">소리와 노트가 어긋나 들리면 설정 → 🎧 리듬 싱크 → 자동으로 맞추기</small>}
        <strong className="mg-count" key={countdown}>{countdown}</strong>
      </div>}
      {phase === 'intro' && !chart && <div className="mg-overlay mg-intro" role="status">
        <div className="mg-intro-emblem">{meta.icon}</div>
        <div className="mg-intro-kicker">{plain}초의 반짝이는 도전!</div>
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

function CrowdSide({ list, side }: { list: Crowd[]; side: 0 | 1 }): JSX.Element {
  return <aside className={`mg-crowd mg-crowd-${side ? 'r' : 'l'}`} aria-hidden="true">
    {list.filter(c => c.side === side).slice(-5).map(c => <p key={c.id} className={c.hot ? 'hot' : ''}><b style={{ color: c.color }}>{c.who}</b>{c.text}</p>)}
  </aside>;
}

// ===================== 리듬: 네온 트랙 · 롱노트 · 플릭 · 타격 연출 =====================
type NState = 'pending' | 'holding' | 'flicking' | 'perfect' | 'great' | 'good' | 'miss';
type Note = { id: number; lane: number; at: number; drum: number; hold: number; flick: number; chord: boolean; state: NState; tail: 'none' | 'pending' | 'ok' | 'miss'; booked?: boolean; tailBooked?: boolean };
/** 타격음을 곡의 박에 미리 예약하는 거리(초): 노트가 이만큼 남았을 때 예약한다 (폰의 소리 출력 지연보다 넉넉히) */
const BOOK_AHEAD = 0.6;
/** 마지막으로 레인을 만진 지 이 안이면 '치는 중' → 다가오는 노트 타격음을 예약한다 (손 놓고 있으면 예약하지 않는다).
 *  예약은 콤보 중에만: 놓치면 아직 안 울린 예약을 끄고, 다시 맞힐 때까지는 누를 때 낸다 → 놓친 노트에서 소리가 나는 건 연속 중 첫 하나뿐 */
const ENGAGED_MS = 2500;
/** 레인마다 기본 드럼 (채보에 드럼 종류가 없을 때 · 빈 곳을 쳤을 때): 바깥은 킥, 안쪽은 스네어 */
const LANE_DRUM = [0, 1, 1, 0];
const DRUM_VEL = { perfect: 1, great: 0.8, good: 0.6 } as const;
type Hit = 'perfect' | 'great' | 'good';
type HitFx = { id: number; lane: number; kind: Hit | 'tail'; at: number; dir: number };
type Judge = { id: number; text: 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS'; side?: 'EARLY' | 'LATE'; ms?: number };
type Clear = 'ALL PERFECT' | 'FULL COMBO' | 'LIVE CLEAR';
const HOLD_RELEASE_GRACE = 0.12; // 롱노트 끝나기 이만큼 전에 떼면 괜찮다
const FLICK_WAIT = 0.35; // 플릭 노트를 누르고 이 안에 옆으로 그어야 한다 (안 그으면 GOOD)
const SPARKS = Array.from({ length: 12 }, (_, i) => ({ dx: Math.round(Math.cos((i / 12) * Math.PI * 2) * (40 + (i % 3) * 22)), dy: -Math.round(30 + ((i * 37) % 70)) }));
/** 랭크: 점수(0~100)가 이 선을 넘으면. 게임 등급(S 90 · A 70 · B 45)과 같은 선 + SS · C */
const RANKS: [string, number][] = [['SS', 97], ['S', 90], ['A', 70], ['B', 45], ['C', 25]];
const rankOf = (score: number) => RANKS.find(([, v]) => score >= v)?.[0] ?? 'D';
/** 랭크 막대 위 위치(%): 랭크 사이를 같은 간격으로 (점수 선은 뒤로 갈수록 촘촘해서 그대로 두면 S · SS 가 붙는다) */
const RANK_AT = [[0, 0], [25, 19], [45, 38], [70, 57], [90, 76], [97, 95], [100, 100]];
const barAt = (score: number) => { const i = Math.max(1, RANK_AT.findIndex(([v]) => v >= score)); const [v0, p0] = RANK_AT[i - 1], [v1, p1] = RANK_AT[i]; return p0 + ((Math.min(100, score) - v0) / (v1 - v0 || 1)) * (p1 - p0); };
/** 노트가 판정선까지 오는 시간(초): 설정의 노트 속도 */
const TRAVEL = { slow: 2.0, normal: RHYTHM.travel, fast: 1.25 } as const;
const LINE = 93; // 트랙 위 판정선 위치(%)
// 위 막대(남은 시간)가 1초에 30번 바뀌어도 리듬 판은 다시 그리지 않는다: 판은 자기 프레임마다 직접 그린다
const SongStage = memo(SongStageView);
function SongStageView({ active, onProgress, onEvent, chart, onFinish }: Pick<StageProps, 'active' | 'onProgress' | 'onEvent'> & { chart: Chart; onFinish: () => void }): JSX.Element {
  const SONG_END = chart.song.duration;
  const beats = useMemo(() => chart.song.beats ?? [], [chart]);
  const notes = useMemo<(Note & { sub: number })[]>(() => chart.notes.map((n, id, all) => ({
    id, lane: n.lane, at: n.at, drum: n.drum ?? LANE_DRUM[n.lane], hold: n.hold ?? 0, flick: n.flick ?? 0, state: 'pending', tail: n.hold ? 'pending' : 'none',
    chord: all.some((m) => m !== n && Math.abs(m.at - n.at) < 0.001), sub: subdivision(n.at, chart.song.beats),
  })), [chart]);
  const total = useMemo(() => notes.length + notes.filter((n) => n.hold).length, [notes]); // 롱노트는 머리 + 꼬리
  const stats = useRef({ perfect: 0, great: 0, good: 0, miss: 0, combo: 0, best: 0 });
  const [combo, setCombo] = useState(0);
  const [judgeShown, setJudgeShown] = useState<Judge | null>(null);
  const [fx, setFx] = useState<HitFx[]>([]);
  const [clear, setClear] = useState<Clear | null>(null);
  const [holdLanes, setHoldLanes] = useState<boolean[]>([false, false, false, false]);
  const holding = useRef<(Note | null)[]>([null, null, null, null]);
  /** 플릭 노트를 누르고 아직 긋지 않은 손가락: 누른 곳(x) · 시각 · 누른 순간의 판정 */
  const flicking = useRef<({ n: Note; x: number; t: number; kind: Hit; dt: number } | null)[]>([null, null, null, null]);
  const flashAt = useRef<number[]>([-9, -9, -9, -9]);
  const serial = useRef(0);
  const activeRef = useRef(active);
  activeRef.current = active;
  // 설정: 소리 지연 보정(리듬 싱크) · 타격음(반짝/드럼) · 노트 속도
  const lastTouch = useRef(-1e9);
  const { sync, vis, onBeat, kit, travel } = useMemo(() => { const st = loadMeta().settings; return { sync: (st.rhythmSync ?? 0) / 1000, vis: (st.rhythmVisual ?? 0) / 1000, onBeat: (st.rhythmHitTiming ?? 'tap') === 'beat', kit: st.rhythmSound ?? 'toon', travel: TRAVEL[st.rhythmSpeed ?? 'normal'] }; }, []);
  // ===== 곡 시계 =====
  // 첫 박이 스피커에서 실제로 들리는 시각(오디오 시계)을 기준으로 잰다. 오디오 시계 값은 덩어리로 갱신돼 조금씩 흔들리므로
  // 매 프레임 부드럽게 따라가게 하고(40ms 넘게 어긋나면 바로 맞춘다), 노트 위치와 판정이 '같은 시계'를 쓴다
  const songStart = useRef<number | null>(null);
  const heard = useRef<(() => number) | null>(null);
  const startEst = useRef<number | null>(null);
  const syncClock = () => {
    if (songStart.current === null) return;
    const h = heard.current ? heard.current() : songStart.current;
    if (startEst.current === null || Math.abs(h - startEst.current) > 40) startEst.current = h;
    else startEst.current += (h - startEst.current) * 0.08;
  };
  /** 브라우저가 알려 준 '스피커에서 들리는' 곡 시각(초) */
  const rawNow = (at = performance.now()) => (startEst.current === null ? -1 : Math.min(SONG_END + 1, (at - startEst.current) / 1000));
  /** 화면 시계(초): 노트 · 연출은 이 시계로 그린다. 화면 싱크만큼 옮겨, 실제로 귀에 들리는 박에 노트가 판정선에 닿게 한다 */
  const songNow = (at = performance.now()) => { const t = rawNow(at); return t < 0 ? -1 : t - vis; };
  /** 판정 시계(초): 누른 시각에서 리듬 싱크(소리를 듣고 누르기까지 늦는 만큼)를 뺀다 */
  const judgeNow = (at = performance.now()) => { const t = rawNow(at); return t < 0 ? -1 : t - sync; };
  useEffect(() => {
    if (!active) return;
    emit('song:play', { songId: chart.song.id, file: chart.song.file, seconds: SONG_END + 0.5, onStart: (t, h) => { songStart.current = t; heard.current = h ?? null; startEst.current = null; syncClock(); } });
    return () => emit('song:stop', {});
  }, [active, chart]); // eslint-disable-line react-hooks/exhaustive-deps
  // 판정선 위 레인 가운데 화면 좌표 (기울어진 트랙이라 실제 위치를 재서 효과를 그 자리에 띄운다) · 트랙 높이(px)
  const hwy = useRef<HTMLDivElement>(null);
  const anchors = useRef<(HTMLSpanElement | null)[]>([]);
  const [pos, setPos] = useState<{ x: number[]; y: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const h = hwy.current?.getBoundingClientRect();
      const rs = anchors.current.map((a) => a?.getBoundingClientRect());
      if (!h || rs.some((r) => !r)) return;
      const x = rs.map((r) => r!.left + r!.width / 2 - h.left);
      setPos({ x, y: rs[0]!.top + rs[0]!.height / 2 - h.top, w: Math.abs(x[1] - x[0]) });
    };
    measure();
    window.addEventListener('resize', measure);
    const id = window.setTimeout(measure, 300);
    return () => { window.removeEventListener('resize', measure); clearTimeout(id); };
  }, []);
  const reportSong = useCallback(() => {
    const s = stats.current;
    onProgress(rhythmScore(s.perfect, s.great, s.good, total, s.best), `${chart.song.title} · ${chart.name} 채보 · PERFECT ${s.perfect} · GREAT ${s.great} · GOOD ${s.good} · MISS ${s.miss} · 최대 ${s.best}콤보`);
  }, [chart, total, onProgress]);
  const burst = (lane: number, kind: HitFx['kind'], now: number, dir = 0) => setFx((old) => [...old.filter((f) => now - f.at < 0.6), { id: ++serial.current, lane, kind, at: now, dir }].slice(-10));
  /** 타격음: 박에 미리 예약해 둔 노트(booked)면 이미 울리니 내지 않고, 아니면 누른 순간 바로 울린다 */
  const hitSound = useCallback((se: 'tap' | 'flick' | 'tail', kind: Hit, drumKind: number, milestone: boolean, booked = false) => {
    if (booked) { if (se === 'flick') cue('swipe'); if (milestone) cue(kit === 'drum' ? 'drum' : 'smack', kit === 'drum' ? '3:1' : undefined); return; }
    if (kit === 'drum') { cue('drum', `${milestone ? 3 : se === 'tail' ? 2 : drumKind}:${DRUM_VEL[kind]}`); return; }
    const c = kit === 'toon' ? 'toon' : 'rHit';
    cue(c, `${se}:${DRUM_VEL[kind]}`);
    if (milestone) cue(c, 'star:1');
  }, [kit]);
  const addHit = useCallback((kind: Hit, lane: number, now: number, dt: number, drumKind: number, se: 'tap' | 'flick' | 'tail' = 'tap', dir = 0, booked = false) => {
    const s = stats.current;
    s[kind]++; s.combo++; s.best = Math.max(s.best, s.combo); setCombo(s.combo);
    const milestone = s.combo % 10 === 0;
    hitSound(se, kind, drumKind, milestone, booked);
    if (milestone) onEvent({ kind: 'combo', combo: s.combo, text: s.combo >= 30 ? '미쳤다!!!' : s.combo >= 20 ? '두근두근!!!' : '좋아좋아!!!', silent: true });
    else onEvent({ kind: kind === 'perfect' ? 'nice' : 'good', combo: s.combo });
    const off = kind !== 'perfect' && dt !== 0;
    setJudgeShown({ id: ++serial.current, text: kind.toUpperCase() as Judge['text'], side: off ? (dt > 0 ? 'EARLY' : 'LATE') : undefined, ms: off ? Math.round(Math.abs(dt) * 1000) : undefined });
    burst(lane, se === 'tail' ? 'tail' : kind, now, dir);
    reportSong();
  }, [onEvent, reportSong, hitSound]);
  const addMiss = useCallback((n = 1) => {
    const s = stats.current;
    s.miss += n;
    if (onBeat) { // 다가오는 노트에 걸어 둔 타격음을 끈다 (다시 맞히면 그때부터 다시 건다)
      // 실제로 끈 것만 다시 걸 수 있게 (이미 스피커로 나가기 시작한 소리는 못 끈다 → 그 노트는 쳐도 또 내지 않는다)
      emit('sound:cancelHits', { done: (ats) => {
        const off = (t: number) => ats.some((a) => Math.abs(a - t) < 0.0005);
        for (const m of notes) {
          if (m.state === 'pending' && m.booked && off(m.at)) m.booked = undefined;
          if (m.tailBooked && off(m.at + m.hold)) m.tailBooked = undefined;
        }
      } });
    }
    onEvent({ kind: 'miss', combo: 0, quiet: s.combo < 10 });
    s.combo = 0; setCombo(0);
    cue('rMiss');
    setJudgeShown({ id: ++serial.current, text: 'MISS' });
    reportSong();
  }, [onEvent, reportSong, onBeat, notes]); // eslint-disable-line react-hooks/exhaustive-deps
  const setHold = (lane: number, n: Note | null) => { holding.current[lane] = n; setHoldLanes(holding.current.map((x) => !!x)); };
  /** 플릭 마무리: 맞는 쪽으로 그으면 누른 순간의 판정 그대로, 반대로 긋거나 안 그으면 GOOD */
  const endFlick = useCallback((lane: number, swiped: number) => {
    const f = flicking.current[lane];
    if (!f) return;
    flicking.current[lane] = null;
    const ok = swiped !== 0 && Math.sign(swiped) === f.n.flick;
    const kind: Hit = ok ? f.kind : 'good';
    f.n.state = kind;
    addHit(kind, lane, songNow(), f.dt, f.n.drum, ok ? 'flick' : 'tap', ok ? f.n.flick : 0, !!f.n.booked);
  }, [addHit]); // eslint-disable-line react-hooks/exhaustive-deps
  /** at: 누른 순간(이벤트 시각). 화면 그리기로 손이 늦게 처리돼도 실제 누른 시각으로 판정한다. x: 누른 곳(플릭용, 키보드는 없음) */
  const tapLane = useCallback((lane: number, at?: number, x?: number) => {
    if (!activeRef.current) return;
    const p = performance.now();
    lastTouch.current = p;
    const now = judgeNow(at && at > 0 && Math.abs(p - at) < 500 ? at : p);
    const vis = songNow(p); // 연출은 지금 화면 시각에
    if (now < 0 || vis < 0) return;
    flashAt.current[lane] = vis;
    const n = pickNote(notes.filter((q) => q.lane === lane && q.state === 'pending'), now);
    if (!n) { if (kit === 'drum') cue('drum', `${LANE_DRUM[lane]}:0.35`); else cue(kit === 'toon' ? 'toon' : 'rHit', 'empty:1'); return; } // 빈 곳을 쳐도 작게
    const kind = (judgeOffset(n.at - now) ?? 'good') as Hit;
    if (n.flick && x !== undefined) { n.state = 'flicking'; flicking.current[lane] = { n, x, t: p, kind, dt: n.at - now }; return; } // 긋기를 기다린다
    n.state = kind;
    if (n.hold) { n.state = 'holding'; setHold(lane, n); }
    addHit(kind, lane, vis, n.at - now, n.drum, n.flick ? 'flick' : 'tap', n.flick, !!n.booked);
  }, [addHit, notes, kit]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 누른 채로 움직였을 때: 플릭 노트면 옆으로 충분히 그었나 */
  const moveLane = useCallback((lane: number, x: number) => {
    const f = flicking.current[lane];
    if (!f) return;
    const need = Math.max(18, (pos?.w ?? 80) * 0.3);
    if (Math.abs(x - f.x) >= need) endFlick(lane, x - f.x);
  }, [endFlick, pos]);
  /** 손을 뗐을 때: 롱노트를 너무 일찍 놓으면 꼬리는 MISS, 플릭을 안 긋고 떼면 GOOD */
  const releaseLane = useCallback((lane: number, at?: number) => {
    if (flicking.current[lane]) endFlick(lane, 0);
    const n = holding.current[lane];
    if (!n) return;
    setHold(lane, null);
    const p = performance.now();
    const now = judgeNow(at && at > 0 && Math.abs(p - at) < 500 ? at : p);
    if (now < n.at + n.hold - HOLD_RELEASE_GRACE) { n.tail = 'miss'; n.state = 'miss'; addMiss(); }
  }, [addMiss, endFlick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 매 프레임: 시계를 맞추고, 지나간 노트 · 끝난 롱노트 · 긋지 않은 플릭을 처리한 뒤 다시 그린다 =====
  const [, setFrame] = useState(0);
  const logic = useRef({ addHit, addMiss, endFlick, onFinish });
  logic.current = { addHit, addMiss, endFlick, onFinish };
  const clearRef = useRef(false);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const step = () => {
      syncClock();
      const t = songNow();
      const tj = judgeNow(); // 놓침은 판정 시계로 (싱크만큼 늦게 눌러도 판정 안이면 놓친 게 아니다)
      const L = logic.current;
      if (t >= 0 && tj >= 0) {
        for (const n of notes) {
          if (n.at - Math.min(t, tj) > 0.5) break; // 노트는 시간 순서
          if (n.state === 'pending' && tj - n.at > RHYTHM.good) { n.state = 'miss'; if (n.hold) n.tail = 'miss'; L.addMiss(n.hold ? 2 : 1); }
          else if (n.state === 'holding' && t >= n.at + n.hold) {
            n.state = 'perfect'; n.tail = 'ok'; setHold(n.lane, null);
            L.addHit('perfect', n.lane, t, 0, 2, 'tail', 0, !!n.tailBooked);
          }
        }
        // 타격음 예약: 치는 중이면 곧 올 노트(와 누르고 있는 롱노트 끝)의 타격음을 곡의 그 박에 미리 걸어 둔다
        const raw = rawNow();
        if (onBeat && raw >= 0) {
          const engaged = stats.current.combo > 0 && (performance.now() - lastTouch.current < ENGAGED_MS || holding.current.some(Boolean));
          let lastAt = -1;
          for (const n of notes) {
            if (n.at - raw > BOOK_AHEAD) break;
            if (n.state === 'holding' && !n.tailBooked && n.at + n.hold - raw <= BOOK_AHEAD) {
              n.tailBooked = true;
              emit('sound:hitAt', { kit, type: 'tail', at: n.at + n.hold, drum: 2, done: (ok) => { n.tailBooked = ok; } });
            }
            if (n.booked !== undefined || n.state !== 'pending' || n.at < raw) continue;
            if (!engaged) continue;
            if (Math.abs(n.at - lastAt) < 0.001) { n.booked = true; continue; } // 동시 노트는 한 번만
            lastAt = n.at; n.booked = true;
            emit('sound:hitAt', { kit, type: 'tap', at: n.at, drum: n.drum, done: (ok) => { n.booked = ok; } });
          }
        }
        for (let l = 0; l < 4; l++) { const f = flicking.current[l]; if (f && performance.now() - f.t > FLICK_WAIT * 1000) L.endFlick(l, 0); }
      }
      // 곡이 끝나면: 가운데 LIVE CLEAR / FULL COMBO / ALL PERFECT 를 잠깐 띄우고 끝낸다
      if (t >= SONG_END + 0.4 && !clearRef.current) {
        clearRef.current = true;
        const st = stats.current;
        const c: Clear = st.miss === 0 && st.great === 0 && st.good === 0 && st.perfect > 0 ? 'ALL PERFECT' : st.miss === 0 && st.perfect + st.great + st.good > 0 ? 'FULL COMBO' : 'LIVE CLEAR';
        setClear(c);
        if (c !== 'LIVE CLEAR') cue('slam');
        window.setTimeout(() => logic.current.onFinish(), 1700);
      }
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, notes, SONG_END]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => ['a', 's', 'd', 'f'].indexOf(e.key.toLowerCase());
    const down = (e: KeyboardEvent) => { const l = key(e); if (l !== -1 && !e.repeat && !e.ctrlKey && !e.metaKey) { e.preventDefault(); tapLane(l, e.timeStamp); } };
    const up = (e: KeyboardEvent) => { const l = key(e); if (l !== -1) releaseLane(l, e.timeStamp); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [active, tapLane, releaseLane]);
  // 랭크 · 라이브 점수 (0 ~ 1,000,000). 숫자는 매 프레임 목표값으로 빠르게 따라 올라간다
  const st = stats.current;
  const score100 = rhythmScore(st.perfect, st.great, st.good, total, st.best);
  const shown = useRef(0);
  shown.current += (score100 * 10000 - shown.current) * 0.22;
  if (Math.abs(score100 * 10000 - shown.current) < 1) shown.current = score100 * 10000;
  // 랭크는 '지금까지 친 노트' 기준 (예전엔 곡 전체 대비 쌓인 점수라, 다 PERFECT 로 쳐도 곡 초반엔 D 로 보였다)
  const judged = st.perfect + st.great + st.good + st.miss;
  const pace = judged ? rhythmScore(st.perfect, st.great, st.good, judged, Math.min(st.best, judged)) : 0;
  const rank = judged ? rankOf(pace) : '—';
  // 원근 트랙: 레인을 바닥에 눕혀 멀리서 다가오게 한다. 화면에 들어온 노트 · 박자선만 그린다
  const t = songNow();
  const yOf = (time: number) => LINE - ((time - t) / travel) * LINE;
  const live = t >= 0 ? notes.filter((n) => (n.state === 'pending' && n.at - t < travel && t + vis - sync - n.at < RHYTHM.good + 0.02) || n.state === 'holding') : [];
  let beatNo = -1;
  const beatLines: { i: number; b: number }[] = [];
  if (t >= -travel) for (let i = 0; i < beats.length; i++) { const b = beats[i]; if (b <= t) beatNo = i; if (b < t - 0.05) continue; if (b - t > travel) break; beatLines.push({ i, b }); }
  const now = t;
  return <div className="mg-song-body">
    <div className="mg-song-title">♫ {chart.song.title} <small>{chart.name} 채보 · {chart.song.bpm} BPM · {notes.length}노트</small></div>
    <div className="mg-rank" aria-label={`랭크 ${rank} · 점수 ${Math.round(shown.current)}`}>
      <div className={`mg-rank-badge mg-rank-${rank.toLowerCase()}`}><small>RANK</small><b key={rank}>{rank}</b></div>
      <div className="mg-rank-main">
        <div className="mg-rank-bar">
          <span style={{ width: `${barAt(pace)}%` }} />
          {RANKS.map(([r, v]) => <i key={r} style={{ left: `${barAt(v)}%` }} className={judged && pace >= v ? 'on' : ''}><em>{r}</em></i>)}
        </div>
        <strong>{Math.round(shown.current).toString().padStart(7, '0')}</strong><small>LIVE SCORE</small>
      </div>
    </div>
    <div className="mg-highway" ref={hwy}>
      <div className="mg-track" aria-hidden="true">
        {[0, 1, 2, 3].map(lane => <div key={lane} className={`mg-lane mg-lane-${lane}${now - flashAt.current[lane] < 0.12 ? ' mg-lane-flash' : ''}${holdLanes[lane] ? ' mg-lane-hold' : ''}`} />)}
        {beatLines.map(({ i, b }) => <span key={'b' + i} className={'mg-beatline' + (i % 4 === 0 ? ' bar' : '')} style={{ top: `${yOf(b)}%` }} />)}
        <div className="mg-judgement-line" style={{ top: `${LINE}%` }} />
        {beatNo >= 0 && <div key={'p' + beatNo} className={'mg-beatpulse' + (beatNo % 4 === 0 ? ' bar' : '')} style={{ top: `${LINE}%` }} />}
        <div className="mg-judgement-line mg-jl2" style={{ top: `${LINE + 2.4}%` }} />
        {[0, 1, 2, 3].map(lane => <span key={lane} className="mg-anchor" ref={(el) => { anchors.current[lane] = el; }} style={{ left: `${lane * 25 + 12.5}%`, top: `${LINE}%` }} />)}
        {live.map(n => {
          const head = n.state === 'holding' ? t : n.at;
          const top = Math.max(0, yOf(n.at + n.hold));
          return <span key={n.id}>
            {n.hold > 0 && yOf(head) > 0 && <span className={'mg-ribbon' + (n.state === 'holding' ? ' on' : '')} style={{ left: `${n.lane * 25 + 12.5}%`, top: `${top}%`, height: `${Math.max(0, Math.min(LINE, yOf(head)) - top)}%` }} />}
            {n.state !== 'holding' && <span className={`mg-note mg-note-${n.lane}${n.chord ? ' mg-note-chord' : ''}${n.hold ? ' mg-note-hold' : ''}${n.flick ? ' mg-note-flick' : ''}${n.sub ? ` mg-sub${n.sub}` : ''}`} style={{ left: `${n.lane * 25 + 12.5}%`, top: `${yOf(n.at)}%` }}>
              {n.flick !== 0 && <i className={`mg-arrow ${n.flick < 0 ? 'l' : 'r'}`} />}
            </span>}
          </span>;
        })}
      </div>
      {/* 타격 연출: 판정선 위 실제 화면 위치에 빛기둥 · 입자 · 파동 (기울어지지 않게 평면에) */}
      {pos && <div className="mg-fx" aria-hidden="true">
        {fx.filter(f => t - f.at < 0.6).map(f => (
          <span key={f.id} className={`mg-hit mg-hit-${f.kind}${f.dir ? ' mg-hit-flick' : ''}`} style={{ left: pos.x[f.lane], top: pos.y, ['--lw' as string]: `${pos.w}px`, ['--dir' as string]: f.dir || 1 } as CSSProperties}>
            <i className="mg-beam" />{(f.kind === 'perfect' || f.kind === 'tail') && <i className="mg-beam mg-beam2" />}
            <i className="mg-ring" />
            {f.dir !== 0 && <i className="mg-streak" />}
            {SPARKS.slice(0, f.kind === 'good' ? 5 : f.kind === 'great' ? 8 : 12).map((sp, i) => <i key={i} className="mg-spark" style={{ ['--dx' as string]: `${sp.dx + f.dir * 50}px`, ['--dy' as string]: `${sp.dy}px`, animationDelay: `${(i % 3) * 18}ms` } as CSSProperties} />)}
          </span>
        ))}
        {[0, 1, 2, 3].map(l => holdLanes[l] && <span key={'h' + l} className="mg-holdfx" style={{ left: pos.x[l], top: pos.y, ['--lw' as string]: `${pos.w}px` } as CSSProperties}><i /><i /><i /></span>)}
        {judgeShown && <div key={judgeShown.id} className={`mg-judge mg-judge-${judgeShown.text.toLowerCase()}`} style={{ top: pos.y - Math.max(70, pos.w * 0.9) }}>
          {judgeShown.side && <small>{judgeShown.side === 'EARLY' ? 'FAST' : 'SLOW'} {judgeShown.ms}ms</small>}<b>{judgeShown.text}</b>
        </div>}
      </div>}
      {combo >= 2 && !clear && <div className="mg-sidecombo" aria-label={`${combo} 콤보`}><small>COMBO</small><b key={combo}>{combo}</b></div>}
      {clear && <div className={`mg-clear mg-clear-${clear === 'LIVE CLEAR' ? 'live' : clear === 'FULL COMBO' ? 'fc' : 'ap'}`} role="status"><i aria-hidden="true" /><b>{clear}</b><small>RANK {rank}</small></div>}
      <div className="mg-tapzones">
        {[0, 1, 2, 3].map(lane => <button type="button" key={lane} className={`mg-tap mg-lane-${lane}`} aria-label={`${lane + 1}번 레인`} disabled={!active}
          onPointerDown={event => { event.preventDefault(); try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* 가상 입력 */ } tapLane(lane, event.timeStamp, event.clientX); }}
          onPointerMove={event => moveLane(lane, event.clientX)}
          onPointerUp={event => releaseLane(lane, event.timeStamp)} onPointerCancel={() => releaseLane(lane)} onLostPointerCapture={() => releaseLane(lane)}
          onContextMenu={event => event.preventDefault()}
          onClick={event => { if (event.detail === 0) { tapLane(lane); releaseLane(lane); } }}>
          <span className="mg-lane-key">{['A', 'S', 'D', 'F'][lane]}</span>
        </button>)}
      </div>
    </div>
  </div>;
}

// ===================== 게임: 굿즈 맞추기 (3매치 퍼즐) =====================
// 두 엄지로: 굿즈를 이웃 칸 쪽으로 밀거나, 하나 누르고 옆 칸을 누르면 자리를 바꾼다
type Fx = { id: number; r: number; c: number; text: string; big?: boolean };
const STEP_MS = 230; // 터짐 · 떨어짐 한 단계 시간
function MatchStage({ rand, active, elapsed, onProgress, onEvent }: StageProps): JSX.Element {
  const [board, setBoard] = useState<Board>(() => newBoard(rand));
  const [pick, setPick] = useState<Pos | null>(null);
  const [popping, setPopping] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<[Pos, Pos] | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const stats = useRef({ points: 0, moves: 0, best: 0, specials: 0, lastMove: 0, combo: 0, maxCombo: 0 });
  const freeAt = useRef(0); // 판이 다시 움직일 수 있게 된 시각 (콤보 시간은 여기서부터)
  const [combo, setCombo] = useState(0);
  const drag = useRef<{ pointer: number; x: number; y: number; p: Pos } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const serial = useRef(0);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  const report = useCallback(() => {
    const s = stats.current;
    onProgress(matchScore(s.points), `굿즈 맞추기 ${s.points.toLocaleString()}점 · ${s.moves}수 · 최대 ${s.maxCombo}콤보 · 최대 ${s.best}연쇄 · 특수 굿즈 ${s.specials}개`);
  }, [onProgress]);
  const where = (g: Gem, b: Board): Pos | null => { for (let r = 0; r < b.length; r++) { const c = b[r].findIndex(x => x.id === g.id); if (c >= 0) return { r, c }; } return null; };
  const tryMove = (a: Pos, z: Pos) => {
    if (!active || busy || !adjacent(a, z)) return;
    setPick(null);
    cue('swipe');
    const res = play(board, a, z, rand);
    stats.current.lastMove = elapsed;
    const s = stats.current;
    if (!res) {
      // 안 터지면 바꿨다가 되돌린다. 콤보도 끊긴다
      cue('mFail'); setBad([a, z]); setBusy(true);
      onEvent({ kind: 'miss', combo: 0, quiet: s.combo < 3 });
      s.combo = 0; setCombo(0);
      later(260, () => { setBad(null); setBusy(false); freeAt.current = elapsed + 0.26; });
      return;
    }
    s.moves++;
    s.combo = nextCombo(s.combo, elapsed - freeAt.current, true);
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    setCombo(s.combo);
    const mul = comboMul(s.combo);
    const moveCombo = s.combo;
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
        const pts = Math.round(step.points * mul);
        s.points += pts; s.best = Math.max(s.best, step.chain); s.specials += step.made.length;
        const blasted = step.cleared.some(g => g.sp);
        const spot = step.cleared.map(g => where(g, prev)).filter((p): p is Pos => !!p);
        const mid = spot[Math.floor(spot.length / 2)] ?? { r: 2, c: 3 };
        setFx(f => [...f.slice(-5), { id: ++serial.current, r: mid.r, c: mid.c, text: step.chain >= 2 ? `${step.chain}연쇄! +${pts}` : `+${pts}`, big: step.chain >= 3 || step.made.length > 0 }]);
        cue(blasted ? 'mBlast' : 'mPop', `${step.chain}:${moveCombo}`);
        // 가운데 큰 글씨: 콤보가 이어지면 팡팡!!!, 크게 터지면 와르르!!! / 콰광!!!
        if (i === 0 && moveCombo >= 2) onEvent({ kind: 'combo', combo: moveCombo, text: '팡팡!!!' });
        else if (blasted || step.chain >= 3) onEvent({ kind: 'big', combo: moveCombo, text: blasted ? '콰광!!!' : '와르르!!!' });
        else onEvent({ kind: step.chain >= 2 ? 'nice' : 'good', combo: moveCombo });
        report();
      });
      later(t + STEP_MS, () => { setPopping(new Set()); prev = res.boards[i]; setBoard(res.boards[i]); });
    });
    const end = 140 + res.steps.length * STEP_MS * 2;
    if (res.boards.length > res.steps.length) later(end, () => { setBoard(res.board); setFx(f => [...f, { id: ++serial.current, r: 2, c: 3, text: 'SHUFFLE!', big: true }]); });
    later(end + 40, () => { setBusy(false); freeAt.current = elapsed + end / 1000; });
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
  const comboLeft = combo > 0 && !busy ? Math.max(0, 1 - (elapsed - freeAt.current) / MATCH.comboWindow) : combo > 0 ? 1 : 0;
  const comboOn = combo >= 2 && comboLeft > 0;
  // 콤보 시간이 지나면 끊긴다 (위 콤보 배지도 0)
  useEffect(() => { if (active && !busy && combo > 0 && comboLeft <= 0) { stats.current.combo = 0; setCombo(0); onEvent({ kind: 'miss', combo: 0, quiet: true }); } }, [active, busy, combo, comboLeft, onEvent]);
  return <div className="mg-match-body">
    <div className={'mg-match-combo' + (comboOn ? ' on' : '')} aria-live="polite">
      <small>콤보 시간</small><small>×{comboMul(comboOn ? combo : 0).toFixed(2)}</small>
      <i><span style={{ width: `${comboOn ? comboLeft * 100 : 0}%` }} /></i>
    </div>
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
function TalkStage({ rand, active, elapsed, onProgress, onEvent }: StageProps): JSX.Element {
  const order = useMemo(() => { const a = [...PHRASES]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const phrase = order[index % order.length];
  const puzzle = useMemo(() => makePuzzle(phrase, rand), [phrase]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pos, setPos] = useState(0); // 맞힌 글자 수
  const [used, setUsed] = useState<number[]>([]);
  const [shake, setShake] = useState<{ id: number; at: number } | null>(null);
  const stats = useRef({ correct: 0, wrong: 0, done: 0, timeouts: 0, started: 0, penalty: 0, combo: 0, best: 0 });
  const [combo, setCombo] = useState(0);
  const left = Math.max(0, Math.min(PUZZLE.phraseTime - (elapsed - stats.current.started) - stats.current.penalty, DURATION - elapsed));
  const report = useCallback(() => {
    const s = stats.current;
    onProgress(puzzleScore(s.correct, s.wrong), `완성 ${s.done}문장 · 맞힌 글자 ${s.correct} · 틀림 ${s.wrong} · 시간초과 ${s.timeouts}회 · 최대 ${s.best}콤보`);
  }, [onProgress]);
  const next = useCallback((timeout: boolean) => {
    const s = stats.current;
    if (timeout) s.timeouts++; else s.done++;
    s.started = elapsed; s.penalty = 0;
    setIndex(i => i + 1); setPos(0); setUsed([]);
    report();
  }, [elapsed, report]);
  useEffect(() => { if (active && left <= 0 && elapsed < DURATION) { cue('tWrong'); stats.current.combo = 0; setCombo(0); onEvent({ kind: 'miss', combo: 0 }); next(true); } }, [active, left, elapsed, next, onEvent]);
  const tap = (tileId: number, ch: string) => {
    if (!active || used.includes(tileId)) return;
    const s = stats.current;
    if (ch === puzzle.target[pos]) {
      s.correct++; s.combo++; s.best = Math.max(s.best, s.combo); setCombo(s.combo);
      cue('tRight', s.combo);
      setUsed(u => [...u, tileId]);
      const done = pos + 1 >= puzzle.target.length;
      if (done) { cue('tClear'); onEvent({ kind: 'clear', combo: s.combo, text: s.combo >= 10 ? '착착착!!!' : '완성!!!' }); next(false); }
      else { setPos(pos + 1); onEvent(s.combo >= 5 && s.combo % 5 === 0 ? { kind: 'combo', combo: s.combo, text: '술술술!!!' } : { kind: 'good', combo: s.combo }); }
    } else {
      onEvent({ kind: 'miss', combo: 0, quiet: s.combo < 5 });
      s.combo = 0; setCombo(0);
      s.wrong++; s.penalty += PUZZLE.wrongPenalty; cue('tWrong');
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
    <div className="mg-talk-metrics"><span>콤보 <b>{combo}</b></span><span>완성 <b>{stats.current.done}</b></span><span>맞힌 글자 <b>{stats.current.correct}</b></span><span>틀림 <b>{stats.current.wrong}</b></span></div>
  </div>;
}
