// 방종 결산: 후원 랭킹 · 애청자/팬클럽 성장. finishLive 에서 한 번만 부른다
import { FAN_GROWTH as G } from '../data/rules';
import { FAN_BY_ID } from '../data/fans';
import type { GameState, GrowthSnap, LiveState, TipRank } from './types';

/** 레벨 트랙에 EXP를 더하고 전후 스냅샷을 돌려준다 (track 을 직접 바꾼다) */
export function gainTrack(track: { lv: number; xp: number }, gain: number, need: (lv: number) => number): GrowthSnap {
  const before = track.lv;
  track.xp += gain;
  while (track.xp >= need(track.lv)) { track.xp -= need(track.lv); track.lv++; }
  return { before, lv: track.lv, xp: track.xp, need: need(track.lv), gain };
}

/** 화면에 실제로 뜬 후원만, 보낸 사람(고정 id)별로 합산. 같은 금액은 공동 순위 */
export function tipRanking(L: LiveState): TipRank[] {
  const m = new Map<string, { id: string; name: string; won: number }>();
  for (const c of L.chats.slice(0, L.shownChats)) {
    if (c.kind !== 'tip' || !c.tip) continue;
    const id = c.fanId ?? `name:${c.who}`;
    const e = m.get(id) ?? { id, name: c.who, won: 0 };
    e.won += c.tip;
    m.set(id, e);
  }
  const list = [...m.values()].sort((a, b) => b.won - a.won || a.name.localeCompare(b.name));
  return list.map((e) => ({ ...e, rank: list.findIndex((x) => x.won === e.won) + 1 }));
}

/** 참석한 시청자(이번 회차 viewers)마다 애청자 EXP, 팬클럽은 참석자 수만큼 공동 EXP */
export function fanGrowth(s: GameState, L: LiveState) {
  s.fanExp ??= {};
  s.clubExp ??= { lv: 1, xp: 0 };
  const shown = L.chats.slice(0, L.shownChats);
  const ids = [...new Set(L.viewers.map((v) => v.id))];
  const fans = ids.map((id) => {
    const v = L.viewers.find((x) => x.id === id)!;
    const chats = shown.filter((c) => c.fanId === id && !c.sys && !c.kind).length;
    const tr = (s.fanExp![id] ??= { lv: 1, xp: 0 });
    const snap = gainTrack(tr, G.base + Math.min(chats, G.chatCap) * G.perChat, (lv) => lv * G.fanNeed);
    return { id, name: FAN_BY_ID[id]?.name ?? v.name, ...snap };
  }).sort((a, b) => b.gain - a.gain || a.name.localeCompare(b.name));
  const club = gainTrack(s.clubExp, ids.length * G.clubPerFan, (lv) => lv * G.clubNeed);
  return { club, fans: fans.slice(0, G.logMax), more: Math.max(0, fans.length - G.logMax) };
}
