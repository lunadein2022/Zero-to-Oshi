// 결제 연결. 지금은 시험용(누르면 바로 성공). 실제 결제 대행(토스페이먼츠 · 아임포트 · 앱 마켓 결제 등)을 붙일 때 provider 만 바꾼다.
// 주의: 실제 결제에서는 기기가 지급하면 안 된다 — 서버(엣지 함수)가 영수증을 확인하고 우편으로 지급해야 한다.
import { PRODUCT_BY_ID } from '../game/billing';

export interface PayResult { ok: boolean; receipt?: string; reason?: string }
export interface PaymentProvider { name: string; test: boolean; pay(productId: string, price: number): Promise<PayResult> }
/** 시험용: 결제 없이 바로 성공 */
export const testProvider: PaymentProvider = {
  name: 'test', test: true,
  async pay(productId) { return { ok: true, receipt: `test-${productId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }; },
};
let provider: PaymentProvider = testProvider;
export const setPaymentProvider = (p: PaymentProvider) => { provider = p; };
export const paymentProvider = () => provider;
export async function pay(productId: string): Promise<PayResult> {
  const p = PRODUCT_BY_ID[productId];
  if (!p) return { ok: false, reason: '없는 상품이에요' };
  return provider.pay(productId, p.price);
}
