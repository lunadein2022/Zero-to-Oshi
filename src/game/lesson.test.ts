// 성장 연결: 레슨(용돈 → 메인캐 실력) · 애청자 레벨(출석 → 응원단 힘) · 방송 품질 상한
import { describe, expect, it } from 'vitest';
import { baseQuality, doEvening, newGame, softQuality } from './engine';
import { LESSON, canLesson, lessonCap, lessonCost, lessonLv, lessonMax, lessonQuality, skillPower, stepCost } from './lesson';
import { fanMul, memberBonus, squadBonus } from './progress';
import { BALANCE } from '../data/balance';
import { CARD_DEF } from '../data/fans';

const fresh = () => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.phase = 'evening'; return s; };

describe('전문 레슨', () => {
  it('방송 실력이 기초 상한에 닿기 전엔 닫혀 있다', () => {
    const s = fresh(); s.money = 1e9;
    expect(canLesson(s, 'talk')).toBe(false);
    s.skills.talk = { lv: LESSON.unlockLv, exp: 99 };
    expect(canLesson(s, 'talk')).toBe(true);
  });
  it('레슨비를 내고 한 단계 오르며, 단계마다 비싸진다', () => {
    const s = fresh(); s.money = 1e9; s.skills.talk = { lv: 10, exp: 99 };
    const c0 = lessonCost(s, 'talk')!;
    const q0 = baseQuality(s, 'talk'), p0 = skillPower(s, 'talk'), st = s.stamina, me = s.mental;
    doEvening(s, 'lesson', { skill: 'talk' });
    expect(s.stamina).toBe(st - LESSON.stamina);
    s.stamina = st; s.mental = me; // 체력 · 멘탈 소모를 빼고 레슨 효과만 비교
    expect(lessonLv(s, 'talk')).toBe(1);
    expect(s.money).toBe(1e9 - c0);
    expect(lessonCost(s, 'talk')!).toBeGreaterThan(c0);
    expect(lessonQuality(s, 'talk')).toBeCloseTo(LESSON.quality);
    expect(skillPower(s, 'talk')).toBe(p0 + LESSON.power);
    expect(baseQuality(s, 'talk')).toBeGreaterThan(q0);
  });
  it('돈이 모자라면 못 하고, 최대 단계 뒤엔 끝', () => {
    const s = fresh(); s.skills.song = { lv: 10, exp: 99 }; s.money = 1000;
    expect(canLesson(s, 'song')).toBe(false);
    s.lessons = { song: lessonMax(s) }; s.money = 1e12;
    expect(lessonCost(s, 'song')).toBeNull();
    expect(canLesson(s, 'song')).toBe(false);
  });
  it('방송인 레벨이 오르면 다음 과정이 열려 레슨이 이어진다', () => {
    const s = fresh();
    const first = lessonMax(s);
    expect(first).toBe(LESSON.tiers[0].steps);
    s.lv = 6000; // 방송인 Lv.100 근처
    expect(lessonMax(s)).toBeGreaterThan(first);
    expect(lessonCap()).toBe(LESSON.tiers.reduce((a, t) => a + t.steps, 0));
    // 과정이 바뀌면 레슨비 증가율도 그 과정 것
    const a = stepCost(first), b = stepCost(first + 1);
    expect(b / a).toBeCloseTo(LESSON.tiers[1].growth, 2);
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
