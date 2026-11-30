// 수집 · 성장: 방송인 레벨 · 해금 · 팬 사연 · 세트 · 도감 · 칭호 · 응원단 방송 출석
import { describe, expect, it } from 'vitest';
import { CARD_SETS, TITLES } from '../data/collection';
import { CARD_IDS } from '../data/fans';
import { FAN_STORIES } from '../data/fanStories';
import { albumClaimable, albumPct, checkTitles, claimAlbum, claimSet, setBonus, setProgress, storyOpen, storyText, titleList } from './collection';
import { newGame, startLive } from './engine';
import { LV_GATE, addXp, bonus, initV3 } from './progress';
import { UNLOCKS, cumXp, fitSquad, showLevel, songsOpen, squadSlots } from './level';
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
    expect(UNLOCKS.every((u, i) => i === 0 || u.lv >= UNLOCKS[i - 1].lv)).toBe(true);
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
