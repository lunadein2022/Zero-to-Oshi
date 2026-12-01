// 🗓️ 한 달 정산 · 현생 이벤트 · 팬레터 · 시청자 선물
import { describe, expect, it } from 'vitest';
import { newGame, rolloverDay } from './engine';
import { calLabel, fixedTotal, phoneClock } from './month';
import { choiceCost, dueNow, life, lifeDaily, rentStudio, resolve, studioOn, takeInstallments, upcoming } from './life2';
import { CHOICES, GRACE_DAYS } from '../data/lifeEvents';
import { afterStreamFans, replyDm, sendLetter, unreadDms } from './fanmail';
import { FANMAIL, LETTERS } from '../data/fanMail';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.money = 10_000_000; s.tut = 99; return s; };

describe('🗓️ 실제 하루 = 한 달', () => {
  it('12일 = 1년, 폰 시계는 그 달 안에서 흐른다', () => {
    expect(calLabel(1)).toBe('1년차 1월');
    expect(calLabel(13)).toBe('2년차 1월');
    const noon = new Date(2026, 0, 1, 12, 0, 0).getTime();
    expect(phoneClock(5, noon).date).toBe(16);
  });
  it('고정 지출은 지난달 수입이 많을수록 크다 · 할부는 돈이 모자라면 미룬다', () => {
    const s = fresh();
    expect(fixedTotal(s, 1_000_000)).toBeGreaterThan(fixedTotal(s, 0));
    life(s).inst = [{ name: 'x', per: 100_000, left: 2 }];
    const lines = takeInstallments(s, 50_000);
    expect(lines[0].won).toBe(0);
    expect(life(s).inst[0].left).toBe(2);
    takeInstallments(s, 1_000_000);
    expect(life(s).inst[0].left).toBe(1);
  });
});

describe('현생 이벤트', () => {
  it('가족 생일 · 명절이 미리 캘린더에 잡히고, 크게 · 적당히 · 마음만 중 고른다', () => {
    const s = fresh();
    life(s).fam = { mom: ((s.day + 2 - 1) % 12) + 1, dad: 12, sib: 12 };
    lifeDaily(s);
    const p = upcoming(s).find((x) => x.ev === 'bday')!;
    expect(p.who).toBe('엄마');
    s.day = p.due;
    expect(dueNow(s).map((x) => x.key)).toContain(p.key);
    const m0 = s.money, f0 = life(s).filial;
    const r = resolve(s, p.key, 'big')!;
    expect(s.money).toBe(m0 - choiceCost(s, CHOICES[0]));
    expect(life(s).filial).toBe(f0 + CHOICES[0].filial);
    expect(r.text).toMatch(/엄마/);
    expect(life(s).album).toContain('bday');
  });
  it('놓친 기념일은 마음만(무료)으로 자동 처리, 돌발 · 등록금은 할부로', () => {
    const s = fresh(); s.day = 30;
    const L = life(s);
    L.pend = [{ key: 'a', ev: 'wedding', due: 29 }, { key: 'b', ev: 'disc_back', due: 29 }];
    const m0 = s.money;
    lifeDaily(s);
    expect(s.money).toBe(m0);
    expect(L.inst.length).toBe(1);
    expect(L.pend.find((x) => x.key === 'a' || x.key === 'b')).toBeUndefined();
  });
  it('처음 2주는 등록금 · 돌발이 없다 · 위기 중엔 돌발이 없다', () => {
    const s = fresh(); s.profile.age = '20세'; s.fullTime = false;
    for (let d = 1; d <= GRACE_DAYS; d++) { s.day = d; lifeDaily(s); }
    expect(life(s).pend.some((p) => p.ev === 'tuition' && p.due <= GRACE_DAYS)).toBe(false);
    expect(life(s).pend.some((p) => ['cold', 'disc_back', 'disc_neck', 'laptop', 'move'].includes(p.ev))).toBe(false);
  });
  it('작업실 대여: 그 달 방송 품질 +5%', () => {
    const s = fresh();
    expect(rentStudio(s)).toBe(true);
    expect(studioOn(s)).toBe(true);
    rolloverDay(s, 1);
    expect(studioOn(s)).toBe(false);
  });
});

describe('💌 팬레터 · 🎁 시청자 선물', () => {
  it('메시지가 150개 넘게 있고, 답장하면 멘탈 +1', () => {
    expect(Object.values(LETTERS).reduce((a, l) => a + l.length, 0)).toBeGreaterThanOrEqual(150);
    const s = fresh(); s.mental = 50;
    const d = sendLetter(s, 'general');
    expect(d.text).not.toMatch(/\{name\}/);
    expect(unreadDms(s)).toBe(1);
    expect(replyDm(s, d.id, 0)).toBe(true);
    expect(s.mental).toBe(51);
    expect(replyDm(s, d.id, 1)).toBe(false);
  });
  it('방송 뒤 팬레터 · 선물은 하루 상한까지만', () => {
    const s = fresh();
    for (let i = 0; i < 50; i++) afterStreamFans(s, 'talk', 200, true);
    expect((s.dms ?? []).filter((d) => d.day === s.day).length).toBeLessThanOrEqual(FANMAIL.lettersPerDay);
    expect(s.mail.filter((m) => m.id.startsWith('vgift_')).length).toBeLessThanOrEqual(FANMAIL.giftsPerDay);
  });
});
