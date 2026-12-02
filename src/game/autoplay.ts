// 자동 플레이 봇: 하루를 대신 플레이한다. 밸런스 시뮬레이션(scripts/balance.ts)과 관리자 도구가 함께 쓴다.
// 장비·동료 강화, 뽑기(응원단 · 신의상 · 동료), 방송(미니게임 포함), 데뷔 편 이후 합방 · 업로드까지 한다.
// 실시간 대기로 풀리는 위기는 기다린 것으로 처리한다.
import { PLATFORM_IDS } from '../data/career';
import { COS, type CosDef } from '../data/cosmetics';
import { CREW } from '../data/crew';
import { pullBanner } from './gacha';
import { autoEquipAll } from './loadout';
import { ovNext, ovStars, ovTick, ovUpBlock, ovUpStart } from './mylevel';
import { buyPromo, giftBlock, giftCost, giftFan, promoBlock, promoCost } from './spend';
import { dueNow, evCost, evDef, resolve } from './life2';
import { PLACES, placeNext, placeUp, placeUpBlock, placesTick, tidy } from './places';
import { grow, growables } from './grow';
import { canCollab, finishCollab, npcCollabOpen, recordRound, rivalsFor, startCollab } from './collab';
import { resolveCrisisIfDue } from './crisis';
import {
  advanceLive, availableDayActions, buyModel, canEvening, canStream, checkCrisisNow, completeFinale, doDayAction, doEvening, eveningAllowed, finishLive,
  regulars, resolveCard, resolveNoticeChoice, startLive, streamCost, weeklyCost,
} from './engine';
import { canCrewUp, claimAll, claimMail, claimQuest, crewUp, memberBonus, pull, rollDice, tapChar } from './progress';
import { equipPiece, feedPiece, inheritBlock, inheritCost, inheritPiece, levelWithExp, lineFull, pieceDone, pieceScore, pieceStar, tapCost, tapLine, wsNext, wsTick, wsUpBlock, wsUpStart } from './gear';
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
    buyModel(s);
    // 동료 강화
    for (let k = 0; k < 20; k++) {
      const cr = CREW.find((c) => canCrewUp(s, c.id));
      if (s.chapter >= 4 && !s.items.includes('model2')) break;
      if (cr) crewUp(s, cr.id); else break;
    }
    // 현생 이벤트: 기념일은 여유가 있으면 '적당히', 아니면 '마음만'. 병원 · 고장은 낼 수 있으면 한 번에, 아니면 할부
    for (const p of dueNow(s)) {
      const d = evDef(p);
      if (d.kind === 'anniv') resolve(s, p.key, s.money > weeklyCost(s) * 6 ? 'mid' : 'small') ?? resolve(s, p.key, 'small', true);
      else resolve(s, p.key, s.money - evCost(s, d) > weeklyCost(s) * 4 ? 'pay' : 'install');
    }
    // 🏙️ 동네: 내 방 청소(바닥 쓰레기를 다 치운다), 장소 공사 · 레벨업 (생활비 몇 주치는 남긴다)
    if (!careless) while (tidy(s));
    placesTick(s, now());
    if (!careless) for (const p of PLACES) if (!placeUpBlock(s, p.id) && s.money - (placeNext(s, p.id)?.money ?? 0) > weeklyCost(s) * 6) placeUp(s, p.id, now());
    // 👑 내 레벨: 조건이 되면 생활비 몇 주치를 남기고 레벨업
    ovTick(s, now());
    if (!careless && !ovUpBlock(s) && s.money - (ovNext(s)?.money ?? 0) > weeklyCost(s) * 2) ovUpStart(s, now());
    // 🔧 공방: 생활비 몇 주치를 남기고 레벨업 (시간은 봇 시계로 흐른다)
    wsTick(s, now());
    if (!careless && !wsUpBlock(s) && s.money - (wsNext(s)?.money ?? 0) > weeklyCost(s) * 6) wsUpStart(s, now());
    // 3.56 경제: 남는 💰 · ⭐ 로 광고, 남는 💖 로 응원단 팬 선물 (내 레벨업 몫은 남겨 둔다)
    if (!careless && !promoBlock(s) && s.money - promoCost(s).money > Math.max(weeklyCost(s) * 20, (ovNext(s)?.money ?? 0) * 3) && s.stars - promoCost(s).stars > ovStars(s) * 1.5) buyPromo(s);
    if (!careless) for (const id of s.squad) { if (!id) continue; let k = 0; while (k++ < 5 && !giftBlock(s, id) && s.hearts - giftCost(s, id) > (ovNext(s)?.hearts ?? 0) * 1.5 + 20000) giftFan(s, id); }
    // 장비 업글(돌깎기): 쿠폰 · 용돈이 있으면 장착 장비부터 끝까지 깎는다 (확률이 높으면 좋은 줄, 낮으면 나쁜 줄)
    const equipped = () => new Set(Object.values(s.gearEquip ?? {}));
    if (!careless) for (const p of [...(s.gearBag ?? [])].sort((a, b) => Number(equipped().has(b.id)) - Number(equipped().has(a.id)))) {
      for (let k = 0; k < 40 && !pieceDone(p); k++) {
        if (s.money - tapCost(s, p).money < weeklyCost(s) * 4) break;
        const open = [0, 1, 2].filter((i) => !lineFull(p, i));
        const line = p.chance >= 55 ? (open.find((i) => i < 2) ?? 2) : open.includes(2) ? 2 : open[0];
        if (!tapLine(s, p.id, line)) break;
      }
    }
    // 칸마다 점수 높은 것을 장착. 세대가 오른 새 장비로 바꿀 때 계승할 수 있으면 계승
    for (const slot of new Set(Object.keys(s.gearEquip ?? {}).concat((s.gearBag ?? []).map((p) => p.slot)))) {
      const best = (s.gearBag ?? []).filter((p) => p.slot === slot).sort((a, b) => pieceScore(s, b) - pieceScore(s, a))[0];
      const cur = s.gearEquip?.[slot];
      if (!best || best.id === cur) continue;
      if (cur && !inheritBlock(s, cur, best.id) && s.money - inheritCost(best).money > weeklyCost(s) * 4) inheritPiece(s, cur, best.id, 0);
      equipPiece(s, best.id);
    }
    // 남는 장비는 같은 칸 장착 장비의 재료로 (칸마다 예비 2개는 남긴다)
    if (!careless) for (const slot of Object.keys(s.gearEquip ?? {})) {
      const target = s.gearEquip![slot];
      const spare = (s.gearBag ?? []).filter((p) => p.slot === slot && !equipped().has(p.id)).sort((a, b) => pieceScore(s, b) - pieceScore(s, a)).slice(2).map((p) => p.id);
      if (spare.length) feedPiece(s, target, spare);
      const tp = (s.gearBag ?? []).find((p) => p.id === target);
      if (tp) levelWithExp(s, tp);
    }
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
    // 뽑기: 스타가 넉넉하면 신의상 10연차, 하트가 넉넉하면 동료 10연차 → 강화권으로 동료 강화. 칸마다 가장 높은 등급 장착
    while ((s.tickets >= 10 || (s.gems ?? 0) >= 2700) && pullBanner(s, 'cbt', 10));
    // 성장: 하트가 넉넉하면 동료 · 응원단 카드부터 레벨 → 별 → 등급
    for (const dom of ['crew', 'card', 'look'] as const) for (const it of growables(s, dom)) {
      const lv = () => grow(s, dom, it.id, 'dup') || (s.hearts > 2500 && grow(s, dom, it.id, 'lv'));
      while (lv());
      while (grow(s, dom, it.id, 'star') || grow(s, dom, it.id, 'grade')) while (lv());
    }
    // 장착 장비: 💠 가 남으면 별 완성 · 승급
    if (!careless) for (const id of Object.values(s.gearEquip ?? {})) while (pieceStar(s, id, 'star') || pieceStar(s, id, 'grade'));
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
    // 📺 방송 세팅: 열린 세팅을 모두 자동으로 (응원단 · 동료 · 방송 장비 · 의상, 중복 금지)
    autoEquipAll(s);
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
    if (npcCollabOpen(s) && s.day % (s.finaleDone ? 2 : 3) === 0 && k === 0 && canCollab(s)) {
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
