// 현생 이벤트 규칙 (데이터: src/data/lifeEvents.ts). 실제 하루 = 게임 한 달.
// - 달이 바뀔 때 lifeDaily: 지난 일정 자동 처리(놓친 기념일은 '마음만', 돌발은 할부) → 다가오는 일정 예약 → 돌발 (위기 중엔 없음)
// - 할부는 월말 정산 때 한 달치씩 (month.ts 가 installLines 로 더한다)
// - '크게'를 고르면 멘탈 · 효도 게이지 · 다음 방송 팔로워 버프. 효도 게이지 단계마다 가족 응원 우편
import { CHOICES, FAMILY, FILIAL, GRACE_DAYS, HOLIDAY_MONTH, LIFE_BY_ID, STUDIO, SUDDEN, TUITION_MONTHS, type Choice, type LifeEvDef } from '../data/lifeEvents';
import { calOf } from './month';
import { addSpend } from './month';
import { glv, sendMail } from './progress';
import { rand } from './store';
import { medDiscount } from './places';
import type { GameState } from './types';

export interface Pending { key: string; ev: string; due: number; who?: string }
export interface Install { name: string; per: number; left: number }
export interface Life2 { fam: Record<string, number>; pend: Pending[]; album: string[]; filial: number; filialStage: number; inst: Install[]; buff: { follow: number; n: number; tip: number }; lastSudden: number; studio?: number; done: string[] }
const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function life(s: GameState): Life2 {
  if (!s.life2) {
    const fam: Record<string, number> = {};
    for (const f of FAMILY) fam[f.id] = 1 + Math.floor(rand(s) * 12);
    s.life2 = { fam, pend: [], album: [], filial: 0, filialStage: 0, inst: [], buff: { follow: 0, n: 0, tip: 0 }, lastSudden: s.day, done: [] };
  }
  return s.life2;
}
/** 대학생 설정인가 (나이 23세 이하 · 전업이 아님) */
export const isStudent = (s: GameState) => !s.fullTime && /^(1[7-9]|2[0-3])세$/.test(s.profile?.age ?? '');
const income = (s: GameState) => s.lastIncome ?? 0;
export const evDef = (p: Pending) => LIFE_BY_ID[p.ev];
export const evTitle = (p: Pending) => evDef(p).title.replace('{who}', p.who ?? '');
export const evBody = (p: Pending) => evDef(p).body.replace(/\{who\}/g, p.who ?? '');
/** 돌발 · 등록금 비용 */
export const evCost = (s: GameState, d: LifeEvDef) => Math.round((((d.base ?? 0) + income(s) * (d.pct ?? 0)) * (['cold', 'disc_back', 'disc_neck'].includes(d.id) ? 1 - medDiscount(s) : 1)) / 1000) * 1000;
/** 기념일 선택지 비용 */
export const choiceCost = (s: GameState, c: Choice) => Math.max(c.min, Math.round((c.base + income(s) * c.pct) / 1000) * 1000);

/** 오늘 처리할 일 (기한이 된 것) */
export const dueNow = (s: GameState) => life(s).pend.filter((p) => p.due <= s.day);
/** 다가오는 일 (캘린더 · 예고) */
export const upcoming = (s: GameState, within = 14) => life(s).pend.filter((p) => p.due > s.day && p.due - s.day <= within).sort((a, b) => a.due - b.due);

function schedule(s: GameState, p: Pending) {
  const L = life(s);
  if (L.pend.some((x) => x.key === p.key) || L.done.includes(p.key)) return;
  L.pend.push(p);
}
/** 앞으로 14달 안의 정해진 일정 예약 (생일 · 명절 · 등록금) */
function planAhead(s: GameState) {
  const L = life(s);
  for (let d = s.day + 1; d <= s.day + 14; d++) {
    const { year, month } = calOf(d);
    for (const f of FAMILY) if (L.fam[f.id] === month) schedule(s, { key: `bday_${f.id}_${year}`, ev: 'bday', due: d, who: f.name });
    for (const [ev, m] of Object.entries(HOLIDAY_MONTH)) if (m === month) schedule(s, { key: `${ev}_${year}`, ev, due: d });
    if (isStudent(s) && d > GRACE_DAYS && TUITION_MONTHS.includes(month)) schedule(s, { key: `tuition_${year}_${month}`, ev: 'tuition', due: d });
  }
}
/** 돌발 (병원 · 노트북 · 이사): 위기 중 · 지난 돌발 뒤 7달 안에는 없다 */
function maybeSudden(s: GameState) {
  const L = life(s);
  if (s.crisis || s.day <= GRACE_DAYS || s.day - L.lastSudden < SUDDEN.gapDays || rand(s) >= SUDDEN.chance) return;
  const chair = Math.min(0.6, glv(s, 'chair') * 0.03);
  const streamMul = 1 + (s.monthStreams ?? 0) / 6;
  const w = Object.entries(SUDDEN.weights).map(([id, v]) => [id, id.startsWith('disc') ? v * streamMul * (1 - chair) : v] as const);
  let x = rand(s) * w.reduce((a, [, v]) => a + v, 0);
  const id = (w.find(([, v]) => (x -= v) < 0) ?? w[0])[0];
  L.lastSudden = s.day;
  schedule(s, { key: `${id}_${s.day}`, ev: id, due: s.day });
}

/** 달이 바뀐 뒤 (engine.rolloverDay 끝에서) */
export function lifeDaily(s: GameState) {
  const L = life(s);
  // 기한이 지난 일: 놓친 기념일은 마음만(무료) · 돌발 · 등록금은 할부로 자동 처리
  for (const p of [...L.pend].filter((x) => x.due < s.day)) {
    const d = evDef(p);
    if (d.kind === 'anniv') resolve(s, p.key, 'small', true);
    else resolve(s, p.key, 'install');
  }
  planAhead(s);
  maybeSudden(s);
}

export interface Outcome { text: string; spent: number; mental: number; install?: Install }
/** 고르기. anniv: big · mid · small, 그 외: pay(한 번에) · install(할부). auto = 놓쳐서 자동 처리 (돈 안 냄) */
export function resolve(s: GameState, key: string, pick: 'big' | 'mid' | 'small' | 'pay' | 'install', auto = false): Outcome | null {
  const L = life(s);
  const p = L.pend.find((x) => x.key === key);
  if (!p) return null;
  const d = evDef(p);
  let out: Outcome;
  if (d.kind === 'anniv') {
    const c = CHOICES.find((x) => x.id === pick) ?? CHOICES[2];
    const cost = auto ? 0 : choiceCost(s, c);
    if (s.money < cost) return null;
    s.money -= cost; addSpend(s, cost);
    s.mental = clamp(s.mental + c.mental);
    L.filial += c.filial;
    if (c.buff) { L.buff.follow = Math.max(L.buff.follow, c.buff); L.buff.n = 3; }
    const gift = p.ev === 'bday' ? FAMILY.find((f) => f.name === p.who)?.gift : null;
    out = { text: auto ? `${evTitle(p)}: 바빠서 메시지만 보냈다. 다음엔 꼭 챙기자.` : `${evTitle(p)}: ${c.text}${gift && c.id === 'big' ? ` (${gift})` : ''}`, spent: cost, mental: c.mental };
    filialGifts(s);
  } else {
    const cost = evCost(s, d);
    if (pick === 'pay' && s.money < cost) return null;
    let install: Install | undefined;
    if (pick === 'install' && d.installs) {
      const per = Math.ceil(cost / d.installs / 1000) * 1000;
      install = { name: `${d.icon} ${evTitle(p)} 할부`, per, left: d.installs };
      L.inst.push(install);
    } else { s.money -= cost; addSpend(s, cost); }
    s.mental = clamp(s.mental + (d.after?.mental ?? 0));
    if (d.after?.tipBuff) L.buff.tip = Math.max(L.buff.tip, d.after.tipBuff);
    out = { text: `${evTitle(p)}: ${d.after?.text ?? '해결했다.'}${install ? ` (${install.left}달 할부 · 한 달 ${install.per.toLocaleString()}원)` : ''}`, spent: install ? 0 : cost, mental: d.after?.mental ?? 0, install };
  }
  L.pend = L.pend.filter((x) => x.key !== key);
  L.done = [...L.done, key].slice(-200);
  if (!L.album.includes(p.ev)) L.album.push(p.ev);
  return out;
}
/** 효도 게이지 단계마다 가족 응원 우편 */
function filialGifts(s: GameState) {
  const L = life(s);
  while (L.filial >= (L.filialStage + 1) * FILIAL.per) {
    L.filialStage++;
    sendMail(s, `filial_${L.filialStage}`, `💌 가족의 응원 (효도 ${L.filialStage}단계)`, '엄마', FILIAL.gift(L.filialStage));
  }
}
/** 월말 정산의 할부: 고정 지출을 내고 남은 돈 budget 안에서만 낸다. 모자라면 그 달은 미룬다 (연체로 치지 않는다) */
export function takeInstallments(s: GameState, budget: number) {
  const L = life(s);
  const lines: { name: string; won: number }[] = [];
  for (const x of L.inst) {
    if (budget >= x.per) { budget -= x.per; x.left--; lines.push({ name: x.name, won: x.per }); }
    else lines.push({ name: `${x.name} (미룸)`, won: 0 });
  }
  L.inst = L.inst.filter((x) => x.left > 0);
  return lines;
}
/** 방송이 끝날 때: 기념일 버프(팔로워)는 3번, 병원 썰 버프(후원)는 1번 */
export function lifeFollowMul(s: GameState) { const b = s.life2?.buff; return b && b.n > 0 ? 1 + b.follow : 1; }
export function lifeTipMul(s: GameState) { return 1 + (s.life2?.buff.tip ?? 0); }
export function consumeLifeBuff(s: GameState) {
  const b = s.life2?.buff;
  if (!b) return;
  if (b.n > 0) { b.n--; if (!b.n) b.follow = 0; }
  b.tip = 0;
}

// ===== 🏢 작업실 대여 (선택 투자) =====
export const studioCost = (s: GameState) => Math.max(STUDIO.min, Math.round((income(s) * STUDIO.pct) / 1000) * 1000);
export const studioOn = (s: GameState) => s.life2?.studio === s.day;
export function rentStudio(s: GameState) {
  if (studioOn(s) || s.money < studioCost(s)) return false;
  const c = studioCost(s);
  s.money -= c; addSpend(s, c);
  life(s).studio = s.day;
  return true;
}
export const lifeQuality = (s: GameState) => (studioOn(s) ? STUDIO.quality : 0);
