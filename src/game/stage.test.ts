// 무대 콘텐츠: 랭킹 · 콘서트(팀 조건) · 팬미팅 · 굿즈 · 한계돌파 · 우편 보상
import { describe, expect, it } from 'vitest';
import { endDay, newGame } from './engine';
import {
  canConcert, clubBonus, concertPlan, condMet, doFanMeet, finishConcert, makeGoods, myRank, npcBoard, rankBoard, startConcert, venueConds, venueOpen,
} from './stage';
import { canUpgrade, gearCost, gearMax, upgradeGear } from './progress';
import { CONCERT, GOODS, LIMIT, STAGE_UNLOCK, VENUES } from '../data/stage';
import { CARD_DEF, CARD_IDS } from '../data/fans';
import { GEAR_RULES } from '../data/gear';
import { myLevel } from './level';
import { addXp } from './progress';
import type { GameState } from './types';

/** 방송인 레벨 showLv 이상이 되는 가장 낮은 내부 레벨로 맞춘 게임 (재화는 넉넉히) */
function at(showLv: number): GameState {
  const s = newGame({ name: 't', outfit: 'luna', favorite: 'song', reason: 'x' });
  s.phase = 'day'; s.stamina = 100; s.money = 1e10; s.p = 1e7; s.hearts = 1e7;
  s.xp = 0; s.lv = 1;
  while (s.lv < 20000 && myLevel(s) < showLv) s.lv++;
  return s;
}

describe('스트리머 랭킹', () => {
  it('NPC 99명 + 나, 팔로워 순. 팔로워가 늘면 순위가 오른다', () => {
    const s = at(10);
    expect(npcBoard(s.day)).toHaveLength(99);
    s.followers = 0; const low = myRank(s);
    s.followers = 5_000_000; const high = myRank(s);
    expect(low).toBe(100); expect(high).toBe(1);
    const b = rankBoard(s); for (let i = 1; i < b.length; i++) expect(b[i - 1].followers).toBeGreaterThanOrEqual(b[i].followers);
  });
});

describe('콘서트', () => {
  it('레벨과 랭킹을 둘 다 넘어야 공연장이 열린다 (작은 곳부터)', () => {
    const s = at(STAGE_UNLOCK.concert);
    s.followers = 0;
    expect(venueOpen(s, VENUES[0])).toBe(false);
    s.followers = 200_000;
    expect(venueOpen(s, VENUES[0])).toBe(true);
    expect(venueOpen(s, VENUES[VENUES.length - 1])).toBe(false);
  });
  it('팀 조건을 맞출수록 관객 수요 ↑, 정원은 넘지 않는다', () => {
    const s = at(70); s.followers = 3_000_000;
    for (const id of CARD_IDS) s.cards[id] = { lv: 5, n: 10 };
    const v = VENUES[1];
    const conds = venueConds(v, 1);
    expect(conds).toHaveLength(v.conds);
    const ssr = CARD_IDS.filter((id) => CARD_DEF[id].r === 'SSR');
    const p = concertPlan(s, v.id, ssr.slice(0, v.team))!;
    expect(p.sold).toBeLessThanOrEqual(v.cap);
    expect(p.won).toBe(Math.round(p.sold * v.price * CONCERT.settle));
    for (const x of p.conds) expect(x.ok).toBe(condMet(s, x.c, ssr.slice(0, v.team)));
  });
  it('공연 → 정산서는 우편, 새 팔로워 · 팬클럽 EXP 는 바로, 일주일 쉬어야 다음 공연', () => {
    const s = at(STAGE_UNLOCK.concert); s.followers = 200_000;
    const id = CARD_IDS[0]; s.cards[id] = { lv: 3, n: 3 };
    expect(canConcert(s)).toBe(true);
    expect(startConcert(s, VENUES[0].id, [id])).not.toBeNull();
    const f0 = s.followers, club0 = s.clubExp?.xp ?? 0, lv0 = s.clubExp?.lv ?? 1;
    const r = finishConcert(s, 95)!;
    expect(r.encore).toBe(true);
    expect(s.followers).toBeGreaterThan(f0);
    expect((s.clubExp!.lv - lv0) * 1000 + s.clubExp!.xp).not.toBe(club0);
    const mail = s.mail.find((m) => m.id.startsWith('concert_'))!;
    expect(mail.reward.money).toBe(r.plan.won);
    expect(mail.reward.shards).toBeGreaterThan(0);
    expect(canConcert(s)).toBe(false);
  });
});

describe('팬미팅 · 팬클럽 · 굿즈', () => {
  it('팬미팅: 용돈을 내고 팬클럽 EXP · 친밀도, 편지는 우편', () => {
    const s = at(STAGE_UNLOCK.fanmeet);
    const id = CARD_IDS[0]; s.cards[id] = { lv: 1, n: 0 }; s.squad = [id, null, null];
    s.fans[id] = { id, firstDay: 1, visits: [1], rel: 1, promiseKept: false, lastSeenDay: 1 };
    const m0 = s.money, b0 = clubBonus(s, 'follow');
    const r = doFanMeet(s)!;
    expect(r.guests.map((x) => x.id)).toContain(id);
    expect(s.money).toBeLessThan(m0);
    expect(s.fans[id].rel).toBe(2);
    expect(clubBonus(s, 'follow')).toBeGreaterThan(b0);
    expect(s.mail.some((m) => m.id.startsWith('fanmeet_'))).toBe(true);
    expect(doFanMeet(s)).toBeNull(); // 일주일에 한 번
  });
  it('굿즈: 만들면 용돈 · P가 들고, 정해진 날이 지나면 판매 정산이 우편으로', () => {
    const s = at(STAGE_UNLOCK.goods); s.followers = 50_000;
    const g = GOODS[0];
    const m0 = s.money;
    expect(makeGoods(s, g.id)).not.toBeNull();
    expect(s.money).toBe(m0 - g.money);
    for (let i = 0; i < g.days; i++) { s.phase = 'night'; endDay(s); }
    const mail = s.mail.find((m) => m.id.startsWith('goods_'));
    expect(mail).toBeTruthy();
    expect(mail!.reward.money!).toBeGreaterThan(g.money);
    expect(s.stage?.goods ?? []).toHaveLength(0);
  });
});

describe('장비 한계돌파', () => {
  it('Lv.45 전엔 Lv.10이 끝, 그 뒤엔 💠 한계돌파석과 용돈으로 Lv.20까지', () => {
    const s = at(STAGE_UNLOCK.limit - 5); s.chapter = 5; s.gear.mic = GEAR_RULES.max;
    expect(gearMax(s)).toBe(GEAR_RULES.max);
    expect(canUpgrade(s, 'mic')).toBe(false);
    const t = at(STAGE_UNLOCK.limit); t.chapter = 5; t.gear.mic = GEAR_RULES.max; t.shards = 0;
    expect(gearMax(t)).toBe(LIMIT.max);
    const c = gearCost(t, 'mic');
    expect(c.shards).toBe(LIMIT.shardsBase); expect(c.money).toBeGreaterThan(0);
    expect(canUpgrade(t, 'mic')).toBe(false); // 돌 없음
    t.shards = 100;
    expect(upgradeGear(t, 'mic')).toBe(true);
    expect(t.gear.mic).toBe(GEAR_RULES.max + 1);
    expect(t.shards).toBe(100 - c.shards);
  });
});

describe('우편 보상', () => {
  it('방송인 레벨 5마다 선물 · 매주 팬클럽 선물과 랭킹 보상', () => {
    const s = at(1);
    s.followers = 10_000_000; s.clubExp = { lv: 5, xp: 0 };
    for (let i = 0; i < 7; i++) { s.phase = 'night'; endDay(s); }
    const ids = s.mail.map((m) => m.id);
    expect(ids.some((x) => x.startsWith('club_'))).toBe(true);
    expect(ids.some((x) => x.startsWith('rank_'))).toBe(true);
    const u = at(1);
    u.mail = [];
    addXp(u, 5000); // 방송인 레벨이 한꺼번에 여러 칸 오른다
    const lv = myLevel(u);
    const gifts = u.mail.filter((m) => m.id.startsWith('lvgift_')).map((m) => Number(m.id.split('_')[1]));
    expect(lv).toBeGreaterThanOrEqual(10);
    expect(gifts).toEqual(Array.from({ length: Math.floor(lv / 5) }, (_, i) => (i + 1) * 5));
  });
});
