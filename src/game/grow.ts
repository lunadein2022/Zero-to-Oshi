// 성장 화면이 쓰는 것: 키울 수 있는 것 목록 · 레벨/별/등급 올리기 · 예전 세이브 옮기기
import { CARD_DEF } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { CREW } from '../data/crew';
import { GEAR, GEAR_BY_ID } from '../data/gear';
import { ensureGrowth, getGrowth, gradeUp, levelUp, starUp, type Domain, type Growth } from './growth';
import { openSlots } from './gear';
import { addXp, track } from './progress';
import type { GameState, Rarity } from './types';

export interface Growable { domain: Domain; id: string; name: string; sub: string; img?: string; char?: string; sheet?: string; icon?: string; base: Rarity; g: Growth }
export const DOMAIN_LABEL: Record<Domain, string> = { card: '응원단 팬카드', look: '신의상 · 꾸미기', crew: '동료', gear: '장비 칸' };

/** 키울 수 있는 것 (영역별) */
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
  const open = openSlots(s);
  return GEAR.filter((x) => open.includes(x.id)).map((x) => ({ domain, id: x.id, name: GEAR_BY_ID[x.id].name, sub: '이 칸에 장착한 장비의 좋은 줄 · 칸 세기에 곱해져요', img: x.icon, base: 'R' as Rarity, g: ensureGrowth(s, 'gear', x.id, 'R') }));
}

/** 레벨 · 별 · 등급 올리기. 카드는 별이 오르면 카드 Lv(콘서트 조건 · 표시)도 별에 맞춘다 */
export function grow(s: GameState, domain: Domain, id: string, what: 'lv' | 'star' | 'grade') {
  const g = getGrowth(s, domain, id);
  if (!g) return false;
  const ok = what === 'lv' ? levelUp(s, g) : what === 'star' ? starUp(g) : gradeUp(s, domain, g);
  if (!ok) return false;
  if (domain === 'card' && s.cards[id]) s.cards[id].lv = g.star;
  if (what !== 'lv') { track(s, 'upgrade', 1); addXp(s, what === 'grade' ? 120 : 30); }
  return true;
}
