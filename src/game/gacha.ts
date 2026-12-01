// 뽑기 (배너: src/data/gacha.ts). 종류마다 얻는 것이 다르다:
// 신의상 → 옷장(꾸미기)  · 장비 → 장비 가방  · 동료 → 동료 강화권  · 응원단 → 팬카드 (예전 팬카드 뽑기 그대로)
import { BANNER_BY_ID, BANNERS, CREW_TIX, OUTFIT_FILLER, type Banner, type GachaKind } from '../data/gacha';
import { COS, COS_BY_ID } from '../data/cosmetics';
import { CREW_BY_ID, CREW_RULES } from '../data/crew';
import { GEAR_BY_ID } from '../data/gear';
import { GRADES } from '../data/gearItems';
import { CARD_DEF } from '../data/fans';
import { now } from './clock';
import { equipKey } from './closet';
import { crisisBlocks } from './crisis';
import { addPiece, gearName, newPiece, openSlots } from './gear';
import { addXp, canPull, clv, pull, track } from './progress';
import { rateUpPick } from '../events/runtime';
import { rand } from './store';
import type { GameState, Rarity } from './types';

export interface GachaResult { r: Rarity; icon: string; name: string; isNew?: boolean; note?: string; id?: string; char?: string; sheet?: string; img?: string }

export const bannerOpen = (b: Banner, at = now()) => (!b.starts || at >= Date.parse(b.starts)) && (!b.ends || at < Date.parse(b.ends));
export const bannersOf = (kind: GachaKind, at = now()) => BANNERS.filter((b) => b.kind === kind && bannerOpen(b, at));
export const pityLeft = (s: GameState, b: Banner) => b.pity - ((s.gachaPity?.[b.id] ?? (b.kind === 'squad' ? s.pulls ?? 0 : 0)) % b.pity);
const joinedCrew = (s: GameState) => Object.keys(s.crew ?? {}).filter((id) => clv(s, id) > 0 && CREW_BY_ID[id]);

/** 이번에 낼 값: 응원단은 뽑기권이 있으면 뽑기권부터 */
export function costOf(s: GameState, b: Banner, n: 1 | 10): { cur: 'stars' | 'hearts' | 'tickets'; amount: number } {
  if (b.kind === 'squad' && s.tickets >= n) return { cur: 'tickets', amount: n };
  return { cur: b.cost.cur, amount: n === 10 ? b.cost.ten : b.cost.one };
}
/** 뽑을 수 있나. 못 하면 이유 */
export function pullBlock(s: GameState, id: string, n: 1 | 10): string | null {
  const b = BANNER_BY_ID[id];
  if (!b || !bannerOpen(b)) return '지금은 열려 있지 않은 뽑기예요';
  if (b.kind === 'outfit' && crisisBlocks(s, 'cosPull')) return '💸 생활비 연체 중에는 신의상 뽑기를 할 수 없어요';
  if (b.kind === 'crew' && !joinedCrew(s).length) return '🤝 동료가 합류하면 열려요 (2장)';
  if (b.kind === 'gear' && !openSlots(s).length) return '🎙️ 장비 칸이 열리면 뽑을 수 있어요';
  if (b.kind === 'squad') return canPull(s, n) ? null : '🎫 뽑기권 / 💎 스타가 부족해요';
  const c = costOf(s, b, n);
  return s[c.cur] >= c.amount ? null : `${c.cur === 'hearts' ? '💖 하트' : '💎 스타'} ${c.amount.toLocaleString()} 필요`;
}

function rollRarity(s: GameState, b: Banner, floorSR: boolean): Rarity {
  let x = rand(s);
  for (const [r, p] of b.rates) {
    if (x < p) return floorSR && (r === 'R' || r === 'N') ? 'SR' : r;
    x -= p;
  }
  return floorSR ? 'SR' : 'N';
}
const pick = <T,>(s: GameState, a: T[]) => a[Math.floor(rand(s) * a.length)];
const GRADE_OF: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3 };

/** 신의상 하나 얻기: 새 옷이면 옷장에 (그 캐릭터가 아무 신의상도 안 입고 있으면 바로 입힌다), 중복이면 스타로 */
function grantOutfit(s: GameState, b: Banner, r: Rarity): GachaResult {
  if (r === 'N') {
    const [lo, hi] = OUTFIT_FILLER.hearts;
    const h = lo + Math.floor(rand(s) * (hi - lo + 1));
    s.hearts += h;
    return { r, icon: '💖', name: `하트 꾸러미 ${h}` };
  }
  const pool = r === 'SSR' ? COS.filter((c) => c.banner === b.id)
    : r === 'SR' ? COS.filter((c) => c.look === 'reaction' && !c.banner)
      : COS.filter((c) => !c.char);
  const d = COS_BY_ID[rateUpPick('cos', pool.map((c) => c.id), () => rand(s))];
  s.wardrobe ??= {}; s.equip ??= {};
  const isNew = !s.wardrobe[d.id];
  if (isNew) {
    s.wardrobe[d.id] = 1;
    if (!s.equip[equipKey(d)]) s.equip[equipKey(d)] = d.id;
  } else s.stars += OUTFIT_FILLER.dupStars[r];
  return { r, icon: d.icon, name: d.name, id: d.id, char: d.char, sheet: d.sheet, isNew, note: isNew ? undefined : `중복 → 💎 ${OUTFIT_FILLER.dupStars[r]}` };
}
function grantGear(s: GameState, r: Rarity): GachaResult {
  const p = addPiece(s, newPiece(s, pick(s, openSlots(s)), GRADE_OF[r]));
  return { r, icon: '🎙️', name: gearName(p.slot, p.grade), id: p.id, img: GEAR_BY_ID[p.slot]?.icon, note: GRADES[p.grade].name };
}
function grantCrew(s: GameState, r: Rarity): GachaResult {
  const id = pick(s, joinedCrew(s));
  const d = CREW_BY_ID[id];
  const n = CREW_TIX.per[r];
  if (clv(s, id) >= CREW_RULES.max) {
    s.p += n * CREW_TIX.maxToP;
    return { r, icon: '🤝', name: `${d.role} ${d.name}`, id, img: d.icon, note: `만렙 → 🎟️ P ${n * CREW_TIX.maxToP}` };
  }
  s.crewTix ??= {};
  s.crewTix[id] = (s.crewTix[id] ?? 0) + n;
  return { r, icon: '🤝', name: `${d.role} ${d.name}`, id, img: d.icon, note: `강화권 ×${n}` };
}

/** 뽑기. 못 하면 null */
export function pullBanner(s: GameState, id: string, n: 1 | 10): GachaResult[] | null {
  if (pullBlock(s, id, n)) return null;
  const b = BANNER_BY_ID[id];
  if (b.kind === 'squad') {
    const res = pull(s, n);
    return res && res.map((x) => ({ r: x.r, icon: '🎴', name: CARD_DEF[x.id]?.title ?? x.id, id: x.id, isNew: x.isNew, img: 'fan_' + x.id, note: x.lvUp ? '카드 Lv UP' : undefined }));
  }
  const c = costOf(s, b, n);
  s[c.cur] -= c.amount;
  s.gachaPity ??= {};
  const out: GachaResult[] = [];
  for (let i = 0; i < n; i++) {
    const count = (s.gachaPity[b.id] = (s.gachaPity[b.id] ?? 0) + 1);
    let r = rollRarity(s, b, !!b.tenSR && n === 10 && i === n - 1 && !out.some((o) => o.r === 'SR' || o.r === 'SSR'));
    if (count % b.pity === 0) r = 'SSR'; // 천장
    out.push(b.kind === 'outfit' ? grantOutfit(s, b, r) : b.kind === 'gear' ? grantGear(s, r) : grantCrew(s, r));
  }
  return out;
}

// ===== 동료 강화권 =====
/** 다음 레벨까지 필요한 강화권 (지금 레벨 + 1 장) */
export const crewTixNeed = (s: GameState, id: string) => clv(s, id) + 1;
export const canCrewUpTix = (s: GameState, id: string) => clv(s, id) > 0 && clv(s, id) < CREW_RULES.max && (s.crewTix?.[id] ?? 0) >= crewTixNeed(s, id);
export function crewUpTix(s: GameState, id: string) {
  if (!canCrewUpTix(s, id)) return false;
  s.crewTix![id] -= crewTixNeed(s, id);
  s.crew[id] = clv(s, id) + 1;
  track(s, 'upgrade', 1);
  addXp(s, 10 + s.crew[id] * 4);
  return true;
}
