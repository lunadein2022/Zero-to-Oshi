import { GACHA } from '../data/fans';
// 자동 플레이 봇: 하루를 대신 플레이한다. 밸런스 시뮬레이션(scripts/balance.ts)과 관리자 도구가 함께 쓴다.
// 장비·동료 강화, 팬카드 · 꾸미기 뽑기, 방송(미니게임 포함), 데뷔 편 이후 합방 · 업로드까지 한다.
// 실시간 대기로 풀리는 위기는 기다린 것으로 처리한다.
import { PLATFORM_IDS } from '../data/career';
import { COS, type CosDef } from '../data/cosmetics';
import { CREW } from '../data/crew';
import { CARD_DEF } from '../data/fans';
import { cosPull } from './closet';
import { finishCollab, recordRound, rivalsFor, startCollab } from './collab';
import { resolveCrisisIfDue } from './crisis';
import {
  advanceLive, availableDayActions, buyModel, canEvening, canStream, checkCrisisNow, completeFinale, doDayAction, doEvening, eveningAllowed, finishLive,
  regulars, resolveCard, resolveNoticeChoice, startLive, streamCost, weeklyCost,
} from './engine';
import { canCrewUp, claimAll, claimMail, claimQuest, crewUp, memberBonus, pull, rollDice, tapChar } from './progress';
import { LTD_BY_ID, breakGear, buyLtd, canBreak, canBuyLtd, canUpLtd, equipGear, gearPull, gearPullCost, gradeOf, itemPower, ltdPower, ltdUpCost, upLtd } from './gear';
import { seasonLimited } from '../data/gearItems';
import { applyMiniResult } from './realtime';
import type { GameState, Skill } from './types';
import { LESSONS, canStart, lessonMoney, slotFree, startLesson, tickLessons } from './lesson';
import { advanceClock, now } from './clock';
import { tickTime } from './timeflow';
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
    // 장비: P 로 뽑기 (동료 강화 몫은 남기고), 별이 다 차면 용돈(생활비 몇 주치는 남기고) · 뽑기권으로 한계돌파, 시즌 한정은 스타로
    for (let k = 0; k < 20; k++) {
      const cr = CREW.find((c) => canCrewUp(s, c.id));
      if (s.chapter >= 4 && !s.items.includes('model2')) break;
      if (cr) crewUp(s, cr.id); else break;
    }
    if (!(s.chapter >= 4 && !s.items.includes('model2'))) while (s.p >= gearPullCost(10) + 300 && gearPull(s, 10));
    for (const slot of Object.keys(s.gearInv ?? {})) {
      if (canBreak(s, slot, 'money') && s.money - gradeOf(s.gearInv![slot].grade).breakMoney > weeklyCost(s) * 4) breakGear(s, slot, 'money');
      else if (canBreak(s, slot, 'tickets') && s.tickets >= 20) breakGear(s, slot, 'tickets');
    }
    for (const d of seasonLimited(new Date(2026, (s.day / 30) | 0, 1))) if (canBuyLtd(s, d, new Date(2026, (s.day / 30) | 0, 1)) && s.stars - d.price > 3000) buyLtd(s, d.id, new Date(2026, (s.day / 30) | 0, 1));
    for (const id of Object.keys(s.gearLtd ?? {})) { if (canUpLtd(s, id) && s.money - ltdUpCost(s.gearLtd![id].lv).money > weeklyCost(s) * 4) upLtd(s, id); }
    for (const id of Object.keys(s.gearLtd ?? {})) { const slot = LTD_BY_ID[id].slot; equipGear(s, slot, ltdPower(s.gearLtd![id].lv) >= itemPower(s.gearInv?.[slot]) ? id : 'main'); }
    // 레슨 맵: 빈 레슨실이 있으면 가장 싼 레슨부터 (생활비 몇 주치는 남긴다)
    tickLessons(s, now());
    while (slotFree(s)) {
      const n = LESSONS.filter((x) => canStart(s, x) && s.money - lessonMoney(x) > weeklyCost(s) * 4).sort((a, b) => lessonMoney(a) - lessonMoney(b))[0];
      if (!n || !startLesson(s, n.id, now())) break;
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
  if (s.phase === 'studio') goPhase(s, 'day');
  // 방송: ⚡ 에너지가 되는 만큼 (하루 최대 3번). 실제 시간이라 저녁 · 밤 단계는 없다
  for (let k = 0; k < 3 && s.phase === 'day'; k++) {
    if (s.milestones.includes('finale_ready') && !s.finaleDone) { completeFinale(s); goPhase(s, 'day'); opts.onFinale?.(s); }
    if (opts.stop?.(s)) return 'stopped';
    const topic = s.day === 1 && k === 0 ? 'talk' : fav;
    if (!canStream(s, topic) || (!careless && s.stamina - streamCost(s, topic) < 15 && k > 0)) break;
    if (s.finaleDone && s.day % 2 === 0 && k === 0) {
      // NPC 합방: 상대를 돌아가며, 미니게임 점수는 40~95점 무작위
      const rv = rivalsFor(s);
      startCollab(s, rv[st.collabs++ % rv.length].id);
      for (let r = 0; r < 3; r++) recordRound(s, 40 + random() * 55);
      finishCollab(s);
      checkCrisisNow(s);
      continue;
    }
    startLive(s, topic); if (s.live) s.live.auto = true;
    let g = 0;
    const miniK = Math.floor(random() * 4); // 미니게임 C~S 등급
    while (s.live && !s.live.finished && g++ < 1000) {
      advanceLive(s, 1);
      if (s.live.t >= 20 && s.live.miniK === undefined && !careless) applyMiniResult(s, miniK);
      if (s.live.pendingCard) resolveCard(s, 0);
    }
    finishLive(s);
    checkCrisisNow(s);
    goPhase(s, 'day');
  }
  // 활동 하나 (쿨타임 · 에너지가 되면)
  if (s.phase === 'day') {
    const pick = (s.stamina < 35 && !careless) || !eveningAllowed(s, 'clip') ? 'rest'
      : s.finaleDone ? 'upload' : s.day % 4 === 0 ? 'setup' : careless ? 'allnight'
      : ['clip', 'practice', 'sns'][s.day % 3].replace(/^sns$/, eveningAllowed(s, 'sns') ? 'sns' : 'practice');
    if (canEvening(s, pick)) doEvening(s, pick, { skill: fav, platform: PLATFORM_IDS[s.day % 3] });
    else if (canEvening(s, 'rest')) doEvening(s, 'rest');
    checkCrisisNow(s);
  }
  claimAll(s);
  opts.beforeEndDay?.(s);
  // 실제 하루가 지난다: 에너지가 차고, 날짜가 바뀌고, 레슨이 끝난다
  advanceClock(86_400_000);
  tickTime(s);
  return 'ok';
}
