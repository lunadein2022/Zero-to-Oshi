// 성장 규칙 (수치: src/data/growth.ts). 키: 'card:<팬id>' · 'look:<의상id>' · 'crew:<동료id>' · 'gear:<장비칸>'
// 힘(power)은 영역마다 다르게 계산하지만, 모두 '단계가 오를수록 · 등급이 오를수록 커진다'
import { GRADE_UP, GROWTH, RANK_OF } from '../data/growth';
import { CARD_DEF, RARITY_BASE } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { CREW_BY_ID } from '../data/crew';
import type { GameState, Rarity } from './types';

export interface Growth { grade: Rarity; star: number; lv: number; frag: number }
export type Domain = 'card' | 'look' | 'crew' | 'gear';
/** 1~25 */
export const stepOf = (g: Pick<Growth, 'star' | 'lv'>) => (g.star - 1) * GROWTH.maxLv + g.lv;
const fromStep = (step: number) => ({ star: Math.floor((step - 1) / GROWTH.maxLv) + 1, lv: ((step - 1) % GROWTH.maxLv) + 1 });

/** 영역별 힘: 카드 · 의상은 등급 기본값 × (1 + 4%/단계), 동료는 예전 동료 레벨(1~10)과 같은 눈금 × 등급, 장비 칸은 배율 */
const CARD_BASE: Record<Rarity, number> = { N: 3, R: 5, SR: 8, SSR: 12 };
const LOOK_MUL: Record<Rarity, number> = { N: 0.6, R: 0.75, SR: 1, SSR: 1.35 };
const CREW_MUL: Record<Rarity, number> = { N: 0.8, R: 1, SR: 1.25, SSR: 1.5 };
const GEAR_MUL: Record<Rarity, number> = { N: 0.9, R: 1, SR: 1.15, SSR: 1.3 };
export function power(domain: Domain, g: Pick<Growth, 'grade' | 'star' | 'lv'>): number {
  const st = stepOf(g);
  if (domain === 'card') return CARD_BASE[g.grade] * (1 + 0.04 * (st - 1));
  if (domain === 'look') return LOOK_MUL[g.grade] * (1 + 0.04 * (st - 1));
  if (domain === 'crew') return CREW_MUL[g.grade] * (1 + ((st - 1) * 9) / 24);
  return GEAR_MUL[g.grade] * (1 + 0.02 * (st - 1));
}

export const growthKey = (domain: Domain, id: string) => `${domain}:${id}`;
export function getGrowth(s: GameState, domain: Domain, id: string): Growth | undefined { return s.growth?.[growthKey(domain, id)]; }
/** 처음 얻었을 때 (이미 있으면 그대로) */
export function ensureGrowth(s: GameState, domain: Domain, id: string, grade: Rarity, step = 1): Growth {
  s.growth ??= {};
  const k = growthKey(domain, id);
  return (s.growth[k] ??= { grade, ...fromStep(Math.max(1, Math.min(25, step))), frag: 0 });
}
export function addFrag(s: GameState, domain: Domain, id: string, n: number) {
  const g = getGrowth(s, domain, id);
  if (g) g.frag += n;
}

export const lvCost = (g: Growth) => GROWTH.heartPerStep[g.grade] * stepOf(g);
export const canLevel = (s: GameState, g: Growth) => g.lv < GROWTH.maxLv && s.hearts >= lvCost(g);
export const starNeed = (g: Growth) => GROWTH.fragNeed[g.star - 1] ?? Infinity;
export const canStar = (g: Growth) => g.lv >= GROWTH.maxLv && g.star < GROWTH.maxStar && g.frag >= starNeed(g);
export const gradeNext = (g: Growth) => GRADE_UP[g.grade];
export const shardNeed = (g: Growth) => GROWTH.shardNeed[g.grade];
export const canGrade = (s: GameState, g: Growth) => !!gradeNext(g) && g.star >= GROWTH.maxStar && g.lv >= GROWTH.maxLv && (s.shards ?? 0) >= shardNeed(g);
/** 지금 할 수 있는 다음 성장: 레벨 → 별 → 등급 */
export const nextAction = (g: Growth): 'lv' | 'star' | 'grade' | 'max' => (g.lv < GROWTH.maxLv ? 'lv' : g.star < GROWTH.maxStar ? 'star' : gradeNext(g) ? 'grade' : 'max');

export function levelUp(s: GameState, g: Growth) {
  if (!canLevel(s, g)) return false;
  s.hearts -= lvCost(g); g.lv++;
  return true;
}
export function starUp(g: Growth) {
  if (!canStar(g)) return false;
  g.frag -= starNeed(g); g.star++; g.lv = 1;
  return true;
}
/** 등급 올리기: 다음 등급에서 '올리기 전 힘' 이상이 되는 가장 낮은 단계부터 */
export function gradeUp(s: GameState, domain: Domain, g: Growth) {
  if (!canGrade(s, g)) return false;
  const before = power(domain, g), next = gradeNext(g)!;
  s.shards = (s.shards ?? 0) - shardNeed(g);
  let step = 1;
  while (step < 25 && power(domain, { grade: next, ...fromStep(step) }) < before) step++;
  Object.assign(g, { grade: next, ...fromStep(step) });
  return true;
}
/** 예전 레벨(카드 Lv1~5, 동료 Lv1~10)의 힘과 같거나 큰 단계 */
export function stepForPower(domain: Domain, grade: Rarity, target: number) {
  let step = 1;
  while (step < 25 && power(domain, { grade, ...fromStep(step) }) < target - 1e-9) step++;
  return step;
}
export const gradeRank = (r: Rarity) => RANK_OF[r];

/** 예전 세이브: 카드 Lv1~5 · 동료 Lv1~10 을 같은 힘의 성장 단계로, 가진 꾸미기 · 열린 장비 칸은 1성 1레벨로 */
export function migrateGrowth(s: GameState) {
  for (const [id, c] of Object.entries(s.cards ?? {})) {
    const d = CARD_DEF[id];
    if (d) ensureGrowth(s, 'card', id, d.r, stepForPower('card', d.r, RARITY_BASE[d.r] * 100 * (1 + 0.25 * ((c.lv ?? 1) - 1))));
  }
  for (const [id, lv] of Object.entries(s.crew ?? {})) if (lv > 0 && CREW_BY_ID[id]) ensureGrowth(s, 'crew', id, 'R', stepForPower('crew', 'R', Math.min(10, lv)));
  for (const id of Object.keys(s.wardrobe ?? {})) { const d = COS_BY_ID[id]; if (d) ensureGrowth(s, 'look', id, d.r); }
}

