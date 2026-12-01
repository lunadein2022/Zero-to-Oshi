// 성장 화면이 쓰는 것: 키울 수 있는 것 목록 · 레벨업(하트 · 중복) · 별 완성 · 승급
// 장비는 재료 장비로 키운다 (🔧 공방: src/game/gear.ts)
import { CARD_DEF } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { CREW } from '../data/crew';
import { cardLvOf, ensureGrowth, getGrowth, gradeUp, levelUp, starUp, type Domain, type Growth } from './growth';
import { couponMail } from './gear';
import { addXp, track } from './progress';
import type { GameState, Rarity } from './types';

export interface Growable { domain: Domain; id: string; name: string; sub: string; img?: string; char?: string; sheet?: string; icon?: string; base: Rarity; g: Growth }
export const DOMAIN_LABEL: Record<Domain, string> = { card: '응원단 팬카드', look: '신의상 · 꾸미기', crew: '동료', gear: '장비' };

/** 키울 수 있는 것 (영역별, 장비 제외) */
export function growables(s: GameState, domain: Domain): Growable[] {
  if (domain === 'card') return Object.keys(s.cards ?? {}).filter((id) => CARD_DEF[id]).map((id) => {
    const d = CARD_DEF[id];
    return { domain, id, name: d.title, sub: d.kind, img: 'fan_' + id, base: d.r, g: ensureGrowth(s, 'card', id, d.r) };
  });
  if (domain === 'look') return Object.keys(s.wardrobe ?? {}).filter((id) => COS_BY_ID[id]).map((id) => {
    const d = COS_BY_ID[id];
    return { domain, id, name: d.name, sub: d.desc, char: d.char, sheet: d.sheet, icon: d.icon, base: d.r, g: ensureGrowth(s, 'look', id, d.r) };
  });
  if (domain === 'crew') return CREW.filter((d) => (s.crew?.[d.id] ?? 0) > 0).map((d) => ({ domain, id: d.id, name: `${d.role} ${d.name}`, sub: d.eff, img: d.icon, base: 'R' as Rarity, g: ensureGrowth(s, 'crew', d.id, 'R') }));
  return [];
}

const NAME: Record<Exclude<Domain, 'gear'>, (id: string) => string> = {
  card: (id) => CARD_DEF[id]?.title ?? id, look: (id) => COS_BY_ID[id]?.name ?? id, crew: (id) => CREW.find((c) => c.id === id)?.name ?? id,
};
/** 레벨업(💖 · 중복) · 별 완성 · 승급(💠). 별 · 승급 보상 🛠️ 쿠폰은 우편. 카드는 카드 Lv(콘서트 조건 · 표시)도 맞춘다 */
export function grow(s: GameState, domain: Domain, id: string, what: 'lv' | 'dup' | 'star' | 'grade') {
  const g = getGrowth(s, domain, id);
  if (!g || domain === 'gear') return false;
  let coupons = 0, ok = false;
  if (what === 'lv' || what === 'dup') ok = levelUp(s, g, what === 'dup');
  else { coupons = what === 'star' ? starUp(s, g) : gradeUp(s, g); ok = coupons > 0; }
  if (!ok) return false;
  if (domain === 'card' && s.cards[id]) s.cards[id].lv = cardLvOf(g);
  if (coupons) {
    couponMail(s, `${NAME[domain](id)} ${what === 'star' ? `★${g.star} 완성` : `${g.grade} 승급`}`, coupons);
    track(s, 'upgrade', 1); addXp(s, what === 'grade' ? 120 : 30);
  }
  return true;
}
