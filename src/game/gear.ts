// 장비 규칙.
// - 장비 한 개마다: 칸(마이크 …) · 등급(일반 · 고급 · 희귀 · 영웅) · 세대(T1~T6, 얻을 때 방송인 레벨 구간) · 성향(맞는 콘텐츠) · 성장 · 돌깎기 줄 3개.
// - 돌깎기(🔧 공방, 처음부터): 🛠️ 쿠폰 + 💰 를 내고 줄을 골라 누르면 ◆ 성공 / ✕ 실패. 75%에서 시작, 성공 −10%p · 실패 +10%p (25 ~ 75%).
// - 성장: 남는 장비를 재료로 먹여 레벨업(별 1/5칸) → 💠로 별 완성 → 5성이면 💠로 승급 (src/game/growth.ts). 승급하면 등급이 오르고 줄 칸이 늘어난다.
// - 계승(공방 Lv3) · 합성(Lv4) · 성향 재조율(Lv6). 공방 레벨업은 시간이 걸리고 💎로 바로 끝낼 수 있다.
// 수치: public/data/balance.json 의 gearTier · workshop, 이름 · 성향: src/data/gearItems.ts
import { GEAR, GEAR_BY_ID } from '../data/gear';
import { AFF_BY_ID, AFF_DROP, BAD, GEAR_DROP, GEAR_SHOP, GOOD, GRADES, RESULT_TIERS, TIER_NAMES, UPGRADE, type AffId, type Content } from '../data/gearItems';
import { BALANCE } from '../data/balance';
import { GROWTH, RANK_OF } from '../data/growth';
import { now } from './clock';
import { ensureGrowth, getGrowth, gradeUp, nextAction, posOf, starUp } from './growth';
import { myLevel } from './level';
import { ovLv } from './mylevel';
import { rand } from './store';
import { sendMail, track } from './progress';
import type { BonusKind, GameState, GearPiece, Rarity } from './types';

export const GT = BALANCE.gearTier;
export const WS = BALANCE.workshop;
const RAR: Rarity[] = ['N', 'R', 'SR', 'SSR'];
export const rarOf = (grade: number) => RAR[Math.max(0, Math.min(3, grade))];
export const gradeOf = (g: number) => GRADES[Math.max(0, Math.min(GRADES.length - 1, g))];
/** 지금 레벨에서 얻는 장비 세대 (1~6) */
export const tierOf = (s: GameState) => GT.tiers.reduce((t, x, i) => (myLevel(s) >= x.lv ? i + 1 : t), 1);
export const tierMul = (t: number) => GT.tiers[Math.max(0, Math.min(GT.tiers.length - 1, t - 1))].mul;
export const tierLv = (t: number) => GT.tiers[Math.max(0, Math.min(GT.tiers.length - 1, t - 1))].lv;
const feedTier = (t: number) => 1 + GT.feedTier * (t - 1);
export const pieceTier = (p: GearPiece) => p.tier ?? 1;
export const pieceAff = (p: GearPiece): AffId => p.aff ?? 'online';
export const isLife = (p: GearPiece) => GEAR_BY_ID[p.slot]?.kind === 'life';
export const gearName = (slot: string, _grade = 0, tier = 1) => TIER_NAMES[slot]?.[Math.max(0, Math.min(5, tier - 1))] ?? slot;
export const pieceName = (p: GearPiece) => gearName(p.slot, p.grade, pieceTier(p));
const bag = (s: GameState) => (s.gearBag ??= []);
export const pieceById = (s: GameState, id: string) => s.gearBag?.find((p) => p.id === id);
export const isEquipped = (s: GameState, id: string) => Object.values(s.gearEquip ?? {}).includes(id);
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

// ===== 힘 =====
/** 장비 성장 (없으면 만든다) */
export const pieceGrowth = (s: GameState, p: GearPiece) => ensureGrowth(s, 'gear', p.id, rarOf(p.grade));
/** 성향 배율: 이 콘텐츠에 맞으면 ↑, 아니면 ↓ (생활 장비는 늘 1) */
export function affMul(p: GearPiece, content: Content = 'stream') {
  if (isLife(p)) return 1;
  const a = AFF_BY_ID[pieceAff(p)];
  const [fit, miss] = (GT.affMul as Record<string, number[]>)[String(a.fits.length)];
  return a.fits.includes(content) ? fit : miss;
}
/** 장비 성장 배율: (지금 등급 안의) 별 · 레벨 */
export function growMul(s: GameState, p: GearPiece) {
  const g = getGrowth(s, 'gear', p.id);
  return g ? GROWTH.starMul.gear ** g.star * (1 + GROWTH.lvBonus * g.lv) : 1;
}
/** 좋은 줄 배율 = 세대 × 성장 × 성향. 등급의 힘은 줄 칸 수와 칸 세기(GRADES.power)로 따로 들어간다 */
export const pieceMul = (s: GameState, p: GearPiece, content: Content = 'stream') => tierMul(pieceTier(p)) * growMul(s, p) * affMul(p, content);
/** 칸 세기(glv) 배율 = 성장 (세대 · 성향은 좋은 줄에만) */
export const slotMul = (s: GameState, p: GearPiece) => growMul(s, p);
/** 장비 비교 점수 (장착 추천 · 봇) */
export const pieceScore = (s: GameState, p: GearPiece, content: Content = 'stream') =>
  (gradeOf(p.grade).power * 2 + succ(p, 0) + succ(p, 1)) * pieceMul(s, p, content) - succ(p, 2) * 1.5;

// ===== 얻기 =====
function pickAff(s: GameState, src: Content | 'gacha'): AffId {
  const w = Object.entries(AFF_DROP[src]) as [AffId, number][];
  let x = rand(s) * w.reduce((a, [, v]) => a + v, 0);
  for (const [id, v] of w) { if (x < v) return id; x -= v; }
  return w[0][0];
}
export function newPiece(s: GameState, slot: string, grade: number, src: Content | 'gacha' = 'stream', tier = tierOf(s)): GearPiece {
  const a = Math.floor(rand(s) * GOOD.length);
  let b = Math.floor(rand(s) * (GOOD.length - 1)); if (b >= a) b++;
  s.gearSerial = (s.gearSerial ?? 0) + 1;
  return { id: `g${s.gearSerial}`, slot, grade, tier, aff: pickAff(s, src), good: [a, b], bad: Math.floor(rand(s) * BAD.length), marks: [[], [], []], chance: UPGRADE.start, spentP: 0 };
}
/** 장비를 가방에 넣는다. 그 칸이 비어 있으면 바로 장착. 가방이 꽉 차면 장착 안 한 것 중 가장 약한 것을 분해 (💰) */
export function addPiece(s: GameState, p: GearPiece) {
  const B = bag(s);
  if (B.length >= GT.bag) {
    const old = B.filter((x) => !isEquipped(s, x.id)).sort((a, b) => pieceScore(s, a) - pieceScore(s, b))[0];
    if (old) scrapPiece(s, old.id);
  }
  B.push(p);
  pieceGrowth(s, p);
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
export interface GearGain { slot: string; grade: number; id: string; tier?: number; aff?: AffId }
const gain = (p: GearPiece): GearGain => ({ slot: p.slot, grade: p.grade, id: p.id, tier: pieceTier(p), aff: pieceAff(p) });
/** 방송이 끝나면: 업글 전 장비 드랍 (좋은 방송이면 하나 더). 성향은 방송 쪽이 잘 나온다 */
export function streamDrops(s: GameState, good: boolean): GearGain[] {
  const slots = openSlots(s);
  if (!slots.length) return [];
  const rates = GEAR_DROP.rates[Math.min(6, Math.max(1, s.chapter))];
  const n = GEAR_DROP.base + (good ? GEAR_DROP.goodGrade : 0);
  return Array.from({ length: n }, () => gain(addPiece(s, newPiece(s, slots[Math.floor(rand(s) * slots.length)], rollGrade(s, rates), 'stream'))));
}
/** 정해진 등급 장비 하나 (콘서트 · 합방 · 팬미팅 보상). 성향은 그 콘텐츠 쪽이 잘 나온다 */
export function giftPiece(s: GameState, grade: number, src: Content = 'concert'): GearGain {
  const slots = openSlots(s);
  return gain(addPiece(s, newPiece(s, slots[Math.floor(rand(s) * slots.length)] ?? 'mic', grade, src)));
}
/** 합방 · 팬미팅 보상 장비 (등급은 지금 장의 드랍 확률) */
export function contentDrop(s: GameState, src: Content): GearGain | null {
  if (!openSlots(s).length) return null;
  return giftPiece(s, rollGrade(s, GEAR_DROP.rates[Math.min(6, Math.max(1, s.chapter))]), src);
}

// ===== 업글 전 장비 사기 (용돈) =====
export const shopPrice = (grade: number) => GEAR_SHOP.money[grade] ?? Infinity;
export const shopOpen = (s: GameState, grade: number) => grade < 3 || myLevel(s) >= GEAR_SHOP.shopSsrLv;
export const canBuyPiece = (s: GameState, slot: string, grade: number) => openSlots(s).includes(slot) && shopOpen(s, grade) && s.money >= shopPrice(grade);
export function buyPiece(s: GameState, slot: string, grade: number) {
  if (!canBuyPiece(s, slot, grade)) return null;
  s.money -= shopPrice(grade);
  return addPiece(s, newPiece(s, slot, grade, 'gacha'));
}
/** 장비 업글이 생기기 전 세이브: 바로 해 볼 수 있게 업글 전 장비를 선물로 */
export function upgradeGift(s: GameState) {
  if (s.flags.includes('gear_upgrade_gift') || !(s.gearBag ?? []).length) return;
  s.flags.push('gear_upgrade_gift');
  const top = Math.max(0, ...(s.gearBag ?? []).map((p) => p.grade));
  for (const slot of ['mic', 'cam', 'light']) addPiece(s, newPiece(s, slot, top));
  s.noticeQueue.push({ id: 'gear_upgrade_gift', title: '🎁 장비 업글 오픈 선물', speaker: '매니저',
    body: `장비 강화가 '장비 업글'로 바뀌었어요! 지금 쓰던 장비는 업글을 마친 장비로 옮겨 두었어요.\n\n바로 해 볼 수 있게 업글 전 장비 3개(마이크 · 웹캠 · 조명)를 넣어 뒀어요. 장비 탭에서 줄을 골라 업글! 업글 전 장비는 방송이 끝나면 떨어지고, 장비 탭에서 용돈으로 살 수도 있어요.` });
}

// ===== 🔧 장비 공방 =====
export interface Workshop { lv: number; doneAt?: number }
const ws = (s: GameState): Workshop => (s.workshop ??= { lv: 1 });
/** 지어지는 중인 레벨업이 끝났으면 반영 */
export function wsTick(s: GameState, at = now()) {
  const w = ws(s);
  if (w.doneAt && at >= w.doneAt) { w.lv++; delete w.doneAt; return true; }
  return false;
}
export const wsLv = (s: GameState) => ws(s).lv;
export const wsMax = () => WS.levels.length;
export const wsOpen = (s: GameState, f: keyof typeof WS.open) => wsLv(s) >= WS.open[f];
export const wsNext = (s: GameState) => WS.levels[wsLv(s)] as { need: number; money: number; min: number } | undefined;
export const wsBuilding = (s: GameState) => !!ws(s).doneAt;
export function wsUpBlock(s: GameState): string | null {
  const n = wsNext(s);
  if (!n) return '최고 레벨이에요';
  if (wsBuilding(s)) return '공사 중이에요';
  if (wsLv(s) + 1 > ovLv(s)) return `👑 내 레벨 Lv.${wsLv(s) + 1} 필요 (공방은 내 레벨까지)`;
  if (myLevel(s) < n.need) return `방송인 Lv.${n.need} 부터`;
  if (s.money < n.money) return `💰 ${n.money.toLocaleString()} 필요`;
  return null;
}
export function wsUpStart(s: GameState, at = now()) {
  if (wsUpBlock(s)) return false;
  const n = wsNext(s)!;
  s.money -= n.money;
  if (n.min <= 0) ws(s).lv++;
  else ws(s).doneAt = at + n.min * 60_000;
  return true;
}
export const wsLeft = (s: GameState, at = now()) => Math.max(0, (ws(s).doneAt ?? at) - at);
export const wsSkipCost = (s: GameState, at = now()) => (wsBuilding(s) ? Math.max(WS.skipMin, Math.ceil((wsLeft(s, at) / 3_600_000) * WS.skipGemsPerHour)) : 0);
export function wsSkip(s: GameState, at = now()) {
  const c = wsSkipCost(s, at);
  if (!c || (s.gems ?? 0) < c) return false;
  s.gems = (s.gems ?? 0) - c;
  ws(s).doneAt = at;
  wsTick(s, at);
  return true;
}
const stepVal = (list: number[][], lv: number) => list.reduce((v, [l, x]) => (lv >= l ? x : v), 0);
export const inheritRatio = (s: GameState) => WS.inherit[Math.min(WS.inherit.length, wsLv(s)) - 1] ?? 0;
const tapDiscount = (s: GameState) => stepVal(WS.tapDiscount, wsLv(s));
const feedBonus = (s: GameState) => stepVal(WS.feedBonus, wsLv(s));

// ===== 돌깎기 =====
export const tapCost = (s: GameState, p: GearPiece) => ({ coupons: GT.tapCoupons[p.grade] ?? 1, money: Math.round((gradeOf(p.grade).tapMoney * tierMul(pieceTier(p)) * (1 - tapDiscount(s))) / 100) * 100 });
export function tapBlock(s: GameState, id: string, line: number): string | null {
  const p = pieceById(s, id);
  if (!p || lineFull(p, line)) return '이 줄은 다 깎았어요';
  if (!wsOpen(s, 'tap')) return `🔧 공방 Lv.${WS.open.tap} 에서 열려요`;
  const c = tapCost(s, p);
  if ((s.coupons ?? 0) < c.coupons) return `🛠️ 업글쿠폰 ${c.coupons}장 필요`;
  if (s.money < c.money) return `💰 ${c.money.toLocaleString()} 필요`;
  return null;
}
export const canTap = (s: GameState, id: string, line: number) => !tapBlock(s, id, line);
export interface TapResult { ok: boolean; line: number; chance: number; next: number; done: boolean; tier?: 'jackpot' | 'great' | 'ok'; best?: boolean }
/** 줄 하나를 한 번 업글: 지금 확률로 ◆ / ✕, 다음 확률을 바꾼다. 다 끝나면 결과 등급 · 최고 기록 */
export function tapLine(s: GameState, id: string, line: number): TapResult | null {
  const p = pieceById(s, id);
  if (!p || !canTap(s, id, line)) return null;
  const c = tapCost(s, p);
  s.coupons = (s.coupons ?? 0) - c.coupons; s.money -= c.money;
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

// ===== 성장: 재료 먹이기 · 별 · 승급 =====
/** 재료로 먹이면 주는 경험치 */
export const feedExpOf = (s: GameState, p: GearPiece) => Math.round(GT.feedExp[p.grade] * feedTier(pieceTier(p)) * (1 + feedBonus(s)) * 10) / 10;
/** 레벨업 1번(별 1/5칸)에 드는 경험치 · 💰 */
export function segNeed(s: GameState, p: GearPiece) {
  const g = pieceGrowth(s, p), r = RANK_OF[g.grade];
  return { exp: Math.round(GT.segExp[r] * GT.segExpPerStar ** g.star * feedTier(pieceTier(p)) * 10) / 10, money: Math.round(GT.segMoney[r] * tierMul(pieceTier(p))) };
}
/** 재료로 쓸 수 있나 (장착 중 · 자기 자신은 안 됨) */
export const canBeFodder = (s: GameState, targetId: string, id: string) => id !== targetId && !isEquipped(s, id) && !!pieceById(s, id);
function removePiece(s: GameState, id: string) {
  s.gearBag = bag(s).filter((x) => x.id !== id);
  if (s.growth) delete s.growth['gear:' + id];
  for (const [slot, eid] of Object.entries(s.gearEquip ?? {})) if (eid === id) delete s.gearEquip![slot];
  for (const L of Object.values(s.loadouts ?? {})) for (const [slot, eid] of Object.entries(L?.gear ?? {})) if (eid === id) delete L!.gear[slot];
}
/** 장비가 들어 있는 방송 세팅 (일반 방송 = 장착 칸) */
const loadoutOf = (s: GameState, id: string) => (isEquipped(s, id) ? 'stream' : (Object.entries(s.loadouts ?? {}).find(([, L]) => Object.values(L?.gear ?? {}).includes(id))?.[0] as Content | undefined));
/** 재료를 먹인다: 경험치가 쌓이고, 칸마다 💰 를 내며 레벨업. 별 완성(💠) 앞에서 멈추고 남은 경험치는 저장. 오른 칸 수 */
export function feedPiece(s: GameState, targetId: string, fodder: string[]) {
  const p = pieceById(s, targetId);
  if (!p) return null;
  const ids = [...new Set(fodder)].filter((id) => canBeFodder(s, targetId, id));
  if (!ids.length) return null;
  const g = pieceGrowth(s, p);
  let exp = 0;
  for (const id of ids) { exp += feedExpOf(s, pieceById(s, id)!); removePiece(s, id); }
  g.xp = (g.xp ?? 0) + exp;
  const segs = levelWithExp(s, p);
  syncGear(s);
  return { exp, segs };
}
/** 쌓인 경험치로 올릴 수 있는 만큼 레벨업 (💰 가 모자라면 멈춤) */
export function levelWithExp(s: GameState, p: GearPiece) {
  const g = pieceGrowth(s, p);
  let segs = 0;
  for (;;) {
    if (nextAction(g) !== 'lv') break;
    const n = segNeed(s, p);
    if ((g.xp ?? 0) + 1e-9 < n.exp || s.money < n.money) break;
    g.xp = Math.round(((g.xp ?? 0) - n.exp) * 10) / 10; s.money -= n.money; g.lv++; segs++;
  }
  return segs;
}
const mailNo = (s: GameState) => (s.mailSerial = (s.mailSerial ?? 0) + 1);
/** 별 완성 · 승급 (💠). 승급하면 등급 · 줄 칸이 오른다. 보상 쿠폰은 우편 */
export function pieceStar(s: GameState, id: string, what: 'star' | 'grade') {
  const p = pieceById(s, id);
  if (!p) return false;
  const g = pieceGrowth(s, p);
  const coupons = what === 'star' ? starUp(s, g) : gradeUp(s, g);
  if (!coupons) return false;
  p.grade = RANK_OF[g.grade];
  couponMail(s, `${pieceName(p)} ${what === 'star' ? `★${g.star} 완성` : `${gradeOf(p.grade).name} 승급`}`, coupons);
  levelWithExp(s, p);
  track(s, 'upgrade', 1);
  syncGear(s);
  return true;
}
/** 별 완성 · 승급 보상 🛠️ 쿠폰 우편 */
export function couponMail(s: GameState, what: string, coupons: number) {
  sendMail(s, 'cpn_' + mailNo(s), `🛠️ ${what} 보상`, '장비 공방', { coupons });
}

// ===== 계승 (공방 Lv3): 낮은 세대 → 같은 칸 높은 세대로, 키운 별의 일부 + 돌깎기 줄 하나 =====
export const inheritCost = (to: GearPiece) => ({ money: GT.inherit.money * pieceTier(to), coupons: GT.inherit.coupons * pieceTier(to) });
/** 넘어가는 별 수 */
export function inheritStars(s: GameState, from: GearPiece) {
  const g = pieceGrowth(s, from);
  return Math.floor((posOf(g) - RANK_OF[g.base] * 5) * inheritRatio(s));
}
export function inheritBlock(s: GameState, fromId: string, toId: string): string | null {
  const a = pieceById(s, fromId), b = pieceById(s, toId);
  if (!a || !b || a.id === b.id) return '장비를 골라 주세요';
  if (!wsOpen(s, 'inherit')) return `🔧 공방 Lv.${WS.open.inherit} 에서 열려요`;
  if (a.slot !== b.slot) return '같은 칸 장비끼리만 계승해요';
  if (pieceTier(b) <= pieceTier(a)) return '더 높은 세대 장비로만 계승해요';
  const c = inheritCost(b);
  if ((s.coupons ?? 0) < c.coupons) return `🛠️ 업글쿠폰 ${c.coupons}장 필요`;
  if (s.money < c.money) return `💰 ${c.money.toLocaleString()} 필요`;
  return null;
}
/** line: 옮길 좋은 줄(0 · 1). 옛 장비는 사라진다. 받은 별 수 */
export function inheritPiece(s: GameState, fromId: string, toId: string, line?: 0 | 1) {
  if (inheritBlock(s, fromId, toId)) return null;
  const a = pieceById(s, fromId)!, b = pieceById(s, toId)!;
  const c = inheritCost(b);
  s.coupons = (s.coupons ?? 0) - c.coupons; s.money -= c.money;
  const give = inheritStars(s, a);
  const gb = pieceGrowth(s, b);
  const pos = Math.min(20, posOf(gb) + give);
  const r = pos >= 20 ? 3 : Math.floor(pos / 5);
  Object.assign(gb, { grade: RAR[r], star: pos >= 20 ? 5 : pos - r * 5 });
  b.grade = RANK_OF[gb.grade];
  if (line !== undefined) {
    b.good[line] = a.good[line];
    b.marks[line] = a.marks[line].slice(0, cellsOf(b));
  }
  const where = loadoutOf(s, a.id), bWhere = loadoutOf(s, b.id);
  removePiece(s, a.id);
  if (where && !bWhere) { // 옛 장비가 끼워져 있던 세팅에 새 장비를
    if (where === 'stream') s.gearEquip![b.slot] = b.id;
    else s.loadouts![where]!.gear[b.slot] = b.id;
  }
  track(s, 'upgrade', 1);
  syncGear(s);
  return { stars: give };
}

// ===== 합성 (공방 Lv4): 같은 세대 · 같은 등급 3개 → 한 등급 위 1개 =====
export const synthCost = (p: GearPiece) => Math.round((GT.synthMoney[p.grade] ?? Infinity) * pieceTier(p));
export function synthBlock(s: GameState, ids: string[]): string | null {
  if (!wsOpen(s, 'synth')) return `🔧 공방 Lv.${WS.open.synth} 에서 열려요`;
  const ps = [...new Set(ids)].map((id) => pieceById(s, id));
  if (ps.length !== 3 || ps.some((p) => !p)) return '재료 3개를 골라 주세요';
  const [a] = ps as GearPiece[];
  if (ps.some((p) => p!.grade !== a.grade || pieceTier(p!) !== pieceTier(a))) return '같은 세대 · 같은 등급끼리만 합성해요';
  if (a.grade >= 3) return '영웅 장비는 합성할 수 없어요';
  if (ps.some((p) => isEquipped(s, p!.id))) return '장착 중인 장비는 빼고 골라 주세요';
  if (s.money < synthCost(a)) return `💰 ${synthCost(a).toLocaleString()} 필요`;
  return null;
}
/** keepAff: 공방 Lv10 부터, 재료 중 고른 장비의 성향을 물려받는다 */
export function synthPieces(s: GameState, ids: string[], keepAff?: string) {
  if (synthBlock(s, ids)) return null;
  const ps = [...new Set(ids)].map((id) => pieceById(s, id)!);
  const a = ps[0];
  s.money -= synthCost(a);
  const slots = [...new Set(ps.map((p) => p.slot))];
  const slot = slots.length === 1 ? slots[0] : slots[Math.floor(rand(s) * slots.length)];
  const keep = keepAff && wsOpen(s, 'synthPick') ? ps.find((p) => p.id === keepAff) : undefined;
  for (const p of ps) removePiece(s, p.id);
  const np = newPiece(s, slot, a.grade + 1, 'gacha', pieceTier(a));
  if (keep) np.aff = pieceAff(keep);
  addPiece(s, np);
  track(s, 'upgrade', 1);
  return np;
}

// ===== 성향 재조율 (공방 Lv6) =====
export const retuneCost = (p: GearPiece) => ({ money: GT.retune.money * pieceTier(p), coupons: GT.retune.coupons * pieceTier(p) });
export function retuneBlock(s: GameState, id: string, aff: AffId): string | null {
  const p = pieceById(s, id);
  if (!p) return '장비를 골라 주세요';
  if (!wsOpen(s, 'retune')) return `🔧 공방 Lv.${WS.open.retune} 에서 열려요`;
  if (isLife(p)) return '생활 장비는 성향이 없어요';
  if (pieceAff(p) === aff) return '이미 그 성향이에요';
  const c = retuneCost(p);
  if ((s.coupons ?? 0) < c.coupons) return `🛠️ 업글쿠폰 ${c.coupons}장 필요`;
  if (s.money < c.money) return `💰 ${c.money.toLocaleString()} 필요`;
  return null;
}
export function retunePiece(s: GameState, id: string, aff: AffId) {
  if (retuneBlock(s, id, aff)) return false;
  const p = pieceById(s, id)!, c = retuneCost(p);
  s.coupons = (s.coupons ?? 0) - c.coupons; s.money -= c.money;
  p.aff = aff;
  syncGear(s);
  return true;
}

// ===== 장착 · 분해 =====
export function equipPiece(s: GameState, id: string) {
  const p = pieceById(s, id);
  if (!p) return;
  for (const L of Object.values(s.loadouts ?? {})) for (const [slot, eid] of Object.entries(L?.gear ?? {})) if (eid === id) delete L!.gear[slot]; // 중복 금지
  s.gearEquip = { ...(s.gearEquip ?? {}), [p.slot]: id };
  syncGear(s);
}
/** 분해: 💰 조금 (등급 × 세대). 장착 중이면 그 칸이 빈다 */
export function scrapPiece(s: GameState, id: string) {
  const p = pieceById(s, id);
  if (!p) return 0;
  const back = Math.round((GT.scrapMoney[p.grade] ?? 0) * tierMul(pieceTier(p)));
  s.money += back;
  removePiece(s, id);
  syncGear(s);
  return back;
}

// ===== 효과 =====
const equippedPieces = (s: GameState) => Object.values(s.gearEquip ?? {}).map((id) => pieceById(s, id)).filter((p): p is GearPiece => !!p);
/** 칸에 장착한 장비 */
export const equippedIn = (s: GameState, slot: string) => { const id = s.gearEquip?.[slot]; return id ? pieceById(s, id) : undefined; };
/** 장착 장비 줄 보너스 (종류별 합, 나쁜 줄은 빼기). 좋은 줄에는 장비 배율(세대 · 성장 · 성향) */
export function gearBonus(s: GameState, kind: BonusKind, content: Content = 'stream') {
  let b = 0;
  for (const p of equippedPieces(s)) {
    const m = pieceMul(s, p, content);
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
    const p = newPiece(s, g.id, grade, 'stream', tierOf(s));
    p.aff = 'online';
    const n = gradeOf(grade).cells;
    p.marks = [Array.from({ length: n }, (_, i) => (i % 2 ? 0 : 1)), Array.from({ length: n }, (_, i) => (i % 2 ? 1 : 0)), Array.from({ length: n }, (_, i) => (i % 3 ? 0 : 1))];
    addPiece(s, p);
  }
  delete s.gearInv; delete s.gearLtd; delete s.gearPulls;
  syncGear(s);
}
/** 3.47 이전 장비: 세대(지금 레벨 구간) · 성향(온라인 겸용) · 장비별 성장(칸 성장을 장착 장비로) · 공방 · 쿠폰 선물 */
export function migrateGearV2(s: GameState) {
  if (s.flags.includes('gear_v2')) return;
  s.flags.push('gear_v2');
  const t = tierOf(s);
  const tapped = (s.gearBag ?? []).some((p) => p.marks.some((m) => m.length));
  for (const p of s.gearBag ?? []) { p.tier ??= t; p.aff ??= 'online'; }
  for (const slot of GEAR.map((g) => g.id)) {
    const k = 'gear:' + slot, old = s.growth?.[k] as unknown as { star: number; lv: number; v?: number } | undefined;
    if (!old || old.v === 2) continue;
    delete s.growth![k];
    const p = equippedIn(s, slot);
    if (p) { const g = pieceGrowth(s, p); g.star = Math.max(0, Math.min(4, (old.star ?? 1) - 1)); g.lv = Math.max(0, Math.min(4, (old.lv ?? 1) - 1)); }
  }
  for (const p of s.gearBag ?? []) pieceGrowth(s, p);
  s.workshop ??= { lv: tapped || s.flags.includes('gear_upgrade_gift') ? WS.open.tap : 1 };
  sendMail(s, 'coupon_gift', '🛠️ 장비 공방 오픈 선물', '장비 공방', { coupons: 20 });
  syncGear(s);
}
