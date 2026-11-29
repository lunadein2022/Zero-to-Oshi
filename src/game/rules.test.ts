// 게임 규칙 테스트: pnpm test
import { describe, expect, it } from 'vitest';
import { COS_BY_ID } from '../data/cosmetics';
import { CHALLENGE, CRISIS, CRISIS_RULES, WEEKLY_COST } from '../data/rules';
import { cosPull } from './closet';
import { checkCrisis, crisisBlocks, freeRecover, repayWithStars, resolveCrisisIfDue, shortenCost, shortenCrisis } from './crisis';
import {
  advanceLive, availableDayActions, chapterGoal, completeFinale, doDayAction, endDay, finishLive, makeSnap, newGame, rewindTo, startLive, weeklyCost,
} from './engine';
import { LV_GATE, bonus, pull, rollDice } from './progress';
import { applyMiniResult } from './realtime';
import type { GameState } from './types';

const game = (over: Partial<GameState> = {}) => {
  const s = newGame({ name: '테스트', outfit: 'luna', favorite: 'talk', reason: 'x' });
  s.rng = 12345;
  s.noticeQueue = [];
  return Object.assign(s, over);
};
// 첫 주 고정 사건을 건너뛰고 2장 이후 방송처럼 만든다
const veteran = (s: GameState) => {
  s.chapter = 3;
  s.followers = 800;
  for (let d = 1; d <= 10; d++) s.logs.push({ day: -d, chapter: 1, topic: 'talk' } as GameState['logs'][number]);
  return s;
};
const runLive = (s: GameState) => {
  startLive(s, 'talk');
  for (let i = 0; i < 200 && !s.live!.finished; i++) {
    advanceLive(s, 1);
    if (s.live!.pendingCard) s.live!.pendingCard = null;
  }
  return finishLive(s)!;
};

const HOUR = 3600 * 1000;
const T0 = 1_700_000_000_000;

describe('위기 (엔딩 없음)', () => {
  const cases: [string, Partial<GameState>][] = [
    ['burnout', { mental: 0 }],
    ['collapse', { stamina: 0 }],
    ['broke', { unpaidWeeks: 2, money: -10000 }],
    ['reallife', { life: 0 }],
    ['scandal', { controversy: 100 }],
  ];
  it.each(cases)('%s 조건이면 엔딩이 아니라 위기', (id, over) => {
    const s = game(over);
    expect(checkCrisis(s, T0)).toBe(id);
    expect(s.ending).toBeNull();
    expect(s.crisis?.id).toBe(id);
    expect(s.noticeQueue.some((n) => n.id === 'crisis_' + id)).toBe(true);
  });
  it('위기 중 방송이 막히면 라이브를 시작할 수 없다', () => {
    const s = game({ mental: 0, phase: 'studio' });
    checkCrisis(s, T0);
    expect(crisisBlocks(s, 'stream')).toBe(true);
    startLive(s, 'talk');
    expect(s.live).toBeNull();
    expect(s.phase).toBe('studio');
  });
  it('대기형 위기는 시간이 지나면 풀리고 게이지가 돌아온다', () => {
    const s = game({ mental: 0 });
    checkCrisis(s, T0);
    expect(resolveCrisisIfDue(s, T0 + (CRISIS.burnout.waitHours! - 0.1) * HOUR)).toBe(false);
    expect(resolveCrisisIfDue(s, T0 + CRISIS.burnout.waitHours! * HOUR)).toBe(true);
    expect(s.crisis).toBeNull();
    expect(s.mental).toBe(CRISIS.burnout.restore!.value);
  });
  it('하트로 남은 시간을 절반으로 줄인다', () => {
    const s = game({ stamina: 0 });
    checkCrisis(s, T0);
    s.hearts = 10_000;
    const cost = shortenCost(s);
    expect(shortenCrisis(s, T0)).toBe(true);
    expect(s.hearts).toBe(10_000 - cost);
    expect(s.crisis!.until).toBe(T0 + (CRISIS.collapse.waitHours! * HOUR) / 2);
  });
  it('7일 안에 같은 위기가 오면 1.5배', () => {
    const s = game({ mental: 0 });
    checkCrisis(s, T0);
    resolveCrisisIfDue(s, T0 + 100 * HOUR);
    s.mental = 0;
    s.day += 3;
    checkCrisis(s, T0);
    expect(s.crisis!.mul).toBe(CRISIS_RULES.repeatMul);
    expect(s.crisis!.until).toBe(T0 + CRISIS.burnout.waitHours! * HOUR * CRISIS_RULES.repeatMul);
  });
  it('현생 비상은 낮 현생 행동으로 풀린다', () => {
    const s = game({ life: 0 });
    checkCrisis(s, T0);
    for (let i = 0; i < CRISIS.reallife.lifeActions!; i++) {
      s.phase = 'day'; s.dayAction = null;
      doDayAction(s, 'study');
    }
    expect(s.crisis).toBeNull();
    expect(s.life).toBeGreaterThanOrEqual(CRISIS.reallife.restore!.value);
  });
  it('생활비 연체 중엔 꾸미기 뽑기·친구가 막히고, 빚을 갚으면 풀린다', () => {
    const s = game({ unpaidWeeks: 2, money: -40000, hearts: 10_000, stars: 1000 });
    checkCrisis(s, T0);
    expect(cosPull(s, 1)).toBeNull();
    expect(availableDayActions(s).some((a) => a.id === 'friend')).toBe(false);
    expect(repayWithStars(s)).toBe(true);
    expect(s.crisis).toBeNull();
    expect(s.unpaidWeeks).toBe(0);
  });
  it('데뷔 편의 첫 위기는 한 번 무료로 바로 풀린다', () => {
    const s = game({ mental: 0 });
    checkCrisis(s, T0);
    expect(freeRecover(s)).toBe(true);
    expect(s.crisis).toBeNull();
    s.mental = 0; s.day += 20;
    checkCrisis(s, T0);
    expect(freeRecover(s)).toBe(false);
  });
  it('대형 기념 라이브를 마쳐도 게임은 끝나지 않는다', () => {
    const s = game({ chapter: 5 });
    completeFinale(s);
    expect(s.ending).toBeNull();
    expect(s.finaleDone).toBe(true);
    const day = s.day;
    endDay(s);
    expect(s.day).toBe(day + 1);
  });
});

describe('생활비', () => {
  it('7일째 밤에 페르소나 배율을 반영해 낸다', () => {
    const s = game({ day: 7, money: 1_000_000 });
    s.profile.persona = 'saver';
    const cost = weeklyCost(s);
    expect(cost).toBe(Math.round((WEEKLY_COST * 0.75) / 1000) * 1000);
    endDay(s);
    expect(s.money).toBe(1_000_000 - cost);
  });
  it('못 내면 미납 주수가 쌓이고 2주면 생활비 연체 위기', () => {
    const s = game({ day: 7, money: 0, mental: 80, stamina: 80, life: 80 });
    endDay(s);
    expect(s.unpaidWeeks).toBe(1);
    s.day = 14;
    endDay(s);
    expect(s.ending).toBeNull();
    expect(s.crisis?.id).toBe('broke');
  });
});

describe('꾸미기 보너스', () => {
  it('val 은 퍼센트다', () => {
    const s = game();
    s.wardrobe = { mic3: 1 };
    s.equip = { mic: 'mic3' };
    expect(bonus(s, 'money')).toBeCloseTo(COS_BY_ID.mic3.val / 100);
  });
  it('룩은 그 캐릭터로 플레이할 때만 적용', () => {
    const s = game();
    s.wardrobe = { look_luna_a: 1 };
    s.equip = { look_luna: 'look_luna_a' };
    expect(bonus(s, 'xp')).toBeGreaterThan(0);
    s.outfit = 'momo';
    expect(bonus(s, 'xp')).toBe(0);
  });
});

describe('라이브', () => {
  it('미니게임은 한 번만, 품질은 등급당 +0.05', () => {
    const s = game();
    startLive(s, 'talk');
    const q = s.live!.quality;
    applyMiniResult(s, 3);
    applyMiniResult(s, 3);
    expect(s.live!.quality).toBeCloseTo(Math.min(2.5, q + 0.15));
  });
  it('수익화 전에는 후원 채팅이 없다', () => {
    const s = veteran(game({ monetized: false }));
    startLive(s, 'talk');
    expect(s.live!.chats.filter((c) => c.kind === 'tip')).toHaveLength(0);
  });
  it('채팅 후원 금액은 수익에 그대로 들어온다', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = veteran(game({ monetized: true }));
      s.rng = seed;
      const before = s.money;
      const log = runLive(s);
      expect(log.won).toBeGreaterThanOrEqual(log.tipsWon ?? 0);
      expect(s.money - before).toBe(log.won);
    }
  });
  it('도전 실패하면 멘탈이 깎인다', () => {
    const s = veteran(game({ challengeNext: true, mental: 50 }));
    startLive(s, 'talk');
    s.live!.hype = 0;
    for (let i = 0; i < 200 && !s.live!.finished; i++) {
      advanceLive(s, 1);
      s.live!.hype = 0;
      if (s.live!.pendingCard) s.live!.pendingCard = null;
    }
    const m = s.mental;
    const log = finishLive(s)!;
    expect(log.grade === 'S' || log.grade === 'A').toBe(false);
    expect(s.mental).toBeLessThanOrEqual(m - CHALLENGE.loseMental + 5);
  });
});

describe('장 진행', () => {
  it('목표 문구에 필요한 레벨이 들어간다', () => {
    for (let ch = 2; ch <= 5; ch++) expect(chapterGoal(ch)).toContain(`Lv.${LV_GATE[ch]}`);
    expect(chapterGoal(1)).not.toContain('Lv.');
  });
});

describe('뽑기', () => {
  it('10연차 마지막 장은 SR 이상 보장', () => {
    const s = game({ tickets: 100, pulls: 1 });
    for (let k = 0; k < 9; k++) {
      const res = pull(s, 10)!;
      expect(res.some((r) => r.r === 'SR' || r.r === 'SSR')).toBe(true);
    }
  });
  it('50번째 뽑기는 SSR (천장)', () => {
    const s = game({ tickets: 50, pulls: 0 });
    const res = [...pull(s, 10)!, ...pull(s, 10)!, ...pull(s, 10)!, ...pull(s, 10)!, ...pull(s, 10)!];
    expect(res[49].r).toBe('SSR');
  });
  it('분기점으로 되돌아가 다시 뽑아도 결과가 같다', () => {
    const s = game({ tickets: 20, hearts: 10000 });
    const snap = makeSnap(s, 't', 'test');
    const a = { cards: pull(s, 10)!.map((r) => r.id), cos: cosPull(s, 10)!.map((r) => r.id), dice: rollDice(s) };
    const t = rewindTo(snap);
    const b = { cards: pull(t, 10)!.map((r) => r.id), cos: cosPull(t, 10)!.map((r) => r.id), dice: rollDice(t) };
    expect(b).toEqual(a);
  });
});
