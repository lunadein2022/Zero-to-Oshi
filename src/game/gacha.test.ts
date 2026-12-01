import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { BANNERS, BANNER_BY_ID, GACHA_KINDS } from '../data/gacha';
import { COS } from '../data/cosmetics';
import { pityLeft, pullBanner, pullBlock } from './gacha';
import { getGrowth, migrateGrowth, nextAction, posOf, power } from './growth';
import { GROWTH } from '../data/growth';
import { BALANCE } from '../data/balance';
import { grow } from './grow';
import { clv, memberBonus } from './progress';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.rng = 7; s.tickets = 0; s.gems = 1e6; s.hearts = 1e7; s.shards = 1000; s.myLv = { lv: 25 }; return s; };
import CROPS from '../data/portraitCrops.json';

describe('뽑기 메뉴', () => {
  it('종류는 4개(신의상 · 장비 · 동료 · 응원단), 배너마다 확률 합 1', () => {
    expect(GACHA_KINDS.map((k) => k.id)).toEqual(['outfit', 'gear', 'crew', 'squad']);
    for (const b of BANNERS) expect(b.rates.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1);
  });
  it('클로즈베타 신의상 27벌: 그림 · 캐릭터 · 구도 측정값이 있고 모두 SSR', () => {
    const cbt = COS.filter((c) => c.banner === 'cbt');
    expect(cbt).toHaveLength(27);
    expect(new Set(cbt.map((c) => c.id)).size).toBe(27);
    for (const c of cbt) {
      expect(c.r).toBe('SSR'); expect(c.sheet).toMatch(/^cbt\/[a-z]+-[a-z]+\.webp$/); expect(c.char).toBeTruthy();
      expect((CROPS as Record<string, unknown>)[c.sheet + '#0']).toBeTruthy(); expect((CROPS as Record<string, unknown>)[c.sheet + '#1']).toBeTruthy();
    }
  });
  it('뽑기권부터 쓰고, 모자라면 남은 횟수만큼 보석', () => {
    const s = fresh();
    s.tickets = 3; const g0 = s.gems!;
    pullBanner(s, 'cbt', 10);
    expect(s.tickets).toBe(0);
    expect(g0 - s.gems!).toBe(7 * BANNER_BY_ID.cbt.cost.one);
    s.tickets = 0; s.gems = 100;
    expect(pullBlock(s, 'cbt', 1)).toMatch(/보석/);
  });
  it('신의상: 천장(60회)에 SSR 확정, 중복은 개수를 센다', () => {
    const s = fresh();
    const res = Array.from({ length: 12 }, () => pullBanner(s, 'cbt', 10)!).flat();
    expect(res.filter((r) => r.r === 'SSR').length).toBeGreaterThanOrEqual(2);
    expect(pityLeft(s, BANNER_BY_ID.cbt)).toBe(60);
    const dup = res.find((r, i) => r.id && res.findIndex((x) => x.id === r.id) < i);
    expect(dup && getGrowth(s, 'look', dup.id!)!.dup).toBeGreaterThan(0);
  });
  it('장비 뽑기는 💖 하트부터 (지금 세대 장비), 동료 뽑기는 동료 중복 개수', () => {
    const s = fresh();
    const h0 = s.hearts, g0 = s.gems!;
    const got = pullBanner(s, 'gear', 10)!;
    expect(s.hearts).toBe(h0 - BALANCE.gearTier.gachaHearts.ten);
    expect(s.gems).toBe(g0);
    expect(got.every((x) => /T\d/.test(x.note ?? ''))).toBe(true);
    s.hearts = 0;
    const g1 = s.gems!;
    pullBanner(s, 'gear', 1);
    expect(s.gems).toBe(g1 - BANNER_BY_ID.gear.cost.one);
    s.crew = {};
    expect(pullBlock(s, 'crew', 1)).toMatch(/동료가 합류/);
    s.crew = { manager: 1 };
    pullBanner(s, 'crew', 10);
    expect(getGrowth(s, 'crew', 'manager')!.dup).toBeGreaterThanOrEqual(10);
  });
});

describe('성장 사다리 (레벨업 = 별 1/5칸 · 💠 별 완성 · 승급)', () => {
  it('N 0★ → SSR 5★: 칸 5개 → 💠 별 → 5성이면 💠 승급, 힘이 줄지 않고 쿠폰 우편이 온다', () => {
    const s = fresh();
    s.crew = { manager: 1 };
    pullBanner(s, 'crew', 1);
    const g = getGrowth(s, 'crew', 'manager')!;
    expect(g.grade).toBe('R');
    let last = clv(s, 'manager'), mails = 0, shards = s.shards!;
    const cpn = () => s.mail.filter((m) => m.id.startsWith('cpn_')).length;
    for (let k = 0; k < 200 && nextAction(g) !== 'max'; k++) {
      const a = nextAction(g);
      if (a === 'lv') expect(grow(s, 'crew', 'manager', 'lv')).toBe(true);
      else { expect(grow(s, 'crew', 'manager', a as 'star' | 'grade')).toBe(true); expect(cpn()).toBe(++mails); }
      expect(clv(s, 'manager')).toBeGreaterThanOrEqual(last - 1e-9);
      last = clv(s, 'manager');
    }
    expect(posOf(g)).toBe(20);
    expect(clv(s, 'manager')).toBeCloseTo(10); // SSR 5★ = 예전 동료 Lv.10
    const spent = shards - s.shards!;
    const expectSpent = (['R', 'SR', 'SSR'] as const).reduce((a, r) => a + GROWTH.starShards[r].reduce((x, y) => x + y, 0), 0) + GROWTH.gradeShards.R + GROWTH.gradeShards.SR;
    expect(spent).toBe(expectSpent);
  });
  it('💠 가 모자라면 별을 완성할 수 없고, 칸이 다 차기 전엔 별을 못 올린다', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) pullBanner(s, 'squad', 10);
    const id = Object.keys(s.cards)[0];
    expect(grow(s, 'card', id, 'star')).toBe(false);
    for (let k = 0; k < 5; k++) grow(s, 'card', id, 'lv');
    s.shards = 0;
    expect(grow(s, 'card', id, 'star')).toBe(false);
    s.shards = 1000;
    expect(grow(s, 'card', id, 'star')).toBe(true);
  });
  it('중복이 모이면 하트 없이 무료 레벨업 (뽑은 등급별 개수)', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) pullBanner(s, 'squad', 10);
    const id = Object.keys(s.cards)[0];
    const g = getGrowth(s, 'card', id)!;
    g.dup = GROWTH.dupNeed[g.base] - 1;
    expect(grow(s, 'card', id, 'dup')).toBe(false);
    g.dup++;
    const h0 = s.hearts;
    expect(grow(s, 'card', id, 'dup')).toBe(true);
    expect(s.hearts).toBe(h0);
    expect(g.lv).toBe(1);
  });
  it('카드: 키운 별만큼 카드 Lv(콘서트 조건)가 오르고 힘도 오른다. 등급이 높을수록 세다', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) pullBanner(s, 'squad', 10);
    const id = Object.keys(s.cards)[0];
    const before = memberBonus(s, id);
    for (let k = 0; k < 5; k++) grow(s, 'card', id, 'lv');
    expect(grow(s, 'card', id, 'star')).toBe(true);
    expect(s.cards[id].lv).toBe(2);
    expect(memberBonus(s, id)).toBeGreaterThan(before);
    expect(power('card', { grade: 'SSR', star: 0, lv: 0 })).toBeGreaterThan(power('card', { grade: 'SR', star: 0, lv: 0 }));
  });
  it('예전(3.46) 성장은 같은 힘 이상의 새 성장으로, 별조각은 하트로', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) pullBanner(s, 'squad', 10);
    const id = Object.keys(s.cards)[0];
    s.growth!['card:' + id] = { grade: 'R', star: 3, lv: 2, frag: 10 } as never;
    const h0 = s.hearts;
    migrateGrowth(s);
    const g = getGrowth(s, 'card', id)!;
    expect(g.v).toBe(2);
    expect(power('card', g)).toBeGreaterThanOrEqual(5 * (1 + 0.04 * 11) - 1e-9);
    expect(s.hearts).toBe(h0 + 10 * GROWTH.fragHearts);
  });
});
