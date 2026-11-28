// v3 · 성장 루프: 레벨 · 재화 · 장비 · 팬카드 가챠 · 동료 · 미션 · 출석 · 주사위 · 탭
import { FAN_BY_ID } from './data';
import { persona } from './persona';
import type { GameState, MissionKey, Reward } from './types';
import { cosBonus } from './closet';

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
    track(s, 'lvup', ups);
    s.missionLog.push(`LVUP:${s.lv}`);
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
  if (r.p) s.p += r.p;
  if (r.money) s.money += r.money;
  if (r.xp) addXp(s, r.xp);
}
export function rewardText(r: Reward) {
  const out: string[] = [];
  if (r.tickets) out.push(`🎫${r.tickets}`);
  if (r.stars) out.push(`💎${r.stars}`);
  if (r.hearts) out.push(`💖${r.hearts}`);
  if (r.p) out.push(`🎟️${r.p}`);
  if (r.xp) out.push(`EXP ${r.xp}`);
  if (r.money) out.push(`💰${Math.round(r.money / 1000)}k`);
  return out.join(' ');
}

// =====================================================================
// 장비 (방송 · 현생)
// =====================================================================
export interface GearDef {
  id: string;
  name: string;
  kind: 'live' | 'life';
  icon: string; // 에셋 이름
  eff: string; // 효과 한 줄 (레벨당)
  ch: number; // 해금 장
  item?: string; // 구 아이템 호환 (Lv1 이상이면 보유)
  base: number; // P 기본 비용
}
export const GEAR: GearDef[] = [
  { id: 'mic', name: '마이크', kind: 'live', icon: 'eq_mic', eff: '방송 품질', ch: 1, item: 'mic', base: 3 },
  { id: 'cam', name: '웹캠', kind: 'live', icon: 'eq_cam', eff: '표정 연출 · 품질', ch: 1, item: 'facekey', base: 4 },
  { id: 'light', name: '조명', kind: 'live', icon: 'eq_light', eff: '노래 방송 품질', ch: 1, item: 'light', base: 4 },
  { id: 'chair', name: '게이밍 의자', kind: 'live', icon: 'eq_chair', eff: '방송 체력 소모 ↓', ch: 1, base: 4 },
  { id: 'pc', name: '방송 PC', kind: 'live', icon: 'eq_pc', eff: '유입 · 품질', ch: 2, item: 'overlay', base: 8 },
  { id: 'pad', name: '게임패드', kind: 'live', icon: 'eq_pad', eff: '게임 방송 품질', ch: 2, item: 'pad', base: 8 },
  { id: 'audio', name: '오디오 인터페이스', kind: 'live', icon: 'eq_audio', eff: '노래 방송 품질', ch: 3, item: 'interface', base: 12 },
  { id: 'bed', name: '포근한 침대', kind: 'life', icon: 'eq_bed', eff: '수면 체력 회복 ↑', ch: 1, base: 3 },
  { id: 'kitchen', name: '전기밥솥', kind: 'life', icon: 'eq_kitchen', eff: '매일 멘탈 회복', ch: 1, base: 3 },
  { id: 'shoes', name: '운동화', kind: 'life', icon: 'eq_shoes', eff: '현생 감소 ↓', ch: 1, base: 4 },
  { id: 'alarm', name: '알람시계', kind: 'life', icon: 'eq_alarm', eff: '매일 현생 회복', ch: 2, base: 5 },
  { id: 'planner', name: '다이어리', kind: 'life', icon: 'eq_planner', eff: '생활비 절약', ch: 2, base: 6 },
];
export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(GEAR.map((g) => [g.id, g]));
export const GEAR_MAX = 10;
export const glv = (s: GameState, id: string) => s.gear?.[id] ?? 0;
export function gearCost(s: GameState, id: string) {
  const d = GEAR_BY_ID[id];
  const lv = glv(s, id);
  const p = Math.ceil(d.base * Math.pow(1.36, lv) * persona(s).shopMul);
  const hearts = Math.round(40 * Math.pow(lv + 1, 1.7));
  return { p, hearts };
}
export function canUpgrade(s: GameState, id: string) {
  const d = GEAR_BY_ID[id];
  if (!d || d.ch > s.chapter || glv(s, id) >= GEAR_MAX) return false;
  const c = gearCost(s, id);
  return s.p >= c.p && s.hearts >= c.hearts;
}
export function upgradeGear(s: GameState, id: string) {
  if (!canUpgrade(s, id)) return false;
  const c = gearCost(s, id);
  s.p -= c.p;
  s.hearts -= c.hearts;
  s.gear[id] = glv(s, id) + 1;
  const it = GEAR_BY_ID[id].item;
  if (it && !s.items.includes(it)) s.items.push(it);
  track(s, 'upgrade', 1);
  addXp(s, 5 + s.gear[id] * 3);
  return true;
}
export function gearEffectText(id: string, lv: number) {
  const v: Record<string, string> = {
    mic: `품질 +${(lv * 0.6).toFixed(1)}%`, cam: `품질 +${(lv * 0.4).toFixed(1)}%`, light: `노래 +${(lv * 0.6).toFixed(1)}%`, chair: `체력 소모 −${lv * 3}%`,
    pc: `품질 +${(lv * 0.4).toFixed(1)}% · 유입 +${lv}%`, pad: `게임 +${lv}%`, audio: `노래 +${lv}%`,
    bed: `수면 ⚡+${lv}`, kitchen: `매일 💜+${(lv * 0.4).toFixed(1)}`, shoes: `현생 감소 −${lv * 3}%`, alarm: `매일 🏠+${(lv * 0.3).toFixed(1)}`, planner: `생활비 −${lv * 2}%`,
  };
  return v[id] ?? '';
}
// 방송 품질 보정 (구 아이템 보정 대체)
export function gearQuality(s: GameState, topic: string) {
  let q = glv(s, 'mic') * 0.006 + glv(s, 'cam') * 0.004 + glv(s, 'pc') * 0.004;
  if (topic === 'song') q += glv(s, 'light') * 0.006 + glv(s, 'audio') * 0.01 + persona(s).songBonus;
  else q += glv(s, 'light') * 0.002;
  if (topic === 'game') q += glv(s, 'pad') * 0.01;
  q += (s.crew?.designer ?? 0) * 0.004;
  q += bonus(s, 'quality');
  return q;
}

// =====================================================================
// 팬카드 가챠 · 응원단
// =====================================================================
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
export type BonusKind = 'xp' | 'hearts' | 'follow' | 'money' | 'hype' | 'mental' | 'quality';
export const CARD_DEF: Record<string, { r: Rarity; kind: BonusKind; title: string }> = {
  dawn: { r: 'N', kind: 'hearts', title: '잠수 응원' },
  corner: { r: 'N', kind: 'follow', title: '클립 탐험가' },
  lastbus: { r: 'N', kind: 'xp', title: '시리즈 정주행' },
  raid2: { r: 'N', kind: 'money', title: '초코 후원' },
  gyul: { r: 'R', kind: 'xp', title: '첫 번째 시청자' },
  savecat: { r: 'R', kind: 'hype', title: '선택지 장인' },
  lowdo: { r: 'R', kind: 'quality', title: '낮은 키 마니아' },
  night: { r: 'R', kind: 'mental', title: '야근 동지' },
  raid1: { r: 'SR', kind: 'follow', title: '별똥별 레이더' },
  clipper: { r: 'SR', kind: 'follow', title: '전설의 컷장인' },
  piano: { r: 'SR', kind: 'quality', title: '건반 위의 토끼' },
  raid3: { r: 'SSR', kind: 'hype', title: '리리네 대장 고양이' },
};
export const CARD_IDS = Object.keys(CARD_DEF);
export const RARITY_COLOR: Record<Rarity, string> = { N: '#9AA0B5', R: '#4FA3FF', SR: '#B66BFF', SSR: '#FFB020' };
const RARITY_BASE: Record<Rarity, number> = { N: 0.03, R: 0.05, SR: 0.08, SSR: 0.12 };
const LV_NEED = [0, 1, 3, 6, 10]; // 누적 중복 수 → 레벨
export const CARD_MAX = 5;
export const BONUS_LABEL: Record<BonusKind, string> = { xp: 'EXP', hearts: '하트', follow: '팔로워', money: '후원', hype: '텐션', mental: '멘탈', quality: '품질' };
export function cardBonus(id: string, lv: number) {
  const d = CARD_DEF[id];
  return RARITY_BASE[d.r] * (1 + 0.25 * (lv - 1));
}
export function bonus(s: GameState, kind: BonusKind) {
  let b = 0;
  for (const id of s.squad ?? []) {
    if (!id) continue;
    const c = s.cards?.[id];
    const d = CARD_DEF[id];
    if (!c || !d) continue;
    if (d.kind === kind) b += cardBonus(id, c.lv);
    if (id === 'raid3' && kind === 'xp') b += cardBonus(id, c.lv) / 2;
  }
  b += cosBonus(s, kind);
  return kind === 'quality' ? b * 0.5 : b;
}
export interface PullResult { id: string; r: Rarity; isNew: boolean; lvUp: boolean }
const RATES: [Rarity, number][] = [['SSR', 0.035], ['SR', 0.135], ['R', 0.33], ['N', 0.5]];
function rollRarity(min?: Rarity): Rarity {
  const x = Math.random();
  let acc = 0;
  for (const [r, p] of RATES) {
    acc += p;
    if (x < acc) return min === 'SR' && (r === 'R' || r === 'N') ? 'SR' : r;
  }
  return min ?? 'N';
}
export const PULL_STAR = 150;
export function canPull(s: GameState, n: 1 | 10) {
  return s.tickets >= n || s.stars >= PULL_STAR * n * (n === 10 ? 0.9 : 1);
}
export function pull(s: GameState, n: 1 | 10): PullResult[] | null {
  if (s.tickets >= n) s.tickets -= n;
  else {
    const cost = Math.round(PULL_STAR * n * (n === 10 ? 0.9 : 1));
    if (s.stars < cost) return null;
    s.stars -= cost;
  }
  const out: PullResult[] = [];
  for (let i = 0; i < n; i++) {
    s.pulls = (s.pulls ?? 0) + 1;
    let r = rollRarity(n === 10 && i === n - 1 && !out.some((o) => o.r === 'SR' || o.r === 'SSR') ? 'SR' : undefined);
    if (s.pulls % 50 === 0) r = 'SSR'; // 천장
    if (s.pulls === 1) r = 'R'; // 첫 뽑기는 손맛
    const ids = CARD_IDS.filter((id) => CARD_DEF[id].r === r);
    const id = ids[Math.floor(Math.random() * ids.length)];
    const c = s.cards[id];
    if (!c) {
      s.cards[id] = { lv: 1, n: 0 };
      out.push({ id, r, isNew: true, lvUp: false });
      // 빈 응원단 자리에 자동 배치
      const empty = s.squad.indexOf(null);
      if (empty >= 0 && !s.squad.includes(id)) s.squad[empty] = id;
    } else {
      c.n++;
      let lv = 1;
      LV_NEED.forEach((need, i2) => { if (c.n >= need) lv = i2 + 1; });
      const up = Math.min(CARD_MAX, lv) > c.lv;
      c.lv = Math.min(CARD_MAX, lv);
      if (c.lv >= CARD_MAX && c.n > LV_NEED[CARD_MAX - 1]) s.hearts += 50; // 만렙 중복 → 하트
      out.push({ id, r, isNew: false, lvUp: up });
    }
  }
  track(s, 'gacha', n);
  return out;
}
export function cardNextNeed(id: string, s: GameState) {
  const c = s.cards[id];
  if (!c || c.lv >= CARD_MAX) return null;
  return { have: c.n, need: LV_NEED[c.lv] };
}
export function cardName(id: string) {
  return FAN_BY_ID[id]?.name ?? id;
}

// =====================================================================
// 동료
// =====================================================================
export interface CrewDef { id: string; name: string; role: string; icon: string; eff: string; join: string; line: string }
export const CREW: CrewDef[] = [
  { id: 'manager', name: '한별', role: '매니저', icon: 'comp_manager', eff: '후원 +4% · 생활비 −2% · 방치 하트 +15% (레벨당)', join: '2장 시작 시 합류', line: '스케줄은 제가 챙길게요. 방송에만 집중해요!' },
  { id: 'mod', name: '방패', role: '모더레이터', icon: 'comp_mod', eff: '악플 자동 차단 +8% (레벨당)', join: '3장 시작 시 합류', line: '악플은 저한테 맡기세요. 쾅!' },
  { id: 'editor', name: '컷장인', role: '편집자', icon: 'comp_editor', eff: '자동 클립 · 팔로워 +2% (레벨당)', join: '편집자 제안 수락', line: '오늘 하이라이트, 벌써 잘라 놨어요.' },
  { id: 'designer', name: '하루', role: '디자이너', icon: 'comp_designer', eff: '품질 +0.4% · 텐션 +2% (레벨당)', join: '신의상 공개 후 합류', line: '새 의상, 제가 제일 예쁘게 만들어 줄게요.' },
];
export const CREW_BY_ID: Record<string, CrewDef> = Object.fromEntries(CREW.map((c) => [c.id, c]));
export const CREW_MAX = 10;
export const clv = (s: GameState, id: string) => s.crew?.[id] ?? 0;
export function crewCost(s: GameState, id: string) {
  const lv = clv(s, id);
  return { p: Math.ceil(6 * Math.pow(1.38, lv)), hearts: Math.round(80 * Math.pow(lv + 1, 1.7)) };
}
export function canCrewUp(s: GameState, id: string) {
  const lv = clv(s, id);
  if (!lv || lv >= CREW_MAX) return false;
  const c = crewCost(s, id);
  return s.p >= c.p && s.hearts >= c.hearts;
}
export function crewUp(s: GameState, id: string) {
  if (!canCrewUp(s, id)) return false;
  const c = crewCost(s, id);
  s.p -= c.p;
  s.hearts -= c.hearts;
  s.crew[id] = clv(s, id) + 1;
  track(s, 'upgrade', 1);
  addXp(s, 10 + s.crew[id] * 4);
  return true;
}
export function joinCrew(s: GameState, id: string) {
  if (clv(s, id)) return;
  s.crew[id] = 1;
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
  { id: 'd_evening', scope: 'd', key: 'evening', goal: () => 1, text: () => '저녁 활동 하기', reward: { p: 5 }, act: 10, icon: '🌙' },
  { id: 'w_stream', scope: 'w', key: 'stream', goal: () => 5, text: (g) => `방송 ${g}회`, reward: { tickets: 3, p: 30 }, act: 30, icon: '📺' },
  { id: 'w_grade', scope: 'w', key: 'grade', goal: () => 3, text: (g) => `A등급 이상 ${g}회`, reward: { stars: 200, p: 30 }, act: 30, icon: '🏆' },
  { id: 'w_gacha', scope: 'w', key: 'gacha', goal: () => 1, text: () => '팬카드 뽑기 1회', reward: { stars: 150 }, act: 15, icon: '🎴' },
  { id: 'w_upgrade', scope: 'w', key: 'upgrade', goal: () => 3, text: (g) => `장비·동료 강화 ${g}회`, reward: { p: 40, hearts: 200 }, act: 20, icon: '🔧' },
  { id: 'w_tap', scope: 'w', key: 'tap', goal: () => 200, text: (g) => `애교 탭 ${g}회`, reward: { hearts: 400 }, act: 20, icon: '💖' },
  { id: 'w_lvup', scope: 'w', key: 'lvup', goal: () => 8, text: (g) => `레벨업 ${g}회`, reward: { tickets: 2 }, act: 20, icon: '⬆️' },
  { id: 'm_stream', scope: 'm', key: 'stream', goal: () => 20, text: (g) => `방송 ${g}회`, reward: { tickets: 10, p: 150 }, act: 0, icon: '📺' },
  { id: 'm_sgrade', scope: 'm', key: 'sgrade', goal: () => 5, text: (g) => `S등급 ${g}회`, reward: { stars: 600, p: 100 }, act: 0, icon: '👑' },
  { id: 'm_follow', scope: 'm', key: 'follow', goal: (s) => [20, 80, 600, 2500, 8000][Math.min(4, s.chapter - 1)], text: (g) => `팔로워 +${g.toLocaleString()}`, reward: { tickets: 5, p: 80 }, act: 0, icon: '👥' },
  { id: 'm_gacha', scope: 'm', key: 'gacha', goal: () => 20, text: (g) => `팬카드 ${g}장 뽑기`, reward: { stars: 400 }, act: 0, icon: '🎴' },
  { id: 'm_lvup', scope: 'm', key: 'lvup', goal: () => 40, text: (g) => `레벨업 ${g}회`, reward: { tickets: 5, hearts: 1000 }, act: 0, icon: '⬆️' },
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
export function questList(s: GameState) {
  return QUESTS[Math.min(5, s.chapter)] ?? [];
}
export function questPos(s: GameState) {
  if (s.questCh !== Math.min(5, s.chapter)) { s.questCh = Math.min(5, s.chapter); s.quests = 0; }
  return s.quests;
}
export function claimQuest(s: GameState, regs: number) {
  const i = questPos(s);
  const q = questList(s)[i];
  if (!q || !q.ok(s, regs)) return null;
  s.quests++;
  grant(s, q.reward);
  addXp(s, 30 * s.chapter);
  return q.reward;
}

// =====================================================================
// 출석 (접속 · 방송)
// =====================================================================
export const LOGIN_REWARDS: Reward[] = [
  { tickets: 3, stars: 300 }, { hearts: 500 }, { stars: 300 }, { tickets: 3 }, { hearts: 800, p: 5 }, { stars: 500 }, { tickets: 10 },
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
  { label: '스타 +60', icon: '💎', apply: (s) => { s.stars += 60; } },
  { label: '뽑기권 1장', icon: '🎫', apply: (s) => { s.tickets += 1; } },
  { label: '멘탈 +8', icon: '💜', apply: (s) => { s.mental = clamp(s.mental + 8); } },
  { label: '대박! 오늘 EXP 2배', icon: '🌟', apply: (s) => { s.buff.xp2 = s.day; s.stars += 30; } },
];
export function canDice(s: GameState) {
  return s.diceDay !== s.day && s.phase !== 'live';
}
export function rollDice(s: GameState) {
  if (!canDice(s)) return null;
  const face = Math.floor(Math.random() * 6);
  s.diceDay = s.day;
  DICE_FACES[face].apply(s);
  track(s, 'dice', 1);
  return face;
}

// =====================================================================
// 애교 탭 (클리커) · 방치 하트
// =====================================================================
export function tapPower(s: GameState) {
  return Math.max(1, Math.round((1 + s.lv / 25 + glv(s, 'cam') * 0.3) * (1 + bonus(s, 'hearts'))));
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
    if (Math.random() < 0.25) s.tickets += 1;
  }
  if (s.tapsToday <= 120) addXp(s, 1);
  track(s, 'tap', 1);
  return { gain, chest };
}
export const IDLE_CAP_MS = 8 * 3600 * 1000;
export function idleRate(s: GameState) {
  // 분당 하트
  return (1 + Math.sqrt(s.followers) / 6) * (1 + clv(s, 'manager') * 0.15);
}
export function idleHearts(s: GameState, now = Date.now()) {
  const ms = Math.min(IDLE_CAP_MS, Math.max(0, now - (s.idleAt || now)));
  return Math.floor((ms / 60000) * idleRate(s));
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
  s.cards ??= {};
  s.squad ??= [null, null, null];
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
  s.pulls ??= 0;
  s.missions = [];
}
export function welcomeGifts(s: GameState) {
  sendMail(s, 'welcome', '데뷔 축하 선물', '운영팀', { tickets: 10, stars: 500, hearts: 500 });
  sendMail(s, 'starter', '새싹 응원 패키지', '운영팀', { p: 6, hearts: 300 });
}
