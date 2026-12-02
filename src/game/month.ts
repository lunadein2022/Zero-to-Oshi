// 🗓️ 게임 시간: 실제 하루 = 게임 한 달 (12일 = 1년). 달이 바뀔 때(실제 날짜가 바뀔 때) 월말 정산.
// - 고정 지출 = 기본(월세 · 관리비 · 휴대폰) + 지난달 방송 수입의 일부. 들어온 달에만 낸다 (며칠 쉬어도 한 달치).
// - 정산 결과는 가계부(s.ledger)에 남고, 다음에 켜면 '지난달 결산' 창으로 보여 준다 (s.monthReport).
// 수치: public/data/balance.json 의 month
import { pathFixedMul } from './path';
import { BALANCE } from '../data/balance';
import { CREW_FX } from '../data/crew';
import { GEAR_FX } from '../data/gear';
import { glv, clv } from './progress';
import { persona } from './persona';
import type { GameState } from './types';
import { takeInstallments } from './life2';

export const MO = BALANCE.month;
/** n년차 m월 (s.day 1 = 1년차 1월) */
export const calOf = (day: number) => ({ year: Math.floor((day - 1) / 12) + 1, month: ((day - 1) % 12) + 1 });
export const calLabel = (day: number) => { const c = calOf(day); return `${c.year}년차 ${c.month}월`; };
/** 폰 시계: 실제 하루 안의 시각 → 그 달의 날짜 · 시 (한 달 30일, 게임 하루 = 실제 48분) */
export function phoneClock(day: number, at: number) {
  const d = new Date(at);
  const frac = (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
  const t = frac * 30;
  const date = Math.min(30, Math.floor(t) + 1), hour = Math.floor((t % 1) * 24);
  return { ...calOf(day), date, hour, text: `${calLabel(day)} ${date}일 ${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시` };
}

export interface FixedLine { name: string; won: number }
/** 이번 달 고정 지출 내역 (지난달 방송 수입 income 기준) */
export function fixedCosts(s: GameState, income = s.lastIncome ?? 0): FixedLine[] {
  const cut = 1 - Math.min(BALANCE.gearTier.capChair, glv(s, 'planner') * GEAR_FX.plannerCost + clv(s, 'manager') * CREW_FX.managerCost);
  const mul = persona(s).costMul * cut * pathFixedMul(s); // 기획사 계약이면 회사가 일부 부담
  const r = (v: number) => Math.round((v * mul) / 1000) * 1000;
  const base = MO.fixed;
  const lines: FixedLine[] = [
    { name: '🏠 월세', won: r(base.rent + income * MO.incomeShare * 0.6) },
    { name: '💡 관리비 · 공과금', won: r(base.utility + income * MO.incomeShare * 0.25) },
    { name: '📱 휴대폰 · 인터넷', won: r(base.phone + income * MO.incomeShare * 0.15) },
  ];
  return lines;
}
export const fixedTotal = (s: GameState, income?: number) => fixedCosts(s, income).reduce((a, x) => a + x.won, 0);

export interface LedgerRow { day: number; income: number; other: number; fixed: number; events: number; streams: number; topTip?: string; saved: number }
export interface MonthReport extends LedgerRow { lines: FixedLine[]; skipped: number; paid: boolean }
/** 방송 수입 기록 (engine 이 방송 정산 때 부른다) */
export function addIncome(s: GameState, won: number, tipper?: { name: string; won: number }) {
  s.monthIncome = (s.monthIncome ?? 0) + won;
  s.monthStreams = (s.monthStreams ?? 0) + 1;
  if (tipper && tipper.won > (s.monthTop?.won ?? 0)) s.monthTop = tipper;
}
/** 그 외 지출 기록 (현생 이벤트 등) */
export function addSpend(s: GameState, won: number) { s.monthSpend = (s.monthSpend ?? 0) + won; }

/** 달이 바뀔 때: 지난달 결산 + 이번 달 고정 지출. 며칠이 지났어도 한 달치만 (쉬어 간 달은 지출 없음) */
export function settleMonth(s: GameState, days: number) {
  const income = s.monthIncome ?? 0;
  s.lastIncome = income;
  const base = fixedCosts(s, income);
  const baseWon = base.reduce((a, x) => a + x.won, 0);
  const lines = [...base, ...takeInstallments(s, s.money - baseWon)];
  const fixed = lines.reduce((a, x) => a + x.won, 0);
  const startMoney = s.monthStart ?? s.money;
  s.money -= fixed;
  const paid = s.money >= 0;
  if (paid) s.unpaidWeeks = 0; else s.unpaidWeeks++;
  const row: LedgerRow = { day: s.day, income, other: 0, fixed, events: s.monthSpend ?? 0, streams: s.monthStreams ?? 0, topTip: s.monthTop ? `${s.monthTop.name} ${s.monthTop.won.toLocaleString()}원` : undefined, saved: s.money - startMoney };
  s.ledger = [...(s.ledger ?? []), row].slice(-36);
  s.monthReport = { ...row, lines, skipped: Math.max(0, days - 1), paid };
  s.monthIncome = 0; s.monthStreams = 0; s.monthSpend = 0; s.monthTop = undefined; s.monthStart = s.money;
  return s.monthReport;
}
