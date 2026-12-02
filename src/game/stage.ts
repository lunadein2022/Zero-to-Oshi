// 무대 콘텐츠 규칙: 스트리머 랭킹 · 콘서트(팀 조건 조합) · 팬미팅 · 팬클럽 보너스 · 굿즈 제작 · 우편 보상
// 수치 · 이름: src/data/stage.ts
import { CARD_SETS } from '../data/collection';
import { CARD_DEF } from '../data/fans';
import { CHAR_BY_ID } from '../data/characters';
import { FAN_BY_ID } from '../data/fans';
import {
  CLUB_BONUS, CLUB_GIFT, CONCERT, FANMEET, GOODS, GOODS_RULES, LETTER, LV_GIFT, RANK, RANK_REWARDS, RANK_RIVALS, STAGE_UNLOCK, VENUES,
  npcName, type Cond, type GoodsDef, type Venue,
} from '../data/stage';
import { myLevel } from './level';
import { fanLv, memberBonus, sendMail } from './progress';
import { contentDrop, giftPiece, type GearGain } from './gear';
import { withLoadout } from './loadout';
import { milestoneLetter } from './fanmail';
import { CONCERT_GEAR } from '../data/gearItems';
import { gainTrack } from './recap';
import { rand } from './store';
import type { BonusKind, GameState, Rarity, Reward, StageState } from './types';
import { FAN_GROWTH as G } from '../data/rules';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const stage = (s: GameState): StageState => (s.stage ??= {});
export const weekOf = (day: number) => Math.ceil(day / 7);
export const stageOpen = (s: GameState, k: keyof typeof STAGE_UNLOCK) => myLevel(s) >= STAGE_UNLOCK[k];

// =====================================================================
// 스트리머 랭킹
// =====================================================================
export interface RankRow { id: string; name: string; followers: number; me?: boolean; rival?: string }
/** 결정적 의사 난수 (i, 주) → 0~1 */
const hash = (a: number, b: number) => { let x = (a * 374761393 + b * 668265263) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** NPC 99명 (팔로워 많은 순으로 기준값을 둔다) */
export function npcBoard(day: number): RankRow[] {
  const rivalAt = new Map(RANK_RIVALS.map((r) => [r.at - 1, r.rival]));
  const grow = 1 + day * RANK.growPerDay;
  const w = weekOf(day);
  const rows: RankRow[] = [];
  for (let i = 0; i < RANK.size; i++) {
    const base = RANK.max * Math.pow(RANK.min / RANK.max, i / (RANK.size - 1));
    const f = Math.round(base * grow * (1 + (hash(i, w) - 0.5) * 2 * RANK.jitter));
    const rival = rivalAt.get(i);
    rows.push({ id: rival ? 'rival:' + rival : 'npc' + i, name: rival ? CHAR_BY_ID[rival]?.name ?? rival : npcName(i), followers: f, rival });
  }
  return rows;
}
/** 나를 넣은 전체 랭킹 (팔로워 많은 순) */
export function rankBoard(s: GameState): RankRow[] {
  const me: RankRow = { id: 'me', name: s.name || '나', followers: s.followers, me: true };
  return [...npcBoard(s.day), me].sort((a, b) => b.followers - a.followers || (a.me ? -1 : 1));
}
export const myRank = (s: GameState) => rankBoard(s).findIndex((r) => r.me) + 1;

// =====================================================================
// 팬클럽 보너스 (팬클럽 Lv → 팔로워 · 후원)
// =====================================================================
export const clubLv = (s: GameState) => s.clubExp?.lv ?? 1;
export function clubBonus(s: GameState, kind: BonusKind) {
  if (!CLUB_BONUS.kinds.includes(kind)) return 0;
  return CLUB_BONUS.perLv * (Math.min(CLUB_BONUS.capLv, clubLv(s)) - 1);
}

// =====================================================================
// 콘서트
// =====================================================================
export const venueOpen = (s: GameState, v: Venue) => myLevel(s) >= v.lv && myRank(s) <= v.rank;
export const concertReadyIn = (s: GameState) => { const d = stage(s).concertDay; return d === undefined ? 0 : Math.max(0, d + CONCERT.cooldown - s.day); };
export const canConcert = (s: GameState) => stageOpen(s, 'concert') && concertReadyIn(s) === 0 && s.phase === 'day' && s.stamina >= CONCERT.stamina;

const RAR: Rarity[] = ['N', 'R', 'SR', 'SSR'];
const KINDS: BonusKind[] = ['quality', 'follow', 'xp', 'hearts', 'money', 'hype', 'mental'];
/** 이번 주 그 공연장의 팀 조건 (같은 주 · 같은 공연장이면 같은 조건). 공연장이 클수록 많고 어렵다 */
export function venueConds(v: Venue, week: number): Cond[] {
  const tier = VENUES.indexOf(v); // 0 ~ 6
  const out: Cond[] = [];
  const pool = ['rarity', 'bonus', 'set', 'fanLv', 'cardLv'] as const;
  const start = Math.floor(hash(tier + 11, week) * pool.length);
  for (let k = 0; k < v.conds; k++) {
    const kind = pool[(start + k) % pool.length];
    const r = hash(tier * 31 + k, week);
    if (kind === 'rarity') out.push({ kind, r: RAR[Math.min(3, 1 + Math.floor(tier / 2))], n: Math.min(v.team, 1 + Math.floor(tier / 2)) });
    else if (kind === 'bonus') out.push({ kind, bonus: KINDS[Math.floor(r * KINDS.length)], n: tier >= 4 ? 2 : 1 });
    else if (kind === 'set') out.push({ kind, n: tier >= 5 ? 3 : 2 });
    else if (kind === 'fanLv') out.push({ kind, lv: 4 + tier * 2, n: tier >= 3 ? 2 : 1 });
    else out.push({ kind, lv: Math.min(5, 2 + Math.floor(tier / 2)), n: Math.min(v.team, 1 + Math.floor(tier / 2)) });
  }
  return out;
}
export function condText(c: Cond) {
  const BL: Record<BonusKind, string> = { quality: '품질', follow: '팔로워', xp: 'EXP', hearts: '하트', money: '후원', hype: '텐션', mental: '멘탈' };
  if (c.kind === 'rarity') return `${c.r} 이상 카드 ${c.n}장`;
  if (c.kind === 'bonus') return `${BL[c.bonus]} 카드 ${c.n}장`;
  if (c.kind === 'set') return `같은 세트 카드 ${c.n}장`;
  if (c.kind === 'fanLv') return `💜애청 Lv.${c.lv} 이상 ${c.n}명`;
  return `카드 Lv.${c.lv} 이상 ${c.n}장`;
}
export function condMet(s: GameState, c: Cond, team: string[]) {
  const cards = team.filter((id) => s.cards?.[id]);
  if (c.kind === 'rarity') return cards.filter((id) => RAR.indexOf(CARD_DEF[id].r) >= RAR.indexOf(c.r)).length >= c.n;
  if (c.kind === 'bonus') return cards.filter((id) => CARD_DEF[id].kind === c.bonus).length >= c.n;
  if (c.kind === 'set') return CARD_SETS.some((set) => cards.filter((id) => set.cards.includes(id)).length >= c.n);
  if (c.kind === 'fanLv') return cards.filter((id) => fanLv(s, id) >= c.lv).length >= c.n;
  return cards.filter((id) => (s.cards[id]?.lv ?? 0) >= c.lv).length >= c.n;
}
/** 팀 파워(%): 팀원 응원단 보너스 합 (카드 Lv × 애청 Lv) */
export const teamPower = (s: GameState, team: string[]) => Math.round(team.reduce((a, id) => a + memberBonus(s, id), 0) * 100);
export interface ConcertPlan { venue: Venue; conds: { c: Cond; ok: boolean }[]; power: number; demand: number; sold: number; gross: number; won: number }
/** 공연 전 예상: 관객 · 매출 (점수와 상관없는 부분) */
export function concertPlan(s: GameState, venueId: string, team: string[]): ConcertPlan | null {
  const v = VENUES.find((x) => x.id === venueId);
  if (!v) return null;
  const t = [...new Set(team)].filter((id) => s.cards?.[id]).slice(0, v.team);
  const conds = venueConds(v, weekOf(s.day)).map((c) => ({ c, ok: condMet(s, c, t) }));
  const met = conds.filter((x) => x.ok).length;
  const power = teamPower(s, t);
  const demand = Math.round(s.followers * CONCERT.draw * (1 + power / 100) * (1 + met * CONCERT.condDemand));
  const sold = Math.min(v.cap, demand);
  const gross = sold * v.price;
  return { venue: v, conds, power, demand, sold, gross, won: Math.round(gross * CONCERT.settle) };
}
/** 공연 시작 (리듬 게임으로 넘어간다). 조건이 안 되면 null */
export function startConcert(s: GameState, venueId: string, team: string[]): ConcertPlan | null {
  const v = VENUES.find((x) => x.id === venueId);
  if (!v || !canConcert(s) || !venueOpen(s, v)) return null;
  const t = [...new Set(team)].filter((id) => s.cards?.[id]).slice(0, v.team);
  if (!t.length) return null;
  stage(s).pending = { venue: v.id, team: t, week: weekOf(s.day) };
  return concertPlan(s, v.id, t);
}
export const cancelConcert = (s: GameState) => { stage(s).pending = null; };
export interface ConcertResult { plan: ConcertPlan; score: number; encore: boolean; reward: Reward; newFans: number; club: number; gear: GearGain }
/** 공연 끝: 리듬 게임 점수(0~100) → 정산서는 우편으로, 새 팔로워 · 팬클럽 EXP 는 바로 */
export function finishConcert(s: GameState, score: number): ConcertResult | null {
  const st = stage(s);
  const p = st.pending;
  if (!p) return null;
  st.pending = null;
  const plan = concertPlan(s, p.venue, p.team)!;
  const v = plan.venue;
  const tier = VENUES.indexOf(v) + 1;
  const sc = clamp(score) / 100;
  const encore = score >= CONCERT.encore;
  const met = plan.conds.filter((x) => x.ok).length;
  const all = met === plan.conds.length;
  const reward: Reward = {
    money: plan.won,
    xp: Math.round(v.xp * (0.5 + sc) * (encore ? 1.5 : 1)),
    shards: v.shards + met * CONCERT.condShards + (encore ? Math.ceil(v.shards / 2) : 0),
    hearts: Math.round(plan.sold / 2) + 100,
    ...(all ? { stars: CONCERT.allStars * tier } : {}),
  };
  const newFans = Math.round(plan.sold * CONCERT.newFans * sc);
  s.followers += newFans;
  s.clubExp ??= { lv: 1, xp: 0 };
  const club = Math.round(plan.sold / CONCERT.clubPer);
  gainTrack(s.clubExp, club, (lv) => lv * G.clubNeed);
  s.stamina = clamp(s.stamina - CONCERT.stamina);
  st.concertDay = s.day;
  st.concerts = [...(st.concerts ?? []), { day: s.day, venue: v.id, sold: plan.sold, score: Math.round(score), won: plan.won }].slice(-30);
  sendMail(s, `concert_${s.day}`, `${v.icon} ${v.name} 공연 정산서`, '공연 기획사', reward);
  const gear = giftPiece(s, CONCERT_GEAR[tier - 1] ?? 1, 'concert'); // 공연 선물: 업글 전 장비 (큰 공연장일수록 높은 등급)
  return { plan, score, encore, reward, newFans, club, gear };
}

// =====================================================================
// 팬미팅
// =====================================================================
export const fanMeetCost = (s: GameState) => FANMEET.costBase + FANMEET.costPerClubLv * (clubLv(s) - 1);
export const fanMeetReadyIn = (s: GameState) => { const d = stage(s).fanMeetDay; return d === undefined ? 0 : Math.max(0, d + FANMEET.cooldown - s.day); };
export const canFanMeet = (s: GameState) => stageOpen(s, 'fanmeet') && fanMeetReadyIn(s) === 0 && s.phase === 'day' && s.money >= fanMeetCost(s) && s.stamina >= FANMEET.stamina;
/** 초대 명단: 응원단 + 애청자 레벨 높은 팬 (이름 있는 팬만) */
export function fanMeetGuests(s: GameState): string[] {
  const squad = (s.squad ?? []).filter((id): id is string => !!id && !!FAN_BY_ID[id]);
  const rest = Object.entries(s.fanExp ?? {}).filter(([id]) => FAN_BY_ID[id] && !squad.includes(id)).sort((a, b) => b[1].lv - a[1].lv || b[1].xp - a[1].xp).map(([id]) => id);
  return [...squad, ...rest].slice(0, FANMEET.invite);
}
/** 팬미팅 세팅의 응원단 + 단골 팬 */
export const meetGuests = (s: GameState) => withLoadout(s, 'fanmeet', () => fanMeetGuests(s));
export interface FanMeetResult { guests: { id: string; name: string; lvUp: boolean; rel: number }[]; club: { before: number; lv: number }; cost: number; shards: number; gear: GearGain | null }
export function doFanMeet(s: GameState): FanMeetResult | null {
  if (!canFanMeet(s)) return null;
  const cost = fanMeetCost(s);
  s.money -= cost;
  const guests = meetGuests(s);
  s.fanExp ??= {};
  s.clubExp ??= { lv: 1, xp: 0 };
  const out = guests.map((id) => {
    const tr = (s.fanExp![id] ??= { lv: 1, xp: 0 });
    const snap = gainTrack(tr, FANMEET.fanExp, (lv) => lv * G.fanNeed);
    const f = s.fans[id];
    if (f) f.rel = Math.min(5, f.rel + 1);
    return { id, name: FAN_BY_ID[id].name, lvUp: snap.lv > snap.before, rel: f?.rel ?? 0 };
  });
  const club = gainTrack(s.clubExp, FANMEET.clubExp + guests.length * FANMEET.clubPerGuest, (lv) => lv * G.clubNeed);
  s.stamina = clamp(s.stamina - FANMEET.stamina);
  s.mental = clamp(s.mental + FANMEET.mental);
  const st = stage(s);
  st.fanMeetDay = s.day;
  st.fanMeets = (st.fanMeets ?? 0) + 1;
  // 다녀간 팬들의 편지와 작은 선물
  if (guests.length) sendMail(s, `fanmeet_${s.day}`, `팬미팅 편지 ${guests.length}통`, out[0].name + ' 외', { hearts: FANMEET.letterHearts * guests.length, stars: 10 * guests.length });
  // 💠 한계돌파석 (팬클럽이 클수록 많이, 1~4) · 팬미팅 쪽 장비 하나
  const shards = Math.min(4, 1 + Math.floor((club.lv - 1) / 10));
  s.shards = (s.shards ?? 0) + shards;
  const gear = contentDrop(s, 'fanmeet');
  return { guests: out, club: { before: club.before, lv: club.lv }, cost, shards, gear };
}

// =====================================================================
// 굿즈 제작
// =====================================================================
export const goodsOpen = (s: GameState, g: GoodsDef) => stageOpen(s, 'goods') && myLevel(s) >= g.lv;
export const goodsLines = (s: GameState) => stage(s).goods ?? [];
export const canMakeGoods = (s: GameState, g: GoodsDef) => goodsOpen(s, g) && goodsLines(s).length < GOODS_RULES.lines && s.money >= g.money && s.stars >= g.p;
/** 판매 예상 배율: 팔로워가 원가에 비해 많을수록 (상한) · 팬클럽 레벨만큼 */
export function goodsMult(s: GameState, g: GoodsDef) {
  const R = GOODS_RULES;
  const fan = Math.max(R.fanMin, Math.min(R.fanMax, (s.followers * R.fanPerWon) / g.money));
  return g.mult * fan * (1 + Math.min(R.clubCap, (clubLv(s) - 1) * R.clubPerLv));
}
export function makeGoods(s: GameState, id: string) {
  const g = GOODS.find((x) => x.id === id);
  if (!g || !canMakeGoods(s, g)) return null;
  s.money -= g.money;
  s.stars -= g.p; // 굿즈 원가의 P 는 ⭐ 로 낸다
  const won = Math.round((g.money * goodsMult(s, g) * (0.9 + rand(s) * 0.2)) / 1000) * 1000;
  const st = stage(s);
  st.goodsMade = (st.goodsMade ?? 0) + 1;
  st.goods = [...goodsLines(s), { id: g.id, doneDay: s.day + g.days, won, extra: g.extra, n: st.goodsMade }];
  return { def: g, doneDay: s.day + g.days };
}
/** 다 팔린 굿즈 → 판매 정산 우편 */
function settleGoods(s: GameState) {
  const st = stage(s);
  const done = goodsLines(s).filter((x) => x.doneDay <= s.day);
  for (const x of done) {
    const g = GOODS.find((d) => d.id === x.id);
    if (g) sendMail(s, `goods_${x.n}`, `${g.icon} ${g.name} 판매 정산`, '굿즈샵', { money: x.won, ...x.extra });
  }
  st.goods = goodsLines(s).filter((x) => x.doneDay > s.day);
}

// =====================================================================
// 우편 보상
// =====================================================================
/** 방송인 레벨이 from → to 로 오를 때: every 레벨마다 선물 */
export function levelGifts(s: GameState, from: number, to: number) {
  for (let lv = from + 1; lv <= to; lv++) {
    if (lv % LV_GIFT.every === 0) { sendMail(s, `lvgift_${lv}`, `방송인 Lv.${lv} 달성 선물`, '운영팀', LV_GIFT.reward(lv)); milestoneLetter(s); }
    else sendMail(s, `lvgem_${lv}`, `방송인 Lv.${lv} 축하 💎`, '운영팀', { gems: LV_GIFT.gems });
  }
}
/** 방송이 끝난 뒤: 응원단 팬레터 (가끔) */
export function fanLetter(s: GameState) {
  const squad = (s.squad ?? []).filter((id): id is string => !!id && !!FAN_BY_ID[id]);
  if (!squad.length || rand(s) >= LETTER.chance) return;
  const id = squad[Math.floor(rand(s) * squad.length)];
  const [lo, hi] = LETTER.hearts;
  sendMail(s, `letter_${s.day}`, `${FAN_BY_ID[id].name}의 팬레터`, FAN_BY_ID[id].name, { hearts: lo + Math.round(rand(s) * (hi - lo)) });
}
/** 하루가 끝날 때: 굿즈 정산 · 주간 팬클럽 선물 · 주간 랭킹 보상 */
export function stageDaily(s: GameState) {
  settleGoods(s);
  const st = stage(s);
  const rank = myRank(s);
  st.bestRank = Math.min(st.bestRank ?? 999, rank);
  if (s.day % 7 === 0 && st.rankWeek !== weekOf(s.day)) {
    st.rankWeek = weekOf(s.day);
    const w = weekOf(s.day);
    if (clubLv(s) >= 2) sendMail(s, `club_${w}`, `팬클럽 주간 선물 (Lv.${clubLv(s)})`, '팬클럽 운영진', CLUB_GIFT(clubLv(s)));
    const rr = RANK_REWARDS.find((r) => rank <= r.rank);
    if (rr) sendMail(s, `rank_${w}`, `📊 주간 스트리머 순위 ${rank}위 보상`, '라이브 홀', rr.reward);
  }
}
