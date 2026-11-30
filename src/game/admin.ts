// 관리자 테스트 도구: 성장 시스템을 바로바로 확인하기 위한 조작들 (주소에 ?admin=1 을 붙이면 켜진다)
// 주의: 서버 없는 지금 구조에서는 이 기기의 세이브만 바꾼다. 유료 재화가 생기기 전에 서버 권한 확인으로 바꿔야 한다.
import { autoPlayDay, newAutoState, type AutoOpts } from './autoplay';
import { enterCrisis, resolveCrisisIfDue } from './crisis';
import { advanceLive, finishLive, newGame } from './engine';
import { finishCollab, recordRound } from './collab';
import { addXp, xpNeed } from './progress';
import type { BadEndId, GameState } from './types';
import { forcePhase } from './fsm';

const K_ADMIN = 'zto.admin';
const K_SLOTS = 'zto.admin.slots';
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** 설정에서 켜고 끄기 (홈 화면에 추가한 앱은 주소창이 없고, 사파리와 저장 공간도 따로라 ?admin=1 을 쓸 수 없다) */
export function setAdmin(on: boolean) {
  try { if (on) localStorage.setItem(K_ADMIN, '1'); else localStorage.removeItem(K_ADMIN); } catch { /* 저장 불가 */ }
}
export function adminEnabled(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('admin');
    if (q === '1') localStorage.setItem(K_ADMIN, '1');
    if (q === '0') localStorage.removeItem(K_ADMIN);
    return localStorage.getItem(K_ADMIN) === '1';
  } catch { return false; }
}

/** 라이브 · 방종 일지 · 합방 도중이면 정리해서 자동 진행이 이어받을 수 있는 단계로 만든다 */
function settle(s: GameState) {
  if (s.phase === 'live' && s.live) {
    s.live.auto = true;
    for (let i = 0; i < 1000 && s.live && !s.live.finished; i++) { advanceLive(s, 1); if (s.live.pendingCard) s.live.pendingCard = null; }
    finishLive(s);
  }
  if (s.phase === 'recap' || s.phase === 'live') forcePhase(s, 'evening', '관리자: 방송 정리');
  if (s.phase === 'collab' && s.collab) { while (s.collab.me.length < 3) recordRound(s, 60); finishCollab(s); }
}

export interface FFResult { days: number; from: { day: number; chapter: number; lv: number }; to: { day: number; chapter: number; lv: number }; crises: number }
/** 조건을 만족할 때까지(또는 최대 일수) 봇이 대신 플레이한다 */
export function fastForward(s: GameState, maxDays: number, until?: (s: GameState) => boolean, opts: AutoOpts = {}): FFResult {
  settle(s);
  const from = { day: s.day, chapter: s.chapter, lv: s.lv };
  const crisisBefore = s.crisisLog?.length ?? 0;
  const st = newAutoState();
  let n = 0;
  while (n < maxDays && !(until && until(s))) { autoPlayDay(s, opts, st); n++; }
  // 마지막 날 알림 · 위기 대기는 정리해 둔다. 쌓인 레벨업 · 미션 알림은 비운다 (요약은 관리자 패널이 보여 준다)
  if (s.crisis?.until !== undefined) resolveCrisisIfDue(s, s.crisis.until);
  s.missionLog = [];
  return { days: n, from, to: { day: s.day, chapter: s.chapter, lv: s.lv }, crises: (s.crisisLog?.length ?? 0) - crisisBefore };
}

/** 같은 이름 · 캐릭터로 새로 데뷔해서 목표 단계까지 자동 진행한 세이브를 만든다 */
export function presetSave(base: GameState, target: number | 'debut'): GameState {
  const s = newGame({ name: base.name, outfit: base.outfit, favorite: base.favorite, reason: base.reason, profile: base.profile });
  s.tut = 99;
  fastForward(s, 400, (x) => (target === 'debut' ? !!x.finaleDone : x.chapter >= target));
  s.noticeQueue = [];
  s.missionLog = [];
  return s;
}

export type Purse = 'hearts' | 'stars' | 'tickets' | 'p' | 'money';
export function addPurse(s: GameState, k: Purse, n: number) { s[k] = Math.max(k === 'money' ? -Infinity : 0, s[k] + n); }

export type Gauge = 'stamina' | 'mental' | 'life' | 'controversy';
export function setGauge(s: GameState, k: Gauge, v: number) { s[k] = clamp(v); }

/** 레벨 바로 맞추기 (레벨업 보상도 그만큼 받는다) */
export function levelTo(s: GameState, lv: number) {
  let guard = 0;
  while (s.lv < lv && guard++ < 10000) addXp(s, xpNeed(s.lv) - s.xp);
}

export function forceCrisis(s: GameState, id: BadEndId) {
  s.crisis = null;
  if (id === 'broke') { s.unpaidWeeks = 2; s.money = Math.min(s.money, -50000); }
  enterCrisis(s, id);
}
/** 진행 중인 위기를 바로 끝낸다 (대기 · 현생 행동 · 빚 조건을 채운 것으로) */
export function clearCrisis(s: GameState) {
  const c = s.crisis;
  if (!c) return;
  if (c.actionsLeft !== undefined) c.actionsLeft = 0;
  if (c.id === 'broke') s.money = Math.max(0, s.money);
  resolveCrisisIfDue(s, c.until ?? Date.now());
}

/** 시간 건너뛰기 */
export function skipIdle(s: GameState, hours: number) { s.idleAt = (s.idleAt || Date.now()) - hours * 3600 * 1000; }
export function newLoginDay(s: GameState) { s.lastLogin = ''; }
export function resetDice(s: GameState) { s.diceDay = 0; }
export function finishTutorial(s: GameState) { s.tut = 99; }

// ===== 세이브 슬롯 (이 기기에만) =====
export interface Slot { name: string; at: number; day: number; chapter: number; lv: number; state: string }
export function listSlots(): Slot[] {
  try { return JSON.parse(localStorage.getItem(K_SLOTS) || '[]'); } catch { return []; }
}
export function saveSlot(s: GameState, name: string) {
  const list = listSlots().filter((x) => x.name !== name);
  list.unshift({ name, at: Date.now(), day: s.day, chapter: s.chapter, lv: s.lv, state: JSON.stringify(s) });
  localStorage.setItem(K_SLOTS, JSON.stringify(list.slice(0, 10)));
}
export function loadSlot(name: string): GameState | null {
  const x = listSlots().find((y) => y.name === name);
  return x ? (JSON.parse(x.state) as GameState) : null;
}
export function deleteSlot(name: string) {
  localStorage.setItem(K_SLOTS, JSON.stringify(listSlots().filter((x) => x.name !== name)));
}
