// NPC 합방: 라이벌과 미니게임 3라운드 (수치는 src/data/rivals.ts)
import { CHAR_BY_ID } from '../data/characters';
import { COLLAB, RIVALS, RIVAL_BY_ID, type RivalDef } from '../data/rivals';
import { crisisBlocks } from './crisis';
import { careerStage } from './career';
import { addXp, grant, stampStream, track } from './progress';
import { bumpMission } from './realtime';
import { rand } from './store';
import type { GameState, Reward } from './types';
import { goPhase } from './fsm';
import { emit } from '../core/bus';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** 합방할 수 있는 라이벌 (내 캐릭터 제외) */
export function rivalsFor(s: GameState): RivalDef[] {
  return RIVALS.filter((r) => r.char !== s.outfit);
}
export function canCollab(s: GameState) {
  return careerStage(s) >= 1 && s.phase === 'studio' && !crisisBlocks(s, 'stream') && !s.forcedRest;
}

/** 합방 시작: 라이벌 점수 3라운드를 미리 정해 둔다. 화면에는 내 라운드가 끝난 뒤에만 공개한다 */
export function startCollab(s: GameState, rivalId: string) {
  const r = RIVAL_BY_ID[rivalId];
  if (!r || !canCollab(s) || r.char === s.outfit) return false;
  const them = COLLAB.rounds.map((t) => Math.round(clamp(r.rating + (t === r.best ? COLLAB.bestBonus : 0) + (rand(s) - 0.5) * COLLAB.swing)));
  s.collab = { rival: rivalId, them, me: [] };
  goPhase(s, 'collab');
  emit('collab:start', { rival: rivalId });
  return true;
}

/** 라운드 시작 표시. 결과 없이 앱을 끄면 다음에 열 때 그 라운드는 기권(0점) */
export function beginRound(s: GameState) {
  if (s.collab) s.collab.playing = true;
}
/** 라운드 결과 기록 (미니게임 점수 0~100, 기권은 0) */
export function recordRound(s: GameState, score: number) {
  const c = s.collab;
  if (!c || c.me.length >= COLLAB.rounds.length) return;
  c.me.push(Math.round(clamp(score)));
  c.playing = false;
}

export interface CollabResult { rival: string; win: boolean; me: number[]; them: number[]; reward: Reward; followers: number; firstWin: boolean }
/** 3라운드가 끝나면 정산하고 저녁으로 */
export function finishCollab(s: GameState): CollabResult | null {
  const c = s.collab;
  if (!c || c.me.length < COLLAB.rounds.length) return null;
  const r = RIVAL_BY_ID[c.rival];
  const name = CHAR_BY_ID[r.char]?.name ?? r.id;
  const myRounds = c.me.filter((v, i) => v > c.them[i]).length;
  const win = myRounds * 2 > COLLAB.rounds.length;
  const mul = win ? 1 : COLLAB.loseMul;
  const reward: Reward = {};
  for (const k of Object.keys(COLLAB.reward) as (keyof Reward)[]) reward[k] = Math.round((COLLAB.reward[k] ?? 0) * mul);
  s.rivalWins ??= {};
  const firstWin = win && !s.rivalWins[c.rival];
  if (firstWin) reward.tickets = (reward.tickets ?? 0) + COLLAB.firstWinTickets;
  grant(s, reward);
  const followers = Math.round((COLLAB.followBase + s.followers * COLLAB.followPct) * mul);
  s.followers += followers;
  addXp(s, Math.round(COLLAB.xp * mul));
  s.stamina = clamp(s.stamina - COLLAB.stamina);
  s.mental = clamp(s.mental + (win ? COLLAB.mentalWin : COLLAB.mentalLose));
  if (win) { s.collabWins = (s.collabWins ?? 0) + 1; s.rivalWins[c.rival] = (s.rivalWins[c.rival] ?? 0) + 1; }
  // 오늘 방송으로 기록 (출석 도장 · 미션)
  const avg = c.me.reduce((a, b) => a + b, 0) / c.me.length;
  const grade = avg >= 90 ? 'S' : avg >= 70 ? 'A' : avg >= 45 ? 'B' : 'C';
  const stamp = stampStream(s);
  s.logs.push({
    day: s.day, chapter: s.chapter, topic: 'talk', peak: 0, unique: 0, revisit: 0, newFollowers: followers,
    scene: win ? `${name}: "${r.lose}"` : `${name}: "${r.win}"`,
    sceneTitle: `합방 · vs ${name} ${win ? '승리' : '패배'} (${myRounds}:${COLLAB.rounds.length - myRounds})`, expr: win ? 'happy' : 'sad', outfit: s.outfit, tags: [...s.tags],
    p: reward.p ?? 0, won: 0, grade, hearts: reward.hearts, streak: stamp ? s.streak : undefined,
  });
  bumpMission(s, 'stream', 1);
  track(s, 'follow', followers);
  if (grade === 'S' || grade === 'A') bumpMission(s, 'grade', 1);
  s.collab = null;
  goPhase(s, 'evening');
  emit('collab:finish', { rival: c.rival, win });
  return { rival: c.rival, win, me: c.me, them: c.them, reward, followers, firstWin };
}

/** 첫 라운드 전에만 그만둘 수 있다 (라운드를 치른 뒤 그만두고 다시 뽑는 것을 막는다) */
export function quitCollab(s: GameState) {
  if (!s.collab || s.collab.me.length > 0) return;
  s.collab = null;
  goPhase(s, 'studio');
}
