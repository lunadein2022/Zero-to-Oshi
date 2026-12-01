// 장비 아이템: 드랍 · 뽑기 · 레벨 · 별 조각 · 별 · 한계돌파 · 시즌 한정 · 예전 세이브 변환
import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { breakGear, buyLtd, canBreak, equipGear, gainGear, gearPull, gearPullCost, itemPower, migrateGear, slotPower, streamDrops } from './gear';
import { GEAR_GACHA, GEAR_ITEM, GRADES, LIMITED, seasonLimited } from '../data/gearItems';
import { glv } from './progress';

const fresh = () => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.gearInv = {}; s.gearSeen = []; return s; };

describe('장비 얻기', () => {
  it('새 장비 → 같은 장비는 레벨 → Lv.10 다음엔 별 조각 → 별, 더 높은 등급은 교체', () => {
    const s = fresh();
    expect(gainGear(s, 'mic', 0).kind).toBe('new');
    for (let i = 2; i <= GEAR_ITEM.maxLv; i++) expect(gainGear(s, 'mic', 0)).toMatchObject({ kind: 'lvUp', lv: i });
    const need = GRADES[0].frags;
    for (let i = 1; i < need; i++) expect(gainGear(s, 'mic', 0).kind).toBe('frag');
    expect(gainGear(s, 'mic', 0)).toMatchObject({ kind: 'star', stars: 1 });
    expect(glv(s, 'mic')).toBe(itemPower(s.gearInv!.mic));
    expect(gainGear(s, 'mic', 2).kind).toBe('gradeUp');
    expect(s.gearInv!.mic).toEqual({ grade: 2, lv: 1, frags: 0, stars: 0 });
    expect(gainGear(s, 'mic', 0).kind).toBe('hearts'); // 두 등급 아래는 하트로
    expect(s.gearSeen).toContain('mic:2');
  });
  it('별 5개 + 💰 또는 🎫 → 다음 등급', () => {
    const s = fresh(); s.money = 1e9; s.tickets = 0;
    s.gearInv = { mic: { grade: 0, lv: 10, frags: 0, stars: 4 } };
    expect(canBreak(s, 'mic', 'money')).toBe(false);
    s.gearInv.mic.stars = 5;
    expect(canBreak(s, 'mic', 'tickets')).toBe(false);
    const p0 = itemPower(s.gearInv.mic);
    expect(breakGear(s, 'mic', 'money')).toBe(true);
    expect(s.gearInv.mic.grade).toBe(1);
    expect(s.money).toBe(1e9 - GRADES[0].breakMoney);
    expect(itemPower(s.gearInv.mic)).toBeGreaterThan(p0 - 3); // 다음 등급 Lv.1 은 아래 등급 최고 근처에서 다시 시작
    s.gearInv.mic = { grade: GRADES.length - 1, lv: 10, frags: 0, stars: 5 };
    expect(canBreak(s, 'mic', 'money')).toBe(false); // 마지막 등급
  });
  it('방송 드랍은 열린 칸에서, 일반 ~ 희귀까지만', () => {
    const s = fresh(); s.chapter = 1;
    for (let i = 0; i < 200; i++) for (const d of streamDrops(s, true)) { expect(d.grade).toBeLessThanOrEqual(2); expect(['mic', 'cam', 'light', 'chair', 'bed', 'kitchen', 'shoes']).toContain(d.slot); }
  });
  it('장비 뽑기: 첫 1회 무료, 10연은 희귀 이상 하나', () => {
    const s = fresh(); s.p = 0;
    expect(gearPullCost(1, s)).toBe(0);
    expect(gearPull(s, 1)).toHaveLength(1);
    expect(gearPull(s, 1)).toBeNull();
    s.p = GEAR_GACHA.tenP * 30;
    for (let k = 0; k < 30; k++) expect(gearPull(s, 10)!.some((x) => x.grade >= 2)).toBe(true);
  });
});

describe('시즌 한정 장비', () => {
  it('이번 시즌 장비만 💎로 사고, 사면 그 칸에 장착 → 칸의 장비 레벨이 한정 장비 것', () => {
    const s = fresh(); s.stars = 1e6;
    const now = new Date(2026, 11, 1);
    const d = seasonLimited(now)[0];
    const other = LIMITED.find((x) => !seasonLimited(now).includes(x))!;
    expect(buyLtd(s, other.id, now)).toBe(false);
    expect(buyLtd(s, d.id, now)).toBe(true);
    expect(slotPower(s, d.slot)).toBeGreaterThan(10);
    equipGear(s, d.slot, 'main');
    expect(slotPower(s, d.slot)).toBe(itemPower(s.gearInv?.[d.slot]));
  });
});

describe('예전 세이브', () => {
  it('장비 레벨(0~20)을 비슷한 세기의 장비로 바꾼다', () => {
    const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });
    delete s.gearInv; s.gear = { mic: 10, cam: 3, bed: 0 };
    migrateGear(s);
    expect(Math.abs(glv(s, 'mic') - 10)).toBeLessThan(1.5);
    expect(Math.abs(glv(s, 'cam') - 3)).toBeLessThan(1.5);
    expect(s.gearInv!.bed).toBeUndefined();
  });
});
