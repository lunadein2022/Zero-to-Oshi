// 게임 규칙 테스트: pnpm test
import { describe, expect, it } from 'vitest';
import { COS_BY_ID } from '../data/cosmetics';
import { CHALLENGE, CRISIS, CRISIS_RULES } from '../data/rules';
import { cosPull } from './closet';
import { UPLOADS } from '../data/career';
import { clearCrisis, fastForward, forceCrisis, levelTo, presetSave } from './admin';
import { COLLAB } from '../data/rivals';
import { platforms, uploadVideo } from './career';
import { showLevel } from './level';
import { canCollab, finishCollab, padPvp, quitCollab, recordRound, recordTheirs, rivalsFor, startCollab, startPvp } from './collab';
import { checkCrisis, crisisBlocks, freeRecover, repayWithStars, resolveCrisisIfDue, shortenCost, shortenCrisis } from './crisis';
import {
  advanceLive, availableDayActions, chapterGoal, completeFinale, doDayAction, doEvening, endDay, finishLive, makeSnap, newGame, rewindTo, startLive, rolloverDay,
} from './engine';
import { LV_GATE, bonus, pull, questList, rollDice } from './progress';
import { applyMiniResult } from './realtime';
import { tipRanking } from './recap';
import { fixedTotal } from './month';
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
    ['broke', { unpaidWeeks: 3, money: -10000 }],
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
      s.phase = 'day'; s.dayAction = null; s.cool = {}; s.stamina = 100; // 실제 시간: 쿨타임이 지난 것으로
      doDayAction(s, 'study');
    }
    expect(s.crisis).toBeNull();
    expect(s.life).toBeGreaterThanOrEqual(CRISIS.reallife.restore!.value);
  });
  it('생활비 연체 중엔 꾸미기 뽑기·친구가 막히고, 빚을 갚으면 풀린다', () => {
    const s = game({ unpaidWeeks: 3, money: -40000, hearts: 10_000, stars: 1000 });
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

describe('생활비 (실제 하루 = 한 달)', () => {
  it('달이 바뀌면 고정 지출(기본 + 지난달 방송 수입의 일부)을 한 번 낸다, 페르소나 배율 반영, 며칠 쉬어도 한 달치', () => {
    const s = game({ day: 7, money: 1_000_000 });
    s.profile.persona = 'saver';
    s.monthIncome = 500_000;
    const cost = fixedTotal(s, 500_000);
    expect(cost).toBeGreaterThan(fixedTotal(s, 0));
    rolloverDay(s, 4);
    expect(s.money).toBe(1_000_000 - cost);
    expect(s.monthReport?.skipped).toBe(3);
    expect(s.ledger?.at(-1)?.income).toBe(500_000);
  });
  it('못 내면 미납 달이 쌓이고 3달이면 생활비 연체 위기', () => {
    const s = game({ day: 7, money: 0, mental: 80, stamina: 80, life: 80 });
    endDay(s);
    expect(s.unpaidWeeks).toBe(1);
    endDay(s); endDay(s);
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
  it('미니게임은 방송당 2번까지, 품질은 등급당 +0.05', () => {
    const s = game();
    startLive(s, 'talk');
    const q = s.live!.quality;
    applyMiniResult(s, 3);
    applyMiniResult(s, 3);
    applyMiniResult(s, 3);
    expect(s.live!.quality).toBeCloseTo(Math.min(2.5, q + 0.3));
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

describe('커리어 1단계: 멀티 플랫폼', () => {
  const debuted = () => { const s = veteran(game({ chapter: 5, followers: 30_000 })); completeFinale(s); s.phase = 'evening'; s.eveningAction = null; return s; };
  it('데뷔 편을 마치기 전에는 업로드를 할 수 없다', () => {
    const s = veteran(game({ phase: 'evening' }));
    expect(doEvening(s, 'upload', { platform: 'yt' })).toBe('');
    expect(s.platforms).toBeUndefined();
  });
  it('업로드하면 그 플랫폼 구독자·조회수·수익이 쌓인다', () => {
    const s = debuted();
    const money = s.money;
    const msg = doEvening(s, 'upload', { platform: 'yt' });
    expect(msg).toContain('업로드');
    const yt = s.platforms!.yt;
    expect(yt.uploads).toBe(1);
    expect(yt.views).toBeGreaterThan(0);
    expect(yt.subs).toBe(Math.round(yt.views * UPLOADS.yt.subRate));
    expect(s.money).toBe(money + Math.round(yt.views * UPLOADS.yt.wonPerView));
    expect(s.platforms!.tt.uploads).toBe(0);
  });
  it('구독자 1,000명을 넘으면 달성 보상', () => {
    const s = debuted();
    platforms(s).ig.subs = 990;
    const t = s.tickets;
    uploadVideo(s, 'ig');
    expect(s.platforms!.ig.subs).toBeGreaterThanOrEqual(1000);
    expect(s.tickets).toBe(t + 3);
  });
  it('데뷔 편 뒤에는 퀘스트 바가 커리어 퀘스트로 바뀐다', () => {
    const s = debuted();
    expect(questList(s)[0].text).toBe('첫 영상 업로드');
    expect(questList(s)[0].ok(s, 0)).toBe(false);
    uploadVideo(s, 'tt');
    expect(questList(s)[0].ok(s, 0)).toBe(true);
  });
});

describe('NPC 합방', () => {
  const ready = () => { const s = veteran(game({ chapter: 5, followers: 30_000, stamina: 90, mental: 60 })); completeFinale(s); s.phase = 'studio'; return s; };
  it('데뷔 편 중에는 합방을 시작할 수 없다', () => {
    const s = veteran(game({ phase: 'studio' }));
    expect(startCollab(s, 'momo')).toBe(false);
  });
  it('내 캐릭터는 라이벌 목록에 없다', () => {
    const s = ready();
    expect(rivalsFor(s).map((r) => r.char)).not.toContain(s.outfit);
    expect(startCollab(s, 'luna')).toBe(false); // 내가 루나
  });
  it('3판 중 2판을 이기면 승리, 첫 승 보너스', () => {
    const s = ready();
    expect(startCollab(s, 'undine')).toBe(true);
    expect(s.phase).toBe('collab');
    for (let i = 0; i < 3; i++) recordRound(s, 100);
    const res = finishCollab(s)!;
    expect(res.win).toBe(true);
    expect(res.firstWin).toBe(true);
    expect(res.reward.tickets).toBe(COLLAB.firstWinTickets);
    expect(res.reward.hearts).toBe(COLLAB.reward.hearts);
    expect(s.collabWins).toBe(1);
    expect(s.phase).toBe('day');
    expect(s.logs.at(-1)!.sceneTitle).toContain('합방');
  });
  it('지면 보상은 60%', () => {
    const s = ready();
    startCollab(s, 'duke');
    for (let i = 0; i < 3; i++) recordRound(s, 0);
    const res = finishCollab(s)!;
    expect(res.win).toBe(false);
    expect(res.reward.hearts).toBe(Math.round(COLLAB.reward.hearts! * COLLAB.loseMul));
    expect(res.reward.tickets ?? 0).toBe(0);
    expect(s.collabWins ?? 0).toBe(0);
  });
  it('라운드를 치른 뒤에는 그만둘 수 없다', () => {
    const s = ready();
    startCollab(s, 'mint');
    recordRound(s, 10);
    quitCollab(s);
    expect(s.collab).not.toBeNull();
  });
  const opp = { id: 'x1', name: '상대', char: 'momo', lv: 5, followers: 100 };
  it('실시간 합방: 2판 먼저 이기면 끝, 하지 않은 라운드는 —(-1)', () => {
    const s = ready();
    expect(startPvp(s, { room: 'r', seed: 1, host: true, opp })).toBe(true);
    expect(s.phase).toBe('collab');
    recordRound(s, 80); recordTheirs(s, 50); recordRound(s, 70); recordTheirs(s, 60);
    padPvp(s, 'done');
    const res = finishCollab(s)!;
    expect(res.win).toBe(true);
    expect(res.me).toEqual([80, 70, -1]); expect(res.them).toEqual([50, 60, -1]);
    expect(res.firstWin).toBe(false);
    expect(s.pvpWins).toBe(1);
    expect(s.logs.at(-1)!.sceneTitle).toBe('실시간 합방 · vs 상대 승리 (2:0)');
  });
  it('실시간 합방: 같은 점수는 무승부, 상대가 나가면 남은 판은 내 승리, 내가 나가면 상대 승리', () => {
    const a = ready();
    startPvp(a, { room: 'r', seed: 1, host: true, opp });
    recordRound(a, 60); recordTheirs(a, 60); padPvp(a, 'oppLeft');
    expect(finishCollab(a)!.win).toBe(true);
    const b = ready();
    startPvp(b, { room: 'r', seed: 1, host: false, opp });
    recordRound(b, 90); recordTheirs(b, 10); padPvp(b, 'meLeft');
    expect(finishCollab(b)!.win).toBe(false);
  });
  it('위기로 방송이 막히면 합방도 막힌다', () => {
    const s = ready();
    s.mental = 0;
    checkCrisis(s, T0);
    expect(canCollab(s)).toBe(false);
  });
});

describe('관리자 도구', () => {
  it('자동 진행은 하루씩 실제로 플레이한다', () => {
    const s = game({ tut: 99 });
    const r = fastForward(s, 7);
    expect(r.days).toBe(7);
    expect(s.day).toBe(8);
    expect(s.logs.filter((l) => l.topic).length).toBeGreaterThan(0);
  });
  it('단계별 세이브: 3장 시작까지 자동 진행', () => {
    const s = presetSave(game(), 3);
    expect(s.chapter).toBe(3);
    expect(s.ending).toBeNull();
  });
  it('위기를 만들고 바로 끝낼 수 있다', () => {
    const s = game();
    forceCrisis(s, 'scandal');
    expect(s.crisis?.id).toBe('scandal');
    clearCrisis(s);
    expect(s.crisis).toBeNull();
    forceCrisis(s, 'broke');
    expect(s.crisis?.id).toBe('broke');
    clearCrisis(s);
    expect(s.crisis).toBeNull();
  });
  it('레벨 맞추기', () => {
    const s = game();
    levelTo(s, 150);
    expect(s.lv).toBe(150);
  });
});

describe('방종 결산 기록', () => {
  it('점수 · 평균 텐션 · 품질 · 내 방송 EXP 전후를 기록한다', () => {
    const s = veteran(game());
    const lv0 = s.lv, xp0 = s.xp;
    const e = runLive(s);
    expect(e.score).toBe(s.live!.score);
    expect(e.avgHype).toBeGreaterThanOrEqual(0);
    expect(e.avgHype).toBeLessThanOrEqual(100);
    expect(e.finalQuality).toBeGreaterThan(0);
    // 결산은 화면용 방송인 레벨로 기록한다
    expect(e.self).toMatchObject({ before: showLevel(lv0, xp0).lv, lv: showLevel(s.lv, s.xp).lv, gain: e.xp });
    expect(e.self!.xp).toBeLessThan(e.self!.need);
  });
  it('후원 랭킹은 화면에 뜬 후원만 보낸 사람별로 합치고, 같은 금액은 공동 순위', () => {
    const s = veteran(game());
    const e = runLive(s);
    const L = s.live!;
    const shownTips = L.chats.slice(0, L.shownChats).filter((c) => c.kind === 'tip').reduce((a, c) => a + (c.tip ?? 0), 0);
    expect(e.tipRank!.reduce((a, r) => a + r.won, 0)).toBe(shownTips);
    expect(e.tipRank!.reduce((a, r) => a + r.won, 0)).toBe(e.tipsWon);
    for (let i = 1; i < e.tipRank!.length; i++) {
      const [a, b] = [e.tipRank![i - 1], e.tipRank![i]];
      expect(b.won).toBeLessThanOrEqual(a.won);
      expect(b.rank).toBe(b.won === a.won ? a.rank : i + 1);
    }
  });
  it('참석한 애청자마다 EXP, 팬클럽은 참석자 수 × 5, 다음 방송에 이어진다', () => {
    const s = veteran(game());
    const e1 = runLive(s);
    const n = new Set(s.live!.viewers.map((v) => v.id)).size;
    expect(e1.club!.gain).toBe(n * 5);
    for (const f of e1.fanGrowth!) {
      expect(f.gain).toBeGreaterThanOrEqual(5);
      expect(f.gain).toBeLessThanOrEqual(25);
      expect(s.fanExp![f.id]).toEqual({ lv: f.lv, xp: f.xp });
    }
    const club1 = { ...s.clubExp! };
    s.live = null; s.phase = 'studio'; s.day++;
    const e2 = runLive(s);
    expect(e2.club!.before).toBe(club1.lv);
  });
  it('후원 랭킹: 같은 사람은 합치고, 아직 안 뜬 후원은 빼고, 동점은 공동 순위', () => {
    const tip = (who: string, fanId: string | undefined, amt: number) => ({ t: 1, who, color: '', shape: '', text: '', kind: 'tip' as const, tip: amt, fanId });
    const L = { chats: [tip('귤껍질', 'gyul', 10000), tip('낮은도', 'lowdo', 30000), tip('귤껍질', 'gyul', 20000), tip('막차', 'last', 5000), tip('모서리', 'corner', 99000)], shownChats: 4 } as unknown as Parameters<typeof tipRanking>[0];
    expect(tipRanking(L)).toEqual([
      { id: 'gyul', name: '귤껍질', won: 30000, rank: 1 },
      { id: 'lowdo', name: '낮은도', won: 30000, rank: 1 },
      { id: 'last', name: '막차', won: 5000, rank: 3 },
    ]);
    expect(tipRanking({ chats: [], shownChats: 0 } as unknown as Parameters<typeof tipRanking>[0])).toEqual([]);
  });
  it('같은 방송을 두 번 정산하지 않는다', () => {
    const s = veteran(game());
    runLive(s);
    const club = { ...s.clubExp! }, fans = JSON.stringify(s.fanExp), lv = s.lv, n = s.logs.length;
    finishLive(s);
    expect(s.clubExp).toEqual(club);
    expect(JSON.stringify(s.fanExp)).toBe(fans);
    expect([s.lv, s.logs.length]).toEqual([lv, n]);
  });
  it('이전 버전 세이브는 애청자 · 팬클럽 Lv.1 EXP 0 에서 시작한다', () => {
    const s = veteran(game());
    delete s.fanExp; delete s.clubExp;
    const e = runLive(s);
    expect(e.club!.before).toBe(1);
    for (const f of e.fanGrowth!) expect(f.before).toBe(1);
  });
});

describe('방송 중 미니게임', () => {
  it('방송 한 번에 최대 2번, 등급은 합산', () => {
    const s = veteran(game());
    startLive(s, 'talk');
    applyMiniResult(s, 3); applyMiniResult(s, 1); applyMiniResult(s, 2);
    expect(s.live!.miniPlays).toBe(2);
    expect(s.live!.miniK).toBe(4);
  });
  it('예전 세이브(miniK 만 있음)는 1번 한 것으로 본다', () => {
    const s = veteran(game());
    startLive(s, 'talk');
    s.live!.miniK = 2;
    applyMiniResult(s, 3);
    expect(s.live!.miniPlays).toBe(2);
    expect(s.live!.miniK).toBe(5);
    applyMiniResult(s, 3);
    expect(s.live!.miniK).toBe(5);
  });
});

describe('첫 후원 사건', () => {
  it('고른 뒤 실제 후원 채팅이 떠서 후원 합계 · 랭킹에 들어간다', async () => {
    const { resolveCard } = await import('./engine');
    const s = veteran(game({ monetized: true }));
    startLive(s, 'talk');
    const L = s.live!;
    L.chats = L.chats.filter((c) => c.kind !== 'tip'); // 다른 후원은 빼고 이 사건만 본다
    for (let i = 0; i < 20; i++) advanceLive(s, 1);
    L.fixedCardId = 'c2_donation'; L.pendingCard = 'fixed';
    resolveCard(s, 0);
    for (let i = 0; i < 200 && !L.finished; i++) { advanceLive(s, 1); if (L.pendingCard) L.pendingCard = null; }
    const e = finishLive(s)!;
    expect(e.tipsWon).toBeGreaterThanOrEqual(5000);
    expect(e.tipRank!.some((r) => r.won >= 5000)).toBe(true);
  });
});
