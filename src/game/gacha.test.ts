import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { BANNERS, BANNER_BY_ID, GACHA_KINDS } from '../data/gacha';
import { COS } from '../data/cosmetics';
import { pityLeft, pullBanner, pullBlock } from './gacha';
import { getGrowth, power, stepOf } from './growth';
import { grow, growables } from './grow';
import { clv, memberBonus } from './progress';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.rng = 7; s.tickets = 0; s.gems = 1e6; s.hearts = 1e7; s.shards = 1000; return s; };import CROPS from '../data/portraitCrops.json';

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
  it('신의상: 천장(60회)에 SSR 확정, 중복은 그 의상의 별조각', () => {
    const s = fresh();
    const res = Array.from({ length: 12 }, () => pullBanner(s, 'cbt', 10)!).flat();
    expect(res.filter((r) => r.r === 'SSR').length).toBeGreaterThanOrEqual(2);
    expect(pityLeft(s, BANNER_BY_ID.cbt)).toBe(60);
    const dup = res.find((r, i) => r.id && res.findIndex((x) => x.id === r.id) < i);
    expect(dup && getGrowth(s, 'look', dup.id!)!.frag).toBeGreaterThan(0);
  });
  it('장비 · 동료 뽑기는 그 칸 · 그 동료의 별조각', () => {
    const s = fresh();
    pullBanner(s, 'gear', 10);
    expect(growables(s, 'gear').some((x) => x.g.frag > 0)).toBe(true);
    s.crew = {};
    expect(pullBlock(s, 'crew', 1)).toMatch(/동료가 합류/);
    s.crew = { manager: 1 };
    pullBanner(s, 'crew', 10);
    expect(getGrowth(s, 'crew', 'manager')!.frag).toBeGreaterThanOrEqual(20);
  });
});

describe('성장 (레벨 · 별 · 등급)', () => {
  it('레벨(하트) 5 → 별(별조각) → 5성 5레벨(25단계) → 등급(한계돌파석), 힘이 줄지 않는다', () => {
    const s = fresh();
    s.crew = { manager: 1 };
    pullBanner(s, 'crew', 10);
    const g = getGrowth(s, 'crew', 'manager')!;
    g.frag = 1000;
    let last = clv(s, 'manager');
    for (let k = 0; k < 24; k++) {
      expect(grow(s, 'crew', 'manager', 'lv') || grow(s, 'crew', 'manager', 'star')).toBe(true);
      expect(clv(s, 'manager')).toBeGreaterThanOrEqual(last);
      last = clv(s, 'manager');
    }
    expect(stepOf(g)).toBe(25);
    expect(clv(s, 'manager')).toBeCloseTo(10); // R 5성 5레벨 = 예전 동료 Lv.10
    expect(grow(s, 'crew', 'manager', 'grade')).toBe(true);
    expect(g.grade).toBe('SR');
    expect(clv(s, 'manager')).toBeGreaterThanOrEqual(last);
    expect(stepOf(g)).toBeLessThan(25); // 다시 키울 단계가 남는다
  });
  it('N 은 등급을 올릴 수 없다', () => {
    const s = fresh();
    s.tickets = 0;
    for (let i = 0; i < 6; i++) pullBanner(s, 'squad', 10);
    const n = growables(s, 'card').find((x) => x.base === 'N')!;
    Object.assign(n.g, { star: 5, lv: 5 });
    expect(grow(s, 'card', n.id, 'grade')).toBe(false);
  });
  it('카드: 예전 카드 Lv 에 맞는 힘으로 옮기고, 별이 오르면 카드 Lv(콘서트 조건)도 별에 맞춘다', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) pullBanner(s, 'squad', 10);
    const id = Object.keys(s.cards)[0];
    const g = getGrowth(s, 'card', id)!;
    const before = memberBonus(s, id);
    g.frag = 999; for (let k = 0; k < 5; k++) grow(s, 'card', id, 'lv');
    expect(grow(s, 'card', id, 'star')).toBe(true);
    expect(s.cards[id].lv).toBe(2);
    expect(memberBonus(s, id)).toBeGreaterThan(before);
    expect(power('card', { grade: 'SSR', star: 1, lv: 1 })).toBeGreaterThan(power('card', { grade: 'SR', star: 1, lv: 1 }));
  });
});
