// 뽑기 (배너: src/data/gacha.ts). 신의상 · 동료 · 응원단은 🎫 뽑기권부터, 장비는 💖 하트부터. 모자라면 💎 보석.
// 얻는 것: 신의상 → 옷장  · 장비 → 장비 가방 (지금 세대)  · 동료 → 동료 중복 개수  · 응원단 → 팬카드
// 중복은 개수를 센다. 모이면 무료 레벨업 (src/game/growth.ts · src/game/grow.ts)
import { BANNER_BY_ID, BANNERS, OUTFIT_FILLER, type Banner, type GachaKind } from '../data/gacha';
import { COS, COS_BY_ID } from '../data/cosmetics';
import { CREW_BY_ID } from '../data/crew';
import { GEAR_BY_ID } from '../data/gear';
import { GRADES } from '../data/gearItems';
import { GROWTH } from '../data/growth';
import { BALANCE } from '../data/balance';
import { CARD_DEF } from '../data/fans';
import { now } from './clock';
import { equipKey } from './closet';
import { crisisBlocks } from './crisis';
import { addPiece, newPiece, openSlots, pieceName, tierOf } from './gear';
import { addDup, dupNeed, ensureGrowth, getGrowth, type Domain } from './growth';
import { canPay, clv, pay, pull, pullCost } from './progress';
import { rateUpPick } from '../events/runtime';
import { rand } from './store';
import type { GameState, Rarity } from './types';

export interface GachaResult { r: Rarity; icon: string; name: string; isNew?: boolean; note?: string; id?: string; char?: string; sheet?: string; img?: string }

export const bannerOpen = (b: Banner, at = now()) => (!b.starts || at >= Date.parse(b.starts)) && (!b.ends || at < Date.parse(b.ends));
export const bannersOf = (kind: GachaKind, at = now()) => BANNERS.filter((b) => b.kind === kind && bannerOpen(b, at));
export const pityLeft = (s: GameState, b: Banner) => b.pity - ((s.gachaPity?.[b.id] ?? (b.kind === 'squad' ? s.pulls ?? 0 : 0)) % b.pity);
const joinedCrew = (s: GameState) => Object.keys(s.crew ?? {}).filter((id) => clv(s, id) > 0 && CREW_BY_ID[id]);

export interface PullPay { tickets: number; gems: number; hearts?: number }
/** 장비 뽑기: 💖 하트부터 (10회는 하트가 충분하면 10회 값), 모자란 횟수만큼 💎 */
function heartCost(s: GameState, b: Banner, n: 1 | 10): PullPay {
  const H = BALANCE.gearTier.gachaHearts;
  if (n === 10 && s.hearts >= H.ten) return { tickets: 0, gems: 0, hearts: H.ten };
  const k = Math.min(n, Math.floor(s.hearts / H.one)), rest = n - k;
  return { tickets: 0, hearts: k * H.one, gems: rest === 10 ? b.cost.ten : rest * b.cost.one };
}
/** 이번에 낼 값: 뽑기권 몇 장(장비는 하트) + 보석 얼마 */
export const costOf = (s: GameState, b: Banner, n: 1 | 10): PullPay => (b.kind === 'gear' ? heartCost(s, b, n) : pullCost(s, n, b.cost.one, b.cost.ten));
const payAll = (s: GameState, c: PullPay) => { pay(s, c); if (c.hearts) s.hearts -= c.hearts; };
/** 뽑을 수 있나. 못 하면 이유 */
export function pullBlock(s: GameState, id: string, n: 1 | 10): string | null {
  const b = BANNER_BY_ID[id];
  if (!b || !bannerOpen(b)) return '지금은 열려 있지 않은 뽑기예요';
  if (b.kind === 'outfit' && crisisBlocks(s, 'cosPull')) return '💸 생활비 연체 중에는 신의상 뽑기를 할 수 없어요';
  if (b.kind === 'crew' && !joinedCrew(s).length) return '🤝 동료가 합류하면 열려요 (2장)';
  if (b.kind === 'gear' && !openSlots(s).length) return '🎙️ 장비 칸이 열리면 뽑을 수 있어요';
  const c = costOf(s, b, n);
  return canPay(s, c) ? null : `${b.kind === 'gear' ? '💖 하트가' : '🎫 뽑기권이'} 모자라요 · 💎 보석 ${c.gems.toLocaleString()} 필요`;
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
/** 중복 표시: '중복 +1 (3/5)' */
function dupText(s: GameState, domain: Domain, id: string) {
  const g = getGrowth(s, domain, id);
  return g ? `중복 ${g.dup}/${dupNeed(g)}` : '중복';
}

/** 신의상: 새 옷이면 옷장에 (그 캐릭터가 아무 신의상도 안 입고 있으면 바로 입힌다), 중복이면 그 옷의 별조각 */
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
  s.wardrobe[d.id] = (s.wardrobe[d.id] ?? 0) + 1;
  ensureGrowth(s, 'look', d.id, d.r);
  if (isNew) { if (!s.equip[equipKey(d)]) s.equip[equipKey(d)] = d.id; }
  else addDup(s, 'look', d.id, 1);
  return { r, icon: d.icon, name: d.name, id: d.id, char: d.char, sheet: d.sheet, isNew, note: isNew ? undefined : dupText(s, 'look', d.id) };
}
/** 장비: 지금 세대의 업글 전 장비 (성향은 고르게) */
function grantGear(s: GameState, r: Rarity): GachaResult {
  const p = addPiece(s, newPiece(s, pick(s, openSlots(s)), GRADE_OF[r], 'gacha', tierOf(s)));
  return { r, icon: '🎙️', name: pieceName(p), id: p.id, img: GEAR_BY_ID[p.slot]?.icon, note: `${GRADES[p.grade].name} · T${p.tier}` };
}
/** 동료: 합류한 동료 중 한 명의 중복 개수 (등급이 높을수록 많이) */
function grantCrew(s: GameState, r: Rarity): GachaResult {
  const id = pick(s, joinedCrew(s));
  const d = CREW_BY_ID[id];
  ensureGrowth(s, 'crew', id, 'R');
  addDup(s, 'crew', id, GROWTH.crewDup[r]);
  return { r, icon: '🤝', name: `${d.role} ${d.name}`, id, img: d.icon, note: `+${GROWTH.crewDup[r]} · ${dupText(s, 'crew', id)}` };
}

/** 뽑기. 못 하면 null */
export function pullBanner(s: GameState, id: string, n: 1 | 10): GachaResult[] | null {
  if (pullBlock(s, id, n)) return null;
  const b = BANNER_BY_ID[id];
  if (b.kind === 'squad') {
    const res = pull(s, n);
    return res && res.map((x) => ({ r: x.r, icon: '🎴', name: CARD_DEF[x.id]?.title ?? x.id, id: x.id, isNew: x.isNew, img: 'fan_' + x.id, note: x.dup ? dupText(s, 'card', x.id) : undefined }));
  }
  payAll(s, costOf(s, b, n));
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
