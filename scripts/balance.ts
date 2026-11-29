// 자동 플레이 봇으로 장 진행 속도와 배드엔딩 빈도를 확인한다.
// 실행: pnpm balance
// 봇은 장비·동료 강화, 팬카드 뽑기, 꾸미기 뽑기·장착, 라이브 미니게임까지 한다.
// 위기(엔딩 대신)는 실시간 대기를 기다린 것으로 처리한다.
// 기준을 벗어나면(정상 플레이에 위기, 너무 빠르거나 느린 데뷔 편 완주, 무리한 플레이가 무사함) 종료 코드 1로 끝난다.
import {
  advanceLive, availableDayActions, doDayAction, doEvening, endDay, finishLive, newGame, resolveCard, resolveNoticeChoice,
  skipStream, startLive, checkCrisisNow, eveningAllowed,
} from '../src/game/engine';
import { crisisBlocks, resolveCrisisIfDue } from '../src/game/crisis';
import { CHAPTERS } from '../src/game/data';
import { regulars, buyModel } from '../src/game/engine';
import { canCrewUp, canUpgrade, claimAll, claimMail, claimQuest, crewUp, gearCost, pull, rollDice, tapChar, LV_GATE } from '../src/game/progress';
import { CREW } from '../src/data/crew';
import { GEAR } from '../src/data/gear';
import { cosPull } from '../src/game/closet';
import { applyMiniResult } from '../src/game/realtime';
import { COS, COS_COST, type CosDef } from '../src/data/cosmetics';
import type { GameState, Skill } from '../src/game/types';

import { CARD_DEF as CD } from '../src/data/fans';
import { upgradeGear as upgradeGearX } from '../src/game/progress';
function run(seed: number, fav: Skill, careless = false) {
  const s: GameState = newGame({ name: '덤덤', outfit: 'luna', favorite: fav, reason: 'x' });
  s.rng = seed;
  const chDay: Record<number, number> = {};
  const lvAt: Record<number, number> = {};
  let gateWait = 0;
  let i = 0;
  while (s.day < 400) {
    if (careless && s.crisisLog?.length) break; // 무리한 플레이는 첫 위기까지만 본다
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
      const R = { N: 0, R: 1, SR: 2, SSR: 3 } as Record<string, number>;
      const owned = Object.keys(s.cards).sort((a, b) => (R[CD[b].r] - R[CD[a].r]) || s.cards[b].lv - s.cards[a].lv);
      s.squad = [owned[0] ?? null, owned[1] ?? null, owned[2] ?? null];
      buyModel(s);
      for (let k = 0; k < 20; k++) {
        const cand = GEAR.filter((g) => canUpgrade(s, g.id)).sort((a, b) => gearCost(s, a.id).p - gearCost(s, b.id).p)[0];
        const cr = CREW.find((c) => canCrewUp(s, c.id));
        if (s.chapter >= 4 && !s.items.includes('model2')) break;
        if (cand) upgradeGearX(s, cand.id); else if (cr) crewUp(s, cr.id); else break;
      }
      // 꾸미기: 하트가 넉넉하면 10연차, 칸마다 가장 높은 등급 장착 (룩은 플레이 중인 캐릭터 것만)
      while (s.hearts > 3000 + COS_COST * 9) cosPull(s, 10);
      const RK = { N: 0, R: 1, SR: 2, SSR: 3 } as Record<string, number>;
      const best = (f: (c: CosDef) => boolean) => COS.filter((c) => s.wardrobe[c.id] && f(c)).sort((a, b) => RK[b.r] - RK[a.r])[0];
      s.equip.mic = best((c) => c.slot === 'mic')?.id; s.equip.bg = best((c) => c.slot === 'bg')?.id;
      s.equip['look_' + s.outfit] = best((c) => c.slot === 'look' && c.char === s.outfit)?.id;
      const acts = availableDayActions(s).map((a) => a.id);
      let a = 'walk';
      if (!s.fullTime && s.money < 220000) a = 'work';
      else if (s.mental < 40) a = 'friend';
      else if (s.stamina < 40) a = 'sleep';
      else if (s.life < 40) a = s.fullTime ? 'manage' : 'work';
      else a = i++ % 2 ? (s.fullTime ? 'manage' : 'work') : 'chores';
      if (careless) a = s.fullTime ? 'manage' : 'work';
      doDayAction(s, acts.includes(a) ? a : acts[0]);
    }
    if (s.phase === 'studio') {
      if (s.milestones.includes('finale_ready')) { chDay[6] = s.day; break; }
      if ((s.stamina < 25 && !careless) || crisisBlocks(s, 'stream')) skipStream(s);
      else {
        startLive(s, s.day === 1 ? 'talk' : fav); if (s.live) s.live.auto = true;
        let g = 0;
        const miniK = Math.floor(Math.random() * 4); // 미니게임 C~S 등급
        while (s.live && !s.live.finished && g++ < 1000) {
          advanceLive(s, 1);
          if (s.live.t >= 20 && s.live.miniK === undefined && !careless) applyMiniResult(s, miniK);
          if (s.live.pendingCard) resolveCard(s, 0);
        }
        finishLive(s);
        checkCrisisNow(s);
        s.phase = 'evening';
      }
    }
    if (s.phase === 'evening') {
      if ((s.stamina < 35 && !careless) || !eveningAllowed(s, 'clip')) doEvening(s, 'rest');
      else if (s.day % 4 === 0) doEvening(s, 'setup');
      else if (careless) doEvening(s, 'allnight');
      else doEvening(s, ['clip', 'practice', 'sns'][s.day % 3].replace(/^sns$/, eveningAllowed(s, 'sns') ? 'sns' : 'practice'), { skill: fav });
      checkCrisisNow(s);
    }
    claimAll(s);
    const before = s.chapter;
    const ch = CHAPTERS[s.chapter - 1];
    if (ch && ch.check({ followers: s.followers, regulars: regulars(s), milestones: s.milestones, day: s.day }) && s.lv < (LV_GATE[s.chapter] ?? 0)) gateWait++;
    endDay(s);
    if (s.chapter !== before) { chDay[s.chapter] = s.day; lvAt[s.chapter] = s.lv; }
  }
  return { fav, crises: (s.crisisLog ?? []).map((c) => `${c.id}@D${c.day}`), day: s.day, ch: s.chapter, followers: s.followers, chDay, money: s.money, best: s.bestPeak.value, lv: s.lv, lvAt, gateWait, gear: s.gear, crew: s.crew, cards: Object.keys(s.cards).length, cos: Object.keys(s.wardrobe).length };
}

const fails: string[] = [];
const DAY_MIN = 90, DAY_MAX = 220; // 정상 플레이 완주(대형 기념 라이브 준비) 기준 일수
for (const fav of ['talk', 'game', 'song'] as Skill[]) {
  for (let k = 1; k <= 2; k++) {
    const r = run(1000 * k + fav.length, fav);
    console.log(fav, JSON.stringify({ crises: r.crises, day: r.day, ch: r.ch, f: r.followers, chDay: r.chDay, lvAt: r.lvAt, lv: r.lv, wait: r.gateWait, best: r.best, money: r.money, cos: r.cos }));
    if (k === 1 && fav === 'talk') console.log(JSON.stringify({ gear: r.gear, crew: r.crew, cards: r.cards }));
    if (r.crises.length) fails.push(`${fav}#${k}: 정상 플레이인데 위기 ${r.crises.join(', ')}`);
    else if (!r.chDay[6]) fails.push(`${fav}#${k}: ${r.day}일 안에 완주 못 함`);
    else if (r.chDay[6] < DAY_MIN || r.chDay[6] > DAY_MAX) fails.push(`${fav}#${k}: 완주 ${r.chDay[6]}일 (기준 ${DAY_MIN}~${DAY_MAX}일)`);
  }
}
const careless = run(42, 'talk', true);
console.log('careless', JSON.stringify(careless.crises), careless.day);
if (!careless.crises.length) fails.push('무리한 플레이(밤샘·휴식 없음)인데 위기가 안 옴');
if (fails.length) { console.error('\n밸런스 기준 벗어남:\n- ' + fails.join('\n- ')); process.exitCode = 1; }
else console.log('\n밸런스 기준 통과');
