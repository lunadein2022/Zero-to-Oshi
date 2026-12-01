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
// 1) 콘텐츠(곡 · 이모트 · 채팅 팩)는 '개수'가 아니라 '전체 중 몇 %'가 열리는지로 정한다.
//    start: Lv.1 에 열려 있는 비율, fullAt: 전부 열리는 레벨. 그 사이는 레벨에 비례해 늘어난다.
//    그래서 곡이나 채팅 팩을 새로 더하면, 따로 손대지 않아도 여러 레벨에 나눠 열린다.
// 2) 기능(응원단 칸 · 미니게임 횟수)은 정해진 레벨에 열린다.
import { TRACKS } from '../data/userSongs';
import { EMOTES } from '../data/emotes';
import { CHAT_PACKS } from '../data/chatLines';
import { GOODS, STAGE_UNLOCK, VENUES } from '../data/stage';
import { BALANCE } from '../data/balance';

export type ContentId = 'song' | 'emote' | 'chat';
export interface ContentDef { id: ContentId; total: () => number; start: number; fullAt: number; name: (i: number) => string }
export const CONTENT: ContentDef[] = [
  { id: 'song', total: () => TRACKS.length, start: 0.35, fullAt: 22, name: (i) => `리듬 곡 「${TRACKS[i].title}」` },
  { id: 'emote', total: () => EMOTES.length, start: 0.55, fullAt: 18, name: (i) => `합방 이모트 ${EMOTES[i]}` },
  { id: 'chat', total: () => CHAT_PACKS.length, start: 0.5, fullAt: 35, name: (i) => `채팅 반응 '${CHAT_PACKS[i].name}'` },
];
const C = (id: ContentId) => CONTENT.find((c) => c.id === id)!;
/** 이 레벨에 열려 있는 비율 (0~1) */
export const openShare = (c: ContentDef, lv: number) => Math.min(1, c.start + (1 - c.start) * Math.max(0, (lv - 1) / (c.fullAt - 1)));
/** 이 레벨에 열려 있는 개수 (목록 앞에서부터) */
export const openCount = (c: ContentDef, lv: number) => Math.max(1, Math.min(c.total(), Math.round(c.total() * openShare(c, lv))));

export type PerkKind = 'squad' | 'mini' | 'stage';
export const PERKS: { lv: number; kind: PerkKind; text: string }[] = [
  { lv: 15, kind: 'squad', text: '응원단 4번째 칸' },
  { lv: 25, kind: 'mini', text: '방송 한 번에 미니게임 3번' },
  { lv: 30, kind: 'squad', text: '응원단 5번째 칸' },
  // 무대 콘텐츠 (src/data/stage.ts STAGE_UNLOCK · GOODS · VENUES) · 레슨 과정 (balance.json lesson.tiers)
  { lv: STAGE_UNLOCK.fanmeet, kind: 'stage', text: '🎪 팬미팅 (메뉴 → 무대)' },
  ...GOODS.map((g) => ({ lv: g.lv, kind: 'stage' as const, text: `${g.icon} 굿즈 제작: ${g.name}` })),
  { lv: STAGE_UNLOCK.concert, kind: 'stage', text: '🎤 콘서트 · 스트리머 랭킹' },
  ...VENUES.slice(1).map((v) => ({ lv: v.lv, kind: 'stage' as const, text: `${v.icon} 공연장 ${v.name} (랭킹 ${v.rank}위 안)` })),
  { lv: STAGE_UNLOCK.limit, kind: 'stage', text: '💠 장비 한계돌파 (Lv.20까지)' },
  ...BALANCE.lesson.tiers.slice(1).map((t) => ({ lv: t.lv, kind: 'stage' as const, text: `🎓 레슨 과정 '${t.name}' +${t.steps}단계` })),
];
const perkCount = (s: GameState, k: PerkKind) => PERKS.filter((u) => u.kind === k && myLevel(s) >= u.lv).length;

/** 리듬 게임에서 나올 수 있는 곡 수 */
export const songsOpen = (s: GameState) => openCount(C('song'), myLevel(s));
/** 합방 이모트 수 */
export const emotesOpen = (s: GameState) => openCount(C('emote'), myLevel(s));
/** 방송 채팅에 쓰이는 팩 */
export const chatPacksOpen = (s: GameState) => CHAT_PACKS.slice(0, openCount(C('chat'), myLevel(s)));
/** 응원단 칸 수 (처음 3칸) */
export const squadSlots = (s: GameState) => 3 + perkCount(s, 'squad');
/** 방송 한 번에 할 수 있는 미니게임 수에 더해지는 값 (기본값은 balance.json minigame.maxPerStream) */
export const miniMaxBonus = (s: GameState) => perkCount(s, 'mini');

/** from 레벨 다음부터 to 레벨까지 새로 열리는 것 (레벨업 창) */
export function unlocksBetween(from: number, to: number): { lv: number; text: string }[] {
  const out: { lv: number; text: string }[] = [];
  for (let lv = from + 1; lv <= to; lv++) {
    for (const p of PERKS) if (p.lv === lv) out.push({ lv, text: p.text });
    for (const c of CONTENT) for (let i = openCount(c, lv - 1); i < openCount(c, lv); i++) out.push({ lv, text: c.name(i) });
  }
  return out;
}
/** 다음에 열리는 것 */
export function nextUnlock(lv: number): { lv: number; text: string; more: number } | null {
  for (let l = lv + 1; l <= 200; l++) {
    const u = unlocksBetween(l - 1, l);
    if (u.length) return { lv: l, text: u[0].text, more: u.length - 1 };
  }
  return null;
}
/** 응원단 칸을 레벨에 맞춘다 (늘어나기만 한다) */
export function fitSquad(s: GameState) {
  s.squad ??= [null, null, null];
  while (s.squad.length < squadSlots(s)) s.squad.push(null);
}
