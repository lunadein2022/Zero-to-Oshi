// 🏙️ 동네: 장소 레벨(내 레벨까지 · 시간 · 💎) · 🏠 청결 · 🏥 병원 · 🛒 상점
import { describe, expect, it } from 'vitest';
import { newGame, rolloverDay } from './engine';
import { advanceClock, now, resetClock } from './clock';
import { PL, clean, iv, ivBlock, medDiscount, placeLv, placeSkip, placeUp, placeUpBlock, placesTick, roomMood, shopBlock, shopBuy, tidy, trashCount, treat, treatBlock } from './places';
import { evCost } from './life2';
import { LIFE_BY_ID } from '../data/lifeEvents';
import { idleHearts } from './progress';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.lv = 6000; s.money = 1e10; s.gems = 1e6; s.myLv = { lv: 25 }; return s; };

describe('장소 레벨', () => {
  it('💰 + 시간, 💎로 바로 완료, 장소는 내 레벨까지', () => {
    resetClock();
    const s = fresh();
    expect(placeUp(s, 'room', now())).toBe(true);
    expect(placeLv(s, 'room')).toBe(1);
    advanceClock(PL.levels[1].min * 60_000 + 1);
    expect(placesTick(s, now())).toBe(true);
    expect(placeLv(s, 'room')).toBe(2);
    placeUp(s, 'room', now());
    expect(placeSkip(s, 'room', now())).toBe(true);
    expect(placeLv(s, 'room')).toBe(3);
    s.myLv = { lv: 3 };
    expect(placeUpBlock(s, 'room')).toMatch(/내 레벨/);
    s.lv = 1; s.xp = 0;
    expect(placeUpBlock(s, 'hospital')).toMatch(/방송인 Lv/);
    resetClock();
  });
});

describe('🏠 내 방 청결', () => {
  it('날마다 · 방송마다 더러워지고, 쓰레기를 치우면 깨끗해진다 (다 치우면 하루 한 번 💖)', () => {
    const s = fresh();
    expect(clean(s)).toBe(100);
    rolloverDay(s, 7);
    expect(clean(s)).toBeLessThan(40);
    expect(roomMood(s)).toMatch(/messy|filthy/);
    expect(trashCount(s)).toBeGreaterThan(0);
    const h0 = s.hearts;
    let last = null;
    while (trashCount(s)) last = tidy(s);
    expect(clean(s)).toBe(100);
    expect(last?.done).toBe(true);
    expect(s.hearts).toBeGreaterThan(h0);
  });
  it('지저분하면 방치 하트가 줄어든다', () => {
    const s = fresh(); s.idleAt = Date.now() - 3600_000;
    const a = idleHearts(s);
    s.room = { clean: 10 };
    expect(idleHearts(s)).toBeLessThan(a);
  });
});

describe('🏥 병원 · 🛒 상점', () => {
  it('번아웃 대기를 줄이고(한 번), 수액으로 ⚡, 진료비 할인', () => {
    const s = fresh();
    s.crisis = { id: 'burnout', since: 0, day: s.day, until: Date.now() + 4 * 3600_000, mul: 1 };
    const left0 = s.crisis.until! - Date.now();
    expect(treat(s)).toBe(true);
    expect(s.crisis.until! - Date.now()).toBeLessThan(left0 * 0.6);
    expect(treatBlock(s)).toBeTruthy();
    s.stamina = 10;
    expect(iv(s)).toBe(true);
    expect(s.stamina).toBeGreaterThan(10);
    expect(ivBlock(s)).toMatch(/기다려/);
    expect(medDiscount(s)).toBeGreaterThan(0);
    const cold = LIFE_BY_ID.cold;
    s.places = { hospital: { lv: 10 } };
    expect(evCost(s, cold)).toBeLessThan(cold.base! );
  });
  it('상점: 하루 한도 · 상점 레벨로 상품이 열린다', () => {
    const s = fresh(); s.chapter = 3;
    const c0 = s.coupons ?? 0;
    expect(shopBuy(s, 'cpnGem')).toMatch(/쿠폰/);
    expect(s.coupons).toBe(c0 + 10);
    expect(shopBlock(s, 'gearBox')).toMatch(/상점 Lv/);
    s.places = { ...(s.places ?? {}), shop: { lv: 5 } };
    expect(shopBuy(s, 'gearBox')).toMatch(/장비/);
    expect(shopBlock(s, 'gearBox')).toMatch(/다 샀/);
  });
});
