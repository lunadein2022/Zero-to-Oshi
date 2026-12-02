// ===== 기본 열거 =====
export type Topic = 'talk' | 'game' | 'song';
export type Skill = 'talk' | 'game' | 'song';
export type Outfit = 'luna' | 'momo' | 'mint' | 'duke' | 'butler' | 'undine' | 'sera' | 'ian';
export type Mood = 'lol' | 'love' | 'wow' | 'ask' | 'troll';
export type Expr = 'neutral' | 'happy' | 'panic' | 'sad' | 'heart' | 'wink' | 'pout' | 'shy' | 'laugh';
export type Pose = 'sing' | 'aegyo' | 'cheer';
export type Phase =
  | 'collab' // NPC 합방 (커리어 1단계)
  | 'day' // 낮(현생)
  | 'studio' // 방송 준비
  | 'live' // 라이브
  | 'recap' // 방종 일지
  | 'evening' // 저녁 한 시간
  | 'night'; // 하루 마무리(취침 전)

export type BadEndId = 'burnout' | 'collapse' | 'broke' | 'reallife' | 'scandal';

export interface StatDelta {
  stamina?: number;
  mental?: number;
  life?: number;
  money?: number;
  p?: number;
  controversy?: number;
  followers?: number;
  exp?: Partial<Record<Skill, number>>;
}

// ===== 시청자 =====
export interface NamedFan {
  id: string;
  name: string;
  color: string;
  shape: '●' | '◆' | '▲' | '■' | '★' | '✚' | '♥' | '✦';
  likes: Topic | 'any';
  chatty: number; // 구간당 발화 확률
  desc: string;
}

export interface FanRecord {
  id: string;
  firstDay: number;
  visits: number[]; // 출석 일자
  rel: number; // 관계 0~3(장기판은 0~5)
  promiseKept: boolean; // 직전 방송에서 개인 약속 회수
  lastSeenDay: number;
  via?: string; // 유입 경로
}

// ===== 사건 카드 =====
export interface CardOption {
  label: string;
  hint: string; // 다음에 무엇이 일어날지 한 줄
  effects?: StatDelta;
  quality?: number; // 방송 품질 보정
  flag?: string; // 영구 기록 플래그
  tag?: string; // 밈/태그 (팬덤 별명 후보)
  memory: string; // 일지에 남는 장면 한 줄
  say: string; // 방장 자막
  expr?: Expr;
  chats?: { who: string; text: string }[]; // who: 팬 id | '*'(현재 아무 시청자) | 'crowd'
  tip?: number; // 이 선택과 함께 실제 후원 채팅이 뜬다(₩). 후원 합계 · 후원 랭킹에 들어간다
  promise?: string; // 새 약속
  keepPromise?: boolean; // 약속 이행
  holdPromise?: boolean;
  requires?: { skill?: Skill; level?: number; item?: string };
}

export interface EventCard {
  id: string;
  title: string;
  speaker?: string;
  text: string;
  options: CardOption[];
  defaultIndex: number;
  big?: boolean; // 자동 방송에서도 직접 확인
}

// ===== 라이브 =====
export interface LiveViewer {
  id: string; // 팬 id 또는 anon-#
  name: string;
  color: string;
  shape: string;
  enter: number; // 초
  exit: number; // 초 (75 = 끝까지)
  returning: boolean;
  via: string;
  chatty: number;
}

export interface ChatLine {
  t: number;
  who: string; // 표시 이름
  color: string;
  shape: string;
  text: string;
  sys?: boolean;
  fanId?: string;
  mood?: Mood; // 리액션 가능한 채팅
  kind?: 'enter' | 'follow' | 'tip' | 'raid';
  tip?: number; // 후원 ₩
  reacted?: 1 | -1; // 1 성공 · -1 놓침
  modChecked?: boolean;
}

export interface LiveState {
  day: number;
  startedAt?: number; // 실제 시각(ms): 누적 방송 시간용
  settled?: boolean; // 방종 정산을 마쳤나
  topic: Topic;
  t: number;
  viewers: LiveViewer[];
  crowdCurve: number[]; // 0,15,30,45,60,75 시점 익명 군중 수
  crowdNewRatio: number;
  chats: ChatLine[]; // 예정된 채팅 (t 순)
  shownChats: number; // 표시된 개수
  subtitles: { t: number; text: string; expr?: Expr }[];
  fixedCardId: string | null;
  auxCardId: string | null;
  pendingCard: 'fixed' | 'aux' | null;
  resolved: { cardId: string; option: number; memory: string; expr?: Expr; title: string }[];
  quality: number;
  expr: Expr;
  raid: boolean;
  segmentDone: number; // 완료된 구간 수 (0~5)
  finished: boolean;
  tips: number; // 후원 P
  tipsWon: number; // 후원 ₩
  clipBoost: number;
  snsBoost: number;
  // v2 실시간
  hype: number; // 0~100
  hypeSum: number; // 시간 적분
  combo: number;
  maxCombo: number;
  hits: number;
  misses: number;
  skillAt: number; // 필살기 다음 사용 가능 시각
  auto: boolean;
  challenge: boolean;
  score: number;
  blocks: number;
  thanks: number;
  perfects: number;
  peakSeen: number;
  miniK?: number; // 미니게임 결과 등급 합 (S=3, A=2, B=1, C=0, 안 했으면 없음)
  miniPlays?: number; // 이번 방송에서 한 미니게임 수 (최대 BALANCE.minigame.maxPerStream)
  fx: { id: number; t: number; text: string; good: boolean; kind?: string }[];
}

// ===== 기록 =====
export interface LogEntry {
  /** 결산의 '내가 키운 힘' (장비 · 응원단 · 꾸미기 · 세트 · 동료가 보탠 %) */
  boosts?: { who: 'gear' | 'squad' | 'cos' | 'set' | 'crew' | 'lesson' | 'club'; label: string; pct: number }[];
  drops?: { slot: string; grade: number; id: string }[]; // 방송 뒤 드랍된 업글 전 장비
  day: number;
  chapter: number;
  topic: Topic | null; // null = 휴방
  peak: number;
  unique: number;
  revisit: number;
  newFollowers: number;
  scene: string;
  sceneTitle: string;
  firstNick?: string;
  expr: Expr;
  outfit: Outfit;
  tags: string[];
  raid?: boolean;
  p: number;
  coupons?: number; // 🛠️ 후원으로 받은 업글쿠폰
  won: number;
  tipsWon?: number; // 그중 채팅 후원 합계
  grade?: 'S' | 'A' | 'B' | 'C';
  maxCombo?: number;
  xp?: number;
  hearts?: number;
  streak?: number;
  // 방종 결산 (이 기능 이전 기록에는 없음 → 화면에 '—')
  score?: number; // L.score
  avgHype?: number; // 평균 텐션 (0~100)
  finalQuality?: number; // 최종 방송 품질 배율 qFinal
  self?: GrowthSnap; // 내 방송 레벨: addXp 전후
  tipRank?: TipRank[]; // 이번 방송에 실제로 뜬 후원을 보낸 사람별로 합산
  club?: GrowthSnap; // 팬클럽 공동 레벨
  fanGrowth?: (GrowthSnap & { id: string; name: string })[]; // 참석한 애청자 개인 레벨 (EXP 많은 순)
  fanGrowthMore?: number; // 기록에서 생략한 참석자 수
}

/** 성장 전후 스냅샷: before → lv, 지금 xp / 다음 레벨까지 need */
export interface GrowthSnap { before: number; lv: number; xp: number; need: number; gain: number }
export interface TipRank { id: string; name: string; won: number; rank: number }

export interface Clip {
  id: string;
  day: number;
  title: string;
  scene: string;
  expr: Expr;
  outfit: Outfit;
  views: number;
  grade?: string;
}

export interface Promise {
  text: string;
  topic: Topic;
  madeDay: number;
  held?: boolean; // 한 번 보류
}

export interface Snapshot {
  id: string;
  label: string;
  day: number;
  chapter: number;
  createdAt: number;
  state: string; // 직렬화된 GameState
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  art?: string;
  speaker?: string;
  choices?: { label: string; hint?: string; effects?: StatDelta; flag?: string; result?: string }[];
}

// ===== 전체 상태 =====
export interface GameState {
  /** 이벤트 하루 한 번 기록: '이벤트id@시작' → 마지막 날짜 · 받은 횟수 (src/events/runtime.ts) */
  eventDays?: Record<string, { last: string; n: number }>;
  version: number;
  seed: number;
  rng: number;
  name: string;
  reason: string;
  favorite: Skill;
  outfit: Outfit;
  outfitsOwned: Outfit[];
  day: number;
  phase: Phase;
  chapter: number;
  // 현생
  stamina: number;
  mental: number;
  life: number;
  money: number;
  unpaidWeeks: number;
  fullTime: boolean; // 전업 선언
  // 방송
  p: number;
  followers: number;
  skills: Record<Skill, { lv: number; exp: number }>;
  lessons?: Partial<Record<Skill, number>>; // (예전) 단계식 레슨 → research 로 옮긴다
  research?: { done: string[]; active: { id: string; start: number; end: number }[] }; // 레슨 맵 (src/game/lesson.ts)
  items: string[];
  controversy: number;
  monetized: boolean;
  staff: string[];
  // 기억
  flags: string[];
  tags: string[];
  promise: Promise | null;
  fans: Record<string, FanRecord>;
  anonCounter: number;
  fanExp?: Record<string, { lv: number; xp: number }>; // 애청자 개인 레벨 (팬카드 강화와 별개)
  clubExp?: { lv: number; xp: number }; // 팬클럽(응원단) 공동 레벨
  logs: LogEntry[];
  clips: Clip[];
  letters: { day: number; from: string; text: string }[];
  fandomName: string | null;
  bestPeak: { value: number; day: number };
  live: LiveState | null;
  dayAction: string | null;
  eveningAction: string | null;
  lastDayEvent: number;
  breather: number; // 숨 고르기
  pendingClipBoost: number;
  pendingSnsBoost: number;
  restStreak: number;
  softLandings: string[]; // 면역으로 넘긴 기록
  forcedRest: boolean;
  noticeQueue: Notice[];
  ending: null | { kind: 'bad'; id: BadEndId } | { kind: 'true' }; // v3.11부터 쓰지 않음 (예전 세이브 변환용)
  crisis?: Crisis | null; // 진행 중인 위기
  platforms?: Record<'yt' | 'tt' | 'ig', PlatformStat>; // 커리어 1단계: 플랫폼별 채널
  collab?: CollabState | null; // 진행 중인 NPC 합방
  collabWins?: number;
  pvpWins?: number; // 실시간 합방 승리 수
  rivalWins?: Record<string, number>; // 라이벌별 승리 수
  crisisLog?: { id: BadEndId; day: number }[]; // 지금까지 겪은 위기
  finaleDone: boolean;
  milestones: string[];
  lastAux: string[];
  missions: Mission[];
  wardrobe?: Record<string, number>;
  equip?: Record<string, string | undefined>;
  donated?: number;
  missionLog: string[]; // 완료 알림 대기
  challengeNext: boolean;
  bestGrade?: string;
  // ===== v3 =====
  profile: Profile;
  tone: number; // 0~1 시청자가 방장 톤을 따라간 정도
  lv: number;
  xp: number;
  hearts: number;
  stars: number;
  tickets: number;
  gear: Record<string, number>; // 장비 레벨
  cards: Record<string, { lv: number; n: number }>; // 팬카드
  squad: (string | null)[]; // 응원단 (3칸, 방송인 레벨이 오르면 4 · 5칸)
  setsClaimed?: string[]; // 보상을 받은 팬카드 세트
  albumClaimed?: number[]; // 받은 도감 달성 보상 (ALBUM_MILESTONES 번호)
  titles?: string[]; // 얻은 칭호
  title?: string | null; // 단 칭호
  storyRead?: Record<string, number>; // 팬별로 읽은 사연 화 수
  shownLevel?: number; // 마지막으로 알린 방송인 레벨 (레벨업 알림용)
  crew: Record<string, number>; // 동료 레벨 (0 = 합류 전 / 미보유는 키 없음)
  prog: Record<'d' | 'w' | 'm', Record<string, number>>; // 미션 진척
  claimed: string[]; // 수령한 미션/상자 id (기간 키 포함)
  act: { d: number; w: number }; // 활동 포인트
  streak: number; // 연속 방송 출석
  stampDay: number; // 마지막 방송 출석 일차
  loginDays: number; // 접속 출석 누적
  lastLogin: string; // YYYY-MM-DD
  loginClaimed: boolean;
  diceDay: number; // 오늘 주사위 굴린 일차
  buff: { xp2?: number; hype?: number };
  tapsToday: number;
  aegyo: number; // 애교 게이지 0~100
  idleAt: number; // 방치 보상 기준 시각(ms)
  mail: Mail[];
  quests: number; // 메인 퀘스트 수령 개수 (현재 장 기준 인덱스)
  questCh: number;
  tut: number; // 튜토리얼 단계 (99 = 끝)
  pulls: number; // 누적 뽑기
  shards?: number; // 💠 한계돌파석 (콘서트 · 굿즈 · 랭킹 보상 → 한정 장비 강화)
  /** 뽑기 배너별 뽑은 횟수 (천장) — src/game/gacha.ts */
  gachaPity?: Record<string, number>;
  /** 동료 강화권 (예전 동료 뽑기, 3.46 에 별조각으로 바뀜) */
  crewTix?: Record<string, number>;
  /** 💎 보석: 뽑기권이 없을 때 뽑기에 쓰는 귀한 재화 */
  gems?: number;
  coupons?: number; // 🛠️ 장비 업글쿠폰 (돌깎기 · 계승). 별 완성 우편 · 상점
  workshop?: import('./gear').Workshop; // 🔧 장비 공방
  loadouts?: Partial<Record<'collab' | 'fanmeet' | 'concert' | 'stream', import('./loadout').Loadout>>; // 📺 방송 세팅 (일반 방송은 예전 자리)
  crewOn?: string[]; // 일반 방송에 나가는 동료 (최대 3)
  myLv?: import('./mylevel').MyLevelState; // 👑 내 레벨
  energyBuy?: { day: string; n: number }; // ⚡ 오늘 보석 충전 횟수
  // ===== 🗓️ 한 달(= 실제 하루) 정산 (src/game/month.ts) =====
  monthIncome?: number; monthStreams?: number; monthSpend?: number; monthTop?: { name: string; won: number }; monthStart?: number;
  lastIncome?: number; // 지난달 방송 수입 (고정 지출 · 현생 이벤트 비용 기준)
  ledger?: import('./month').LedgerRow[]; // 가계부 (최근 36달)
  monthReport?: import('./month').MonthReport | null; // 다음에 켜면 보여 줄 '지난달 결산'
  life2?: import('./life2').Life2; // 현생 이벤트 · 효도 · 할부 · 작업실
  dms?: import('./fanmail').Dm[]; // 📱 팬레터 DM
  giftDay?: number; giftsToday?: number; // 🎁 시청자 선물 (하루 상한)
  places?: Partial<Record<'room' | 'hospital' | 'shop', import('./places').PlaceState>>; // 🏙️ 동네 장소 레벨
  room?: { clean: number; bonusDay?: number }; // 🏠 내 방 청결
  hospital?: { ivAt?: number }; // 🏥 수액
  shopBuys?: { day: string; n: Record<string, number> }; // 🛒 오늘 산 것
  agency?: { id: string; name: string; exp: number }; // 🏢 소속사 (서버에서 받은 것)
  agencyPts?: number; // 서버에 보낼 기여 점수
  purchases?: { id: string; receipt: string; at: number }[]; // 💎 구매 기록
  passUntil?: number; passDay?: number; // 🗓️ 보석 패스
  promo?: { day: string; n: number };
  pathDay?: number; // 🛤️ 개인세 · 기획사를 정한(바꾼) 일차 // 📣 유료 광고 (산 날짜 · 남은 방송)
  agencyGiven?: number; agencyPaid?: number; // 🏢 내가 보낸 기여 누적 · 개인 보상 받은 횟수
  mailSerial?: number;
  /** 성장 (레벨 · 별 · 등급): 'card:id' · 'look:id' · 'crew:id' · 'gear:칸' — src/game/growth.ts */
  growth?: Record<string, import('./growth').Growth>;
  gearBag?: GearPiece[]; // 가진 장비 (업글 전 · 중 · 끝) — src/game/gear.ts
  gearEquip?: Record<string, string>; // 칸마다 장착한 장비 id
  gearBest?: Record<string, number[]>; // 칸:등급 별 최고 업글 결과 [좋은 줄, 좋은 줄, 나쁜 줄]
  gearSerial?: number;
  gearInv?: Record<string, GearItem>; // (예전) 등급 · 레벨 · 별 장비 → gearBag 으로 옮긴다
  gearLtd?: Record<string, { lv: number }>; // (예전) 시즌 한정
  gearPulls?: number; // (예전)
  gearSeen?: string[]; // (예전)
  stage?: StageState;
  // ===== 실제 시간 =====
  energyAt?: number; // ⚡ 에너지를 마지막으로 계산한 실제 시각(ms)
  dateAt?: number; // 지금 게임 하루가 시작된 실제 시각(ms). 실제 날짜가 바뀌면 다음 날
  cool?: Record<string, number>; // 활동마다 다시 할 수 있는 실제 시각(ms)
  streamSec?: number; // 누적 방송 시간(초)
}
/** (예전) 등급 장비 */
export interface GearItem { grade: number; lv: number; frags: number; stars: number }
/** 장비 업글: good 좋은 줄 2개(GOOD 번호) · bad 나쁜 줄(BAD 번호) · marks 줄마다 1 성공 / 0 실패 · chance 다음 성공 확률(%) */
export interface GearPiece { id: string; slot: string; grade: number; /** 세대 1~6 */ tier?: number; /** 성향 */ aff?: import('../data/gearItems').AffId; good: [number, number]; bad: number; marks: number[][]; chance: number; spentP: number }
/** 무대 콘텐츠 기록 (src/game/stage.ts) */
export interface StageState {
  concertDay?: number; // 마지막 콘서트 일차
  concerts?: { day: number; venue: string; sold: number; score: number; won: number }[];
  pending?: { venue: string; team: string[]; week: number } | null; // 공연 중 (리듬 게임 결과 대기)
  fanMeetDay?: number;
  fanMeets?: number;
  goods?: { id: string; doneDay: number; won: number; extra: Reward; n: number }[];
  goodsMade?: number;
  rankWeek?: number; // 마지막으로 주간 랭킹 보상을 보낸 주
  bestRank?: number;
}
export interface Profile {
  age: string;
  race: string;
  gender: string;
  lore: string;
  persona: PersonaId;
}
export type PersonaId = 'spender' | 'saver' | 'cool' | 'timid' | 'cheer' | 'idol' | 'sister' | 'tsun';
export interface Reward {
  hearts?: number;
  stars?: number;
  tickets?: number;
  p?: number;
  xp?: number;
  money?: number;
  shards?: number; // 💠 한계돌파석
  gems?: number; // 💎 보석
  coupons?: number; // 🛠️ 장비 업글쿠폰
}
export interface Mail {
  id: string;
  title: string;
  from: string;
  reward: Reward;
  day: number;
}
export type MissionKey = 'combo' | 'block' | 'thanks' | 'perfect' | 'grade' | 'stream' | 'evening' | 'score' | 'tap' | 'dice' | 'gacha' | 'upgrade' | 'day' | 'clip' | 'sgrade' | 'follow' | 'lvup';
export interface Mission {
  key: MissionKey;
  text: string;
  goal: number;
  prog: number;
  reward: number;
  done: boolean;
}

export interface Meta {
  endingsSeen: string[];
  immune: BadEndId[];
  rewinds: number;
  settings: Settings;
  seenVersion?: string; // 업데이트 내역 팝업을 마지막으로 본 버전
}

export interface Settings {
  speed: 1 | 2 | 4;
  autoPlay: boolean;
  reduceMotion: boolean;
  bigSubtitle: boolean;
  sound: boolean;
  voice?: boolean;
  /** 배경음악 · 효과음 크기 0~100 (없으면 80 · 100) */
  bgmVol?: number;
  sfxVol?: number;
  /** 리듬 게임 소리 지연 보정(ms). + 면 소리가 늦게 들리는 기기(블루투스 이어폰 등) */
  rhythmSync?: number;
  /** 리듬 화면 싱크(ms): 노트를 이만큼 늦게(+) · 일찍(−) 그린다. 소리 출력 지연과 화면 지연의 차이 (자동 맞추기 2단계) */
  rhythmVisual?: number;
  /** 노래 미니게임 방식: cheer = 응원 커맨드(기본) · notes = 노트 리듬 게임 */
  rhythmMode?: 'cheer' | 'notes';
  /** 리듬 타격음 타이밍: tap = 누른 순간(기본, 내가 쳐서 나는 소리) · beat = 노트 박에 미리 예약(블루투스처럼 지연이 클 때. 콤보 중에만 걸고 놓치면 끈다) */
  rhythmHitTiming?: 'beat' | 'tap';
  /** 리듬 게임 타격음: 반짝(기본, 높고 짧은 '칭') · 드럼(킥 · 스네어 · 하이햇) */
  rhythmSound?: 'toon' | 'spark' | 'drum';
  /** 리듬 게임 노트 속도: 느림(2초) · 보통(1.6초) · 빠름(1.25초) — 노트가 판정선까지 오는 시간 */
  rhythmSpeed?: 'slow' | 'normal' | 'fast';
}

// 등급 · 보너스 종류 (팬카드·코스튬 공용)
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
export type BonusKind = 'xp' | 'hearts' | 'follow' | 'money' | 'hype' | 'mental' | 'quality';

// 위기 상태 (엔딩 대신)
export interface Crisis {
  id: BadEndId;
  since: number; // 시작 시각(ms)
  day: number; // 시작한 게임 일차
  until?: number; // 실시간 대기로 풀리는 시각(ms)
  treated?: boolean; // 🏥 병원에서 치료함 (한 번)
  actionsLeft?: number; // 남은 현생 행동 횟수
  mul: number; // 반복 배율 (대기 시간 · 비용)
}

// 커리어 1단계: 플랫폼 채널
export interface PlatformStat { subs: number; uploads: number; views: number; best: number }
// NPC 합방 진행 상태 (앱을 닫았다 열어도 이어서 한다)
export interface CollabState { rival: string; them: number[]; me: number[]; playing?: boolean; pvp?: PvpMatch; /** 기본 능력치 추가 점수 (앞선 쪽만) */ bonus?: { me: number; them: number; myPow: number; oppPow: number } } // playing: 라운드 진행 중 (끄고 다시 켜면 기권)
/** 실시간 합방(다른 플레이어) 상대 · 방. rival 은 'pvp' */
export interface PvpMatch { room: string; seed: number; host: boolean; opp: { id: string; name: string; char: string; lv: number; followers: number; pow?: number } }
