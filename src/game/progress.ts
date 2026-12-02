// v3 · 성장 루프: 레벨 · 재화 · 장비 · 팬카드 가챠 · 동료 · 미션 · 출석 · 주사위 · 탭
import { BANNER_BY_ID } from '../data/gacha';
import { addDup, canLevel, ensureGrowth, getGrowth, levelUp, lvCost, migrateGrowth, power } from './growth';
import { eventBonus, rateUpPick } from '../events/runtime';
import { CREW_BY_ID, CREW_FX } from '../data/crew';
import { CARD_DEF, CARD_IDS, FAN_BY_ID, FAN_CARD_RATES, GACHA, LV_NEED, RARITY_BASE } from '../data/fans';
import { GEAR, GEAR_FX } from '../data/gear';
import { RULES } from '../data/rules';
import { lessonBonus, lessonQuality, migrateLessons } from './lesson';
import { clubBonus, levelGifts } from './stage';
import { addPiece, equippedIn, gearBonus, migrateGear, migrateGearV2, newPiece, slotMul, upgradeGift, wsTick } from './gear';
import { BALANCE } from '../data/balance';
import { persona } from './persona';
import { rand } from './store';
import type { BonusKind, GameState, MissionKey, Rarity, Reward, Topic } from './types';
import { cosBonus } from './closet';
import { crewFx, ensureLoadouts } from './loadout';
import { migrateMyLevel, ovTick } from './mylevel';
import { lifeQuality } from './life2';
import { placesTick, roomIdleCapH, roomIdleMul, roomQuality } from './places';
import { setBonus } from './collection';
import { fitSquad, showLevel } from './level';
import { CAREER1_QUESTS } from '../data/career';
import { careerGoalDone } from './career';
import { emit } from '../core/bus';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// =====================================================================
// 레벨 · 체급
// =====================================================================
const TIERS = [
  { min: 1, name: '하꼬 개인세' },
  { min: 100, name: '새싹 스트리머' },
  { min: 300, name: '중소 스트리머' },
  { min: 700, name: '중견 스트리머' },
  { min: 1500, name: '인기 스트리머' },
  { min: 3000, name: '머기업 스트리머' },
];
// 현재 체급 이름만 공개 (다음 체급은 비공개)
export function tierName(lv: number) {
  let n = TIERS[0].name;
  for (const t of TIERS) if (lv >= t.min) n = t.name;
  return n;
}
export function tierIndex(lv: number) {
  let i = 0;
  TIERS.forEach((t, k) => { if (lv >= t.min) i = k; });
  return i;
}
// 장 승급에 필요한 레벨 (장 번호 → 다음 장으로 넘어가기 위한 레벨)
export const LV_GATE: Record<number, number> = { 1: 0, 2: 100, 3: 300, 4: 700, 5: 1500 };
export function xpNeed(lv: number) {
  return 10 + Math.floor(lv * 0.5);
}
export function addXp(s: GameState, n: number) {
  n = Math.round(n * (1 + bonus(s, 'xp')));
  if (n <= 0) return 0;
  const lv0 = s.lv;
  const shown0 = showLevel(s.lv, s.xp).lv;
  s.xp += n;
  let ups = 0;
  while (s.xp >= xpNeed(s.lv)) {
    s.xp -= xpNeed(s.lv);
    s.lv++;
    ups++;
    const before = tierIndex(s.lv - 1);
    // 레벨업 보상 (초반엔 퍼준다)
    s.hearts += 20 + Math.min(200, s.lv);
    s.stars += s.lv <= 30 ? 30 : 10;
    if (s.lv % 10 === 0) s.tickets += 1;
    if (tierIndex(s.lv) > before) {
      s.tickets += 10;
      s.stars += 500;
      s.missionLog.push(`TIER:${tierName(s.lv)}`);
    }
  }
  if (ups) {
    const shownUp = showLevel(s.lv, s.xp).lv - shown0; // 미션은 화면에 보이는 방송인 레벨로 센다
    if (shownUp > 0) { track(s, 'lvup', shownUp); levelGifts(s, shown0, shown0 + shownUp); }
    s.missionLog.push(`LVUP:${s.lv}`);
    emit('level:up', { from: lv0, to: s.lv, tierUp: tierIndex(s.lv) > tierIndex(lv0) });
  }
  return n;
}

// =====================================================================
// 보상 지급
// =====================================================================
export function grant(s: GameState, r: Reward | undefined) {
  if (!r) return;
  if (r.hearts) s.hearts += r.hearts;
  if (r.stars) s.stars += r.stars;
  if (r.tickets) s.tickets += r.tickets;
  if (r.p) s.stars += r.p; // 🎟️ P 는 ⭐ 별로 합쳤다 (3.56)
  if (r.money) s.money += r.money;
  if (r.shards) s.shards = (s.shards ?? 0) + r.shards;
  if (r.gems) s.gems = (s.gems ?? 0) + r.gems;
  if (r.coupons) s.coupons = (s.coupons ?? 0) + r.coupons;
  if (r.xp) addXp(s, r.xp);
}
export function rewardText(r: Reward) {
  const out: string[] = [];
  if (r.tickets) out.push(`🎫${r.tickets}`);
  if (r.stars) out.push(`⭐${r.stars}`);
  if (r.hearts) out.push(`💖${r.hearts}`);
  if (r.p) out.push(`⭐${r.p}`);
  if (r.xp) out.push(`EXP ${r.xp}`);
  if (r.money) out.push(`💰${Math.round(r.money / 1000)}k`);
  if (r.shards) out.push(`💠${r.shards}`);
  if (r.gems) out.push(`💎${r.gems}`);
  if (r.coupons) out.push(`🛠️${r.coupons}`);
  return out.join(' ');
}

// =====================================================================
// 장비 (방송 · 현생)
// =====================================================================
/** 장비 칸 세기 = 장착 장비 등급 세기 × 장비 칸 성장 배율 */
export const glv = (s: GameState, id: string) => (s.gear?.[id] ?? 0) * gearSlotMul(s, id);
/** 장비 칸 성장 배율 (칸 성장이 없으면 1) */
export const gearSlotMul = (s: GameState, slot: string) => { const p = equippedIn(s, slot); return p ? slotMul(s, p) : 1; };
// 장비 강화는 장비 아이템(드랍 · 뽑기 · 한계돌파 · 시즌 한정)으로 바뀌었다: src/game/gear.ts
export function gearEffectText(id: string, lv: number) {
  const F = GEAR_FX;
  const pct = (k: number) => (lv * k * 100).toFixed(1).replace(/\.0$/, '');
  const v: Record<string, string> = {
    mic: `품질 +${pct(F.micQuality)}%`, cam: `품질 +${pct(F.camQuality)}%`, light: `노래 +${pct(F.lightSong)}%`, chair: `체력 소모 −${pct(F.chairStamina)}%`,
    pc: `품질 +${pct(F.pcQuality)}% · 유입 +${pct(F.pcFollow)}%`, pad: `게임 +${pct(F.padGame)}%`, audio: `노래 +${pct(F.audioSong)}%`,
    bed: `수면 ⚡+${Math.round(lv * F.bedSleep)}`, kitchen: `매일 💜+${(lv * F.kitchenMental).toFixed(1)}`, shoes: `현생 감소 −${pct(F.shoesDecay)}%`, alarm: `매일 🏠+${(lv * F.alarmLife).toFixed(1)}`, planner: `생활비 −${pct(F.plannerCost)}%`,
  };
  return v[id] ?? '';
}
// 방송 품질 보정 (구 아이템 보정 대체)
export function gearQuality(s: GameState, topic: string) {
  let q = glv(s, 'mic') * GEAR_FX.micQuality + glv(s, 'cam') * GEAR_FX.camQuality + glv(s, 'pc') * GEAR_FX.pcQuality;
  if (topic === 'song') q += glv(s, 'light') * GEAR_FX.lightSong + glv(s, 'audio') * GEAR_FX.audioSong + persona(s).songBonus;
  else q += glv(s, 'light') * GEAR_FX.lightOther;
  if (topic === 'game') q += glv(s, 'pad') * GEAR_FX.padGame;
  q += crewFx(s, 'designer') * CREW_FX.designerQuality;
  q += bonus(s, 'quality');
  return q;
}

/** 방송 결산의 '내가 키운 힘': 장비 · 응원단 · 꾸미기 · 세트 · 동료가 각각 얼마나 보탰나 (%, 실제 계산에 쓰는 값) */
export interface Boost { who: 'gear' | 'squad' | 'cos' | 'set' | 'crew' | 'lesson' | 'club'; label: string; pct: number }
export function boostsOf(s: GameState, topic: string): Boost[] {
  const out: Boost[] = [];
  const add = (who: Boost['who'], label: string, v: number) => { const pct = Math.round(v * 1000) / 10; if (pct > 0) out.push({ who, label, pct }); };
  add('gear', '방송 품질', gearQuality(s, topic) - crewFx(s, 'designer') * CREW_FX.designerQuality - bonus(s, 'quality'));
  for (const k of ['quality', 'follow', 'xp', 'hearts', 'money', 'hype', 'mental'] as BonusKind[]) {
    const m = bonusMul(k), L = BONUS_LABEL_SHORT[k];
    add('squad', L, squadBonus(s, k) * m);
    add('cos', L, cosBonus(s, k) * m);
    add('set', L, setBonus(s, k) * m);
    add('club', L, clubBonus(s, k) * m);
    add('gear', L, gearBonus(s, k) * m); // 장비 업글 줄 보너스
    add('lesson', L, lessonBonus(s, k) * m); // 기본기 레슨
  }
  add('lesson', '방송 품질', lessonQuality(s, topic as Topic));
  add('crew', '방송 품질', crewFx(s, 'designer') * CREW_FX.designerQuality);
  add('crew', '팔로워', crewFx(s, 'editor') * CREW_FX.editorFollow);
  add('crew', '수익', crewFx(s, 'manager') * CREW_FX.managerMoney);
  return out;
}
const BONUS_LABEL_SHORT: Record<BonusKind, string> = { xp: 'EXP', hearts: '하트', follow: '팔로워', money: '후원', hype: '텐션', mental: '멘탈', quality: '방송 품질' };

// =====================================================================
// 팬카드 가챠 · 응원단
// =====================================================================
export function cardBonus(id: string, lv: number) {
  const d = CARD_DEF[id];
  return RARITY_BASE[d.r] * (1 + 0.25 * (lv - 1));
}
/** 카드 힘 (성장: 등급 · 별 · 레벨). 등급별 기본값은 RARITY_BASE 와 같은 눈금 (N 3% · R 5% · SR 8% · SSR 12%) */
export const cardPower = (s: GameState, id: string) => power('card', cardGrowth(s, id)) / 100;
/** 그 팬의 애청자 레벨 (방송에 올 때마다 오른다. 응원단 팬은 매번 온다) */
export const fanLv = (s: GameState, id: string) => s.fanExp?.[id]?.lv ?? 1;
/** 애청자 레벨이 응원단 보너스에 곱해지는 배율: 레벨 1당 +squadPerLv, squadLvCap 까지 */
export function fanMul(s: GameState, id: string) {
  const G = BALANCE.fanGrowth;
  return 1 + G.squadPerLv * (Math.min(G.squadLvCap, fanLv(s, id)) - 1);
}
/** 응원단에 넣은 그 팬 한 명의 힘 = 카드 보너스 × 애청자 배율 */
export const memberBonus = (s: GameState, id: string) => (s.cards?.[id] ? cardPower(s, id) * fanMul(s, id) : 0);
/** 응원단(편성한 팬카드)만의 보너스 (배율 적용 전). 카드 레벨(뽑기) × 애청자 레벨(내 방송에 온 횟수) */
export function squadBonus(s: GameState, kind: BonusKind) {
  let b = 0;
  for (const id of s.squad ?? []) {
    if (!id) continue;
    const d = CARD_DEF[id];
    if (!s.cards?.[id] || !d) continue;
    if (d.kind === kind) b += memberBonus(s, id);
    if (id === 'raid3' && kind === 'xp') b += memberBonus(s, id) / 2;
  }
  return b;
}
/** 시청 품질 보너스는 절반만 적용된다 */
export const bonusMul = (kind: BonusKind) => (kind === 'quality' ? 0.5 : 1);
export function bonus(s: GameState, kind: BonusKind) {
  return (squadBonus(s, kind) + cosBonus(s, kind) + setBonus(s, kind) + clubBonus(s, kind) + gearBonus(s, kind) + lessonBonus(s, kind) + eventBonus(kind) + (kind === 'quality' ? (lifeQuality(s) + roomQuality(s)) * 2 : 0)) * bonusMul(kind);
}
export interface PullResult { id: string; r: Rarity; isNew: boolean; lvUp: boolean; dup?: boolean }
function rollRarity(s: GameState, min?: Rarity): Rarity {
  const x = rand(s);
  let acc = 0;
  for (const [r, p] of FAN_CARD_RATES) {
    acc += p;
    if (x < acc) return min === 'SR' && (r === 'R' || r === 'N') ? 'SR' : r;
  }
  return min ?? 'N';
}
// ===== 뽑기 값: 모든 뽑기는 🎫 뽑기권부터, 모자라면 남은 횟수만큼 💎 보석 (10회를 모두 보석으로 내면 10회 값) =====
export function pullCost(s: GameState, n: 1 | 10, gemOne: number, gemTen: number) {
  const tickets = Math.min(s.tickets, n), rest = n - tickets;
  return { tickets, gems: rest === 10 ? gemTen : rest * gemOne };
}
export const canPay = (s: GameState, c: { tickets: number; gems: number }) => (s.gems ?? 0) >= c.gems;
export function pay(s: GameState, c: { tickets: number; gems: number }) { s.tickets -= c.tickets; s.gems = (s.gems ?? 0) - c.gems; }
const squadCost = (s: GameState, n: 1 | 10) => pullCost(s, n, BANNER_BY_ID.squad.cost.one, BANNER_BY_ID.squad.cost.ten);
export function canPull(s: GameState, n: 1 | 10) {
  return canPay(s, squadCost(s, n));
}
export function pull(s: GameState, n: 1 | 10): PullResult[] | null {
  const cost = squadCost(s, n);
  if (!canPay(s, cost)) return null;
  pay(s, cost);
  const out: PullResult[] = [];
  for (let i = 0; i < n; i++) {
    s.pulls = (s.pulls ?? 0) + 1;
    let r = rollRarity(s, n === 10 && i === n - 1 && !out.some((o) => o.r === 'SR' || o.r === 'SSR') ? 'SR' : undefined);
    if (s.pulls % 50 === 0) r = 'SSR'; // 천장
    if (s.pulls === 1) r = 'R'; // 첫 뽑기는 손맛
    const ids = CARD_IDS.filter((id) => CARD_DEF[id].r === r);
    const id = rateUpPick('fan', ids, () => rand(s)); // 이벤트 픽업이 없으면 예전과 같다
    const c = s.cards[id];
    if (!c) {
      s.cards[id] = { lv: 1, n: 0 };
      ensureGrowth(s, 'card', id, CARD_DEF[id].r);
      out.push({ id, r, isNew: true, lvUp: false });
      // 빈 응원단 자리에 자동 배치
      const empty = s.squad.indexOf(null);
      if (empty >= 0 && !s.squad.includes(id)) s.squad[empty] = id;
    } else {
      // 중복 → 그 카드의 중복 개수 +1 (모이면 성장 화면에서 무료 레벨업)
      c.n++;
      ensureGrowth(s, 'card', id, CARD_DEF[id].r);
      addDup(s, 'card', id, 1);
      out.push({ id, r, isNew: false, lvUp: false, dup: true });
    }
  }
  track(s, 'gacha', n);
  return out;
}
export function cardNextNeed(id: string, s: GameState) {
  const c = s.cards[id];
  if (!c || c.lv >= GACHA.cardMax) return null;
  return { have: c.n, need: LV_NEED[c.lv] };
}
/** 카드 성장 (없으면 지금 카드 레벨에 맞춰 만든다: 예전 세이브) */
export const cardGrowth = (s: GameState, id: string) => ensureGrowth(s, 'card', id, CARD_DEF[id].r);
export function cardName(id: string) {
  return FAN_BY_ID[id]?.name ?? id;
}

// =====================================================================
// 동료
// =====================================================================
/** 동료 세기 (합류 전 0). 성장(등급 · 별 · 레벨)이 있으면 그 힘 = 예전 동료 레벨과 같은 눈금 (R 5성 5레벨 = Lv.10, 등급이 오르면 더 크다) */
export const clv = (s: GameState, id: string) => { const lv = s.crew?.[id] ?? 0; if (!lv) return 0; const g = getGrowth(s, 'crew', id); return g ? power('crew', g) : lv; };
// 동료 강화는 성장(레벨 = 💖 하트, 별 = 별조각, 등급 = 한계돌파석)으로 바뀌었다. 여기는 동료 탭의 '레벨 업' 버튼용
const crewGrowth = (s: GameState, id: string) => ((s.crew?.[id] ?? 0) > 0 ? ensureGrowth(s, 'crew', id, 'R') : undefined);
export function crewCost(s: GameState, id: string) {
  const g = crewGrowth(s, id);
  return { p: 0, hearts: g ? lvCost(g) : 0 };
}
export function canCrewUp(s: GameState, id: string) {
  const g = crewGrowth(s, id);
  return !!g && canLevel(s, g);
}
export function crewUp(s: GameState, id: string) {
  const g = crewGrowth(s, id);
  if (!g || !levelUp(s, g)) return false;
  track(s, 'upgrade', 1);
  addXp(s, 10 + Math.round(clv(s, id)) * 4);
  return true;
}
export function joinCrew(s: GameState, id: string) {
  if (clv(s, id)) return;
  s.crew[id] = 1;
  ensureGrowth(s, 'crew', id, 'R');
  const d = CREW_BY_ID[id];
  if (id === 'editor' && !s.staff.includes('editor')) s.staff.push('editor');
  s.noticeQueue.push({ id: 'crew_' + id, title: `새 동료 합류! ${d.role} ${d.name}`, body: `"${d.line}"\n\n${d.eff}`, art: d.icon, speaker: d.role });
}

// =====================================================================
// 미션 (일일 · 주간 · 월간) · 활동 상자
// =====================================================================
export type Scope = 'd' | 'w' | 'm';
export interface MissionDef { id: string; scope: Scope; key: MissionKey; goal: (s: GameState) => number; text: (g: number) => string; reward: Reward; act: number; icon: string; abs?: boolean }
export const MISSIONS: MissionDef[] = [
  { id: 'd_stream', scope: 'd', key: 'stream', goal: () => 1, text: () => '오늘도 방송 출석!', reward: { stars: 40, xp: 20, p: 6 }, act: 25, icon: '📺' },
  { id: 'd_tap', scope: 'd', key: 'tap', goal: () => 30, text: (g) => `애교 탭 ${g}회`, reward: { hearts: 60 }, act: 15, icon: '💖' },
  { id: 'd_dice', scope: 'd', key: 'dice', goal: () => 1, text: () => '아침 주사위 굴리기', reward: { hearts: 40 }, act: 10, icon: '🎲' },
  { id: 'd_combo', scope: 'd', key: 'combo', goal: (s) => [3, 5, 8, 10, 12][Math.min(4, s.chapter - 1)], text: (g) => `콤보 ${g} 달성`, reward: { stars: 30 }, act: 20, icon: '🔥', abs: true },
  { id: 'd_grade', scope: 'd', key: 'grade', goal: () => 1, text: () => 'A등급 이상 방송', reward: { tickets: 1, p: 5 }, act: 20, icon: '🏆' },
  { id: 'd_evening', scope: 'd', key: 'evening', goal: () => 1, text: () => '활동 하기 (🌙 활동 탭)', reward: { p: 5 }, act: 10, icon: '🌙' },
  { id: 'w_stream', scope: 'w', key: 'stream', goal: () => 5, text: (g) => `방송 ${g}회`, reward: { tickets: 3, p: 30 }, act: 30, icon: '📺' },
  { id: 'w_grade', scope: 'w', key: 'grade', goal: () => 3, text: (g) => `A등급 이상 ${g}회`, reward: { stars: 200, p: 30 }, act: 30, icon: '🏆' },
  { id: 'w_gacha', scope: 'w', key: 'gacha', goal: () => 1, text: () => '팬카드 뽑기 1회', reward: { stars: 150 }, act: 15, icon: '🎴' },
  { id: 'w_upgrade', scope: 'w', key: 'upgrade', goal: () => 3, text: (g) => `장비·동료 강화 ${g}회`, reward: { p: 40, hearts: 200 }, act: 20, icon: '🔧' },
  { id: 'w_tap', scope: 'w', key: 'tap', goal: () => 200, text: (g) => `애교 탭 ${g}회`, reward: { hearts: 400 }, act: 20, icon: '💖' },
  { id: 'w_lvup', scope: 'w', key: 'lvup', goal: () => 2, text: (g) => `레벨업 ${g}회`, reward: { tickets: 2 }, act: 20, icon: '⬆️' },
  { id: 'm_stream', scope: 'm', key: 'stream', goal: () => 20, text: (g) => `방송 ${g}회`, reward: { tickets: 10, p: 150 }, act: 0, icon: '📺' },
  { id: 'm_sgrade', scope: 'm', key: 'sgrade', goal: () => 5, text: (g) => `S등급 ${g}회`, reward: { stars: 600, p: 100 }, act: 0, icon: '👑' },
  { id: 'm_follow', scope: 'm', key: 'follow', goal: (s) => [20, 80, 600, 2500, 8000][Math.min(4, s.chapter - 1)], text: (g) => `팔로워 +${g.toLocaleString()}`, reward: { tickets: 5, p: 80 }, act: 0, icon: '👥' },
  { id: 'm_gacha', scope: 'm', key: 'gacha', goal: () => 20, text: (g) => `팬카드 ${g}장 뽑기`, reward: { stars: 400 }, act: 0, icon: '🎴' },
  { id: 'm_lvup', scope: 'm', key: 'lvup', goal: () => 6, text: (g) => `레벨업 ${g}회`, reward: { tickets: 5, hearts: 1000 }, act: 0, icon: '⬆️' },
];
export const ACT_CHESTS: Record<'d' | 'w', { at: number; reward: Reward }[]> = {
  d: [{ at: 40, reward: { hearts: 100 } }, { at: 70, reward: { stars: 80, p: 8 } }, { at: 100, reward: { tickets: 2 } }],
  w: [{ at: 60, reward: { stars: 200 } }, { at: 120, reward: { tickets: 3, p: 40 } }, { at: 165, reward: { tickets: 5, hearts: 500, p: 80 } }],
};
export function periodOf(s: GameState, sc: Scope) {
  return sc === 'd' ? s.day : sc === 'w' ? Math.ceil(s.day / 7) : Math.ceil(s.day / 28);
}
function ensure(s: GameState, sc: Scope) {
  if (!s.prog) s.prog = { d: {}, w: {}, m: {} };
  const p = periodOf(s, sc);
  if (s.prog[sc]._p !== p) {
    s.prog[sc] = { _p: p };
    if (sc === 'd') { s.act.d = 0; s.tapsToday = 0; }
    if (sc === 'w') s.act.w = 0;
    s.claimed = s.claimed.filter((c) => !c.startsWith(sc + '_') && !c.startsWith('act' + sc));
  }
  return s.prog[sc];
}
export function track(s: GameState, key: MissionKey, n: number, abs = false) {
  if (!s.prog) return;
  for (const sc of ['d', 'w', 'm'] as Scope[]) {
    const pr = ensure(s, sc);
    for (const m of MISSIONS) {
      if (m.scope !== sc || m.key !== key) continue;
      const g = m.goal(s);
      const before = pr[m.id] ?? 0;
      const after = Math.min(g, m.abs || abs ? Math.max(before, n) : before + n);
      pr[m.id] = after;
      if (before < g && after >= g && !s.claimed.includes(m.id)) s.missionLog.push(`${m.icon} ${m.text(g)} 달성! 수령하세요`);
    }
  }
}
export function missionState(s: GameState, m: MissionDef) {
  const pr = ensure(s, m.scope);
  const g = m.goal(s);
  const v = pr[m.id] ?? 0;
  const claimed = s.claimed.includes(m.id);
  return { g, v, done: v >= g, claimed };
}
export function claimMission(s: GameState, id: string) {
  const m = MISSIONS.find((x) => x.id === id);
  if (!m) return null;
  const st = missionState(s, m);
  if (!st.done || st.claimed) return null;
  s.claimed.push(m.id);
  grant(s, m.reward);
  if (m.scope === 'd') s.act.d += m.act;
  if (m.scope === 'w') s.act.w += m.act;
  if (m.scope === 'd') s.act.w += Math.round(m.act / 2);
  return m.reward;
}
export function claimAct(s: GameState, sc: 'd' | 'w', i: number) {
  ensure(s, sc);
  const c = ACT_CHESTS[sc][i];
  const key = `act${sc}${i}`;
  if (!c || s.act[sc] < c.at || s.claimed.includes(key)) return null;
  s.claimed.push(key);
  grant(s, c.reward);
  return c.reward;
}
export function claimableCount(s: GameState) {
  let n = 0;
  for (const m of MISSIONS) { const st = missionState(s, m); if (st.done && !st.claimed) n++; }
  for (const sc of ['d', 'w'] as const) ACT_CHESTS[sc].forEach((c, i) => { if (s.act[sc] >= c.at && !s.claimed.includes(`act${sc}${i}`)) n++; });
  return n;
}
export function claimAll(s: GameState) {
  const got: Reward = {};
  const add = (r: Reward | null) => { if (!r) return; for (const k of Object.keys(r) as (keyof Reward)[]) got[k] = (got[k] ?? 0) + (r[k] ?? 0); };
  for (const m of MISSIONS) add(claimMission(s, m.id));
  for (const sc of ['d', 'w'] as const) ACT_CHESTS[sc].forEach((_, i) => add(claimAct(s, sc, i)));
  return got;
}

// =====================================================================
// 메인 퀘스트 (스테이지 바)
// =====================================================================
export interface Quest { text: string; ok: (s: GameState, regs: number) => boolean; reward: Reward }
const Q = (text: string, ok: Quest['ok'], reward: Reward): Quest => ({ text, ok, reward });
export const QUESTS: Record<number, Quest[]> = {
  1: [
    Q('첫 방송 켜기', (s) => s.logs.some((l) => l.topic), { tickets: 2, stars: 100 }),
    Q('방송 3회 완주', (s) => s.logs.filter((l) => l.topic).length >= 3, { stars: 100, hearts: 200 }),
    Q('첫 팔로워 5명', (s) => s.followers >= 5, { tickets: 2 }),
    Q('방송 5회 완주', (s) => s.logs.filter((l) => l.topic).length >= 5, { stars: 150 }),
    Q('첫 주 완주', (s) => s.milestones.includes('week1'), { tickets: 5, hearts: 300 }),
  ],
  2: [
    Q('팔로워 30명', (s) => s.followers >= 30, { stars: 150 }),
    Q('단골 2명', (_s, r) => r >= 2, { tickets: 2 }),
    Q('팔로워 80명', (s) => s.followers >= 80, { stars: 200 }),
    Q('체급의 벽 돌파', (s) => s.lv >= LV_GATE[2], { tickets: 3 }),
    Q('팔로워 120 · 단골 3', (s, r) => s.followers >= 120 && r >= 3, { tickets: 5, hearts: 500 }),
  ],
  3: [
    Q('팔로워 300명', (s) => s.followers >= 300, { stars: 200 }),
    Q('첫 합방', (s) => s.milestones.includes('collab'), { tickets: 3 }),
    Q('팔로워 700명', (s) => s.followers >= 700, { stars: 300 }),
    Q('체급의 벽 돌파', (s) => s.lv >= LV_GATE[3], { tickets: 3 }),
    Q('팔로워 1,200명', (s) => s.followers >= 1200, { tickets: 5, hearts: 800 }),
  ],
  4: [
    Q('팔로워 2,000명', (s) => s.followers >= 2000, { stars: 300 }),
    Q('스태프 영입', (s) => s.milestones.includes('staff'), { tickets: 3 }),
    Q('신의상 공개', (s) => s.milestones.includes('newmodel'), { stars: 400 }),
    Q('체급의 벽 돌파', (s) => s.lv >= LV_GATE[4], { tickets: 4 }),
    Q('팔로워 5,000명', (s) => s.followers >= 5000, { tickets: 6, hearts: 1200 }),
  ],
  5: [
    Q('팔로워 8,000명', (s) => s.followers >= 8000, { stars: 400 }),
    Q('팔로워 12,000명', (s) => s.followers >= 12000, { tickets: 4 }),
    Q('리허설 완료', (s) => s.milestones.includes('rehearsal'), { stars: 500 }),
    Q('체급의 벽 돌파', (s) => s.lv >= LV_GATE[5], { tickets: 5 }),
    Q('팔로워 20,000명', (s) => s.followers >= 20000, { tickets: 10, hearts: 2000 }),
  ],
};
// 데뷔 편(1~5장)은 장별 퀘스트, 이후(6 = 커리어 1단계)는 커리어 퀘스트
const questKey = (s: GameState) => (s.chapter >= 6 ? 6 : Math.min(5, s.chapter));
const CAREER_QUEST_LIST: Quest[] = CAREER1_QUESTS.map((q) => Q(q.text, (s) => careerGoalDone(s, q.goal), q.reward));
export function questList(s: GameState) {
  return questKey(s) === 6 ? CAREER_QUEST_LIST : QUESTS[questKey(s)] ?? [];
}
export function questPos(s: GameState) {
  if (s.questCh !== questKey(s)) { s.questCh = questKey(s); s.quests = 0; }
  return s.quests;
}
export function claimQuest(s: GameState, regs: number) {
  const i = questPos(s);
  const q = questList(s)[i];
  if (!q || !q.ok(s, regs)) return null;
  s.quests++;
  grant(s, q.reward);
  addXp(s, 30 * Math.min(6, s.chapter));
  return q.reward;
}

// =====================================================================
// 출석 (접속 · 방송)
// =====================================================================
export const LOGIN_REWARDS: Reward[] = [
  { tickets: 3, stars: 300 }, { hearts: 500 }, { stars: 300 }, { tickets: 3 }, { hearts: 800, p: 5 }, { stars: 500 }, { tickets: 10, gems: 100 },
];
export const STAMP_REWARDS: Reward[] = [
  { stars: 30 }, { hearts: 100 }, { stars: 50 }, { tickets: 1 }, { hearts: 200 }, { stars: 80 }, { tickets: 3, stars: 100 },
];
export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
export function checkLogin(s: GameState) {
  const k = todayKey();
  if (s.lastLogin === k) return false;
  s.lastLogin = k;
  s.loginDays++;
  s.loginClaimed = false;
  return true;
}
export function loginReward(s: GameState) {
  const r = { ...LOGIN_REWARDS[(Math.max(1, s.loginDays) - 1) % 7] };
  if (s.loginDays <= 7) for (const k of Object.keys(r) as (keyof Reward)[]) r[k] = (r[k] ?? 0) * 2; // 첫 주 2배
  return r;
}
export function claimLogin(s: GameState) {
  if (s.loginClaimed) return null;
  s.loginClaimed = true;
  const r = loginReward(s);
  grant(s, r);
  return r;
}
// 방송 출석 도장 (게임 일차 기준)
export function stampStream(s: GameState) {
  if (s.stampDay === s.day) return null;
  s.streak = s.stampDay === s.day - 1 ? s.streak + 1 : 1;
  s.stampDay = s.day;
  const r = STAMP_REWARDS[(s.streak - 1) % 7];
  grant(s, r);
  return r;
}

// =====================================================================
// 아침 주사위
// =====================================================================
export const DICE_FACES: { label: string; icon: string; apply: (s: GameState) => void }[] = [
  { label: '하트 +80', icon: '💖', apply: (s) => { s.hearts += 80; } },
  { label: '체력 +8', icon: '⚡', apply: (s) => { s.stamina = clamp(s.stamina + 8); } },
  { label: '스타 +60', icon: '⭐', apply: (s) => { s.stars += 60; } },
  { label: '뽑기권 1장', icon: '🎫', apply: (s) => { s.tickets += 1; } },
  { label: '멘탈 +8', icon: '💜', apply: (s) => { s.mental = clamp(s.mental + 8); } },
  { label: '대박! 오늘 EXP 2배', icon: '🌟', apply: (s) => { s.buff.xp2 = s.day; s.stars += 30; } },
];
export function canDice(s: GameState) {
  return s.diceDay !== s.day && s.phase !== 'live';
}
export function rollDice(s: GameState) {
  if (!canDice(s)) return null;
  const face = Math.floor(rand(s) * 6);
  s.diceDay = s.day;
  DICE_FACES[face].apply(s);
  track(s, 'dice', 1);
  return face;
}

// =====================================================================
// 애교 탭 (클리커) · 방치 하트
// =====================================================================
export function tapPower(s: GameState) {
  return Math.max(1, Math.round((1 + s.lv / 25 + glv(s, 'cam') * GEAR_FX.camTap) * (1 + bonus(s, 'hearts'))));
}
export function tapChar(s: GameState) {
  const gain = tapPower(s);
  s.hearts += gain;
  s.tapsToday = (s.tapsToday ?? 0) + 1;
  s.aegyo = (s.aegyo ?? 0) + 2;
  let chest = false;
  if (s.aegyo >= 100) {
    s.aegyo = 0;
    chest = true;
    s.hearts += 60 + s.lv * 2;
    s.stars += 20;
    if (rand(s) < 0.25) s.tickets += 1;
  }
  if (s.tapsToday <= 120) addXp(s, 1);
  track(s, 'tap', 1);
  return { gain, chest };
}
export const idleCapMs = (s?: GameState) => (RULES.idleCapHours + (s ? roomIdleCapH(s) : 0)) * 3600 * 1000;
export function idleRate(s: GameState) {
  // 분당 하트
  return (1 + Math.sqrt(s.followers) / 6) * (1 + clv(s, 'manager') * CREW_FX.managerIdle);
}
export function idleHearts(s: GameState, now = Date.now()) {
  const ms = Math.min(idleCapMs(s), Math.max(0, now - (s.idleAt || now)));
  return Math.floor((ms / 60000) * idleRate(s) * roomIdleMul(s));
}
export function collectIdle(s: GameState, now = Date.now()) {
  const n = idleHearts(s, now);
  s.idleAt = now;
  s.hearts += n;
  return n;
}

// =====================================================================
// 우편함
// =====================================================================
export function sendMail(s: GameState, id: string, title: string, from: string, reward: Reward) {
  s.mail ??= []; s.claimed ??= [];
  if (s.mail.some((m) => m.id === id) || s.claimed.includes('mail_' + id)) return;
  s.mail.push({ id, title, from, reward, day: s.day });
}
export function claimMail(s: GameState) {
  const got: Reward = {};
  for (const m of s.mail) {
    grant(s, m.reward);
    for (const k of Object.keys(m.reward) as (keyof Reward)[]) got[k] = (got[k] ?? 0) + (m.reward[k] ?? 0);
    s.claimed.push('mail_' + m.id);
  }
  s.mail = [];
  return got;
}

// =====================================================================
// 초기값 · 마이그레이션
// =====================================================================
export function initV3(s: GameState) {
  s.wardrobe ??= {};
  s.equip ??= {};
  s.donated ??= 0;
  s.profile ??= { age: '20세', race: '인간', gender: '여성', lore: '평범한 하꼬 버튜버', persona: 'cheer' };
  s.tone ??= 0;
  s.lv ??= 1;
  s.xp ??= 0;
  s.hearts ??= 0;
  s.stars ??= 0;
  s.tickets ??= 0;
  s.gear ??= {};
  for (const g of GEAR) if (g.item && s.items.includes(g.item) && !s.gear[g.id]) s.gear[g.id] = 1;
  migrateGear(s); // 예전 장비 레벨 → 장비 아이템
  migrateGrowth(s); // 예전 카드 · 동료 레벨 · 3.46 성장 → 새 성장 (별 1/5칸 사다리)
  migrateGearV2(s); // 장비 세대 · 성향 · 장비별 성장 · 공방
  ensureLoadouts(s); // 열린 방송 세팅이 비어 있으면 남는 것으로 채운다 (한 번)
  migrateMyLevel(s); ovTick(s); // 👑 내 레벨 (예전 세이브: 이미 맞춘 조건까지)
  placesTick(s); // 🏙️ 동네 장소 공사
  wsTick(s);
  gemsGift(s); // 보석 도입 선물 (한 번)
  upgradeGift(s); // 업글 전 장비 선물 (한 번)
  s.research ??= { done: [], active: [] };
  migrateLessons(s); // 예전 단계식 레슨 → 레슨 맵
  s.cards ??= {};
  s.squad ??= [null, null, null];
  s.setsClaimed ??= [];
  s.albumClaimed ??= [];
  s.titles ??= [];
  s.storyRead ??= {};
  s.shownLevel ??= showLevel(s.lv, s.xp).lv; // 업데이트 직후 지금까지의 레벨업을 한꺼번에 알리지 않게
  fitSquad(s);
  s.crew ??= {};
  if (s.staff?.includes('editor')) s.crew.editor ||= 1;
  s.prog ??= { d: {}, w: {}, m: {} };
  s.claimed ??= [];
  s.act ??= { d: 0, w: 0 };
  s.streak ??= 0;
  s.stampDay ??= 0;
  s.loginDays ??= 0;
  s.lastLogin ??= '';
  s.loginClaimed ??= true;
  s.diceDay ??= 0;
  s.buff ??= {};
  s.tapsToday ??= 0;
  s.aegyo ??= 0;
  s.idleAt ??= Date.now();
  s.mail ??= [];
  s.quests ??= 0;
  s.questCh ??= s.chapter;
  s.tut ??= 99;
  // 튜토리얼 순서가 '첫 방송 먼저'로 바뀌었다: 예전 순서로 진행 중이던 저장을 새 칸으로 옮긴다
  if (!s.flags.includes('tut_v2')) {
    const OLD_TO_NEW: Record<number, number> = { 0: 0, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 8, 9: 1, 10: 50 };
    if (s.tut < 99) s.tut = OLD_TO_NEW[s.tut] ?? 99;
    s.flags.push('tut_v2');
  }
  s.pulls ??= 0;
  s.missions = [];
}
export function welcomeGifts(s: GameState) {
  if (!(s.gearBag ?? []).length) addPiece(s, newPiece(s, 'mic', 0)); // 첫 장비: 업글 전 마이크 (튜토리얼)
  if (!s.flags.includes('gear_upgrade_gift')) s.flags.push('gear_upgrade_gift'); // 새 게임은 업글 오픈 선물 대상이 아니다
  sendMail(s, 'welcome', '데뷔 축하 선물', '운영팀', { tickets: 10, stars: 500, hearts: 500 });
  sendMail(s, 'starter', '새싹 응원 패키지', '운영팀', { p: 6, hearts: 300 });
}

/** 💎 보석 도입: 처음 한 번 우편으로 보석 선물 (새 게임도 같은 우편) */
export function gemsGift(s: GameState) {
  if (s.flags.includes('gems_gift')) return;
  s.flags.push('gems_gift');
  s.gems ??= 0;
  s.mail ??= []; s.claimed ??= [];
  sendMail(s, 'gems_gift', '💎 보석 오픈 선물: 뽑기권이 떨어지면 보석으로 뽑아요', '운영팀', { gems: 1500, tickets: 10 });
}
