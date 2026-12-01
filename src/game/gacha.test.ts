import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { BANNERS, GACHA_KINDS } from '../data/gacha';
import { COS } from '../data/cosmetics';
import { canCrewUpTix, crewTixNeed, crewUpTix, pityLeft, pullBanner, pullBlock } from './gacha';
import { BANNER_BY_ID } from '../data/gacha';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.rng = 7; s.stars = 1e6; s.hearts = 1e6; return s; };
describe('뽑기 메뉴', () => {
  it('종류는 4개(신의상 · 장비 · 동료 · 응원단), 배너마다 확률 합 1', () => {
    expect(GACHA_KINDS.map((k) => k.id)).toEqual(['outfit', 'gear', 'crew', 'squad']);
    for (const b of BANNERS) expect(b.rates.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1);
  });
  it('클로즈베타 신의상 14벌: 그림 · 캐릭터가 있고 모두 SSR', () => {
    const cbt = COS.filter((c) => c.banner === 'cbt');
    expect(cbt).toHaveLength(14);
    for (const c of cbt) { expect(c.r).toBe('SSR'); expect(c.sheet).toMatch(/^cbt\/[a-z]+-[a-z]+\.webp$/); expect(c.char).toBeTruthy(); }
  });
  it('신의상: 값을 내고, 천장(60회)에 SSR 확정, 새 의상은 비어 있으면 바로 입힌다', () => {
    const s = fresh();
    const before = s.stars;
    const res = Array.from({ length: 6 }, () => pullBanner(s, 'cbt', 10)!).flat();
    expect(s.stars).toBeLessThan(before);
    expect(res.filter((r) => r.r === 'SSR').length).toBeGreaterThanOrEqual(1);
    expect(pityLeft(s, BANNER_BY_ID.cbt)).toBe(60);
    const ssr = res.find((r) => r.r === 'SSR')!;
    expect(s.wardrobe?.[ssr.id!]).toBe(1);
  });
  it('장비: 업글 전 장비가 가방에 들어온다', () => {
    const s = fresh();
    const n = s.gearBag?.length ?? 0;
    pullBanner(s, 'gear', 10);
    expect((s.gearBag?.length ?? 0)).toBeGreaterThan(n);
  });
  it('동료: 합류 전에는 막히고, 강화권으로 레벨이 오른다', () => {
    const s = fresh();
    s.crew = {};
    expect(pullBlock(s, 'crew', 1)).toMatch(/동료가 합류/);
    s.crew = { manager: 1 };
    pullBanner(s, 'crew', 10);
    expect(s.crewTix?.manager ?? 0).toBeGreaterThanOrEqual(10);
    expect(canCrewUpTix(s, 'manager')).toBe(true);
    const need = crewTixNeed(s, 'manager');
    expect(crewUpTix(s, 'manager')).toBe(true);
    expect(s.crew.manager).toBe(2);
    expect(need).toBe(2);
  });
  it('응원단: 예전 팬카드 뽑기 그대로 (뽑기권부터)', () => {
    const s = fresh();
    s.tickets = 10;
    pullBanner(s, 'squad', 10);
    expect(s.tickets).toBe(0);
    expect(Object.keys(s.cards).length).toBeGreaterThan(0);
  });
});
