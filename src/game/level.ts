// 방송인 레벨 (화면에 보이는 레벨)
// 내부 레벨(s.lv)은 장 승급 · 체급 · 레벨업 보상 계산에 그대로 쓴다. 다만 레벨업이 너무 잦아(135일에 1,500)
// 숫자가 의미를 잃었으므로, 화면에는 1~100 남짓의 '방송인 레벨'로 바꿔 보여 주고, 레벨마다 새로 열리는 것을 둔다.
// 바꾸는 기준은 누적 경험치. 장 승급 레벨(100 · 300 · 700 · 1500)과 체급(3000)이 딱 10 · 20 · 35 · 55 · 80 에 맞는다.
// 구간마다 한 레벨에 드는 경험치가 일정하고, 뒤로 갈수록 커진다(레벨업이 점점 '사건'이 된다).
import type { GameState } from './types';
import { xpNeed } from './progress';

/** 내부 레벨 L 에 처음 닿을 때까지의 누적 경험치 (xpNeed = 10 + ⌊lv/2⌋ 의 합) */
export const cumXp = (L: number) => 10 * (L - 1) + Math.floor(((L - 1) * (L - 1)) / 4);
// [내부 레벨, 방송인 레벨]
// 처음 몇 레벨은 빨리(첫 방송 한두 번이면 Lv.2~3), 뒤로 갈수록 한 레벨이 무거워진다
const ANCHORS: [number, number][] = [[1, 1], [20, 3], [50, 6], [100, 10], [300, 20], [700, 35], [1500, 55], [3000, 80], [6000, 100], [12000, 130]];
const A = ANCHORS.map(([L, D]) => [cumXp(L), D] as const);

/** 방송인 레벨(정수)과 다음 레벨까지 진행률(0~1) */
export function showLevel(lv: number, xp = 0): { lv: number; frac: number; per: number } {
  const t = cumXp(lv) + Math.max(0, Math.min(xp, xpNeed(lv) - 1));
  let i = A.findIndex(([x]) => x > t) - 1;
  if (i < 0) i = A.length - 2; // 마지막 구간 너머: 같은 기울기로 계속
  const [x0, d0] = A[i], [x1, d1] = A[i + 1];
  const d = d0 + ((t - x0) / (x1 - x0)) * (d1 - d0);
  return { lv: Math.floor(d), frac: d - Math.floor(d), per: Math.round((x1 - x0) / (d1 - d0)) };
}
export const myLevel = (s: GameState) => showLevel(s.lv, s.xp).lv;
/** 결산용: 방송 전후의 방송인 레벨 · 이번 레벨 안에서 모은 경험치 / 한 레벨에 드는 경험치 */
export function levelSnap(lvB: number, xpB: number, lvA: number, xpA: number, gain: number) {
  const b = showLevel(lvB, xpB), a = showLevel(lvA, xpA);
  return { before: b.lv, lv: a.lv, xp: Math.round(a.frac * a.per), need: a.per, gain };
}

// ===== 레벨마다 열리는 것 =====
export type UnlockKind = 'song' | 'squad' | 'mini' | 'emote';
export interface Unlock { lv: number; kind: UnlockKind; text: string }
export const UNLOCKS: Unlock[] = [
  { lv: 4, kind: 'song', text: '리듬 게임 새 곡' },
  { lv: 6, kind: 'emote', text: '합방 이모트 2개 (🎉 · 😭)' },
  { lv: 8, kind: 'song', text: '리듬 게임 새 곡' },
  { lv: 12, kind: 'song', text: '리듬 게임 새 곡' },
  { lv: 15, kind: 'squad', text: '응원단 4번째 칸' },
  { lv: 16, kind: 'song', text: '리듬 게임 새 곡' },
  { lv: 18, kind: 'emote', text: '합방 이모트 2개 (🙇 · 👑)' },
  { lv: 22, kind: 'song', text: '리듬 게임 새 곡 (8곡 모두)' },
  { lv: 25, kind: 'mini', text: '방송 한 번에 미니게임 3번' },
  { lv: 30, kind: 'squad', text: '응원단 5번째 칸' },
];
const count = (s: GameState, k: UnlockKind) => UNLOCKS.filter((u) => u.kind === k && myLevel(s) >= u.lv).length;
/** 리듬 게임에서 나올 수 있는 곡 수 (처음 3곡) */
export const songsOpen = (s: GameState) => 3 + count(s, 'song');
/** 응원단 칸 수 (처음 3칸) */
export const squadSlots = (s: GameState) => 3 + count(s, 'squad');
/** 방송 한 번에 할 수 있는 미니게임 수 (기본값은 balance.json minigame.maxPerStream) */
export const miniMaxBonus = (s: GameState) => count(s, 'mini');
export const emotesOpen = (s: GameState) => 5 + 2 * count(s, 'emote');
export function unlocksAt(lv: number) { return UNLOCKS.filter((u) => u.lv === lv); }
export function nextUnlock(s: GameState) { return UNLOCKS.find((u) => u.lv > myLevel(s)) ?? null; }
/** 응원단 칸을 레벨에 맞춘다 (늘어나기만 한다) */
export function fitSquad(s: GameState) {
  s.squad ??= [null, null, null];
  while (s.squad.length < squadSlots(s)) s.squad.push(null);
}
