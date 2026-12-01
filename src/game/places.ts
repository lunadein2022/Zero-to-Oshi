// 🏙️ 동네 장소: 🏠 내 방 · 🏥 병원 · 🛒 상점 (🔧 장비 공방은 src/game/gear.ts). 장소마다 레벨이 있고 💰 + 대기 시간으로 올린다 (💎 즉시 완료).
// 장소 레벨은 👑 내 레벨까지. 수치: public/data/balance.json 의 places
import { BALANCE } from '../data/balance';
import { CRISIS } from '../data/rules';
import { dateKey, now } from './clock';
import { addPiece, newPiece, openSlots, tierMul, tierOf } from './gear';
import { myLevel } from './level';
import { ovLv } from './mylevel';
import { rand } from './store';
import type { GameState } from './types';

export const PL = BALANCE.places;
export type PlaceId = 'room' | 'hospital' | 'shop';
export const PLACES: { id: PlaceId; name: string; icon: string; desc: string }[] = [
  { id: 'room', name: '내 방', icon: '🏠', desc: '청결을 지키면 멘탈 ↑ · 레벨이 오르면 덜 더러워지고 방치 선물 ↑' },
  { id: 'hospital', name: '병원', icon: '🏥', desc: '번아웃 · 쓰러짐 빨리 회복, 💉 수액으로 ⚡, 진료비 할인' },
  { id: 'shop', name: '상점', icon: '🛒', desc: '💖 하트 묶음 · 🛠️ 업글쿠폰 · 🎁 장비 상자' },
];
export interface PlaceState { lv: number; doneAt?: number }
const st = (s: GameState, id: PlaceId): PlaceState => { s.places ??= {}; return (s.places[id] ??= { lv: 1 }); };
export const placeOpen = (s: GameState, id: PlaceId) => myLevel(s) >= PL.open[id];
export const placeLv = (s: GameState, id: PlaceId) => (placeOpen(s, id) ? st(s, id).lv : 0);
export const placeNext = (s: GameState, id: PlaceId) => PL.levels[st(s, id).lv] as { money: number; min: number } | undefined;
export const placeBuilding = (s: GameState, id: PlaceId) => !!st(s, id).doneAt;
export const placeLeft = (s: GameState, id: PlaceId, at = now()) => Math.max(0, (st(s, id).doneAt ?? at) - at);
export function placeUpBlock(s: GameState, id: PlaceId): string | null {
  if (!placeOpen(s, id)) return `방송인 Lv.${PL.open[id]} 부터 열려요`;
  const n = placeNext(s, id);
  if (!n) return '최고 레벨이에요';
  if (placeBuilding(s, id)) return '공사 중이에요';
  if (st(s, id).lv + 1 > ovLv(s)) return `👑 내 레벨 Lv.${st(s, id).lv + 1} 필요 (장소는 내 레벨까지)`;
  if (s.money < n.money) return `💰 ${n.money.toLocaleString()} 필요`;
  return null;
}
export function placeUp(s: GameState, id: PlaceId, at = now()) {
  if (placeUpBlock(s, id)) return false;
  const n = placeNext(s, id)!;
  s.money -= n.money;
  if (n.min <= 0) st(s, id).lv++; else st(s, id).doneAt = at + n.min * 60_000;
  return true;
}
/** 공사가 끝났으면 반영 (모든 장소) */
export function placesTick(s: GameState, at = now()) {
  let any = false;
  for (const p of PLACES) { const x = st(s, p.id); if (x.doneAt && at >= x.doneAt) { x.lv++; delete x.doneAt; any = true; } }
  return any;
}
export const placeSkipCost = (s: GameState, id: PlaceId, at = now()) => (placeBuilding(s, id) ? Math.max(BALANCE.workshop.skipMin, Math.ceil((placeLeft(s, id, at) / 3_600_000) * BALANCE.workshop.skipGemsPerHour)) : 0);
export function placeSkip(s: GameState, id: PlaceId, at = now()) {
  const c = placeSkipCost(s, id, at);
  if (!c || (s.gems ?? 0) < c) return false;
  s.gems = (s.gems ?? 0) - c;
  const x = st(s, id); x.lv++; delete x.doneAt;
  return true;
}

// ===== 🏠 내 방: 청결 =====
const R = PL.room;
export const clean = (s: GameState) => s.room?.clean ?? 100;
const lvMul = (s: GameState) => 1 - R.decayCutPerLv * (Math.max(1, placeLv(s, 'room')) - 1);
export type RoomMood = 'shiny' | 'ok' | 'messy' | 'filthy';
export const roomMood = (s: GameState): RoomMood => (clean(s) >= 70 ? 'shiny' : clean(s) >= 40 ? 'ok' : clean(s) >= 20 ? 'messy' : 'filthy');
/** 바닥에 떨어진 쓰레기 수 (하나 치울 때마다 청결 +perTrash) */
export const trashCount = (s: GameState) => Math.ceil(Math.max(0, 100 - clean(s)) / R.perTrash);
function setClean(s: GameState, v: number) { s.room = { ...(s.room ?? { clean: 100 }), clean: Math.max(0, Math.min(100, Math.round(v))) }; }
/** 달이 바뀔 때: 지난 날마다 더러워지고, 청결에 따라 멘탈 ± */
export function roomDaily(s: GameState, days: number) {
  setClean(s, clean(s) - R.dayDecay * days * lvMul(s));
  const m = roomMood(s);
  if (m === 'shiny') s.mental = Math.min(100, s.mental + R.goodMental);
  else if (m === 'messy' || m === 'filthy') s.mental = Math.max(0, s.mental - R.badMental);
}
export const roomStream = (s: GameState) => setClean(s, clean(s) - R.streamDecay * lvMul(s));
/** 쓰레기 하나 치우기. 다 치우면 하루 한 번 💖 + 멘탈 */
export function tidy(s: GameState) {
  if (!trashCount(s)) return null;
  setClean(s, clean(s) + R.perTrash);
  if (!trashCount(s) && s.room!.bonusDay !== s.day) {
    s.room!.bonusDay = s.day;
    const hearts = R.cleanHearts * Math.max(1, placeLv(s, 'room'));
    s.hearts += hearts; s.mental = Math.min(100, s.mental + 3);
    return { done: true, hearts };
  }
  return { done: false, hearts: 0 };
}
/** 방치 하트 배율 · 상한 추가 시간 · 방송 품질 (지저분하면 −) */
export const roomIdleMul = (s: GameState) => (clean(s) < 40 ? 1 - R.badIdle : 1);
export const roomIdleCapH = (s: GameState) => R.idleCapPerLv * (Math.max(1, placeLv(s, 'room')) - 1);
export const roomQuality = (s: GameState) => (clean(s) < 20 ? -R.messQuality : 0);

// ===== 🏥 병원 =====
const H = PL.hospital;
const income = (s: GameState) => s.lastIncome ?? 0;
const hLv = (s: GameState) => Math.max(1, placeLv(s, 'hospital'));
export const treatCut = (s: GameState) => H.treatCut[0] + ((H.treatCut[1] - H.treatCut[0]) * (hLv(s) - 1)) / 9;
export const treatCost = (s: GameState) => Math.max(H.treatMin, Math.round((income(s) * H.treatPct) / 1000) * 1000);
/** 병원에서 줄일 수 있는 위기 (대기형: 번아웃 · 쓰러짐) */
export const treatable = (s: GameState) => !!s.crisis && (s.crisis.id === 'burnout' || s.crisis.id === 'collapse') && s.crisis.until !== undefined && !s.crisis.treated;
export function treatBlock(s: GameState): string | null {
  if (!placeOpen(s, 'hospital')) return `🏥 병원은 방송인 Lv.${PL.open.hospital} 부터`;
  if (!treatable(s)) return '병원에서 치료할 위기가 없어요';
  if (s.money < treatCost(s)) return `💰 ${treatCost(s).toLocaleString()} 필요`;
  return null;
}
export function treat(s: GameState, at = now()) {
  if (treatBlock(s)) return false;
  s.money -= treatCost(s);
  const c = s.crisis!;
  c.until = at + Math.max(0, c.until! - at) * (1 - treatCut(s));
  c.treated = true;
  return true;
}
export const ivAmount = (s: GameState) => H.iv + H.ivPerLv * (hLv(s) - 1);
export const ivCost = (s: GameState) => Math.round((H.ivBase + income(s) * H.ivPct) / 1000) * 1000;
export const ivLeft = (s: GameState, at = now()) => Math.max(0, (s.hospital?.ivAt ?? 0) + H.ivHours * 3_600_000 - at);
export function ivBlock(s: GameState, at = now()): string | null {
  if (!placeOpen(s, 'hospital')) return `🏥 병원은 방송인 Lv.${PL.open.hospital} 부터`;
  if (ivLeft(s, at) > 0) return '다음 수액까지 기다려요';
  if (s.money < ivCost(s)) return `💰 ${ivCost(s).toLocaleString()} 필요`;
  return null;
}
export function iv(s: GameState, at = now()) {
  if (ivBlock(s, at)) return false;
  s.money -= ivCost(s);
  s.stamina = Math.min(BALANCE.energy.max, s.stamina + ivAmount(s));
  s.hospital = { ...(s.hospital ?? {}), ivAt: at };
  return true;
}
/** 감기 · 디스크 진료비 할인 (병원 레벨) */
export const medDiscount = (s: GameState) => (placeOpen(s, 'hospital') ? Math.min(H.discountMax, H.discountPerLv * hLv(s)) : 0);

// ===== 🛒 상점 =====
export type ShopItem = (typeof PL.shop.items)[number] & { gems?: number; money?: number; tierMul?: boolean };
const SHOP = PL.shop.items as ShopItem[];
export const shopItems = (s: GameState) => SHOP.filter((x) => placeLv(s, 'shop') >= x.lv);
export const shopLocked = (s: GameState) => SHOP.filter((x) => placeLv(s, 'shop') < x.lv);
const buys = (s: GameState, at = now()) => (s.shopBuys?.day === dateKey(at) ? s.shopBuys.n : {});
export const shopLimit = (s: GameState, it: ShopItem) => it.limit + PL.shop.limitUp.filter((l) => placeLv(s, 'shop') >= l).length;
export const shopLeft = (s: GameState, it: ShopItem, at = now()) => shopLimit(s, it) - (buys(s, at)[it.id] ?? 0);
export const shopPriceOf = (s: GameState, it: ShopItem) => ({ gems: it.gems ?? 0, money: Math.round(((it.money ?? 0) * (it.tierMul ? tierMul(tierOf(s)) : 1)) / 1000) * 1000 });
export function shopBlock(s: GameState, id: string, at = now()): string | null {
  const it = SHOP.find((x) => x.id === id);
  if (!it || !placeOpen(s, 'shop')) return `🛒 상점은 방송인 Lv.${PL.open.shop} 부터`;
  if (placeLv(s, 'shop') < it.lv) return `🛒 상점 Lv.${it.lv} 에서 팔아요`;
  if (shopLeft(s, it, at) <= 0) return '오늘은 다 샀어요';
  const p = shopPriceOf(s, it);
  if ((s.gems ?? 0) < p.gems) return `💎 ${p.gems} 필요`;
  if (s.money < p.money) return `💰 ${p.money.toLocaleString()} 필요`;
  if (id === 'gearBox' && !openSlots(s).length) return '장비 칸이 아직 없어요';
  return null;
}
/** 사기. 얻은 것 설명 */
export function shopBuy(s: GameState, id: string, at = now()): string | null {
  if (shopBlock(s, id, at)) return null;
  const it = SHOP.find((x) => x.id === id)!;
  const p = shopPriceOf(s, it);
  s.gems = (s.gems ?? 0) - p.gems; s.money -= p.money;
  const b = buys(s, at);
  s.shopBuys = { day: dateKey(at), n: { ...b, [id]: (b[id] ?? 0) + 1 } };
  if (id === 'hearts') { s.hearts += 1000; return '💖 1,000'; }
  if (id === 'cpnGem' || id === 'cpnMoney') { s.coupons = (s.coupons ?? 0) + 10; return '🛠️ 업글쿠폰 10장'; }
  const x = rand(s), grade = x < 0.05 ? 3 : x < 0.3 ? 2 : 1;
  const slots = openSlots(s);
  const piece = addPiece(s, newPiece(s, slots[Math.floor(rand(s) * slots.length)], grade, 'gacha'));
  return `🎁 장비 T${piece.tier} ${['일반', '고급', '희귀', '영웅'][grade]}`;
}
export const crisisName = (s: GameState) => (s.crisis ? CRISIS[s.crisis.id].name : '');
