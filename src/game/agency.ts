// 🏢 소속사(길드): 서버에 있는 소속사(src/server/remote.ts)를 게임에 잇는다.
// - 👑 내 레벨 8 부터 만들기(💎 300) · 들어가기. 한 사람은 소속사 하나, 20명까지
// - 방송 · 합방이 끝나면 기여 점수가 쌓이고(서버에 1분에 한 번 · 200점까지), 소속사 경험치가 오르면 소속사 레벨 ↑
// - 소속사 레벨마다 모든 멤버의 팔로워 유입 +1% (10레벨까지)
import { ovLv } from './mylevel';
import { sendMail } from './progress';
import type { GameState } from './types';

export const AGENCY = { personalEvery: 300, personalReward: { gems: 30, tickets: 1 }, unlockLv: 8, createGems: 300, maxMembers: 20, followPerLv: 0.01, maxLv: 10, exp: [0, 1000, 3000, 7000, 15000, 30000, 60000, 120000, 250000, 500000] };
export const agencyOpen = (s: GameState) => ovLv(s) >= AGENCY.unlockLv;
export const agencyLvOf = (exp: number) => AGENCY.exp.reduce((lv, need, i) => (exp >= need ? i + 1 : lv), 1);
export const agencyNextExp = (exp: number) => AGENCY.exp[agencyLvOf(exp)] ?? null;
/** 소속사 레벨 보너스 (팔로워 유입) */
export const agencyBonus = (s: GameState) => (s.agency ? Math.min(AGENCY.maxLv, agencyLvOf(s.agency.exp)) * AGENCY.followPerLv : 0);
/** 방송 · 합방 뒤 기여 점수: 방송 10 + 새 팔로워 50명마다 1 (한 번에 200까지), 합방 승리 20 */
export function addAgencyPoints(s: GameState, pts: number) {
  if (!s.agency) return;
  s.agencyPts = Math.min(1000, (s.agencyPts ?? 0) + Math.max(0, Math.round(pts)));
}
/** 서버에 기여를 보냈을 때: 내 기여가 personalEvery 만큼 쌓일 때마다 개인 보상 우편 (소속사를 키운 만큼 나도 받는다) */
export function agencySent(s: GameState, pts: number) {
  s.agencyGiven = (s.agencyGiven ?? 0) + Math.max(0, pts);
  const due = Math.floor(s.agencyGiven / AGENCY.personalEvery);
  let n = 0;
  while ((s.agencyPaid ?? 0) < due) {
    s.agencyPaid = (s.agencyPaid ?? 0) + 1;
    sendMail(s, `agency_${s.agencyPaid}`, `🏢 소속사 기여 보상 (${(s.agencyPaid * AGENCY.personalEvery).toLocaleString()}점)`, s.agency?.name ?? '소속사', AGENCY.personalReward);
    n++;
  }
  return n;
}
export const streamPoints = (newFollowers: number) => Math.min(200, 10 + Math.floor(Math.max(0, newFollowers) / 50));
/** 서버 기준 PvP 상대 능력치 상한 (말이 되는 범위): 레벨이 높을수록 크게 */
export const powCap = (lv: number) => 3 * (400 + 22 * Math.max(1, lv));
/** 한국 시각 기준 기간 키 (서버 period_key 와 같은 모양) */
export function periodKey(p: 'day' | 'week' | 'month', at = Date.now()) {
  const d = new Date(at + 9 * 3600_000);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  if (p === 'day') return `${y}-${pad(m)}-${pad(day)}`;
  if (p === 'month') return `${y}-${pad(m)}`;
  const t = new Date(Date.UTC(y, m - 1, day));
  const wd = (t.getUTCDay() + 6) % 7; // 월요일 0
  t.setUTCDate(t.getUTCDate() - wd + 3); // 그 주 목요일
  const iy = t.getUTCFullYear();
  const first = new Date(Date.UTC(iy, 0, 4));
  const w = 1 + Math.round(((t.getTime() - first.getTime()) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return `${iy}-${pad(w)}`;
}
