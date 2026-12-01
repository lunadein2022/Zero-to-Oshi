// 수집 · 성장: 방송인 레벨 · 해금 · 팬 사연 · 세트 · 도감 · 칭호 · 응원단 방송 출석
import { describe, expect, it } from 'vitest';
import { CARD_SETS, TITLES } from '../data/collection';
import { CARD_IDS } from '../data/fans';
import { FAN_STORIES } from '../data/fanStories';
import { albumClaimable, albumPct, checkTitles, claimAlbum, claimSet, setBonus, setProgress, storyOpen, storyText, titleList } from './collection';
import { newGame, startLive } from './engine';
import { LV_GATE, addXp, bonus, initV3 } from './progress';
import { CONTENT, PERKS, chatPacksOpen, cumXp, emotesOpen, fitSquad, nextUnlock, openCount, showLevel, songsOpen, squadSlots, unlocksBetween } from './level';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: '루나', outfit: 'luna', favorite: 'talk', reason: '' }); initV3(s); s.missionLog = []; return s; };
const give = (s: GameState, id: string, lv = 1) => { s.cards[id] = { lv, n: 0 }; };

describe('방송인 레벨', () => {
  it('장 승급 레벨과 체급이 딱 10 · 20 · 35 · 55 · 80 으로 보인다', () => {
    expect([LV_GATE[2], LV_GATE[3], LV_GATE[4], LV_GATE[5]].map((l) => showLevel(l).lv)).toEqual([10, 20, 35, 55]);
    expect(showLevel(3000).lv).toBe(80);
    expect(showLevel(1).lv).toBe(1);
  });
  it('경험치가 늘면 줄지 않고, 뒤로 갈수록 한 레벨에 드는 경험치가 커진다', () => {
    let prev = 0, prevPer = 0;
    for (let L = 1; L < 8000; L += 7) {
      const d = showLevel(L);
      expect(d.lv + d.frac).toBeGreaterThanOrEqual(prev - 1e-9);
      expect(d.per).toBeGreaterThanOrEqual(prevPer);
      prev = d.lv + d.frac; prevPer = d.per;
    }
    expect(cumXp(2) - cumXp(1)).toBe(10);
  });
  it('레벨이 오르면 곡 · 응원단 칸이 열린다', () => {
    const s = fresh();
    expect(songsOpen(s)).toBe(3);
    expect(squadSlots(s)).toBe(3);
    addXp(s, cumXp(1500)); // 방송인 Lv.55 근처
    expect(songsOpen(s)).toBe(8);
    expect(squadSlots(s)).toBe(5);
    fitSquad(s);
    expect(s.squad).toHaveLength(5);
  });
  it('콘텐츠는 개수가 아니라 비율로 열린다: 레벨이 오르면 늘기만 하고, fullAt 에 전부 열린다', () => {
    for (const c of CONTENT) {
      let prev = 0;
      for (let lv = 1; lv <= c.fullAt + 5; lv++) { const n = openCount(c, lv); expect(n).toBeGreaterThanOrEqual(prev); prev = n; }
      expect(openCount(c, c.fullAt)).toBe(c.total());
      expect(openCount(c, 1)).toBeGreaterThanOrEqual(1);
    }
    // 목록이 두 배가 되면 Lv.1 에 열리는 개수도 대략 두 배 (비율이라서)
    const big = { ...CONTENT[0], total: () => CONTENT[0].total() * 2 };
    expect(openCount(big, 1)).toBeGreaterThanOrEqual(openCount(CONTENT[0], 1) * 2 - 1);
  });
  it('레벨업 창의 해금 목록은 각 레벨에 열린 것을 빠짐없이 센다', () => {
    const all = unlocksBetween(1, 60);
    const content = CONTENT.reduce((a, c) => a + c.total() - openCount(c, 1), 0);
    const perks = PERKS.filter((p) => p.lv > 1 && p.lv <= 60).length; // 응원단 칸 · 미니게임 · 무대 콘텐츠 · 레슨 과정
    expect(all.length).toBe(content + perks);
    expect(perks).toBeGreaterThan(3);
    expect(nextUnlock(1)!.lv).toBeGreaterThan(1);
    const s = fresh();
    expect(chatPacksOpen(s).length).toBeGreaterThanOrEqual(5);
    expect(emotesOpen(s)).toBeGreaterThanOrEqual(5);
  });
});

describe('팬 사연', () => {
  it('팬카드 39장 모두 사연 3화가 있고, 이름 자리 뒤에 조사를 바로 붙이지 않는다', () => {
    for (const id of CARD_IDS) expect(FAN_STORIES[id], id).toHaveLength(3);
    for (const [id, chs] of Object.entries(FAN_STORIES)) for (const t of chs) expect(t, id).not.toMatch(/\{name\}(이|가|은|는|을|를)(?![가-힣])/);
  });
  it('카드를 얻으면 1화, Lv.3 이면 2화, Lv.5 면 3화 (친밀도로도 열린다)', () => {
    const s = fresh();
    expect(storyOpen(s, 'gyul')).toBe(0);
    give(s, 'gyul'); expect(storyOpen(s, 'gyul')).toBe(1);
    s.cards.gyul.lv = 3; expect(storyOpen(s, 'gyul')).toBe(2);
    s.cards.gyul.lv = 5; expect(storyOpen(s, 'gyul')).toBe(3);
    s.fans.dawn = { id: 'dawn', firstDay: 1, visits: [1], rel: 5, promiseKept: false, lastSeenDay: 1 };
    expect(storyOpen(s, 'dawn')).toBe(3);
    s.name = '루나';
    expect(storyText(s, 'gyul', 0)).toContain('루나의 첫 번째 시청자');
  });
});

describe('세트 · 도감 · 칭호', () => {
  it('세트는 39장을 빠짐없이 한 번씩 나눈다', () => {
    const all = CARD_SETS.flatMap((x) => x.cards);
    expect(all.sort()).toEqual([...CARD_IDS].sort());
  });
  it('세트를 다 모으면 보상 · 영구 보너스 · 칭호, 두 번 받지 않는다', () => {
    const s = fresh();
    const set = CARD_SETS.find((x) => x.id === 'raid')!;
    set.cards.slice(0, 2).forEach((id) => give(s, id));
    expect(setProgress(s, 'raid').done).toBe(false);
    expect(claimSet(s, 'raid')).toBeNull();
    give(s, set.cards[2]);
    const t0 = s.tickets, b0 = bonus(s, set.kind);
    expect(claimSet(s, 'raid')).toEqual(set.reward);
    expect(s.tickets).toBe(t0 + (set.reward.tickets ?? 0));
    expect(setBonus(s, set.kind)).toBeCloseTo(set.pct);
    expect(bonus(s, set.kind)).toBeGreaterThan(b0);
    expect(s.titles).toContain('set:raid');
    expect(claimSet(s, 'raid')).toBeNull();
  });
  it('도감 달성 보상은 비율을 넘으면 한 번씩', () => {
    const s = fresh();
    CARD_IDS.slice(0, 4).forEach((id) => give(s, id));
    expect(albumPct(s)).toBe(10);
    expect(albumClaimable(s).filter((m) => m.ok)).toHaveLength(1);
    expect(claimAlbum(s, 0)).not.toBeNull();
    expect(claimAlbum(s, 0)).toBeNull();
    expect(claimAlbum(s, 1)).toBeNull();
  });
  it('조건을 이루면 칭호가 열리고, 첫 칭호는 바로 단다', () => {
    const s = fresh();
    s.followers = 1200; s.streak = 7;
    checkTitles(s);
    expect(s.titles).toEqual(expect.arrayContaining(['fol1k', 'streak7']));
    expect(s.title).toBeTruthy();
    expect(titleList(s).length).toBe(TITLES.length + CARD_SETS.length);
  });
});

describe('응원단 팬은 방송에 온다', () => {
  it('두 번째 방송부터 응원단 팬이 처음부터 끝까지 시청자로 있고 채팅도 한다', () => {
    const s = fresh();
    s.logs.push({ day: 0, chapter: 1, topic: 'talk', peak: 1, unique: 1, revisit: 0, newFollowers: 0, scene: '', sceneTitle: '', expr: 'happy', outfit: 'luna', tags: [], p: 0, won: 0 } as never);
    give(s, 'lightcue', 3); s.squad[0] = 'lightcue';
    startLive(s, 'song');
    const v = s.live!.viewers.find((x) => x.id === 'lightcue');
    expect(v?.via).toBe('응원단');
    expect(v?.exit).toBe(75);
  });
});

describe('채팅 다양성', () => {
  it('기본 팩에 모든 반응 칸이 있고, 열린 팩이 늘수록 고를 문장이 많아진다', async () => {
    const { CHAT_PACKS } = await import('../data/chatLines');
    const { chatPool } = await import('./chatter');
    for (const b of ['lol', 'love', 'wow', 'ask', 'troll', 'chat', 'open', 'end', 'reply', 'tip'] as const) expect(CHAT_PACKS[0].lines[b]?.length, b).toBeGreaterThan(0);
    const s = fresh();
    const low = chatPool(s, 'ask', 'talk').length;
    addXp(s, cumXp(1500));
    expect(chatPool(s, 'ask', 'talk').length).toBeGreaterThan(low);
  });
  it('반응 버튼용 채팅은 그 무드 칸의 문장이다 (ㅋㅋ 버튼에 질문이 오지 않게)', async () => {
    const { CHAT_PACKS } = await import('../data/chatLines');
    const s = fresh();
    s.logs.push({ day: 0, chapter: 1, topic: 'talk', peak: 1, unique: 1, revisit: 0, newFollowers: 0, scene: '', sceneTitle: '', expr: 'happy', outfit: 'luna', tags: [], p: 0, won: 0 } as never);
    s.followers = 3000; s.chapter = 3;
    const texts = new Set<string>();
    for (let i = 0; i < 4; i++) {
      startLive(s, 'talk');
      for (const c of s.live!.chats) {
        texts.add(c.text);
        if (!c.mood || c.kind || s.tone) continue;
        const all = CHAT_PACKS.flatMap((p) => p.lines[c.mood!] ?? []).map((t) => t.replaceAll('{name}', s.name));
        expect(all, `${c.mood}: ${c.text}`).toContain(c.text);
      }
      s.live = null;
    }
    expect(texts.size).toBeGreaterThan(40);
  });
});
