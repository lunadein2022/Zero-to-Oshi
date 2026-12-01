// 💎 결제 상품. 지금은 '누르면 바로 지급'(시험용) — 실제 결제는 src/server/billing.ts 의 결제 대행 연결만 바꾸면 된다.
// 실제 결제를 붙일 때: 결제 대행사 → 웹훅 → 엣지 함수가 영수증 확인 → purchases 표에 기록 → 서버 우편으로 지급 (supabase/migrations 5단계 참고)
import type { GameState, Reward } from './types';

export interface Product { id: string; name: string; price: number; reward: Reward; desc: string; once?: boolean; badge?: string; daily?: { days: number; reward: Reward } }
export const PRODUCTS: Product[] = [
  { id: 'starter', name: '🌱 스타트팩', price: 4900, once: true, badge: '1회 한정', desc: '처음 시작할 때 든든하게', reward: { gems: 1500, tickets: 20, hearts: 10000, coupons: 30 } },
  { id: 'pass', name: '🗓️ 한 달 보석 패스', price: 5500, badge: '매일', desc: '바로 💎300 + 30일 동안 매일 💎100 (우편)', reward: { gems: 300 }, daily: { days: 30, reward: { gems: 100 } } },
  { id: 'gem300', name: '💎 보석 300', price: 3300, desc: '', reward: { gems: 300 } },
  { id: 'gem1000', name: '💎 보석 1,000 (+100)', price: 11000, desc: '보너스 100', reward: { gems: 1100 } },
  { id: 'gem3300', name: '💎 보석 3,300 (+500)', price: 33000, desc: '보너스 500', reward: { gems: 3800 } },
  { id: 'gem6800', name: '💎 보석 6,800 (+1,400)', price: 66000, badge: '인기', desc: '보너스 1,400', reward: { gems: 8200 } },
];
export const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p])) as Record<string, Product>;
export const bought = (s: GameState, id: string) => (s.purchases ?? []).filter((p) => p.id === id).length;
export const canBuyProduct = (s: GameState, id: string) => !!PRODUCT_BY_ID[id] && !(PRODUCT_BY_ID[id].once && bought(s, id) > 0);
/** 결제가 끝난 뒤 지급 (영수증 receipt 는 결제 대행이 준 것, 시험용은 'test-…') */
export function grantProduct(s: GameState, id: string, receipt: string, at = Date.now()) {
  const p = PRODUCT_BY_ID[id];
  if (!p || !canBuyProduct(s, id) || (s.purchases ?? []).some((x) => x.receipt === receipt)) return false;
  s.purchases = [...(s.purchases ?? []), { id, receipt, at }].slice(-200);
  s.mail ??= []; s.claimed ??= [];
  s.mail.push({ id: `buy_${receipt}`, title: `💎 구매 완료: ${p.name}`, from: '상점', reward: p.reward, day: s.day });
  if (p.daily) s.passUntil = Math.max(s.passUntil ?? s.day, s.day) + p.daily.days;
  return true;
}
/** 보석 패스: 하루(= 게임 한 달)에 한 번 우편 */
export function passDaily(s: GameState) {
  if (!s.passUntil || s.day > s.passUntil || s.passDay === s.day) return;
  s.passDay = s.day;
  const p = PRODUCTS.find((x) => x.daily)!;
  s.mail ??= []; s.claimed ??= [];
  s.mail.push({ id: `pass_${s.day}`, title: `🗓️ 보석 패스 (${s.passUntil - s.day}일 남음)`, from: '상점', reward: p.daily!.reward, day: s.day });
}
