// 1단계 정리: 단순 알림 한 장에 묶기 · DM 모두 읽음
import { describe, expect, it } from 'vitest';
import { newGame, plainRun, resolvePlainNotices } from './engine';
import { readAllDms, unreadDms } from './fanmail';
import type { GameState } from './types';

const fresh = (): GameState => newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });

describe('📰 오늘의 소식', () => {
  it('그림 · 선택지 없는 알림만 앞에서부터 묶고, 이야기(그림) · 선택지 알림은 따로 남긴다', () => {
    const s = fresh();
    s.noticeQueue = [
      { id: 'a', title: 'A', body: 'a' },
      { id: 'b', title: 'B', body: 'b' },
      { id: 'c', title: 'C', body: 'c', art: 'bg_stage' },
      { id: 'd', title: 'D', body: 'd' },
    ];
    expect(plainRun(s)).toBe(2);
    resolvePlainNotices(s, plainRun(s));
    expect(s.noticeQueue.map((n) => n.id)).toEqual(['c', 'd']);
    expect(plainRun(s)).toBe(0);
    s.noticeQueue = [{ id: 'q', title: 'Q', body: 'q', choices: [{ label: '1' }] }];
    expect(plainRun(s)).toBe(0);
  });
});

describe('💌 DM 모두 읽음', () => {
  it('안 읽은 DM이 0이 되고, 답장 기록은 그대로', () => {
    const s = fresh();
    s.dms = [
      { id: '1', day: 1, from: 'a', text: 'x', cat: 'general', read: false },
      { id: '2', day: 1, from: 'b', text: 'y', cat: 'general', read: false, reply: 0 },
    ] as GameState['dms'];
    expect(unreadDms(s)).toBe(2);
    readAllDms(s);
    expect(unreadDms(s)).toBe(0);
    expect(s.dms![1].reply).toBe(0);
  });
});

describe('튜토리얼 순서 바꾸기 (첫 방송 먼저)', () => {
  it('새 게임은 0부터, 예전 순서로 진행 중이던 저장은 같은 안내로 옮긴다', async () => {
    const { initV3 } = await import('./progress');
    const s = fresh();
    expect(s.tut).toBe(0);
    expect(s.flags.filter((f) => f === 'tut_v2').length).toBe(1);
    const old = fresh();
    old.flags = old.flags.filter((f) => f !== 'tut_v2');
    old.tut = 9; // 예전: 첫 방송 안내
    initV3(old);
    expect(old.tut).toBe(1);
    const old2 = fresh();
    old2.flags = old2.flags.filter((f) => f !== 'tut_v2');
    old2.tut = 1; // 예전: 우편 안내
    initV3(old2);
    expect(old2.tut).toBe(2);
    initV3(old2); // 두 번 불러도 그대로
    expect(old2.tut).toBe(2);
  });
});

describe('기능 해금 안내', () => {
  it('튜토리얼 중엔 없고, 끝나면 하나씩 · 본 것은 다시 안 나온다 · 조건이 안 되면 건너뛴다', async () => {
    const { nextGuide, markGuide } = await import('./guides');
    const s = fresh();
    expect(nextGuide(s)).toBeNull();
    s.tut = 99;
    expect(nextGuide(s)?.id).toBe('out');
    markGuide(s, 'out');
    expect(nextGuide(s)?.id).toBe('phone');
    markGuide(s, 'phone');
    expect(nextGuide(s)).toBeNull(); // 1일차: 내 레벨 안내는 2일차부터
    s.day = 3;
    expect(nextGuide(s)?.id).toBe('mylv');
    markGuide(s, 'mylv'); markGuide(s, 'mylv');
    expect(s.flags.filter((f) => f === 'guide_mylv').length).toBe(1);
    expect(nextGuide(s)?.id).toBe('setup');
  });
});

describe('3.56 경제 정리', () => {
  it('P 수입은 ⭐ 로 들어오고, 예전 P 는 ⭐ 로 한 번만 옮긴다', async () => {
    const { grant } = await import('./progress');
    const { migratePoints } = await import('./spend');
    const s = fresh();
    const st0 = s.stars;
    grant(s, { p: 100 });
    expect(s.p).toBe(0);
    expect(s.stars).toBe(st0 + 100);
    const old = fresh(); old.flags = old.flags.filter((f) => f !== 'p_to_stars'); old.p = 500; const st1 = old.stars;
    migratePoints(old); migratePoints(old);
    expect(old.p).toBe(0);
    expect(old.stars).toBe(st1 + 500);
    expect(old.noticeQueue.filter((n) => n.id === 'p_to_stars').length).toBe(1);
  });
  it('📣 광고: 💰 · ⭐ 를 내고 다음 방송 3번 새 팔로워 +, 하루 한 번', async () => {
    const { buyPromo, promoBlock, promoCost, promoFollowMul, consumePromo, SP } = await import('./spend');
    const s = fresh(); s.followers = 10000; s.money = 1e9; s.stars = 1e9;
    const c = promoCost(s);
    expect(c.money).toBe(SP.promo.earlyUpTo * SP.promo.moneyEarly); // 1만 명까지는 싼 값
    s.followers = 20000; expect(promoCost(s).money).toBe(SP.promo.earlyUpTo * SP.promo.moneyEarly + 10000 * SP.promo.moneyPerFollower); s.followers = 10000;
    expect(buyPromo(s)).toBe(true);
    expect(promoFollowMul(s)).toBeCloseTo(1 + SP.promo.follow);
    expect(promoBlock(s)).toMatch(/하루/);
    for (let i = 0; i < SP.promo.streams; i++) consumePromo(s);
    expect(promoFollowMul(s)).toBe(1);
  });
  it('💖 애청자 선물: 하트를 내고 애청 경험치 · 레벨이 오른다', async () => {
    const { giftFan, giftBlock, giftCost } = await import('./spend');
    const s = fresh(); s.hearts = 1e6;
    const id = Object.keys(s.cards)[0] ?? 'gyul';
    if (!s.cards[id]) s.cards[id] = { lv: 1, n: 1 };
    const cost = giftCost(s, id);
    let up = false;
    for (let i = 0; i < 3; i++) up = !!giftFan(s, id)?.up || up;
    expect(up).toBe(true);
    expect(s.fanExp![id].lv).toBeGreaterThan(1);
    expect(s.hearts).toBeLessThan(1e6 - cost);
    s.hearts = 0;
    expect(giftBlock(s, id)).toMatch(/💖/);
  });
  it('🏢 소속사: 보낸 기여 300점마다 개인 보상 우편 (한 번씩)', async () => {
    const { agencySent, AGENCY } = await import('./agency');
    const s = fresh(); s.agency = { id: 'a', name: '별빛', exp: 0 };
    expect(agencySent(s, 250)).toBe(0);
    expect(agencySent(s, 400)).toBe(2);
    expect(s.mail.filter((m) => m.id.startsWith('agency_')).length).toBe(2);
    expect(agencySent(s, 0)).toBe(0);
    expect(s.mail.find((m) => m.id === 'agency_1')?.reward).toEqual(AGENCY.personalReward);
  });
});

describe('🛤️ 개인세 vs 기획사', () => {
  it('3장이 되면 한 번 제안 · 고르면 효과 · 기획사는 계약금 한 번 · 12달 뒤에 바꿀 수 있다', async () => {
    const { pathOffer, pathOf, pathTipMul, pathFollow, pathFixedMul, switchPath, pathSwitchBlock, crewName, PATH } = await import('./path');
    const { resolveNoticeChoice } = await import('./engine');
    const s = fresh();
    pathOffer(s);
    expect(s.noticeQueue.some((n) => n.id === 'path_offer')).toBe(false); // 1장
    s.chapter = 3; s.noticeQueue = [];
    pathOffer(s); pathOffer(s);
    expect(s.noticeQueue.filter((n) => n.id === 'path_offer').length).toBe(1);
    resolveNoticeChoice(s, 1); // 기획사
    expect(pathOf(s)).toBe('agency');
    expect(pathTipMul(s)).toBe(PATH.agency.tip);
    expect(pathFollow(s)).toBe(PATH.agency.follow);
    expect(pathFixedMul(s)).toBe(PATH.agency.fixed);
    expect(crewName(s)).toBe('소속사');
    expect(s.mail.filter((m) => m.id === 'path_bonus').length).toBe(1);
    expect(pathSwitchBlock(s)).toMatch(/달 뒤/);
    expect(switchPath(s, 'indie')).toBe(false);
    s.day += PATH.switchDays;
    expect(switchPath(s, 'indie')).toBe(true);
    expect(pathOf(s)).toBe('indie');
    expect(crewName(s)).toBe('개인세 연합');
    expect(pathTipMul(s)).toBe(PATH.indie.tip);
    s.day += PATH.switchDays;
    switchPath(s, 'agency');
    expect(s.mail.filter((m) => m.id === 'path_bonus').length).toBe(1); // 계약금은 처음 한 번만
  });
});
