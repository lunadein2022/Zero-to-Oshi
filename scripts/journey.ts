// 한 캐릭터의 성장 여정을 날마다 기록한다 (진단 보고서 · 시각화용). 실행: pnpm journey > journey.json
// 밸런스 봇(scripts/balance.ts)과 같은 자동 플레이 봇 · 같은 씨앗으로, 하루가 끝날 때마다 상태를 남긴다.
import { newGame } from '../src/game/engine';
import { autoPlayDay, newAutoState } from '../src/game/autoplay';
import { myLevel, unlocksBetween } from '../src/game/level';
import { myRank, clubLv } from '../src/game/stage';
import { totalSubs } from '../src/game/career';
import { CHAPTERS } from '../src/game/data';
import type { GameState, Skill } from '../src/game/types';

const fav = (process.argv[2] as Skill) || 'talk';
const seed = Number(process.argv[3] || 1004);
const s: GameState = newGame({ name: '루나', outfit: 'luna', favorite: fav, reason: 'x' });
s.rng = seed;
const st = newAutoState();
const days: unknown[] = [];
const events: { day: number; kind: string; text: string }[] = [];
let lvPrev = myLevel(s), chPrev = s.chapter, logsPrev = 0, finaleDay = 0;
const seen = new Set<string>();
const first = (key: string, day: number, kind: string, text: string) => { if (!seen.has(key)) { seen.add(key); events.push({ day, kind, text }); } };
while (s.day < 400) {
  const r = autoPlayDay(s, { fav, onFinale: (x) => { finaleDay = x.day; }, stop: (x) => !!x.finaleDone && x.day - finaleDay >= 60 }, st);
  const lv = myLevel(s);
  for (const u of unlocksBetween(lvPrev, lv)) events.push({ day: s.day, kind: 'unlock', text: `Lv.${u.lv} ${u.text}` });
  if (s.chapter !== chPrev) events.push({ day: s.day, kind: 'chapter', text: s.chapter <= 5 ? `${s.chapter}장 · ${CHAPTERS[s.chapter - 1]?.title ?? ''}` : '커리어 1단계 (데뷔 편 완주)' });
  for (const c of s.crisisLog ?? []) first('crisis' + c.id + c.day, c.day, 'crisis', `위기: ${c.id}`);
  if (s.stage?.concertDay !== undefined) first('concert', s.stage.concertDay, 'stage', '첫 콘서트');
  if (s.stage?.fanMeetDay !== undefined) first('fanmeet', s.stage.fanMeetDay, 'stage', '첫 팬미팅');
  if ((s.collabWins ?? 0) > 0) first('collab', s.day, 'stage', '첫 합방 승리');
  const streams = s.logs.length - logsPrev;
  days.push({
    day: s.day, ch: s.chapter, lv, followers: s.followers, money: s.money, stars: s.stars, hearts: s.hearts, tickets: s.tickets,
    streams, skills: { talk: s.skills.talk.lv, game: s.skills.game.lv, song: s.skills.song.lv },
    cards: Object.keys(s.cards).length, squad: (s.squad ?? []).filter(Boolean).length, cos: Object.keys(s.wardrobe ?? {}).length,
    crew: Object.values(s.crew ?? {}).reduce((a, b) => a + b, 0), lessons: s.research?.done.length ?? 0,
    gearBag: s.gearBag?.length ?? 0, equipped: Object.keys(s.gearEquip ?? {}).length,
    rank: lv >= 40 ? myRank(s) : null, club: clubLv(s), subs: s.finaleDone ? totalSubs(s) : 0, mental: s.mental, life: s.life,
  });
  lvPrev = lv; chPrev = s.chapter; logsPrev = s.logs.length;
  if (r === 'stopped') break;
}
console.log(JSON.stringify({ fav, seed, character: 'luna', days, events }));
