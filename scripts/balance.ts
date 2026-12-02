// 자동 플레이 봇으로 장 진행 속도와 배드엔딩 빈도를 확인한다.
// 실행: pnpm balance
// 봇은 장비·동료 강화, 팬카드 뽑기, 꾸미기 뽑기·장착, 라이브 미니게임까지 한다.
// 위기(엔딩 대신)는 실시간 대기를 기다린 것으로 처리한다.
// 기준을 벗어나면(정상 플레이에 위기, 너무 빠르거나 느린 데뷔 편 완주, 무리한 플레이가 무사함) 종료 코드 1로 끝난다.
import { newGame, regulars } from '../src/game/engine';
import { autoPlayDay, newAutoState } from '../src/game/autoplay';
import { totalSubs } from '../src/game/career';
import { CHAPTERS } from '../src/game/data';
import { LV_GATE } from '../src/game/progress';
import type { GameState, Skill } from '../src/game/types';

const POST_DAYS = 60; // 데뷔 편 이후 커리어 1단계를 이만큼 더 플레이

/** 미니게임 · 합방 점수용 난수도 씨앗으로 고정한다 (안 그러면 실행할 때마다 결과가 조금씩 달라 가끔만 실패한다) */
function seeded(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function run(seed: number, fav: Skill, careless = false) {
  // 새 게임의 설정(성격 등)도 씨앗으로 뽑는다
  const mathRandom = Math.random;
  Math.random = seeded(seed + 7);
  const s: GameState = newGame({ name: '덤덤', outfit: 'luna', favorite: fav, reason: 'x' });
  Math.random = mathRandom;
  s.rng = seed;
  const random = seeded(seed);
  const chDay: Record<number, number> = {};
  const lvAt: Record<number, number> = {};
  let gateWait = 0;
  const st = newAutoState();
  while (s.day < 400) {
    if (careless && s.crisisLog?.length) break; // 무리한 플레이는 첫 위기까지만 본다
    const before = s.chapter;
    const r = autoPlayDay(s, {
      fav, careless, random,
      onFinale: (x) => { chDay[6] = x.day; },
      stop: (x) => !!x.finaleDone && x.day - chDay[6] >= POST_DAYS,
      beforeEndDay: (x) => {
        const ch = CHAPTERS[x.chapter - 1];
        if (ch && ch.check({ followers: x.followers, regulars: regulars(x), milestones: x.milestones, day: x.day }) && x.lv < (LV_GATE[x.chapter] ?? 0)) gateWait++;
      },
    }, st);
    if (r === 'stopped') break;
    if (s.chapter !== before && s.chapter <= 5) { chDay[s.chapter] = s.day; lvAt[s.chapter] = s.lv; }
  }
  return { fav, crises: (s.crisisLog ?? []).map((c) => `${c.id}@D${c.day}`), day: s.day, ch: s.chapter, followers: s.followers, chDay, money: s.money, best: s.bestPeak.value, lv: s.lv, lvAt, gateWait, gear: s.gear, crew: s.crew, cards: Object.keys(s.cards).length, cos: Object.keys(s.wardrobe).length, career: s.finaleDone ? { quests: s.questCh === 6 ? s.quests : 0, subs: totalSubs(s), yt: s.platforms?.yt.subs ?? 0, wins: s.collabWins ?? 0, collabs: st.collabs } : null };
}

const fails: string[] = [];
const DAY_MIN = 25, DAY_MAX = 120; // 정상 플레이 완주(대형 기념 라이브 준비) 기준 일수 (실제 날짜 · 에너지로 하루 방송 2~3번)
const CAREER_MIN = 2; // 데뷔 편 이후 POST_DAYS 일 동안 최소 커리어 퀘스트 수
for (const fav of ['talk', 'game', 'song'] as Skill[]) {
  for (let k = 1; k <= 2; k++) {
    const r = run(1000 * k + fav.length, fav);
    console.log(fav, JSON.stringify({ crises: r.crises, day: r.day, ch: r.ch, f: r.followers, chDay: r.chDay, lvAt: r.lvAt, lv: r.lv, wait: r.gateWait, best: r.best, money: r.money, cos: r.cos, career: r.career }));
    if (k === 1 && fav === 'talk') console.log(JSON.stringify({ gear: r.gear, crew: r.crew, cards: r.cards }));
    if (r.crises.length) fails.push(`${fav}#${k}: 정상 플레이인데 위기 ${r.crises.join(', ')}`);
    else if (!r.chDay[6]) fails.push(`${fav}#${k}: ${r.day}일 안에 완주 못 함`);
    else if (r.chDay[6] < DAY_MIN || r.chDay[6] > DAY_MAX) fails.push(`${fav}#${k}: 완주 ${r.chDay[6]}일 (기준 ${DAY_MIN}~${DAY_MAX}일)`);
    if (r.career && r.career.quests < CAREER_MIN) fails.push(`${fav}#${k}: 데뷔 편 이후 ${POST_DAYS}일 동안 커리어 퀘스트 ${r.career.quests}개 (기준 ${CAREER_MIN}개 이상)`);
  }
}
const careless = run(42, 'talk', true);
console.log('careless', JSON.stringify(careless.crises), careless.day);
if (!careless.crises.length) fails.push('무리한 플레이(밤샘·휴식 없음)인데 위기가 안 옴');
if (fails.length) { console.error('\n밸런스 기준 벗어남:\n- ' + fails.join('\n- ')); process.exitCode = 1; }
else console.log('\n밸런스 기준 통과');
