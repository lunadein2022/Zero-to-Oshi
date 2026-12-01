// 무대 콘텐츠: 스트리머 랭킹 · 콘서트 공연장 · 팬미팅 · 굿즈 제작 · 장비 한계돌파 · 우편 보상.
// 공연장 · 굿즈 이름은 게임 안의 가상 이름이다. 수치는 밸런스 전 초안이다 (규칙: src/game/stage.ts)
import type { BonusKind, Rarity, Reward } from '../game/types';

// ===== 새 콘텐츠가 열리는 방송인 레벨 =====
export const STAGE_UNLOCK = { fanmeet: 30, goods: 35, concert: 40, limit: 45 } as const;

// ===== 스트리머 랭킹 =====
// 나를 뺀 NPC 99명. 팔로워는 이름마다 고정된 기준값(400 ~ 160만, 로그 간격)에 날짜만큼 천천히 늘어난다.
// 라이벌 캐릭터 8명도 랭킹 안에 있다 (rival: 캐릭터 id, at: 99명 중 위에서 몇 번째 자리)
export const RANK = { size: 99, min: 400, max: 1_600_000, growPerDay: 1 / 500, jitter: 0.06 } as const;
export const RANK_RIVALS: { rival: string; at: number }[] = [
  { rival: 'duke', at: 2 }, { rival: 'momo', at: 5 }, { rival: 'sera', at: 9 }, { rival: 'butler', at: 14 },
  { rival: 'mint', at: 22 }, { rival: 'ian', at: 31 }, { rival: 'undine', at: 40 }, { rival: 'luna', at: 52 },
];
const PRE = ['별빛', '새벽', '고양이', '라면', '푸딩', '구름', '민트', '코코아', '단팥', '은하', '토끼', '여우', '레몬', '체리', '바닐라', '모카', '솜사탕', '노을', '달빛', '파도'];
const SUF = ['님', 'TV', '채널', '라이브', '방송국', '하우스', '살롱', '스튜디오', '극장', '라디오'];
/** NPC 스트리머 이름 (i = 0 ~ 98, 같은 i 면 늘 같은 이름) */
export const npcName = (i: number) => `${PRE[(i * 7) % PRE.length]}${SUF[(i * 3 + Math.floor(i / PRE.length)) % SUF.length]}`;
/** 주간 랭킹 보상 (우편). rank 이하면 그 보상 */
export const RANK_REWARDS: { rank: number; reward: Reward }[] = [
  { rank: 1, reward: { stars: 3000, tickets: 10, shards: 12 } },
  { rank: 3, reward: { stars: 2000, tickets: 7, shards: 8 } },
  { rank: 10, reward: { stars: 1200, tickets: 5, shards: 5 } },
  { rank: 30, reward: { stars: 600, tickets: 3, shards: 3 } },
  { rank: 50, reward: { stars: 300, tickets: 2, shards: 1 } },
  { rank: 100, reward: { stars: 120, hearts: 300 } },
];

// ===== 콘서트 =====
// 랭킹 rank 위 안에 들고 방송인 레벨 lv 이상이면 그 공연장을 빌릴 수 있다. 일주일(게임 7일)에 한 번.
// 관객 = min(정원, 수요). 수요 = 팔로워 × draw × (1 + 팀 파워) × (조건 달성 보너스). 내 몫 = 티켓 매출 × settle
export interface Venue { id: string; name: string; icon: string; cap: number; price: number; lv: number; rank: number; team: number; conds: number; xp: number; shards: number }
export const VENUES: Venue[] = [
  { id: 'alley', name: '골목 소극장', icon: '🎭', cap: 80, price: 15000, lv: 40, rank: 60, team: 3, conds: 2, xp: 300, shards: 2 },
  { id: 'club', name: '라이브 클럽', icon: '🎸', cap: 300, price: 25000, lv: 45, rank: 45, team: 3, conds: 2, xp: 600, shards: 3 },
  { id: 'hall', name: '소공연장', icon: '🎹', cap: 1200, price: 40000, lv: 52, rank: 30, team: 4, conds: 3, xp: 1200, shards: 5 },
  { id: 'theater', name: '대극장', icon: '🏛️', cap: 3000, price: 55000, lv: 60, rank: 20, team: 4, conds: 3, xp: 2200, shards: 7 },
  { id: 'arena', name: '아레나', icon: '🏟️', cap: 12000, price: 77000, lv: 70, rank: 10, team: 5, conds: 4, xp: 4000, shards: 10 },
  { id: 'dome', name: '돔', icon: '🌐', cap: 40000, price: 99000, lv: 82, rank: 5, team: 5, conds: 4, xp: 7000, shards: 14 },
  { id: 'stadium', name: '스타디움', icon: '🌟', cap: 70000, price: 132000, lv: 95, rank: 1, team: 5, conds: 5, xp: 12000, shards: 20 },
];
export const CONCERT = {
  cooldown: 7, // 다음 공연까지 게임 일수
  draw: 0.012, // 팔로워 중 티켓을 사려는 비율
  settle: 0.4, // 티켓 매출 중 내 몫 (대관 · 스태프 · 수수료를 뺀)
  condDemand: 0.15, // 조건 하나 달성마다 수요 +15%
  condShards: 1, // 조건 하나마다 한계돌파석
  allStars: 300, // 조건을 모두 맞추면 스타 (× 공연장 번호)
  newFans: 0.3, // 관객 중 새 팔로워가 되는 비율 (× 점수/100)
  clubPer: 20, // 관객 이만큼마다 팬클럽 EXP 1
  stamina: 30,
  encore: 90, // 이 점수 이상이면 앵콜: 한계돌파석 · EXP 1.5배
};
/** 콘서트 팀 조건 (같은 주 · 같은 공연장이면 같은 조건) */
export type Cond =
  | { kind: 'rarity'; r: Rarity; n: number }
  | { kind: 'bonus'; bonus: BonusKind; n: number }
  | { kind: 'set'; n: number }
  | { kind: 'fanLv'; lv: number; n: number }
  | { kind: 'cardLv'; lv: number; n: number };

// ===== 팬미팅 =====
// 일주일에 한 번. 응원단 팬 + 애청자 레벨이 높은 팬을 초대한다. 팬클럽 EXP · 친밀도 · 애청자 EXP
export const FANMEET = { cooldown: 7, costBase: 300_000, costPerClubLv: 100_000, invite: 10, clubExp: 150, clubPerGuest: 10, fanExp: 40, stamina: 15, mental: 10, letterHearts: 80 };
/** 팬클럽 레벨 보너스: 레벨 1당 팔로워 · 후원 +perLv, capLv 까지 */
export const CLUB_BONUS = { kinds: ['follow', 'money'] as BonusKind[], perLv: 0.005, capLv: 61 };

// ===== 굿즈 제작 =====
// 용돈 · P를 들여 만들고, days 일 뒤 판매 정산이 우편으로 온다. 동시에 lines 개까지
export interface GoodsDef { id: string; name: string; icon: string; lv: number; money: number; p: number; days: number; mult: number; extra: Reward }
export const GOODS: GoodsDef[] = [
  { id: 'acrylic', name: '아크릴 스탠드', icon: '🧸', lv: 35, money: 500_000, p: 80, days: 3, mult: 1.25, extra: { hearts: 300 } },
  { id: 'photocard', name: '포토카드 세트', icon: '🃏', lv: 40, money: 1_200_000, p: 150, days: 4, mult: 1.3, extra: { stars: 100, hearts: 400 } },
  { id: 'lightstick', name: '공식 응원봉', icon: '🪄', lv: 48, money: 5_000_000, p: 400, days: 6, mult: 1.35, extra: { shards: 3, stars: 200 } },
  { id: 'seasonbox', name: '시즌 굿즈 박스', icon: '🎁', lv: 60, money: 20_000_000, p: 1200, days: 7, mult: 1.45, extra: { shards: 8, tickets: 3 } },
];
export const GOODS_RULES = { lines: 2, fanPerWon: 1000, fanMin: 0.6, fanMax: 1.15, clubPerLv: 0.005, clubCap: 0.3 };

// ===== 장비 한계돌파 (Lv.11 ~ 20) =====
export const LIMIT = { max: 20, pMul: 3, moneyBase: 1_000_000, moneyGrowth: 1.35, shardsBase: 2, shardsPerLv: 2 };

// ===== 우편 보상 =====
/** 방송인 레벨 every 레벨마다 선물 */
export const LV_GIFT = { every: 5, reward: (lv: number): Reward => ({ tickets: 2 + Math.floor(lv / 10), stars: 100 + lv * 10, hearts: 200 + lv * 20 }) };
/** 매주 팬클럽 선물 (팬클럽 Lv.2 부터) */
export const CLUB_GIFT = (clubLv: number): Reward => ({ hearts: 100 + clubLv * 30, stars: 20 + clubLv * 5 });
/** 방송 뒤 응원단 팬레터 확률 · 하트 */
export const LETTER = { chance: 0.2, hearts: [50, 150] as [number, number] };
