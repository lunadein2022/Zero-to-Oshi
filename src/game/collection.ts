// 수집 규칙: 팬 사연 열기 · 팬카드 세트 · 도감 달성 보상 · 칭호(업적)
// 데이터는 src/data/collection.ts · src/data/fanStories.ts
import { ALBUM_MILESTONES, CARD_SETS, TITLES } from '../data/collection';
import { CARD_DEF, CARD_IDS } from '../data/fans';
import { FAN_STORIES } from '../data/fanStories';
import type { BonusKind, GameState, Reward } from './types';
import { grant } from './progress';

// ===== 팬 사연 =====
/** 열린 화 수 (0~3). 1화: 카드를 갖거나 방송에서 만남 · 2화: 카드 Lv.3 또는 ♥3 · 3화: 카드 Lv.5 또는 ♥5 */
export function storyOpen(s: GameState, id: string): number {
  if (!FAN_STORIES[id]) return 0;
  const lv = s.cards?.[id]?.lv ?? 0;
  const f = s.fans?.[id];
  const rel = f?.rel ?? 0;
  if (!lv && !f) return 0;
  if (lv >= 5 || rel >= 5) return 3;
  if (lv >= 3 || rel >= 3) return 2;
  return 1;
}
export const STORY_HOW = ['카드를 얻거나 방송에서 만나면', '카드 Lv.3 또는 친밀도 ♥3', '카드 Lv.5 또는 친밀도 ♥5'];
export function storyText(s: GameState, id: string, ch: number) {
  return (FAN_STORIES[id]?.[ch] ?? '').replaceAll('{name}', s.name || '방장');
}
export function storiesOpened(s: GameState) {
  return Object.keys(FAN_STORIES).reduce((a, id) => a + storyOpen(s, id), 0);
}
/** 아직 안 읽은 사연이 있는 팬 (읽으면 storyRead 에 기록) */
export function storyUnread(s: GameState, id: string) {
  return storyOpen(s, id) > (s.storyRead?.[id] ?? 0);
}
export function markStoryRead(s: GameState, id: string) {
  s.storyRead ??= {};
  s.storyRead[id] = Math.max(s.storyRead[id] ?? 0, storyOpen(s, id));
}

// ===== 세트 =====
export const owned = (s: GameState, id: string) => !!s.cards?.[id];
export function setProgress(s: GameState, setId: string) {
  const set = CARD_SETS.find((x) => x.id === setId)!;
  const have = set.cards.filter((id) => owned(s, id)).length;
  return { have, need: set.cards.length, done: have === set.cards.length, claimed: (s.setsClaimed ?? []).includes(setId) };
}
/** 완성한 세트의 영구 보너스 (보상을 받은 세트만) */
export function setBonus(s: GameState, kind: BonusKind) {
  return CARD_SETS.filter((x) => x.kind === kind && (s.setsClaimed ?? []).includes(x.id)).reduce((a, x) => a + x.pct, 0);
}
export function claimSet(s: GameState, setId: string): Reward | null {
  const p = setProgress(s, setId);
  if (!p.done || p.claimed) return null;
  const set = CARD_SETS.find((x) => x.id === setId)!;
  s.setsClaimed = [...(s.setsClaimed ?? []), setId];
  grant(s, set.reward);
  unlockTitle(s, `set:${setId}`);
  return set.reward;
}

// ===== 도감 달성 =====
export function albumPct(s: GameState) {
  return Math.floor((100 * CARD_IDS.filter((id) => owned(s, id)).length) / CARD_IDS.length);
}
export function albumClaimable(s: GameState) {
  const pct = albumPct(s);
  return ALBUM_MILESTONES.map((m, i) => ({ ...m, i, ok: pct >= m.pct, claimed: (s.albumClaimed ?? []).includes(i) }));
}
export function claimAlbum(s: GameState, i: number): Reward | null {
  const m = albumClaimable(s)[i];
  if (!m || !m.ok || m.claimed) return null;
  s.albumClaimed = [...(s.albumClaimed ?? []), i];
  grant(s, m.reward);
  return m.reward;
}

// ===== 칭호 =====
export interface TitleView { id: string; name: string; how: string; icon: string; got: boolean }
export function titleList(s: GameState): TitleView[] {
  const got = new Set(s.titles ?? []);
  return [
    ...TITLES.map((t) => ({ ...t, got: got.has(t.id) })),
    ...CARD_SETS.map((x) => ({ id: `set:${x.id}`, name: `${x.name} 수집가`, how: `'${x.name}' 세트 완성`, icon: x.icon, got: got.has(`set:${x.id}`) })),
  ];
}
export function titleName(s: GameState, id?: string | null) {
  if (!id) return null;
  return titleList(s).find((t) => t.id === id)?.name ?? null;
}
function unlockTitle(s: GameState, id: string) {
  s.titles ??= [];
  if (s.titles.includes(id)) return false;
  s.titles.push(id);
  const name = titleName(s, id);
  s.missionLog.push(`🏅 칭호 획득: ${name}`);
  if (!s.title) s.title = id; // 첫 칭호는 바로 단다
  return true;
}
/** 조건을 이룬 칭호를 연다 (상태가 바뀔 때마다 불러도 된다) */
export function checkTitles(s: GameState) {
  const streams = s.logs.filter((l) => l.topic !== null).length;
  const cards = CARD_IDS.filter((id) => owned(s, id));
  const cond: Record<string, boolean> = {
    debut: streams >= 1,
    stream30: streams >= 30,
    stream100: streams >= 100,
    streak7: (s.streak ?? 0) >= 7,
    streak30: (s.streak ?? 0) >= 30,
    fol1k: s.followers >= 1000,
    fol10k: s.followers >= 10_000,
    fol100k: s.followers >= 100_000,
    sgrade10: s.logs.filter((l) => l.grade === 'S').length >= 10,
    combo50: s.logs.some((l) => (l.maxCombo ?? 0) >= 50),
    collab5: (s.collabWins ?? 0) >= 5,
    pvp3: (s.pvpWins ?? 0) >= 3,
    cards20: cards.length >= 20,
    ssr3: cards.filter((id) => CARD_DEF[id].r === 'SSR').length >= 3,
    allcards: cards.length === CARD_IDS.length,
    gear10: Object.values(s.gear ?? {}).some((v) => v >= 10),
    story30: storiesOpened(s) >= 30,
  };
  for (const [id, ok] of Object.entries(cond)) if (ok) unlockTitle(s, id);
}
/** 받을 것이 있는 수 (도감 메뉴 배지) */
export function collectionClaimable(s: GameState) {
  return CARD_SETS.filter((x) => { const p = setProgress(s, x.id); return p.done && !p.claimed; }).length
    + albumClaimable(s).filter((m) => m.ok && !m.claimed).length;
}
