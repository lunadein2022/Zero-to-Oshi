// 자동 플레이 봇으로 장 진행 속도와 배드엔딩 빈도를 확인한다.
// 실행: npx esbuild scripts/balance.ts --bundle --platform=node --outfile=/tmp/bal.cjs && node /tmp/bal.cjs
import {
  advanceLive, availableDayActions, doDayAction, doEvening, endDay, finishLive, newGame, resolveCard, resolveNoticeChoice,
  skipStream, startLive, checkBadNow,
} from '../src/game/engine';
import { ITEMS } from '../src/game/data';
import { DEFAULT_META } from '../src/game/store';
import type { GameState, Skill } from '../src/game/types';

function run(seed: number, fav: Skill, careless = false) {
  const meta = structuredClone(DEFAULT_META);
  const s: GameState = newGame({ name: '덤덤', outfit: 'luna', favorite: fav, reason: 'x' });
  s.rng = seed;
  const chDay: Record<number, number> = {};
  let i = 0;
  while (!s.ending && s.day < 400) {
    while (s.noticeQueue.length) resolveNoticeChoice(s, s.noticeQueue[0].choices ? 0 : null);
    if (s.phase === 'day') {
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
      if (s.stamina < 25 && !careless) skipStream(s);
      else {
        startLive(s, s.day === 1 ? 'talk' : fav); if (s.live) s.live.auto = true;
        let g = 0;
        while (s.live && !s.live.finished && g++ < 1000) {
          advanceLive(s, 1);
          if (s.live.pendingCard) resolveCard(s, 0);
        }
        finishLive(s);
        if (checkBadNow(s, meta)) break;
        s.phase = 'evening';
      }
    }
    if (s.phase === 'evening') {
      const buy = Object.keys(ITEMS).find((k) => !s.items.includes(k) && s.p >= ITEMS[k].cost && ITEMS[k].chapter <= s.chapter);
      if (s.stamina < 35 && !careless) doEvening(s, 'rest');
      else if (buy) doEvening(s, 'setup', { item: buy });
      else if (careless) doEvening(s, 'allnight');
      else doEvening(s, ['clip', 'practice', 'sns'][s.day % 3], { skill: fav });
      if (checkBadNow(s, meta)) break;
    }
    const before = s.chapter;
    endDay(s, meta);
    if (s.chapter !== before) chDay[s.chapter] = s.day;
  }
  return { fav, end: s.ending, day: s.day, ch: s.chapter, followers: s.followers, chDay, money: s.money, best: s.bestPeak.value, lv: s.skills };
}

for (const fav of ['talk', 'game', 'song'] as Skill[]) {
  for (let k = 1; k <= 2; k++) {
    const r = run(1000 * k + fav.length, fav);
    console.log(fav, JSON.stringify({ end: r.end, day: r.day, ch: r.ch, f: r.followers, chDay: r.chDay, best: r.best, money: r.money }));
  }
}
console.log('careless', JSON.stringify(run(42, 'talk', true).end), run(42, 'talk', true).day);
