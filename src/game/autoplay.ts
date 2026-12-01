import { GACHA } from '../data/fans';
// 자동 플레이 봇: 하루를 대신 플레이한다. 밸런스 시뮬레이션(scripts/balance.ts)과 관리자 도구가 함께 쓴다.
// 장비·동료 강화, 팬카드 · 꾸미기 뽑기, 방송(미니게임 포함), 데뷔 편 이후 합방 · 업로드까지 한다.
// 실시간 대기로 풀리는 위기는 기다린 것으로 처리한다.
import { PLATFORM_IDS } from '../data/career';
import { COS, type CosDef } from '../data/cosmetics';
import { CREW } from '../data/crew';
import { CARD_DEF } from '../data/fans';
import { GEAR } from '../data/gear';
import { cosPull } from './closet';
import { finishCollab, recordRound, rivalsFor, startCollab } from './collab';
import { crisisBlocks, resolveCrisisIfDue } from './crisis';
import {
  advanceLive, availableDayActions, buyModel, checkCrisisNow, completeFinale, doDayAction, doEvening, endDay, eveningAllowed, finishLive,
  regulars, resolveCard, resolveNoticeChoice, skipStream, startLive, weeklyCost,
} from './engine';
import { canCrewUp, canUpgrade, claimAll, claimMail, claimQuest, crewUp, gearCost, memberBonus, pull, rollDice, tapChar, upgradeGear } from './progress';
import { applyMiniResult } from './realtime';
import type { GameState, Skill } from './types';
import { canLesson, lessonCost } from './lesson';
import { canConcert, canFanMeet, canMakeGoods, doFanMeet, fanMeetCost, finishConcert, makeGoods, startConcert, venueOpen } from './stage';
import { GOODS, VENUES } from '../data/stage';
import { goPhase } from './fsm';

export interface AutoOpts {
  fav?: Skill; // 방송 주제 (기본: 세이브의 주력 분야)
  careless?: boolean; // 무리한 플레이 (휴식 없음, 밤샘)
  random?: () => number; // 미니게임 · 합방 점수용 난수 (기본 Math.random)
  onFinale?: (s: GameState) => void; // 대형 기념 라이브를 마친 순간
  stop?: (s: GameState) => boolean; // 방송 준비 단계에서 true 면 그날을 끝내지 않고 멈춘다
  beforeEndDay?: (s: GameState) => void; // 잠자기 직전
}
/** 하루와 하루 사이에 이어지는 봇 상태 */
export interface AutoState { i: number; collabs: number }
export const newAutoState = (): AutoState => ({ i: 0, collabs: 0 });

const RANK = { N: 0, R: 1, SR: 2, SSR: 3 } as Record<string, number>;

/** 하루를 자동으로 플레이한다. 'stopped' 면 opts.stop 때문에 그날 도중에 멈춘 것 */
export function autoPlayDay(s: GameState, opts: AutoOpts = {}, st: AutoState = newAutoState()): 'ok' | 'stopped' {
  const fav = opts.fav ?? s.favorite;
  const careless = !!opts.careless;
  const random = opts.random ?? Math.random;
  if (s.crisis?.until !== undefined) resolveCrisisIfDue(s, s.crisis.until); // 대기형 위기: 기다린 것으로 처리
  while (s.noticeQueue.length) resolveNoticeChoice(s, s.noticeQueue[0].choices ? 0 : null);
  claimMail(s);
  if (s.phase === 'day') {
    rollDice(s);
    for (let k = 0; k < (careless ? 0 : 40); k++) tapChar(s);
    claimAll(s);
    while (claimQuest(s, regulars(s)));
    while (s.tickets >= 10) pull(s, 10);
    while (s.tickets >= 1) pull(s, 1);
    // 응원단: 보유 카드 중 높은 등급
    const owned = Object.keys(s.cards).sort((a, b) => (RANK[CARD_DEF[b].r] - RANK[CARD_DEF[a].r]) || s.cards[b].lv - s.cards[a].lv);
    s.squad = [owned[0] ?? null, owned[1] ?? null, owned[2] ?? null];
    buyModel(s);
    for (let k = 0; k < 20; k++) {
      const buffer = weeklyCost(s) * 4; // 한계돌파 용돈은 생활비 몇 주치를 남기고
      const cand = GEAR.filter((g) => canUpgrade(s, g.id) && s.money - gearCost(s, g.id).money > buffer).sort((a, b) => gearCost(s, a.id).p - gearCost(s, b.id).p)[0];
      const cr = CREW.find((c) => canCrewUp(s, c.id));
      if (s.chapter >= 4 && !s.items.includes('model2')) break;
      if (cand) upgradeGear(s, cand.id); else if (cr) crewUp(s, cr.id); else break;
    }
    // 무대: 팬미팅 · 굿즈 · 콘서트 (생활비 몇 주치는 남긴다)
    if (!careless) {
      const buffer = weeklyCost(s) * 4;
      if (canFanMeet(s) && s.money - fanMeetCost(s) > buffer) doFanMeet(s);
      for (const gd of [...GOODS].reverse()) if (canMakeGoods(s, gd) && s.money - gd.money > buffer) makeGoods(s, gd.id);
      const venue = [...VENUES].reverse().find((v) => venueOpen(s, v));
      if (venue && canConcert(s)) {
        const team = Object.keys(s.cards).sort((a, b) => memberBonus(s, b) - memberBonus(s, a)).slice(0, venue.team);
        if (startConcert(s, venue.id, team)) finishConcert(s, 60 + random() * 40);
      }
    }
    // 꾸미기: 하트가 넉넉하면 10연차, 칸마다 가장 높은 등급 장착 (룩은 플레이 중인 캐릭터 것만)
    while (s.hearts > 3000 + GACHA.cosCost * 9) cosPull(s, 10);
    const best = (f: (c: CosDef) => boolean) => COS.filter((c) => s.wardrobe?.[c.id] && f(c)).sort((a, b) => RANK[b.r] - RANK[a.r])[0];
    s.equip ??= {};
    s.equip.mic = best((c) => c.slot === 'mic')?.id; s.equip.bg = best((c) => c.slot === 'bg')?.id;
    const bestWear = (slot: CosDef['slot']) => best(c => c.slot === slot && c.char === s.outfit);
    const look = bestWear('look');
    const body = bestWear('body');
    const hair = bestWear('hair');
    const useSet = !!look && look.val >= (body?.val ?? 0) + (hair?.val ?? 0);
    s.equip['look_' + s.outfit] = useSet ? look?.id : undefined;
    s.equip['body_' + s.outfit] = useSet ? undefined : body?.id;
    s.equip['hair_' + s.outfit] = useSet ? undefined : hair?.id;
    s.equip['pin_' + s.outfit] = bestWear('pin')?.id;
    const acts = availableDayActions(s).map((a) => a.id);
    let a = 'walk';
    if (!s.fullTime && s.money < 220000) a = 'work';
    else if (s.mental < 40) a = 'friend';
    else if (s.stamina < 40) a = 'sleep';
    else if (s.life < 40) a = s.fullTime ? 'manage' : 'work';
    else a = st.i++ % 2 ? (s.fullTime ? 'manage' : 'work') : 'chores';
    if (careless) a = s.fullTime ? 'manage' : 'work';
    doDayAction(s, acts.includes(a) ? a : acts[0]);
  }
  if (s.phase === 'studio') {
    if (s.milestones.includes('finale_ready') && !s.finaleDone) { completeFinale(s); goPhase(s, 'studio'); opts.onFinale?.(s); }
    if (opts.stop?.(s)) return 'stopped';
    if ((s.stamina < 25 && !careless) || crisisBlocks(s, 'stream')) skipStream(s);
    else if (s.finaleDone && s.day % 2 === 0) {
      // NPC 합방: 상대를 돌아가며, 미니게임 점수는 40~95점 무작위
      const rv = rivalsFor(s);
      startCollab(s, rv[st.collabs++ % rv.length].id);
      for (let k = 0; k < 3; k++) recordRound(s, 40 + random() * 55);
      finishCollab(s);
      checkCrisisNow(s);
    } else {
      startLive(s, s.day === 1 ? 'talk' : fav); if (s.live) s.live.auto = true;
      let g = 0;
      const miniK = Math.floor(random() * 4); // 미니게임 C~S 등급
      while (s.live && !s.live.finished && g++ < 1000) {
        advanceLive(s, 1);
        if (s.live.t >= 20 && s.live.miniK === undefined && !careless) applyMiniResult(s, miniK);
        if (s.live.pendingCard) resolveCard(s, 0);
      }
      finishLive(s);
      checkCrisisNow(s);
      goPhase(s, 'evening');
    }
  }
  if (s.phase === 'evening') {
    // 레슨: 생활비 몇 주치를 남기고도 낼 수 있으면, 이틀에 한 번 (가장 싼 분야부터)
    const lk = (['talk', 'game', 'song'] as Skill[]).filter((k) => canLesson(s, k) && s.money - (lessonCost(s, k) ?? 0) > weeklyCost(s) * 4).sort((a, b) => (lessonCost(s, a) ?? 0) - (lessonCost(s, b) ?? 0))[0];
    if ((s.stamina < 35 && !careless) || !eveningAllowed(s, 'clip')) doEvening(s, 'rest');
    else if (lk && !careless && s.day % 2 === 0) doEvening(s, 'lesson', { skill: lk });
    else if (s.finaleDone) doEvening(s, 'upload', { platform: PLATFORM_IDS[s.day % 3] });
    else if (s.day % 4 === 0) doEvening(s, 'setup');
    else if (careless) doEvening(s, 'allnight');
    else doEvening(s, ['clip', 'practice', 'sns'][s.day % 3].replace(/^sns$/, eveningAllowed(s, 'sns') ? 'sns' : 'practice'), { skill: fav });
    checkCrisisNow(s);
  }
  claimAll(s);
  opts.beforeEndDay?.(s);
  endDay(s);
  return 'ok';
}
