// NPC 합방: 라이벌과 미니게임 3라운드 (수치는 src/data/rivals.ts)
import { CHAR_BY_ID } from '../data/characters';
import { COLLAB, RIVALS, RIVAL_BY_ID, type RivalDef } from '../data/rivals';
import { crisisBlocks } from './crisis';
import { careerStage } from './career';
import { myLevel } from './level';
import { BALANCE } from '../data/balance';
import { addXp, grant, stampStream, track } from './progress';
import { bumpMission } from './realtime';
import { rand } from './store';
import { contentDrop, type GearGain } from './gear';
import { basePower, ensureLoadouts, powerBonus, rivalPower } from './loadout';
import { addAgencyPoints, powCap } from './agency';
import type { GameState, PvpMatch, Reward } from './types';
import { goPhase } from './fsm';
import { emit } from '../core/bus';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const MAX = 100 + COLLAB.powerCap; // 라운드 점수 상한 (능력치 추가 점수 포함)

/** NPC 합방이 열렸나: 방송인 Lv.15 부터 (실시간 합방은 데뷔 편 완주 뒤) */
export const npcCollabOpen = (s: GameState) => careerStage(s) >= 1 || myLevel(s) >= BALANCE.myLevel.npcCollabLv;
/** 합방할 수 있는 라이벌 (내 캐릭터 제외) */
export function rivalsFor(s: GameState): RivalDef[] {
  return RIVALS.filter((r) => r.char !== s.outfit);
}
export function canCollab(s: GameState) {
  return npcCollabOpen(s) && (s.phase === 'day' || s.phase === 'studio') && !crisisBlocks(s, 'stream') && !s.forcedRest && s.stamina >= COLLAB.stamina; // 실제 시간: 홈에서 바로, ⚡ 필요
}

/** 합방 시작: 라이벌 점수 3라운드를 미리 정해 둔다. 화면에는 내 라운드가 끝난 뒤에만 공개한다 */
export function startCollab(s: GameState, rivalId: string) {
  const r = RIVAL_BY_ID[rivalId];
  if (!r || !canCollab(s) || r.char === s.outfit) return false;
  ensureLoadouts(s);
  const myPow = basePower(s, 'collab'), oppPow = rivalPower(myPow, r.rating);
  const [bm, bt] = powerBonus(myPow, oppPow);
  const them = COLLAB.rounds.map((t) => Math.round(clamp(r.rating + (t === r.best ? COLLAB.bestBonus : 0) + (rand(s) - 0.5) * COLLAB.swing) + bt));
  s.collab = { rival: rivalId, them, me: [], bonus: { me: bm, them: bt, myPow, oppPow } };
  goPhase(s, 'collab');
  emit('collab:start', { rival: rivalId });
  return true;
}

/** 실시간 합방 시작 (대기실에서 상대가 정해진 뒤). 상대 점수는 라운드마다 통로로 받는다 */
export function startPvp(s: GameState, m: PvpMatch) {
  if (!canCollab(s)) return false;
  ensureLoadouts(s);
  const myPow = basePower(s, 'collab'), oppPow = Math.min(m.opp.pow ?? myPow, powCap(m.opp.lv)); // 말이 안 되게 큰 능력치는 레벨 상한으로 자른다
  const [bm, bt] = powerBonus(myPow, oppPow);
  s.collab = { rival: 'pvp', them: [], me: [], pvp: m, bonus: { me: bm, them: bt, myPow, oppPow } };
  goPhase(s, 'collab');
  emit('collab:start', { rival: 'pvp' });
  return true;
}
/** 실시간 합방: 상대 라운드 점수 */
export function recordTheirs(s: GameState, score: number) {
  const c = s.collab;
  if (!c?.pvp || c.them.length >= COLLAB.rounds.length) return;
  c.them.push(Math.round(clamp(score, -1, MAX)));
}
/**
 * 실시간 합방에서 하지 않은 라운드 채우기 (-1 = 안 함, 화면엔 '—').
 * - 'done': 2판을 먼저 이겨 끝남 → 남은 라운드는 둘 다 -1 (어느 쪽 승리도 아님)
 * - 'oppLeft': 상대가 나감 → 남은 라운드는 내 승리 (상대 -1, 나는 0)
 * - 'meLeft': 내가 나감(앱을 껐다 켬 등) → 남은 라운드는 상대 승리 (나 -1, 상대 0)
 */
export function padPvp(s: GameState, how: 'done' | 'oppLeft' | 'meLeft') {
  const c = s.collab;
  if (!c?.pvp) return;
  while (c.me.length < COLLAB.rounds.length) c.me.push(how === 'oppLeft' ? 0 : -1);
  while (c.them.length < COLLAB.rounds.length) c.them.push(how === 'meLeft' ? 0 : -1);
}

/** 라운드 시작 표시. 결과 없이 앱을 끄면 다음에 열 때 그 라운드는 기권(0점) */
export function beginRound(s: GameState) {
  if (s.collab) s.collab.playing = true;
}
/** 기본 능력치 추가 점수를 더한 내 라운드 점수 (기권 0점에는 안 더한다) */
export const withBonus = (s: GameState, score: number) => Math.round(clamp(score) > 0 ? clamp(score) + (s.collab?.bonus?.me ?? 0) : 0);
/** 라운드 결과 기록 (미니게임 점수 0~100 + 능력치 추가 점수, 기권은 0) */
export function recordRound(s: GameState, score: number) {
  const c = s.collab;
  if (!c || c.me.length >= COLLAB.rounds.length) return;
  c.me.push(withBonus(s, score));
  c.playing = false;
}

export interface CollabResult { rival: string; win: boolean; me: number[]; them: number[]; reward: Reward; followers: number; firstWin: boolean; opp?: PvpMatch['opp']; gear?: GearGain | null }
/** 3라운드가 끝나면 정산하고 저녁으로 */
export function finishCollab(s: GameState): CollabResult | null {
  const c = s.collab;
  if (!c || c.me.length < COLLAB.rounds.length || c.them.length < COLLAB.rounds.length) return null;
  const r = RIVAL_BY_ID[c.rival]; // 실시간 합방이면 없음
  const name = c.pvp ? c.pvp.opp.name : CHAR_BY_ID[r.char]?.name ?? r.id;
  const myRounds = c.me.filter((v, i) => v > c.them[i]).length;
  // NPC: 같은 점수는 라이벌 승리 · 실시간: 같은 점수는 무승부 (두 기기에서 같은 결과)
  const theirRounds = c.pvp ? c.them.filter((v, i) => v > c.me[i]).length : COLLAB.rounds.length - myRounds;
  const win = c.pvp ? myRounds > theirRounds : myRounds * 2 > COLLAB.rounds.length;
  const mul = win ? 1 : COLLAB.loseMul;
  const reward: Reward = {};
  for (const k of Object.keys(COLLAB.reward) as (keyof Reward)[]) reward[k] = Math.round((COLLAB.reward[k] ?? 0) * mul);
  s.rivalWins ??= {};
  const firstWin = win && !c.pvp && !s.rivalWins[c.rival];
  if (firstWin) reward.tickets = (reward.tickets ?? 0) + COLLAB.firstWinTickets;
  grant(s, reward);
  const followers = Math.round((COLLAB.followBase + s.followers * COLLAB.followPct) * mul);
  s.followers += followers;
  addXp(s, Math.round(COLLAB.xp * mul));
  s.stamina = clamp(s.stamina - COLLAB.stamina);
  s.mental = clamp(s.mental + (win ? COLLAB.mentalWin : COLLAB.mentalLose));
  if (win) addAgencyPoints(s, 20); // 🏢 소속사 기여
  if (win) { s.collabWins = (s.collabWins ?? 0) + 1; if (c.pvp) s.pvpWins = (s.pvpWins ?? 0) + 1; else s.rivalWins[c.rival] = (s.rivalWins[c.rival] ?? 0) + 1; }
  // 오늘 방송으로 기록 (출석 도장 · 미션)
  const played = c.me.filter((v) => v >= 0);
  const avg = played.reduce((a, b) => a + b, 0) / Math.max(1, played.length);
  const grade = avg >= 90 ? 'S' : avg >= 70 ? 'A' : avg >= 45 ? 'B' : 'C';
  const stamp = stampStream(s);
  s.logs.push({
    day: s.day, chapter: s.chapter, topic: 'talk', peak: 0, unique: 0, revisit: 0, newFollowers: followers,
    scene: c.pvp ? (win ? `실시간 합방에서 ${name} 님을 이겼다!` : `${name} 님, 다음엔 꼭 이길게요!`) : win ? `${name}: "${r.lose}"` : `${name}: "${r.win}"`,
    sceneTitle: `${c.pvp ? '실시간 합방' : '합방'} · vs ${name} ${win ? '승리' : '패배'} (${myRounds}:${theirRounds})`, expr: win ? 'happy' : 'sad', outfit: s.outfit, tags: [...s.tags],
    p: reward.p ?? 0, won: 0, grade, hearts: reward.hearts, streak: stamp ? s.streak : undefined,
  });
  bumpMission(s, 'stream', 1);
  track(s, 'follow', followers);
  if (grade === 'S' || grade === 'A') bumpMission(s, 'grade', 1);
  s.collab = null;
  goPhase(s, 'day');
  emit('collab:finish', { rival: c.rival, win });
  const gear = win ? contentDrop(s, 'collab') : null; // 이기면 합방 쪽 장비 하나
  return { rival: c.rival, win, me: c.me, them: c.them, reward, followers, firstWin, opp: c.pvp?.opp, gear };
}

/** 첫 라운드 전에만 그만둘 수 있다 (라운드를 치른 뒤 그만두고 다시 뽑는 것을 막는다) */
export function quitCollab(s: GameState) {
  if (!s.collab || s.collab.me.length > 0) return;
  s.collab = null;
  goPhase(s, 'studio');
}
