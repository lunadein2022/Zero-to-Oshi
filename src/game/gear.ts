// 장비 업글 규칙 (돌깎기 방식): 장비마다 줄 3개(좋은 줄 2 · 나쁜 줄 1), 줄마다 칸(등급별 6 ~ 10).
// 🎟️P + 💰 용돈을 내고 줄을 골라 누르면 ◆ 성공 / ✕ 실패. 확률 75%에서 시작, 성공 −10%p · 실패 +10%p (25 ~ 75%).
// 칸마다 장비 하나를 장착: 장비 등급 = 칸 효과 세기(s.gear[칸]), 줄의 ◆ 개수 = 보너스.
// 데이터: src/data/gearItems.ts
import { GEAR } from '../data/gear';
import { BAD, GEAR_DROP, GEAR_NAMES, GEAR_SHOP, GOOD, GRADES, RESULT_TIERS, UPGRADE } from '../data/gearItems';
import { myLevel } from './level';
import { rand } from './store';
import { gearSlotMul, track } from './progress';
import type { BonusKind, GameState, GearPiece } from './types';

export const gradeOf = (g: number) => GRADES[Math.max(0, Math.min(GRADES.length - 1, g))];
export const gearName = (slot: string, grade: number) => GEAR_NAMES[slot]?.[Math.min(grade, 3)] ?? slot;
const bag = (s: GameState) => (s.gearBag ??= []);
export const pieceById = (s: GameState, id: string) => s.gearBag?.find((p) => p.id === id);
/** 줄 i 의 ◆ 성공 개수 */
export const succ = (p: GearPiece, i: number) => p.marks[i].filter((m) => m === 1).length;
export const cellsOf = (p: GearPiece) => gradeOf(p.grade).cells;
export const lineFull = (p: GearPiece, i: number) => p.marks[i].length >= cellsOf(p);
export const pieceDone = (p: GearPiece) => [0, 1, 2].every((i) => lineFull(p, i));
/** 결과 숫자: 좋은 줄 · 좋은 줄 · 나쁜 줄 (예: 9 · 7 · 2) */
export const resultOf = (p: GearPiece) => [succ(p, 0), succ(p, 1), succ(p, 2)];
/** 연출 등급: 좋은 줄 두 개의 성공 비율 */
export function resultTier(p: GearPiece): 'jackpot' | 'great' | 'ok' {
  const r = (succ(p, 0) + succ(p, 1)) / (2 * cellsOf(p));
  return r >= RESULT_TIERS.jackpot ? 'jackpot' : r >= RESULT_TIERS.great ? 'great' : 'ok';
}
/** 장비 비교 점수 (장착 추천 · 봇): 등급 세기 + 좋은 줄 − 나쁜 줄 */
export const pieceScore = (p: GearPiece) => gradeOf(p.grade).power * 2 + succ(p, 0) + succ(p, 1) - succ(p, 2) * 1.5;

// ===== 얻기 =====
export function newPiece(s: GameState, slot: string, grade: number): GearPiece {
  const a = Math.floor(rand(s) * GOOD.length);
  let b = Math.floor(rand(s) * (GOOD.length - 1)); if (b >= a) b++;
  s.gearSerial = (s.gearSerial ?? 0) + 1;
  return { id: `g${s.gearSerial}`, slot, grade, good: [a, b], bad: Math.floor(rand(s) * BAD.length), marks: [[], [], []], chance: UPGRADE.start, spentP: 0 };
}
/** 장비를 가방에 넣는다. 그 칸이 비어 있으면 바로 장착. 가방이 꽉 차면 장착 안 한 것 중 가장 오래된 것을 분해 */
export function addPiece(s: GameState, p: GearPiece) {
  const B = bag(s);
  if (B.length >= UPGRADE.bag) {
    const old = B.find((x) => !Object.values(s.gearEquip ?? {}).includes(x.id));
    if (old) scrapPiece(s, old.id);
  }
  B.push(p);
  s.gearEquip ??= {};
  if (!s.gearEquip[p.slot]) s.gearEquip[p.slot] = p.id;
  syncGear(s);
  return p;
}
export const openSlots = (s: GameState) => GEAR.filter((g) => g.ch <= s.chapter).map((g) => g.id);
function rollGrade(s: GameState, rates: number[]) {
  let x = rand(s);
  for (let i = 0; i < rates.length; i++) { if (x < rates[i]) return i; x -= rates[i]; }
  return 0;
}
export interface GearGain { slot: string; grade: number; id: string }
/** 방송이 끝나면: 업글 전 장비 드랍 (좋은 방송이면 하나 더) */
export function streamDrops(s: GameState, good: boolean): GearGain[] {
  const slots = openSlots(s);
  if (!slots.length) return [];
  const rates = GEAR_DROP.rates[Math.min(6, Math.max(1, s.chapter))];
  const n = GEAR_DROP.base + (good ? GEAR_DROP.goodGrade : 0);
  return Array.from({ length: n }, () => {
    const p = addPiece(s, newPiece(s, slots[Math.floor(rand(s) * slots.length)], rollGrade(s, rates)));
    return { slot: p.slot, grade: p.grade, id: p.id };
  });
}
/** 정해진 등급 장비 하나 (콘서트 보상 등) */
export function giftPiece(s: GameState, grade: number): GearGain {
  const slots = openSlots(s);
  const p = addPiece(s, newPiece(s, slots[Math.floor(rand(s) * slots.length)] ?? 'mic', grade));
  return { slot: p.slot, grade: p.grade, id: p.id };
}

// ===== 업글 전 장비 사기 (용돈) =====
export const shopPrice = (grade: number) => GEAR_SHOP.money[grade] ?? Infinity;
export const shopOpen = (s: GameState, grade: number) => grade < 3 || myLevel(s) >= GEAR_SHOP.shopSsrLv;
export const canBuyPiece = (s: GameState, slot: string, grade: number) => openSlots(s).includes(slot) && shopOpen(s, grade) && s.money >= shopPrice(grade);
export function buyPiece(s: GameState, slot: string, grade: number) {
  if (!canBuyPiece(s, slot, grade)) return null;
  s.money -= shopPrice(grade);
  return addPiece(s, newPiece(s, slot, grade));
}
/** 장비 업글이 생기기 전 세이브: 업글을 마친 장비로 옮겼으니, 바로 해 볼 수 있게 업글 전 장비를 선물로 */
export function upgradeGift(s: GameState) {
  if (s.flags.includes('gear_upgrade_gift') || !(s.gearBag ?? []).length) return;
  s.flags.push('gear_upgrade_gift');
  const top = Math.max(0, ...(s.gearBag ?? []).map((p) => p.grade));
  for (const slot of ['mic', 'cam', 'light']) addPiece(s, newPiece(s, slot, top));
  s.noticeQueue.push({ id: 'gear_upgrade_gift', title: '🎁 장비 업글 오픈 선물', speaker: '매니저',
    body: `장비 강화가 '장비 업글'로 바뀌었어요! 지금 쓰던 장비는 업글을 마친 장비로 옮겨 두었어요.\n\n바로 해 볼 수 있게 업글 전 장비 3개(마이크 · 웹캠 · 조명)를 넣어 뒀어요. 장비 탭에서 줄을 골라 업글! 업글 전 장비는 방송이 끝나면 떨어지고, 장비 탭에서 용돈으로 살 수도 있어요.` });
}

// ===== 업글 =====
export const tapCost = (p: GearPiece) => ({ p: gradeOf(p.grade).tapP, money: gradeOf(p.grade).tapMoney });
export function canTap(s: GameState, id: string, line: number) {
  const p = pieceById(s, id);
  if (!p || lineFull(p, line)) return false;
  const c = tapCost(p);
  return s.p >= c.p && s.money >= c.money;
}
export interface TapResult { ok: boolean; line: number; chance: number; next: number; done: boolean; tier?: 'jackpot' | 'great' | 'ok'; best?: boolean }
/** 줄 하나를 한 번 업글: 지금 확률로 ◆ / ✕, 다음 확률을 바꾼다. 다 끝나면 결과 등급 · 최고 기록 */
export function tapLine(s: GameState, id: string, line: number): TapResult | null {
  const p = pieceById(s, id);
  if (!p || !canTap(s, id, line)) return null;
  const c = tapCost(p);
  s.p -= c.p; s.money -= c.money; p.spentP += c.p;
  const chance = p.chance;
  const ok = rand(s) * 100 < chance;
  p.marks[line].push(ok ? 1 : 0);
  p.chance = Math.max(UPGRADE.min, Math.min(UPGRADE.max, chance + (ok ? -UPGRADE.step : UPGRADE.step)));
  const done = pieceDone(p);
  let best = false;
  if (done) {
    track(s, 'upgrade', 1);
    const key = `${p.slot}:${p.grade}`;
    const r = resultOf(p);
    const prev = s.gearBest?.[key];
    if (!prev || r[0] + r[1] - r[2] > prev[0] + prev[1] - prev[2]) { s.gearBest = { ...(s.gearBest ?? {}), [key]: r }; best = true; }
  }
  syncGear(s);
  return { ok, line, chance, next: p.chance, done, tier: done ? resultTier(p) : undefined, best };
}
/** 💠 집중: 확률을 75%로 되돌린다 */
export const canFocus = (s: GameState, id: string) => { const p = pieceById(s, id); return !!p && !pieceDone(p) && p.chance < UPGRADE.max && (s.shards ?? 0) >= UPGRADE.focusShards; };
export function focusPiece(s: GameState, id: string) {
  if (!canFocus(s, id)) return false;
  s.shards = (s.shards ?? 0) - UPGRADE.focusShards;
  pieceById(s, id)!.chance = UPGRADE.max;
  return true;
}
export function equipPiece(s: GameState, id: string) {
  const p = pieceById(s, id);
  if (!p) return;
  s.gearEquip = { ...(s.gearEquip ?? {}), [p.slot]: id };
  syncGear(s);
}
/** 분해: 들인 P 의 절반 + 등급 기본 P 를 돌려받는다 (용돈은 돌려주지 않는다). 장착 중이면 그 칸이 빈다 */
export function scrapPiece(s: GameState, id: string) {
  const p = pieceById(s, id);
  if (!p) return 0;
  const back = Math.round(p.spentP * UPGRADE.scrapBack) + UPGRADE.scrapBase[p.grade];
  s.p += back;
  s.gearBag = bag(s).filter((x) => x.id !== id);
  if (s.gearEquip?.[p.slot] === id) delete s.gearEquip[p.slot];
  syncGear(s);
  return back;
}

// ===== 효과 =====
const equippedPieces = (s: GameState) => Object.values(s.gearEquip ?? {}).map((id) => pieceById(s, id)).filter((p): p is GearPiece => !!p);
/** 칸에 장착한 장비 */
export const equippedIn = (s: GameState, slot: string) => { const id = s.gearEquip?.[slot]; return id ? pieceById(s, id) : undefined; };
/** 장착 장비 줄 보너스 (종류별 합, 나쁜 줄은 빼기) */
export function gearBonus(s: GameState, kind: BonusKind) {
  let b = 0;
  for (const p of equippedPieces(s)) {
    const m = gearSlotMul(s, p.slot); // 장비 칸 성장 배율은 좋은 줄에만 (나쁜 줄은 그대로)
    p.good.forEach((g, i) => { if (GOOD[g].kind === kind) b += succ(p, i) * GOOD[g].per * m; });
    if (BAD[p.bad].kind === kind) b += succ(p, 2) * BAD[p.bad].per;
  }
  return b;
}
/** 나쁜 줄 '방송 에너지 소모' 합 (0.06 = +6%) */
export const energyPenalty = (s: GameState) => equippedPieces(s).reduce((a, p) => a + (BAD[p.bad].kind === 'energy' ? succ(p, 2) * BAD[p.bad].per : 0), 0);
/** 효과 계산용 s.gear(칸 세기)를 장착 장비 등급에 맞춘다 */
export function syncGear(s: GameState) {
  s.gear ??= {};
  for (const g of GEAR) { const p = equippedIn(s, g.id); s.gear[g.id] = p ? gradeOf(p.grade).power : 0; }
  for (const g of GEAR) if (g.item && s.gear[g.id] > 0 && !s.items.includes(g.item)) s.items.push(g.item);
}
/** 예전 세이브 (장비 레벨 · 등급 장비) → 비슷한 세기의 업글을 마친 장비 */
export function migrateGear(s: GameState) {
  if (s.gearBag) return;
  s.gearBag = [];
  const old = s.gearInv as Record<string, { grade: number }> | undefined;
  const levels = { ...(s.gear ?? {}) }; // 장착하면서 s.gear 가 다시 계산되므로 먼저 떠 둔다
  for (const g of GEAR) {
    const lv = levels[g.id] ?? 0;
    const grade = old?.[g.id] ? Math.min(3, old[g.id].grade) : lv >= 10 ? 2 : lv >= 5 ? 1 : lv > 0 ? 0 : -1;
    if (grade < 0) continue;
    const p = newPiece(s, g.id, grade);
    const n = gradeOf(grade).cells;
    p.marks = [Array.from({ length: n }, (_, i) => (i % 2 ? 0 : 1)), Array.from({ length: n }, (_, i) => (i % 2 ? 1 : 0)), Array.from({ length: n }, (_, i) => (i % 3 ? 0 : 1))];
    addPiece(s, p);
  }
  delete s.gearInv; delete s.gearLtd; delete s.gearPulls;
  syncGear(s);
}
