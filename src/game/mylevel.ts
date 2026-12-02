// 👑 내 레벨: 성장 전체의 중심축. 방송인 레벨 · 끝낸 레슨 · 💰 · 💖 조건을 맞추고 레벨업을 누르면 건설처럼 시간이 걸린다 (💎로 바로 완료).
// 내 레벨이 막는 것: 아이템마다 '뽑은 뒤 올린 별' 수 ≤ 내 레벨, 장소(🔧 공방 …) 레벨 ≤ 내 레벨.
// 레벨업하면 우편으로 💎 · 🎫 · 🛠️. ⚡ 에너지 보석 충전도 여기 (하루 3번, 💎 50 · 100 · 150).
// 수치: public/data/balance.json 의 myLevel
import { BALANCE } from '../data/balance';
import { ENERGY } from './timeflow';
import { now, dateKey } from './clock';
import { myLevel } from './level';
import { sendMail, track } from './progress';
import type { GameState } from './types';

export const ML = BALANCE.myLevel;
export interface MyLevelState { lv: number; doneAt?: number }
const st = (s: GameState): MyLevelState => (s.myLv ??= { lv: 1 });
export const ovLv = (s: GameState) => st(s).lv;
export const ovMax = () => ML.levels.length;
export const ovNext = (s: GameState) => ML.levels[ovLv(s)] as (typeof ML.levels)[number] | undefined;
export const ovBuilding = (s: GameState) => !!st(s).doneAt;
export const lessonsDone = (s: GameState) => s.research?.done?.length ?? 0;
/** 다음 레벨업에 드는 ⭐ (💖 × 비율, 100 단위) */
export const ovStars = (s: GameState) => { const n = ovNext(s); return n ? Math.round((n.hearts * ML.starsPerHeart) / 100) * 100 : 0; };

/** 다음 레벨 조건 하나하나 (화면 표시용) */
export function ovChecks(s: GameState) {
  const n = ovNext(s);
  if (!n) return [];
  return [
    { label: `방송인 Lv.${n.need}`, ok: myLevel(s) >= n.need, now: `Lv.${myLevel(s)}` },
    { label: `레슨 ${n.lessons}개 끝내기`, ok: lessonsDone(s) >= n.lessons, now: `${lessonsDone(s)}개` },
    { label: `💰 ${n.money.toLocaleString()}`, ok: s.money >= n.money, now: '' },
    { label: `💖 ${n.hearts.toLocaleString()}`, ok: s.hearts >= n.hearts, now: '' },
    ...(ovStars(s) ? [{ label: `⭐ ${ovStars(s).toLocaleString()}`, ok: s.stars >= ovStars(s), now: '' }] : []),
  ];
}
export function ovUpBlock(s: GameState): string | null {
  const n = ovNext(s);
  if (!n) return '최고 레벨이에요';
  if (ovBuilding(s)) return '레벨업 진행 중이에요';
  const bad = ovChecks(s).find((c) => !c.ok);
  return bad ? `${bad.label} 필요` : null;
}
/** 레벨업 시작: 자원을 내고 시간이 흐르기 시작 (0분이면 바로) */
export function ovUpStart(s: GameState, at = now()) {
  if (ovUpBlock(s)) return false;
  const n = ovNext(s)!;
  s.money -= n.money; s.hearts -= n.hearts; s.stars -= ovStars(s);
  if (n.min <= 0) finish(s); else st(s).doneAt = at + n.min * 60_000;
  return true;
}
function finish(s: GameState) {
  const m = st(s);
  m.lv++; delete m.doneAt;
  const G = ML.gift;
  sendMail(s, `mylv_${m.lv}`, `👑 내 레벨 Lv.${m.lv} 달성!`, '매니저', { gems: G.gemBase + G.gemPerLv * m.lv, tickets: G.tickets, coupons: G.coupons });
  track(s, 'upgrade', 1);
}
/** 기다림이 끝났으면 레벨업 반영 */
export function ovTick(s: GameState, at = now()) {
  const m = st(s);
  if (m.doneAt && at >= m.doneAt) { finish(s); return true; }
  return false;
}
export const ovLeft = (s: GameState, at = now()) => Math.max(0, (st(s).doneAt ?? at) - at);
export const ovSkipCost = (s: GameState, at = now()) => (ovBuilding(s) ? Math.max(ML.skipMin, Math.ceil((ovLeft(s, at) / 3_600_000) * ML.skipGemsPerHour)) : 0);
export function ovSkip(s: GameState, at = now()) {
  const c = ovSkipCost(s, at);
  if (!c || (s.gems ?? 0) < c) return false;
  s.gems = (s.gems ?? 0) - c;
  finish(s);
  return true;
}
/** 예전 세이브: 지금 방송인 레벨 · 레슨으로 이미 맞춘 레벨까지 (자원 · 시간 없이) */
export function migrateMyLevel(s: GameState) {
  if (s.myLv) return;
  let lv = 1;
  while (lv < ML.levels.length && myLevel(s) >= ML.levels[lv].need && lessonsDone(s) >= ML.levels[lv].lessons) lv++;
  s.myLv = { lv };
}

// ===== ⚡ 에너지 보석 충전 =====
const todayKey = (at: number) => dateKey(at);
export const energyBuys = (s: GameState, at = now()) => (s.energyBuy?.day === todayKey(at) ? s.energyBuy.n : 0);
export const energyGemCost = (s: GameState, at = now()) => ML.energy.gems[energyBuys(s, at)] ?? Infinity;
export function energyBlock(s: GameState, at = now()): string | null {
  if (s.stamina >= ENERGY.max) return '⚡ 에너지가 가득해요';
  if (energyBuys(s, at) >= ML.energy.perDay) return `오늘은 ${ML.energy.perDay}번 모두 충전했어요`;
  if ((s.gems ?? 0) < energyGemCost(s, at)) return `💎 ${energyGemCost(s, at)} 필요`;
  return null;
}
export function buyEnergy(s: GameState, at = now()) {
  if (energyBlock(s, at)) return false;
  s.gems = (s.gems ?? 0) - energyGemCost(s, at);
  s.energyBuy = { day: todayKey(at), n: energyBuys(s, at) + 1 };
  s.stamina = ENERGY.max;
  s.energyAt = at;
  return true;
}
