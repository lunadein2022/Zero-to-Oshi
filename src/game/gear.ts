// 장비 아이템 규칙: 칸마다 장비 하나(등급 · 강화 레벨 · 별 조각 · 별) + 시즌 한정 장비.
// 효과 계산은 예전처럼 '칸의 장비 레벨'(s.gear[칸])을 쓴다 → 장비가 바뀔 때마다 syncGear 로 다시 맞춘다.
// 데이터: src/data/gearItems.ts
import { GEAR, GEAR_BY_ID } from '../data/gear';
import { GEAR_DROP, GEAR_GACHA, GEAR_ITEM, GEAR_NAMES, GRADES, LIMITED, LIMITED_RULES, lowDupReward, seasonLimited, type LimitedGear } from '../data/gearItems';
import { grant, track } from './progress';
import { rand } from './store';
import type { BonusKind, GameState, GearItem } from './types';

export const gradeOf = (g: number) => GRADES[Math.max(0, Math.min(GRADES.length - 1, g))];
export const gearName = (slot: string, grade: number) => GEAR_NAMES[slot]?.[grade] ?? GEAR_BY_ID[slot]?.name ?? slot;
export const LTD_BY_ID: Record<string, LimitedGear> = Object.fromEntries(LIMITED.map((x) => [x.id, x]));
const inv = (s: GameState) => (s.gearInv ??= {});

/** 칸에 낀 본 장비의 장비 레벨 */
export function itemPower(it: GearItem | undefined) {
  if (!it) return 0;
  const G = gradeOf(it.grade);
  return Math.round((G.base + it.lv * G.step + it.stars * GEAR_ITEM.starStep) * 10) / 10;
}
export const ltdPower = (lv: number) => Math.round((LIMITED_RULES.base + lv * LIMITED_RULES.step) * 10) / 10;
/** 그 칸에 지금 장착한 것: 한정 장비 id 또는 'main' */
export const equipped = (s: GameState, slot: string) => {
  const e = s.gearEquip?.[slot];
  return e && e !== 'main' && s.gearLtd?.[e] ? e : 'main';
};
/** 칸의 장비 레벨 (장착 기준) */
export function slotPower(s: GameState, slot: string) {
  const e = equipped(s, slot);
  return e === 'main' ? itemPower(s.gearInv?.[slot]) : ltdPower(s.gearLtd![e].lv);
}
/** 효과 계산용 s.gear 를 장착 장비에 맞춘다 */
export function syncGear(s: GameState) {
  s.gear ??= {};
  for (const g of GEAR) s.gear[g.id] = slotPower(s, g.id);
  for (const g of GEAR) if (g.item && s.gear[g.id] > 0 && !s.items.includes(g.item)) s.items.push(g.item);
}
/** 장착한 한정 장비의 보너스 (종류별 합) */
export function ltdBonus(s: GameState, kind: BonusKind) {
  let b = 0;
  for (const g of GEAR) { const e = equipped(s, g.id); if (e !== 'main') { const d = LTD_BY_ID[e]; if (d?.bonus.kind === kind) b += d.bonus.val / 100; } }
  return b;
}
const seen = (s: GameState, key: string) => { s.gearSeen ??= []; if (!s.gearSeen.includes(key)) s.gearSeen.push(key); };

// ===== 장비 얻기 (드랍 · 뽑기 공통) =====
export type GainKind = 'new' | 'gradeUp' | 'lvUp' | 'frag' | 'star' | 'hearts';
export interface GearGain { slot: string; grade: number; kind: GainKind; lv?: number; stars?: number }
/** 장비 하나를 얻는다: 새 장비 / 더 높은 등급이면 교체 / 같은 등급이면 강화 레벨 → 다 차면 별 조각 → 별 / 한 등급 낮으면 별 조각 / 그보다 낮으면 하트 */
export function gainGear(s: GameState, slot: string, grade: number): GearGain {
  const I = inv(s);
  const it = I[slot];
  seen(s, `${slot}:${grade}`);
  let res: GearGain;
  if (!it) { I[slot] = { grade, lv: 1, frags: 0, stars: 0 }; res = { slot, grade, kind: 'new' }; }
  else if (grade > it.grade) { I[slot] = { grade, lv: 1, frags: 0, stars: 0 }; res = { slot, grade, kind: 'gradeUp' }; }
  else if (grade === it.grade && it.lv < GEAR_ITEM.maxLv) { it.lv++; track(s, 'upgrade', 1); res = { slot, grade, kind: 'lvUp', lv: it.lv }; }
  else if (grade >= it.grade - 1) {
    if (it.stars >= GEAR_ITEM.maxStars) { grant(s, lowDupReward(grade)); res = { slot, grade, kind: 'hearts' }; }
    else {
      it.frags++;
      const need = gradeOf(it.grade).frags;
      if (it.frags >= need) { it.frags -= need; it.stars++; res = { slot, grade, kind: 'star', stars: it.stars }; }
      else res = { slot, grade, kind: 'frag' };
    }
  } else { grant(s, lowDupReward(grade)); res = { slot, grade, kind: 'hearts' }; }
  syncGear(s);
  return res;
}
/** 지금 장에서 쓸 수 있는 칸 */
export const openSlots = (s: GameState) => GEAR.filter((g) => g.ch <= s.chapter).map((g) => g.id);
function rollGrade(s: GameState, rates: number[]) {
  let x = rand(s);
  for (let i = 0; i < rates.length; i++) { if (x < rates[i]) return i; x -= rates[i]; }
  return 0;
}
/** 방송이 끝나면: 일반 ~ 희귀 장비 드랍 (좋은 방송이면 하나 더) */
export function streamDrops(s: GameState, good: boolean): GearGain[] {
  const slots = openSlots(s);
  if (!slots.length) return [];
  const rates = GEAR_DROP.rates[Math.min(6, Math.max(1, s.chapter))];
  const n = GEAR_DROP.base + (good ? GEAR_DROP.goodGrade : 0);
  return Array.from({ length: n }, () => gainGear(s, slots[Math.floor(rand(s) * slots.length)], rollGrade(s, rates)));
}
// ===== 장비 뽑기 (🎟️ P) =====
/** 뽑기 값 (첫 1회는 무료) */
export const gearPullCost = (n: 1 | 10, s?: GameState) => (n === 1 && s && !(s.gearPulls ?? 0) ? 0 : n === 10 ? GEAR_GACHA.tenP : GEAR_GACHA.pullP * n);
export const canGearPull = (s: GameState, n: 1 | 10) => s.p >= gearPullCost(n, s) && openSlots(s).length > 0;
export function gearPull(s: GameState, n: 1 | 10): GearGain[] | null {
  if (!canGearPull(s, n)) return null;
  s.p -= gearPullCost(n, s);
  s.gearPulls = (s.gearPulls ?? 0) + n;
  const slots = openSlots(s);
  const out: GearGain[] = [];
  for (let i = 0; i < n; i++) {
    let g = rollGrade(s, GEAR_GACHA.rates);
    if (n === 10 && i === n - 1 && !out.some((o) => o.grade >= 2)) g = Math.max(g, 2); // 10연은 희귀 이상 하나
    out.push(gainGear(s, slots[Math.floor(rand(s) * slots.length)], g));
  }
  return out;
}
// ===== 한계돌파 (별 5개 + 💰 또는 🎫 → 다음 등급) =====
export function canBreak(s: GameState, slot: string, pay: 'money' | 'tickets') {
  const it = s.gearInv?.[slot];
  if (!it || it.grade >= GRADES.length - 1 || it.stars < GEAR_ITEM.maxStars) return false;
  const G = gradeOf(it.grade);
  return pay === 'money' ? s.money >= G.breakMoney : s.tickets >= G.breakTickets;
}
export function breakGear(s: GameState, slot: string, pay: 'money' | 'tickets') {
  if (!canBreak(s, slot, pay)) return false;
  const it = s.gearInv![slot];
  const G = gradeOf(it.grade);
  if (pay === 'money') s.money -= G.breakMoney; else s.tickets -= G.breakTickets;
  s.gearInv![slot] = { grade: it.grade + 1, lv: 1, frags: 0, stars: 0 };
  seen(s, `${slot}:${it.grade + 1}`);
  track(s, 'upgrade', 1);
  syncGear(s);
  return true;
}
// ===== 시즌 한정 장비 (💎 스타로 구매 · 💠 + 용돈으로 강화) =====
export const canBuyLtd = (s: GameState, d: LimitedGear, date = new Date()) => !s.gearLtd?.[d.id] && s.stars >= d.price && seasonLimited(date).some((x) => x.id === d.id);
export function buyLtd(s: GameState, id: string, date = new Date()) {
  const d = LTD_BY_ID[id];
  if (!d || !canBuyLtd(s, d, date)) return false;
  s.stars -= d.price;
  s.gearLtd = { ...(s.gearLtd ?? {}), [id]: { lv: 1 } };
  s.gearEquip = { ...(s.gearEquip ?? {}), [d.slot]: id };
  seen(s, `ltd:${id}`);
  syncGear(s);
  return true;
}
export const ltdUpCost = (lv: number) => ({ shards: LIMITED_RULES.upShards * lv, money: LIMITED_RULES.upMoney * lv });
export function canUpLtd(s: GameState, id: string) {
  const o = s.gearLtd?.[id];
  if (!o || o.lv >= LIMITED_RULES.maxLv) return false;
  const c = ltdUpCost(o.lv);
  return (s.shards ?? 0) >= c.shards && s.money >= c.money;
}
export function upLtd(s: GameState, id: string) {
  if (!canUpLtd(s, id)) return false;
  const o = s.gearLtd![id];
  const c = ltdUpCost(o.lv);
  s.shards = (s.shards ?? 0) - c.shards; s.money -= c.money; o.lv++;
  track(s, 'upgrade', 1);
  syncGear(s);
  return true;
}
export function equipGear(s: GameState, slot: string, which: string) {
  if (which !== 'main' && !s.gearLtd?.[which]) return;
  s.gearEquip = { ...(s.gearEquip ?? {}), [slot]: which };
  syncGear(s);
}
/** 예전 세이브: 장비 레벨(0~20) → 그 세기에 가장 가까운 등급 · 강화 레벨의 장비 */
export function migrateGear(s: GameState) {
  if (s.gearInv) return;
  s.gearInv = {};
  for (const g of GEAR) {
    const L = s.gear?.[g.id] ?? 0;
    if (L <= 0) continue;
    let gi = 0;
    GRADES.forEach((G, i) => { if (L >= G.base + G.step) gi = i; });
    const G = GRADES[gi];
    s.gearInv[g.id] = { grade: gi, lv: Math.max(1, Math.min(GEAR_ITEM.maxLv, Math.round((L - G.base) / G.step))), frags: 0, stars: 0 };
    seen(s, `${g.id}:${gi}`);
  }
  syncGear(s);
}
