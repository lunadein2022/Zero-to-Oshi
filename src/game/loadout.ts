// 📺 방송 세팅: 일반 방송 · 합방 · 팬미팅 · 콘서트마다 응원단(최대 5) · 동료(최대 3) · 방송 장비 · 의상을 따로 둔다.
// - 한 카드 · 동료 · 장비 · 의상은 세팅 하나에만 (중복 금지). 그래서 여러 벌을 키워야 한다.
// - 일반 방송 세팅은 예전 자리(s.squad · s.crewOn · s.gearEquip 방송 칸 · s.equip 룩)를 그대로 쓰고, 나머지는 s.loadouts 에 둔다.
// - 합방 · 팬미팅 · 콘서트를 할 때는 withLoadout 으로 그 세팅을 잠깐 끼워 계산한다.
// - 생활 장비(침대 · 밥솥 …)는 세팅에 들어가지 않는다 (내 방에 하나씩).
// - 기본 능력치(basePower)는 합방에서 미니게임 추가 점수가 된다 (능력치 비율 2배 = +8점, 최대 +15점).
import { CARD_DEF } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { CREW } from '../data/crew';
import { GEAR } from '../data/gear';
import { CONTENTS, GRADES, type Content } from '../data/gearItems';
import { BALANCE } from '../data/balance';
import { careerStage } from './career';
import { cosGrowthMul } from './closet';
import { gradeOf, pieceById, pieceMul, succ, syncGear } from './gear';
import { myLevel, squadSlots } from './level';
import { clv, memberBonus } from './progress';
import { stageOpen } from './stage';
import type { BonusKind, GameState } from './types';

export type { Content };
export interface Loadout { squad: (string | null)[]; crew: string[]; gear: Record<string, string>; look?: string }
export const CREW_MAX = 3;
export const LIVE_SLOTS = GEAR.filter((g) => g.kind === 'live').map((g) => g.id);
const P = BALANCE.collab;

/** 그 콘텐츠에 어울리는 카드 종류 · 동료 (조합 보너스 ×fitMul) */
export const CARD_FIT: Record<Content, BonusKind[]> = { stream: ['follow', 'xp'], collab: ['hype', 'quality'], fanmeet: ['hearts', 'mental'], concert: ['money', 'quality'] };
export const CREW_FIT: Record<Content, string[]> = { stream: ['editor', 'mod'], collab: ['mod', 'designer'], fanmeet: ['manager', 'editor'], concert: ['manager', 'designer'] };
const FIT = 1.2;
export const cardFit = (id: string, c: Content) => (CARD_FIT[c].includes(CARD_DEF[id]?.kind) ? FIT : 1);
export const crewFit = (id: string, c: Content) => (CREW_FIT[c].includes(id) ? FIT : 1);

/** 세팅이 열렸나 (그 콘텐츠가 열려야) */
export function contentOpen(s: GameState, c: Content) {
  if (c === 'stream') return true;
  if (c === 'collab') return careerStage(s) >= 1;
  return stageOpen(s, c);
}
export const openContents = (s: GameState) => CONTENTS.filter((c) => contentOpen(s, c.id)).map((c) => c.id);

const joined = (s: GameState) => CREW.filter((d) => (s.crew?.[d.id] ?? 0) > 0).map((d) => d.id);
/** 일반 방송에 나가는 동료 (예전 세이브: 센 순서로 3명) */
export function crewOn(s: GameState): string[] {
  if (!s.crewOn) s.crewOn = joined(s).sort((a, b) => clv(s, b) - clv(s, a)).slice(0, CREW_MAX);
  return s.crewOn.filter((id) => (s.crew?.[id] ?? 0) > 0);
}
/** 동료 효과: 지금 세팅에 들어간 동료만 (생활 효과는 clv 그대로) */
export const crewFx = (s: GameState, id: string) => (crewOn(s).includes(id) ? clv(s, id) : 0);

const lookKey = (s: GameState) => 'look_' + s.outfit;
const empty = (s: GameState): Loadout => ({ squad: Array.from({ length: squadSlots(s) }, () => null), crew: [], gear: {} });
/** 세팅 읽기 (일반 방송은 예전 자리에서) */
export function getLoadout(s: GameState, c: Content): Loadout {
  if (c === 'stream') {
    const gear: Record<string, string> = {};
    for (const slot of LIVE_SLOTS) { const id = s.gearEquip?.[slot]; if (id) gear[slot] = id; }
    return { squad: s.squad ?? [], crew: crewOn(s), gear, look: s.equip?.[lookKey(s)] };
  }
  s.loadouts ??= {};
  const L = (s.loadouts[c] ??= empty(s));
  while (L.squad.length < squadSlots(s)) L.squad.push(null);
  return L;
}

export type LKind = 'squad' | 'crew' | 'gear' | 'look';
/** 이 아이템을 쓰는 세팅 */
export function usedBy(s: GameState, kind: LKind, id: string): Content | null {
  for (const c of CONTENTS.map((x) => x.id)) {
    const L = getLoadout(s, c);
    if (kind === 'squad' ? L.squad.includes(id) : kind === 'crew' ? L.crew.includes(id) : kind === 'gear' ? Object.values(L.gear).includes(id) : L.look === id) return c;
  }
  return null;
}
/** 다른 세팅에서 빼기 (중복 금지) */
export function release(s: GameState, kind: LKind, id: string, keep?: Content) {
  for (const c of CONTENTS.map((x) => x.id)) {
    if (c === keep) continue;
    const L = getLoadout(s, c);
    if (kind === 'squad') { const i = L.squad.indexOf(id); if (i >= 0) L.squad[i] = null; }
    else if (kind === 'crew') { const i = L.crew.indexOf(id); if (i >= 0) L.crew.splice(i, 1); if (c === 'stream') s.crewOn = [...L.crew]; }
    else if (kind === 'gear') { for (const [slot, gid] of Object.entries(L.gear)) if (gid === id) { delete L.gear[slot]; if (c === 'stream' && s.gearEquip) delete s.gearEquip[slot]; } }
    else if (L.look === id) { L.look = undefined; if (c === 'stream' && s.equip) delete s.equip[lookKey(s)]; }
  }
}
/** 세팅에 넣기 · 빼기. key: 응원단 · 동료는 자리 번호, 장비는 칸, 의상은 무시. id 가 null 이면 비운다 */
export function assign(s: GameState, c: Content, kind: LKind, key: number | string, id: string | null) {
  if (id) release(s, kind, id, c);
  const L = getLoadout(s, c);
  if (kind === 'squad') {
    const i = Number(key);
    if (id) { const j = L.squad.indexOf(id); if (j >= 0) L.squad[j] = L.squad[i] ?? null; }
    L.squad[i] = id;
  } else if (kind === 'crew') {
    const i = Number(key);
    const list = L.crew.filter((x) => x !== id);
    if (id) list.splice(Math.min(i, list.length), 0, id); else list.splice(i, 1);
    L.crew = list.slice(0, CREW_MAX);
    if (c === 'stream') s.crewOn = [...L.crew];
  } else if (kind === 'gear') {
    const slot = String(key);
    if (id) L.gear[slot] = id; else delete L.gear[slot];
    if (c === 'stream') { s.gearEquip ??= {}; if (id) s.gearEquip[slot] = id; else delete s.gearEquip[slot]; syncGear(s); }
  } else {
    L.look = id ?? undefined;
    if (c === 'stream') { s.equip ??= {}; if (id) s.equip[lookKey(s)] = id; else delete s.equip[lookKey(s)]; }
  }
  return true;
}

/** 그 세팅을 잠깐 끼우고 계산 (합방 · 팬미팅 · 콘서트) */
export function withLoadout<T>(s: GameState, c: Content, fn: () => T): T {
  if (c === 'stream') return fn();
  const L = getLoadout(s, c);
  const keep = { squad: s.squad, crewOn: s.crewOn, gear: { ...(s.gearEquip ?? {}) }, look: s.equip?.[lookKey(s)] };
  s.squad = [...L.squad]; s.crewOn = [...L.crew];
  s.gearEquip ??= {};
  for (const slot of LIVE_SLOTS) { if (L.gear[slot]) s.gearEquip[slot] = L.gear[slot]; else delete s.gearEquip[slot]; }
  s.equip ??= {};
  if (L.look) s.equip[lookKey(s)] = L.look; else delete s.equip[lookKey(s)];
  syncGear(s);
  try { return fn(); } finally {
    s.squad = keep.squad; s.crewOn = keep.crewOn; s.gearEquip = keep.gear;
    if (keep.look) s.equip[lookKey(s)] = keep.look; else delete s.equip[lookKey(s)];
    syncGear(s);
  }
}

// ===== 기본 능력치 =====
export interface PowerParts { level: number; lesson: number; squad: number; crew: number; gear: number; look: number; total: number }
/** 세팅의 기본 능력치: 내 레벨 · 레슨 + 응원단 · 동료 · 장비 · 의상 (어울리면 ×1.2) */
export function powerParts(s: GameState, c: Content): PowerParts {
  return withLoadout(s, c, () => {
    const L = getLoadout(s, c);
    const level = myLevel(s) * 4, lesson = (s.research?.done?.length ?? 0) * 6;
    const squad = L.squad.reduce((a, id) => a + (id && s.cards?.[id] ? memberBonus(s, id) * 100 * 3 * cardFit(id, c) : 0), 0);
    const crew = L.crew.reduce((a, id) => a + clv(s, id) * 12 * crewFit(id, c), 0);
    const gear = LIVE_SLOTS.reduce((a, slot) => {
      const p = L.gear[slot] ? pieceById(s, L.gear[slot]) : undefined;
      return a + (p ? (gradeOf(p.grade).power * 2 + succ(p, 0) + succ(p, 1)) * pieceMul(s, p, c) * 2 : 0);
    }, 0);
    const look = L.look && COS_BY_ID[L.look] ? cosGrowthMul(s, L.look, COS_BY_ID[L.look].r) * (COS_BY_ID[L.look].val ?? 0) * 4 : 0;
    const parts = { level, lesson, squad, crew, gear, look };
    const total = 100 + Object.values(parts).reduce((a, b) => a + b, 0);
    return { ...Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)])), total: Math.round(total) } as PowerParts;
  });
}
export const basePower = (s: GameState, c: Content) => powerParts(s, c).total;
/** 능력치 비율 → 앞선 쪽 추가 점수 (2배 = +8점, 최대 +15점). [내 점수, 상대 점수] */
export function powerBonus(me: number, opp: number): [number, number] {
  if (!(me > 0) || !(opp > 0)) return [0, 0];
  const b = Math.min(P.powerCap, Math.round(P.powerK * Math.log2(Math.max(me, opp) / Math.min(me, opp))));
  return me >= opp ? [b, 0] : [0, b];
}
/** NPC 라이벌의 기본 능력치: 내 능력치 × 2^((실력 − 60) / 25) (실력 50 ≈ 0.76배 · 80 ≈ 1.74배) */
export const rivalPower = (myPow: number, rating: number) => Math.round(myPow * 2 ** ((rating - 60) / 25));

// ===== 자동 장착 =====
/** 세팅에 넣을 때의 점수 (이 콘텐츠 기준) */
function cardScore(s: GameState, id: string, c: Content) { return memberBonus(s, id) * cardFit(id, c); }
function gearScore(s: GameState, id: string, c: Content) { const p = pieceById(s, id); return p ? (GRADES[p.grade].power * 2 + succ(p, 0) + succ(p, 1)) * pieceMul(s, p, c) - succ(p, 2) * 1.5 : 0; }
function lookScore(s: GameState, id: string) { const d = COS_BY_ID[id]; return d ? cosGrowthMul(s, id, d.r) * (d.val ?? 0) : 0; }
/** 이 세팅만 자동: 다른 세팅에 들어간 것은 건드리지 않고, 남은 것 중 가장 센 조합으로 */
export function autoEquip(s: GameState, c: Content) {
  const L = getLoadout(s, c);
  const free = (kind: LKind, id: string) => { const u = usedBy(s, kind, id); return !u || u === c; };
  const cards = Object.keys(s.cards ?? {}).filter((id) => CARD_DEF[id] && free('squad', id)).sort((a, b) => cardScore(s, b, c) - cardScore(s, a, c)).slice(0, L.squad.length);
  L.squad.forEach((_, i) => assign(s, c, 'squad', i, null));
  cards.forEach((id, i) => assign(s, c, 'squad', i, id));
  const crew = joined(s).filter((id) => free('crew', id)).sort((a, b) => clv(s, b) * crewFit(b, c) - clv(s, a) * crewFit(a, c)).slice(0, CREW_MAX);
  if (c === 'stream') s.crewOn = []; else L.crew = [];
  crew.forEach((id, i) => assign(s, c, 'crew', i, id));
  for (const slot of LIVE_SLOTS) {
    const best = (s.gearBag ?? []).filter((p) => p.slot === slot && free('gear', p.id)).sort((a, b) => gearScore(s, b.id, c) - gearScore(s, a.id, c))[0];
    if (best) assign(s, c, 'gear', slot, best.id);
  }
  const look = Object.keys(s.wardrobe ?? {}).filter((id) => COS_BY_ID[id]?.slot === 'look' && COS_BY_ID[id]?.char === s.outfit && free('look', id)).sort((a, b) => lookScore(s, b) - lookScore(s, a))[0];
  if (look) assign(s, c, 'look', 0, look);
}
/** 전체 자동: 열린 세팅들이 돌아가며 하나씩 고른다 (방송 → 콘서트 → 합방 → 팬미팅). 각자 자기 콘텐츠 기준 점수로 고르니 전문형 장비 · 어울리는 카드가 맞는 세팅으로 간다 */
export function autoEquipAll(s: GameState) {
  const order: Content[] = (['stream', 'concert', 'collab', 'fanmeet'] as Content[]).filter((c) => contentOpen(s, c));
  for (const c of order) clearLoadout(s, c);
  const taken = new Set<string>();
  const draft = (rounds: number, pool: () => string[], score: (id: string, c: Content) => number, put: (c: Content, i: number, id: string) => void, room: (c: Content, i: number) => boolean) => {
    for (let i = 0; i < rounds; i++) for (const c of order) {
      if (!room(c, i)) continue;
      const best = pool().filter((id) => !taken.has(id)).sort((x, y) => score(y, c) - score(x, c))[0];
      if (best) { taken.add(best); put(c, i, best); }
    }
  };
  const cards = () => Object.keys(s.cards ?? {}).filter((id) => CARD_DEF[id]);
  draft(squadSlots(s), cards, (id, c) => cardScore(s, id, c), (c, i, id) => assign(s, c, 'squad', i, id), (c, i) => i < getLoadout(s, c).squad.length);
  draft(CREW_MAX, () => joined(s), (id, c) => clv(s, id) * crewFit(id, c), (c, i, id) => assign(s, c, 'crew', i, id), () => true);
  for (const slot of LIVE_SLOTS) draft(1, () => (s.gearBag ?? []).filter((p) => p.slot === slot).map((p) => p.id), (id, c) => gearScore(s, id, c), (c, _i, id) => assign(s, c, 'gear', slot, id), () => true);
  draft(1, () => Object.keys(s.wardrobe ?? {}).filter((id) => COS_BY_ID[id]?.slot === 'look' && COS_BY_ID[id]?.char === s.outfit), (id) => lookScore(s, id), (c, _i, id) => assign(s, c, 'look', 0, id), () => true);
}
export function clearLoadout(s: GameState, c: Content) {
  const L = getLoadout(s, c);
  L.squad.forEach((_, i) => assign(s, c, 'squad', i, null));
  for (const slot of LIVE_SLOTS) assign(s, c, 'gear', slot, null);
  if (c === 'stream') s.crewOn = []; else L.crew = [];
  assign(s, c, 'look', 0, null);
}
/** 새로 열린 세팅(합방 · 팬미팅 · 콘서트)은 한 번, 남는 것으로 자동으로 채운다 (일반 방송 세팅은 건드리지 않는다) */
export function ensureLoadouts(s: GameState) {
  crewOn(s);
  for (const c of ['collab', 'fanmeet', 'concert'] as Content[]) {
    if (!contentOpen(s, c) || s.flags.includes('lo_' + c)) continue;
    s.flags.push('lo_' + c);
    autoEquip(s, c);
  }
}
/** 세팅 칸 이름 · 어울림 표시에 쓰는 것 */
export const fitText = (c: Content) => `어울림: ${CARD_FIT[c].map((k) => ({ follow: '팔로워', xp: 'EXP', hype: '텐션', quality: '품질', hearts: '하트', mental: '멘탈', money: '후원' } as Record<string, string>)[k]).join(' · ')} 카드 · ${CREW_FIT[c].map((id) => CREW.find((d) => d.id === id)?.role).join(' · ')}`;
