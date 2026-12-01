// 장비 업글 (돌깎기 방식): 확률 75% · 성공 −10 · 실패 +10 · 25~75%, P + 용돈, 결과 · 효과 · 장착 · 분해 · 예전 세이브
import { describe, expect, it } from 'vitest';
import { newGame, streamCost } from './engine';
import { addPiece, canTap, energyPenalty, equipPiece, focusPiece, gearBonus, migrateGear, newPiece, pieceDone, resultTier, scrapPiece, streamDrops, succ, tapCost, tapLine } from './gear';
import { BAD, GOOD, GRADES, UPGRADE } from '../data/gearItems';
import { glv } from './progress';
import { BALANCE } from '../data/balance';
import type { GearPiece } from './types';

const fresh = () => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.gearBag = []; s.gearEquip = {}; s.coupons = 1e6; s.money = 1e10; return s; };

describe('장비 업글', () => {
  it('확률 75%에서 시작, 성공하면 −10, 실패하면 +10, 25~75% 안', () => {
    const s = fresh();
    const p = addPiece(s, newPiece(s, 'mic', 3));
    let prev = p.chance;
    expect(prev).toBe(UPGRADE.start);
    for (let k = 0; k < 30 && !pieceDone(p); k++) {
      const line = [0, 1, 2].find((i) => p.marks[i].length < GRADES[3].cells)!;
      const r = tapLine(s, p.id, line)!;
      expect(r.chance).toBe(prev);
      expect(r.next).toBe(Math.max(UPGRADE.min, Math.min(UPGRADE.max, prev + (r.ok ? -UPGRADE.step : UPGRADE.step))));
      prev = r.next;
    }
    expect(pieceDone(p)).toBe(true);
    expect(p.marks.every((m) => m.length === GRADES[3].cells)).toBe(true);
  });
  it('한 번 누를 때마다 🛠️ 쿠폰과 용돈이 든다 (등급 · 세대가 높을수록 비싸다), 모자라면 못 한다', () => {
    const s = fresh();
    const p = addPiece(s, newPiece(s, 'mic', 2, 'stream', 1));
    const c = tapCost(s, p);
    expect(c.money).toBe(GRADES[2].tapMoney);
    expect(c.coupons).toBeGreaterThanOrEqual(1);
    expect(tapCost(s, newPiece(s, 'mic', 2, 'stream', 3)).money).toBeGreaterThan(c.money);
    const m0 = s.money, c0 = s.coupons!;
    tapLine(s, p.id, 0);
    expect(s.money).toBe(m0 - c.money);
    expect(s.coupons).toBe(c0 - c.coupons);
    s.coupons = 0;
    expect(canTap(s, p.id, 0)).toBe(false);
  });
  it('장착한 장비: 등급 = 칸 세기, 좋은 줄 ◆ = 보너스, 나쁜 줄 ◆ = 손해(에너지 소모 ↑)', () => {
    const s = fresh();
    const p: GearPiece = { ...newPiece(s, 'mic', 3), good: [0, 1], bad: 0, marks: [Array(10).fill(1), [1, 1, 0, 0, 0, 0, 0, 0, 0, 0], [1, 1, 1, 0, 0, 0, 0, 0, 0, 0]] };
    const c0 = streamCost(s, 'talk');
    p.tier = 1; p.aff = 'all';
    addPiece(s, p); equipPiece(s, p.id);
    expect(glv(s, 'mic')).toBe(GRADES[3].power);
    expect(gearBonus(s, GOOD[0].kind)).toBeCloseTo(10 * GOOD[0].per * 0.95); // 만능 ×0.95
    expect(energyPenalty(s)).toBeCloseTo(3 * BAD[0].per);
    expect(streamCost(s, 'talk')).toBeGreaterThanOrEqual(c0);
    expect(resultTier(p)).toBe('great'); // (10 + 2) / 20 = 0.6
    expect(succ(p, 0)).toBe(10);
  });
  it('💠 집중으로 확률을 75%로, 분해하면 💰 를 조금 받고 칸이 빈다', () => {
    const s = fresh(); s.shards = 10;
    const p = addPiece(s, newPiece(s, 'cam', 1));
    p.chance = 35;
    expect(focusPiece(s, p.id)).toBe(true);
    expect(p.chance).toBe(UPGRADE.max);
    expect(s.shards).toBe(10 - UPGRADE.focusShards);
    const m0 = s.money;
    expect(scrapPiece(s, p.id)).toBeGreaterThan(0);
    expect(s.money).toBeGreaterThan(m0);
    expect(s.gearEquip?.cam).toBeUndefined();
    expect(glv(s, 'cam')).toBe(0);
  });
  it('방송 드랍은 열린 칸 · 일반 ~ 희귀, 빈 칸이면 바로 장착', () => {
    const s = fresh(); s.chapter = 1;
    for (let i = 0; i < 100; i++) for (const d of streamDrops(s, true)) expect(d.grade).toBeLessThanOrEqual(2);
    expect(Object.keys(s.gearEquip ?? {}).length).toBeGreaterThan(0);
    expect((s.gearBag ?? []).length).toBeLessThanOrEqual(BALANCE.gearTier.bag);
  });
  it('예전 세이브(장비 레벨)는 업글을 마친 장비로 바꾼다', () => {
    const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });
    delete s.gearBag; s.gearEquip = {}; s.gear = { mic: 10, cam: 3 };
    migrateGear(s);
    expect(s.gearBag!.every(pieceDone)).toBe(true);
    expect(glv(s, 'mic')).toBe(GRADES[2].power);
    expect(glv(s, 'cam')).toBe(GRADES[0].power);
  });
});

describe('업글할 장비 얻기', async () => {
  const { buyPiece, upgradeGift, shopPrice } = await import('./gear');
  const { GEAR_SHOP } = await import('../data/gearItems');
  it('업글 전 장비를 용돈으로 산다 (영웅은 방송인 레벨이 되어야)', () => {
    const s = fresh(); s.lv = 1;
    const m0 = s.money;
    const p = buyPiece(s, 'mic', 1)!;
    expect(pieceDone(p)).toBe(false);
    expect(s.money).toBe(m0 - shopPrice(1));
    expect(buyPiece(s, 'mic', 3)).toBeNull();
    expect(GEAR_SHOP.money[3]).toBeGreaterThan(GEAR_SHOP.money[0] * 100);
    s.money = 0;
    expect(buyPiece(s, 'mic', 0)).toBeNull();
  });
  it('예전 세이브(업글을 마친 장비만 있음)는 업글 전 장비 3개를 한 번 받는다, 새 게임은 아니다', () => {
    const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });
    const n0 = s.gearBag!.length;
    upgradeGift(s);
    expect(s.gearBag!.length).toBe(n0); // 새 게임
    const o = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });
    delete o.gearBag; o.gearEquip = {}; o.gear = { mic: 10 }; o.flags = o.flags.filter((f) => f !== 'gear_upgrade_gift');
    migrateGear(o); upgradeGift(o); upgradeGift(o);
    expect(o.gearBag!.filter((p) => !pieceDone(p))).toHaveLength(3);
    expect(o.noticeQueue.some((n) => n.id === 'gear_upgrade_gift')).toBe(true);
  });
});
