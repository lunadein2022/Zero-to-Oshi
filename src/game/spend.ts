// 쌓이기만 하던 재화를 쓸 곳 (3.56 경제 정리)
// - 📣 유료 광고 (폰): 💰 + ⭐ 를 내면 다음 방송 몇 번 새 팔로워 +%. 실제 하루 한 번. 값은 팔로워에 비례 → 후반 💰 이 쌓이지 않게
// - 💖 애청자 선물 (보물창고 카드): 💖 로 응원단 팬의 애청 레벨을 올린다 → 응원단 보너스 ↑ ('기억되는 시청자'와 가까워지기)
// 수치: public/data/balance.json 의 spend
import { BALANCE } from '../data/balance';
import { dateKey } from './clock';
import { gainTrack } from './recap';
import type { GameState } from './types';

export const SP = BALANCE.spend;
// ===== 📣 유료 광고 =====
export const promoCost = (s: GameState) => ({
  // 초반엔 싸게(팔로워 1만 명까지 1명당 60원), 그 위로는 가파르게(200원) → 중반엔 쓸 만하고, 후반엔 쌓인 💰 을 쓴다
  money: Math.round(Math.max(SP.promo.moneyMin, Math.min(s.followers, SP.promo.earlyUpTo) * SP.promo.moneyEarly + Math.max(0, s.followers - SP.promo.earlyUpTo) * SP.promo.moneyPerFollower) / 1000) * 1000,
  stars: Math.round(Math.max(SP.promo.starsMin, s.followers * SP.promo.starsPerFollower) / 100) * 100,
});
export const promoActive = (s: GameState) => (s.promo?.n ?? 0) > 0;
export function promoBlock(s: GameState): string | null {
  if (s.promo?.day === dateKey()) return '광고는 하루에 한 번이에요';
  if (promoActive(s)) return `광고 효과가 아직 ${s.promo!.n}번 남았어요`;
  const c = promoCost(s);
  if (s.money < c.money) return `💰 ${c.money.toLocaleString()} 필요`;
  if (s.stars < c.stars) return `⭐ ${c.stars.toLocaleString()} 필요`;
  return null;
}
export function buyPromo(s: GameState) {
  if (promoBlock(s)) return false;
  const c = promoCost(s);
  s.money -= c.money; s.stars -= c.stars;
  s.monthSpend = (s.monthSpend ?? 0) + c.money;
  s.promo = { day: dateKey(), n: SP.promo.streams };
  return true;
}
/** 새 팔로워 배율 (방송 계산에 곱한다) */
export const promoFollowMul = (s: GameState) => (promoActive(s) ? 1 + SP.promo.follow : 1);
/** 방송이 끝나면 한 번 줄인다 */
export function consumePromo(s: GameState) { if (s.promo && s.promo.n > 0) s.promo.n--; }

// ===== 💖 애청자 선물 =====
export const giftCost = (s: GameState, id: string) => SP.fanGift.heartsPerLv * (s.fanExp?.[id]?.lv ?? 1);
export function giftBlock(s: GameState, id: string): string | null {
  if (!s.cards?.[id]) return '아직 만나지 못한 팬이에요';
  if (s.hearts < giftCost(s, id)) return `💖 ${giftCost(s, id).toLocaleString()} 필요`;
  return null;
}
/** 선물하고 애청 레벨이 올랐으면 true */
export function giftFan(s: GameState, id: string) {
  if (giftBlock(s, id)) return null;
  s.hearts -= giftCost(s, id);
  s.fanExp ??= {};
  const tr = (s.fanExp[id] ??= { lv: 1, xp: 0 });
  const snap = gainTrack(tr, SP.fanGift.xp, (lv) => lv * BALANCE.fanGrowth.fanNeed);
  return { up: snap.lv > snap.before, lv: tr.lv, xp: tr.xp, need: tr.lv * BALANCE.fanGrowth.fanNeed };
}

// ===== 🎟️ P → ⭐ 옮기기 (예전 저장) =====
export function migratePoints(s: GameState) {
  if (s.flags.includes('p_to_stars')) return;
  s.flags.push('p_to_stars');
  if (s.p > 0) {
    s.noticeQueue.push({ id: 'p_to_stars', title: '🎟️ P가 ⭐ 별로 합쳐졌어요', body: `가지고 있던 P ${s.p.toLocaleString()}을 ⭐ 별로 그대로 옮겼어요.\n이제 방송 후원 포인트는 ⭐로 들어오고, 굿즈 제작 · 신의상 의뢰 · 👑 내 레벨업 · 📣 광고에 ⭐를 써요.` });
    s.stars += s.p;
    s.p = 0;
  }
}
