import { BALANCE } from '../data/balance';
// 위기 · 회복: 게이지가 바닥나면 엔딩 대신 위기 상태가 된다 (수치는 src/data/rules.ts)
import { CRISIS, CRISIS_RULES, type CrisisBlock } from '../data/rules';
import type { BadEndId, GameState } from './types';
import { emit } from '../core/bus';

const HOUR = 3600 * 1000;
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** 지금 바닥난 게이지 (위기 조건). 여러 개면 앞의 것부터 */
export function crisisCause(s: GameState): BadEndId | null {
  if (s.mental <= 0) return 'burnout';
  if (s.stamina <= 0) return 'collapse';
  if (s.unpaidWeeks >= BALANCE.month.unpaidLimit) return 'broke';
  if (s.life <= 0) return 'reallife';
  if (s.controversy >= 100) return 'scandal';
  return null;
}

/** 위기 조건이면 위기에 들어간다. 이미 위기 중이면 그대로 둔다. 들어간 위기 id 를 돌려준다 */
export function checkCrisis(s: GameState, now = Date.now()): BadEndId | null {
  if (s.crisis) return null;
  const id = crisisCause(s);
  if (!id) return null;
  enterCrisis(s, id, now);
  return id;
}

export function enterCrisis(s: GameState, id: BadEndId, now = Date.now()) {
  const d = CRISIS[id];
  s.crisisLog ??= [];
  const repeat = s.crisisLog.some((c) => c.id === id && s.day - c.day < CRISIS_RULES.repeatDays);
  const mul = repeat ? CRISIS_RULES.repeatMul : 1;
  s.crisisLog.push({ id, day: s.day });
  s.crisis = {
    id, since: now, day: s.day, mul,
    until: d.waitHours ? now + d.waitHours * HOUR * mul : undefined,
    actionsLeft: d.lifeActions ? Math.ceil(d.lifeActions * mul) : undefined,
  };
  emit('crisis:enter', { id });
  s.noticeQueue.push({ id: 'crisis_' + id, title: `${d.icon} 위기 · ${d.name}`, body: `${d.start}\n\n(${d.cause})`, art: 'end_bad' });
}

/** 위기가 풀릴 조건이 됐으면 회복시킨다. 회복했으면 true */
export function resolveCrisisIfDue(s: GameState, now = Date.now()): boolean {
  const c = s.crisis;
  if (!c) return false;
  const d = CRISIS[c.id];
  const due = (c.until !== undefined && now >= c.until) || (c.actionsLeft !== undefined && c.actionsLeft <= 0) || (d.repayDebt && s.money >= 0);
  if (!due) return false;
  recover(s);
  return true;
}

function recover(s: GameState) {
  const c = s.crisis!;
  const d = CRISIS[c.id];
  const r = d.restore;
  if (r) {
    if (r.stat === 'controversy') s.controversy = Math.min(s.controversy, r.value);
    else s[r.stat] = clamp(Math.max(s[r.stat], r.value));
  }
  if (c.id === 'broke') { s.unpaidWeeks = 0; s.money = Math.max(0, s.money); }
  s.crisis = null;
  emit('crisis:resolve', { id: c.id });
  s.noticeQueue.push({ id: 'recover_' + c.id, title: `회복 · ${d.name} 끝`, body: `${d.recover}\n\n💡 ${d.tip}` });
}

/** 위기가 이 활동을 막는지 */
export function crisisBlocks(s: GameState, what: CrisisBlock) {
  return !!s.crisis && CRISIS[s.crisis.id].blocks.includes(what);
}

/** 남은 대기 시간(ms). 대기형이 아니면 null */
export function crisisLeftMs(s: GameState, now = Date.now()) {
  const c = s.crisis;
  return c?.until !== undefined ? Math.max(0, c.until - now) : null;
}

/** 하트로 남은 대기 시간 절반 단축 비용 */
export function shortenCost(s: GameState) {
  return Math.round((CRISIS_RULES.shortenHeartBase + s.lv * CRISIS_RULES.shortenHeartPerLv) * (s.crisis?.mul ?? 1));
}
export function shortenCrisis(s: GameState, now = Date.now()): boolean {
  const c = s.crisis;
  if (!c || c.until === undefined) return false;
  const cost = shortenCost(s);
  if (s.hearts < cost) return false;
  s.hearts -= cost;
  c.until = now + Math.max(0, c.until - now) / 2;
  resolveCrisisIfDue(s, now);
  return true;
}

/** 현생 비상: 낮 현생 행동을 하면 한 칸 줄어든다 */
export function countLifeAction(s: GameState) {
  if (s.crisis?.actionsLeft !== undefined) {
    s.crisis.actionsLeft--;
    resolveCrisisIfDue(s);
  }
}
/** 현생 비상: 하트로 현생 행동 1번 대신 */
export function lifeActionCost(s: GameState) {
  return Math.round(CRISIS_RULES.lifeActionHearts * (s.crisis?.mul ?? 1));
}
export function buyLifeAction(s: GameState): boolean {
  const c = s.crisis;
  if (!c || c.actionsLeft === undefined) return false;
  const cost = lifeActionCost(s);
  if (s.hearts < cost) return false;
  s.hearts -= cost;
  countLifeAction(s);
  return true;
}

/** 생활비 연체: 스타로 빚 일부 상환 */
export function repayWithStars(s: GameState): boolean {
  if (s.crisis?.id !== 'broke' || s.stars < CRISIS_RULES.debtStars) return false;
  s.stars -= CRISIS_RULES.debtStars;
  s.money += CRISIS_RULES.debtWon;
  resolveCrisisIfDue(s);
  return true;
}

/** 데뷔 편(대형 기념 라이브 전)의 첫 위기는 한 번 무료로 바로 풀어 준다 */
export function canFreeRecover(s: GameState) {
  return !!s.crisis && !s.finaleDone && !s.flags.includes('crisis_free_used');
}
export function freeRecover(s: GameState): boolean {
  if (!canFreeRecover(s)) return false;
  s.flags.push('crisis_free_used');
  if (s.crisis!.id === 'broke') s.money = Math.max(0, s.money);
  recover(s);
  return true;
}
