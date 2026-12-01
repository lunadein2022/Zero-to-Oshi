// 성장 규칙 (수치: src/data/growth.ts → balance.json growth). 키: 'card:<팬id>' · 'look:<의상id>' · 'crew:<동료id>' · 'gear:<장비id>'
// 레벨업(💖 하트, 장비는 재료 장비) 1번 = 별 1/5칸 → 다섯 칸이 차면 💠로 별 완성 → 5성이면 💠로 다음 등급 (N → R → SR → SSR).
// 중복으로 얻으면 개수를 센다. 뽑은 등급별 개수(N 5 · R 4 · SR 3 · SSR 2)가 모이면 무료 레벨업 1번.
// 힘은 사다리 위치(등급 × 5 + 별)로 정한다: 별 하나마다 × starMul, 레벨업 1번마다 + lvBonus.
import { GRADE_UP, GROWTH, LADDER_TOP, RANK_OF } from '../data/growth';
import { CARD_DEF, RARITY_BASE } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { CREW_BY_ID } from '../data/crew';
import type { GameState, Rarity } from './types';
import { ovLv } from './mylevel';

export interface Growth {
  grade: Rarity;
  /** 처음 얻었을 때 등급 (중복 개수 기준 · 카드 Lv 표시) */
  base: Rarity;
  /** 지금 등급의 별 0~5 */
  star: number;
  /** 다음 별까지 채운 칸 0~5 (5면 별 완성 가능) */
  lv: number;
  /** 아직 쓰지 않은 중복 개수 */
  dup: number;
  v: 2;
  /** 장비: 쌓인 재료 경험치 */
  xp?: number;
  /** (예전) 별조각 */
  frag?: number;
}
export type Domain = 'card' | 'look' | 'crew' | 'gear';
const RARITIES: Rarity[] = ['N', 'R', 'SR', 'SSR'];

/** 사다리 위치 0~20 (N 0★ = 0, SSR 0★ = 15, SSR 5★ = 20) */
export const posOf = (g: Pick<Growth, 'grade' | 'star'>) => RANK_OF[g.grade] * 5 + g.star;
const fromPos = (pos: number): Pick<Growth, 'grade' | 'star'> => {
  const p = Math.max(0, Math.min(LADDER_TOP, pos));
  const r = Math.min(3, Math.floor(p / 5));
  return p === LADDER_TOP ? { grade: 'SSR', star: 5 } : { grade: RARITIES[r], star: p - r * 5 };
};
/** 처음부터 몇 번 성장했나 (레벨업 · 별 · 승급 모두 한 칸씩 친 '단계') */
export const stepsGrown = (g: Growth) => (posOf(g) - RANK_OF[g.base] * 5) * GROWTH.segs + g.lv;

/** 영역별 힘. 카드 = 응원단 보너스(%), 의상 · 장비 = 배율(뽑은 상태 대비는 호출하는 쪽에서), 동료 = 예전 동료 레벨 눈금(1~10) */
export function power(domain: Domain, g: Pick<Growth, 'grade' | 'star' | 'lv'>): number {
  const pos = posOf(g), lvB = 1 + GROWTH.lvBonus * g.lv;
  if (domain === 'card') return GROWTH.cardBase * GROWTH.starMul.card ** pos * lvB;
  if (domain === 'crew') return 1 + (9 * Math.max(0, pos - 5 + g.lv / GROWTH.segs)) / 15;
  return (domain === 'look' ? GROWTH.starMul.look : GROWTH.starMul.gear) ** pos * lvB;
}

export const growthKey = (domain: Domain, id: string) => `${domain}:${id}`;
export function getGrowth(s: GameState, domain: Domain, id: string): Growth | undefined {
  const g = s.growth?.[growthKey(domain, id)];
  return g && g.v === 2 ? g : undefined;
}
/** 처음 얻었을 때 (이미 있으면 그대로) */
export function ensureGrowth(s: GameState, domain: Domain, id: string, base: Rarity): Growth {
  s.growth ??= {};
  const k = growthKey(domain, id);
  const cur = s.growth[k];
  if (cur && cur.v === 2) return cur;
  return (s.growth[k] = { grade: base, base, star: 0, lv: 0, dup: 0, v: 2 });
}
export function addDup(s: GameState, domain: Domain, id: string, n: number) {
  const g = getGrowth(s, domain, id);
  if (g) g.dup += n;
}

// ===== 다음에 할 수 있는 것 =====
export type GrowAction = 'lv' | 'star' | 'grade' | 'max';
export const nextAction = (g: Growth): GrowAction => (g.star >= GROWTH.maxStar ? (GRADE_UP[g.grade] ? 'grade' : 'max') : g.lv < GROWTH.segs ? 'lv' : 'star');
export const isMax = (g: Growth) => nextAction(g) === 'max';

/** 레벨업 1번 하트 (장비는 재료 장비를 쓴다: src/game/gear.ts) */
export const lvCost = (g: Growth) => Math.round(GROWTH.heartBase[g.grade] * GROWTH.heartPerStar ** g.star);
export const dupNeed = (g: Growth) => GROWTH.dupNeed[g.base];
export const canLevel = (s: GameState, g: Growth) => nextAction(g) === 'lv' && s.hearts >= lvCost(g);
export const canLevelDup = (g: Growth) => nextAction(g) === 'lv' && g.dup >= dupNeed(g);
/** 레벨업: 하트로 (dup = true 면 중복으로 무료) */
export function levelUp(s: GameState, g: Growth, dup = false) {
  if (dup ? !canLevelDup(g) : !canLevel(s, g)) return false;
  if (dup) g.dup -= dupNeed(g); else s.hearts -= lvCost(g);
  g.lv++;
  return true;
}
/** 칸만 채운다 (장비 재료 레벨업이 값을 따로 낸 뒤) */
export function fillSeg(g: Growth) {
  if (nextAction(g) !== 'lv') return false;
  g.lv++;
  return true;
}

/** 별 완성에 드는 💠 */
export const starCost = (g: Growth) => GROWTH.starShards[g.grade][g.star] ?? Infinity;
/** 뽑은 뒤 올린 별 수 (승급도 별 하나로 친다) */
export const grownStars = (g: Growth) => posOf(g) - RANK_OF[g.base] * 5;
/** 👑 내 레벨이 막나: 올린 별 수는 내 레벨까지 */
export const capBlock = (s: GameState, g: Growth) => (grownStars(g) >= ovLv(s) ? `👑 내 레벨 Lv.${grownStars(g) + 1} 부터 (지금 Lv.${ovLv(s)})` : null);
export const canStar = (s: GameState, g: Growth) => nextAction(g) === 'star' && (s.shards ?? 0) >= starCost(g) && !capBlock(s, g);
/** 별 완성. 성공하면 받을 🛠️ 업글쿠폰 수 (우편은 grow.ts 가 보낸다), 실패하면 0 */
export function starUp(s: GameState, g: Growth) {
  if (!canStar(s, g)) return 0;
  s.shards = (s.shards ?? 0) - starCost(g);
  const coupons = GROWTH.starCoupons[g.grade];
  g.star++; g.lv = 0;
  return coupons;
}
export const gradeNext = (g: Growth) => GRADE_UP[g.grade];
export const gradeCost = (g: Growth) => GROWTH.gradeShards[g.grade];
export const canGrade = (s: GameState, g: Growth) => nextAction(g) === 'grade' && (s.shards ?? 0) >= gradeCost(g) && !capBlock(s, g);
/** 승급: 다음 등급 0★ 부터. 성공하면 받을 쿠폰 수 */
export function gradeUp(s: GameState, g: Growth) {
  if (!canGrade(s, g)) return 0;
  s.shards = (s.shards ?? 0) - gradeCost(g);
  g.grade = gradeNext(g)!; g.star = 0; g.lv = 0;
  return GROWTH.gradeCoupons;
}

/** 이 힘 이상이 되는 가장 낮은 성장 (뽑은 등급 base 에서 출발) */
export function growthForPower(domain: Domain, base: Rarity, target: number): Pick<Growth, 'grade' | 'star' | 'lv'> {
  for (let pos = RANK_OF[base] * 5; pos <= LADDER_TOP; pos++) {
    const gs = fromPos(pos);
    for (let lv = 0; lv < (pos === LADDER_TOP ? 1 : GROWTH.segs); lv++) if (power(domain, { ...gs, lv }) >= target - 1e-9) return { ...gs, lv };
  }
  return { grade: 'SSR', star: 5, lv: 0 };
}

/** 카드 Lv(콘서트 조건 · 표시 1~5) = 1 + 뽑은 뒤 키운 별 수 */
export const cardLvOf = (g: Growth) => Math.min(5, 1 + Math.floor(stepsGrown(g) / GROWTH.segs));

// ===== 예전 세이브 =====
// 3.46 성장(레벨 1~5 × 별 1~5, 별조각): 그때의 힘과 같거나 큰 새 성장으로, 남은 별조각은 하트로
const OLD = {
  card: { N: 3, R: 5, SR: 8, SSR: 12 } as Record<Rarity, number>,
  look: { N: 0.6, R: 0.75, SR: 1, SSR: 1.35 } as Record<Rarity, number>,
  crew: { N: 0.8, R: 1, SR: 1.25, SSR: 1.5 } as Record<Rarity, number>,
};
type OldGrowth = { grade: Rarity; star: number; lv: number; frag?: number };
function oldPower(domain: 'card' | 'look' | 'crew', g: OldGrowth, base: Rarity) {
  const st = (g.star - 1) * 5 + g.lv;
  if (domain === 'card') return OLD.card[g.grade] * (1 + 0.04 * (st - 1));
  if (domain === 'crew') return Math.min(10, OLD.crew[g.grade] * (1 + ((st - 1) * 9) / 24));
  return (OLD.look[g.grade] / OLD.look[base]) * (1 + 0.04 * (st - 1)); // 뽑은 상태 대비 배율
}
function convert(s: GameState, domain: 'card' | 'look' | 'crew', id: string, base: Rarity, target: number, dup = 0) {
  const at = growthForPower(domain, base, target);
  s.growth![growthKey(domain, id)] = { ...at, base, dup, v: 2 };
}
/** 예전 세이브: 3.46 성장 · 그 전의 카드 Lv(1~5) · 동료 Lv(1~10)을 같은 힘의 새 성장으로. 가진 것은 모두 성장을 만든다 */
export function migrateGrowth(s: GameState) {
  s.growth ??= {};
  let refund = 0;
  for (const [k, raw] of Object.entries(s.growth)) {
    if ((raw as Growth).v === 2) continue;
    const old = raw as unknown as OldGrowth;
    const [domain, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)] as [Domain, string];
    refund += old.frag ?? 0;
    if (domain === 'card' && CARD_DEF[id]) convert(s, 'card', id, CARD_DEF[id].r, oldPower('card', old, CARD_DEF[id].r));
    else if (domain === 'crew' && CREW_BY_ID[id]) convert(s, 'crew', id, 'R', oldPower('crew', old, 'R'));
    else if (domain === 'look' && COS_BY_ID[id]) { const b = COS_BY_ID[id].r; const p0 = power('look', { grade: b, star: 0, lv: 0 }); convert(s, 'look', id, b, oldPower('look', old, b) * p0); }
    else if (domain !== 'gear') delete s.growth[k]; // 장비 칸 성장은 장비 쪽에서 옮긴다 (src/game/gear.ts)
  }
  if (refund > 0) { s.hearts += refund * GROWTH.fragHearts; s.flags.push('frag_refund_' + refund); }
  // 성장이 없는 예전 카드 · 동료 · 의상
  for (const [id, c] of Object.entries(s.cards ?? {})) {
    const d = CARD_DEF[id];
    if (d && !getGrowth(s, 'card', id)) convert(s, 'card', id, d.r, RARITY_BASE[d.r] * 100 * (1 + 0.25 * ((c.lv ?? 1) - 1)));
  }
  for (const [id, lv] of Object.entries(s.crew ?? {})) if (lv > 0 && CREW_BY_ID[id] && !getGrowth(s, 'crew', id)) convert(s, 'crew', id, 'R', Math.min(10, lv));
  for (const id of Object.keys(s.wardrobe ?? {})) { const d = COS_BY_ID[id]; if (d) ensureGrowth(s, 'look', id, d.r); }
  for (const [id, c] of Object.entries(s.cards ?? {})) { const g = getGrowth(s, 'card', id); if (g) c.lv = cardLvOf(g); }
}
