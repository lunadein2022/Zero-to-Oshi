// 5단계: 💎 결제(시험용 바로 지급) · 🗓️ 보석 패스 · 🏢 소속사 보너스 · 기간 키 · 합방 능력치 상한
import { describe, expect, it } from 'vitest';
import { newGame, rolloverDay } from './engine';
import { PRODUCTS, canBuyProduct, grantProduct } from './billing';
import { AGENCY, addAgencyPoints, agencyBonus, agencyLvOf, periodKey, powCap, streamPoints } from './agency';
import { startPvp } from './collab';
import { pay } from '../server/billing';
import type { GameState } from './types';

const fresh = (): GameState => newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });

describe('💎 결제 (시험용)', () => {
  it('누르면 바로 영수증 → 우편 지급, 같은 영수증 두 번은 안 됨, 스타트팩은 한 번', async () => {
    const s = fresh();
    const r = await pay('starter');
    expect(r.ok).toBe(true);
    expect(grantProduct(s, 'starter', r.receipt!)).toBe(true);
    expect(s.mail!.some((m) => m.reward.gems === 1500)).toBe(true);
    expect(canBuyProduct(s, 'starter')).toBe(false);
    expect(grantProduct(s, 'starter', 'other')).toBe(false);
    expect(grantProduct(s, 'gem300', r.receipt!)).toBe(false);
    expect(grantProduct(s, 'gem300', 'r2')).toBe(true);
    expect(grantProduct(s, 'gem300', 'r3')).toBe(true);
    expect(PRODUCTS.every((p) => p.price > 0)).toBe(true);
  });
  it('보석 패스: 바로 💎300 + 하루마다 💎100 (30일)', () => {
    const s = fresh(); s.money = 1e9;
    grantProduct(s, 'pass', 'p1');
    const n0 = s.mail!.length;
    rolloverDay(s);
    expect(s.mail!.length).toBeGreaterThan(n0);
    expect(s.mail!.some((m) => m.id.startsWith('pass_') && m.reward.gems === 100)).toBe(true);
    s.day = (s.passUntil ?? 0) + 1;
    const n1 = s.mail!.filter((m) => m.id.startsWith('pass_')).length;
    rolloverDay(s);
    expect(s.mail!.filter((m) => m.id.startsWith('pass_')).length).toBe(n1);
  });
});

describe('🏢 소속사 · 🏆 랭킹', () => {
  it('레벨 · 팔로워 보너스 · 기여 점수', () => {
    expect(agencyLvOf(0)).toBe(1);
    expect(agencyLvOf(1000)).toBe(2);
    expect(agencyLvOf(1e9)).toBe(AGENCY.maxLv);
    const s = fresh();
    expect(agencyBonus(s)).toBe(0);
    addAgencyPoints(s, 50);
    expect(s.agencyPts ?? 0).toBe(0); // 소속사가 없으면 안 쌓인다
    s.agency = { id: 'a', name: 'x', exp: 3000 };
    expect(agencyBonus(s)).toBeCloseTo(0.03);
    addAgencyPoints(s, streamPoints(500));
    expect(s.agencyPts).toBe(20);
    expect(streamPoints(1e6)).toBe(200);
  });
  it('기간 키: 서버 period_key 와 같은 모양 (한국 시각)', () => {
    const t = Date.UTC(2026, 11, 31, 16, 0); // 한국 2027-01-01 01:00
    expect(periodKey('day', t)).toBe('2027-01-01');
    expect(periodKey('month', t)).toBe('2027-01');
    expect(periodKey('week', t)).toBe('2026-53');
    expect(periodKey('week', Date.UTC(2026, 11, 1, 3))).toBe('2026-49');
  });
  it('실시간 합방: 상대 능력치가 말이 안 되게 크면 레벨 상한으로 자른다', () => {
    const s = fresh(); s.lv = 6000; s.stamina = 100;
    const ok = startPvp(s, { room: 'r', seed: 1, host: true, opp: { id: 'o', name: 'o', char: 'luna', lv: 10, followers: 1, pow: 999999 } });
    expect(ok).toBe(true);
    expect(s.collab!.bonus!.oppPow).toBe(powCap(10));
  });
});
