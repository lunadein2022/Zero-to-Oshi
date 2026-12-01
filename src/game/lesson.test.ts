// 레슨 맵: 앞 단계 · 방송인 레벨로 열림, 용돈 · 실제 시간, ⭐ 즉시 완료, 동시 레슨 수, 효과
import { describe, expect, it } from 'vitest';
import { baseQuality, newGame, softQuality } from './engine';
import { LESSONS, canStart, lessonBonus, lessonQuality, lessonSlots, lessonState, migrateLessons, rushCost, rushLesson, skillPower, startLesson, tickLessons } from './lesson';
import { LESSON_BY_ID, TIER } from '../data/research';
import { fanMul, memberBonus, squadBonus } from './progress';
import { BALANCE } from '../data/balance';
import { CARD_DEF } from '../data/fans';

const fresh = () => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.money = 1e10; s.stars = 1e6; return s; };
const T0 = 1_700_000_000_000;

describe('레슨 맵', () => {
  it('1단계는 처음부터, 다음 단계는 앞 단계를 마치고 방송인 레벨이 되면', () => {
    const s = fresh();
    expect(lessonState(s, LESSON_BY_ID.talk1)).toBe('ready');
    expect(lessonState(s, LESSON_BY_ID.talk2)).toBe('locked');
    s.research!.done.push('talk1');
    s.lv = 1; // 방송인 Lv.1 → 2단계(Lv.3) 아직
    expect(lessonState(s, LESSON_BY_ID.talk2)).toBe('locked');
    s.lv = 40;
    expect(lessonState(s, LESSON_BY_ID.talk2)).toBe('ready');
  });
  it('용돈을 내고 시작 → 실제 시간이 지나야 끝, 끝나면 효과', () => {
    const s = fresh();
    const q0 = baseQuality(s, 'talk'), p0 = skillPower(s, 'talk');
    expect(startLesson(s, 'talk1', T0)).toBe(true);
    expect(s.money).toBe(1e10 - TIER.money[0]);
    expect(canStart(s, LESSON_BY_ID.game1)).toBe(false); // 레슨실 하나
    expect(tickLessons(s, T0 + TIER.mins[0] * 60_000 - 1000)).toHaveLength(0);
    expect(tickLessons(s, T0 + TIER.mins[0] * 60_000)).toHaveLength(1);
    expect(lessonState(s, LESSON_BY_ID.talk1)).toBe('done');
    expect(lessonQuality(s, 'talk')).toBeCloseTo(0.04);
    expect(skillPower(s, 'talk')).toBe(p0 + 1);
    expect(baseQuality(s, 'talk')).toBeGreaterThan(q0);
  });
  it('⭐ 즉시 완료 (남은 시간만큼)', () => {
    const s = fresh(); s.lv = 3000;
    for (let t = 1; t <= 9; t++) s.research!.done.push(`song${t}`);
    startLesson(s, 'song10', T0);
    const c = rushCost(s, 'song10', T0);
    expect(c).toBeGreaterThan(100);
    expect(rushCost(s, 'song10', T0 + 86_400_000)).toBeLessThan(c);
    expect(rushLesson(s, 'song10', T0)).toBe(true);
    expect(s.research!.done).toContain('song10');
  });
  it('기본기: 보너스 · 레슨실 2개', () => {
    const s = fresh();
    s.research!.done.push(...LESSONS.filter((n) => n.track === 'base').map((n) => n.id));
    expect(lessonBonus(s, 'follow')).toBeCloseTo(0.08);
    expect(lessonSlots(s)).toBe(2);
  });
  it('예전 단계식 레슨은 맵의 앞 단계로 옮긴다', () => {
    const s = fresh(); s.lessons = { talk: 7, song: 20 };
    migrateLessons(s);
    expect(s.research!.done.filter((x) => x.startsWith('talk'))).toHaveLength(4);
    expect(s.research!.done.filter((x) => x.startsWith('song'))).toHaveLength(10);
    expect(s.lessons).toBeUndefined();
  });
});

describe('방송 품질 상한', () => {
  it('knee 까지는 그대로, 넘으면 덜 오르되 계속 오른다 (딱 막히지 않는다)', () => {
    const Q = BALANCE.quality;
    expect(softQuality(1.2)).toBeCloseTo(1.2);
    expect(softQuality(Q.knee + 1)).toBeCloseTo(Q.knee + Q.over);
    expect(softQuality(2.6)).toBeGreaterThan(softQuality(2.3));
    expect(softQuality(99)).toBe(Q.max);
  });
});

describe('응원단 = 카드 레벨 × 애청자 레벨', () => {
  it('내 방송에 자주 온 팬일수록 응원단 보너스가 커진다 (상한까지)', () => {
    const s = fresh();
    const id = Object.keys(CARD_DEF).find((k) => CARD_DEF[k].kind === 'follow')!;
    s.cards[id] = { lv: 1, n: 0 }; s.squad = [id, null, null];
    const b1 = squadBonus(s, 'follow');
    s.fanExp = { [id]: { lv: 11, xp: 0 } };
    expect(fanMul(s, id)).toBeCloseTo(1 + BALANCE.fanGrowth.squadPerLv * 10);
    expect(squadBonus(s, 'follow')).toBeCloseTo(b1 * fanMul(s, id));
    s.fanExp[id].lv = 999;
    expect(fanMul(s, id)).toBeCloseTo(1 + BALANCE.fanGrowth.squadPerLv * (BALANCE.fanGrowth.squadLvCap - 1));
    expect(memberBonus(s, 'nobody')).toBe(0);
  });
});
