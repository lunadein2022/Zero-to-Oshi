import { peerChat, peerVoice } from './peerChat';
import { miniMaxBonus } from './level';
import { chatLine } from './chatter';
import type { Bucket } from '../data/chatLines';
import { BALANCE } from '../data/balance';
// v2 · 실시간 리액션 · 필살기 · 일일 미션 · 방송력
import { CREW_FX } from '../data/crew';
import { ANON_NAMES } from '../data/fans';
import { skillPower } from './lesson';
import { CROWD_LINES, FAN_LINES, ccvAt } from './engine';
import { chance, pick, rand, randInt } from './store';
import { persona, toneLine } from './persona';
import { bonus, track } from './progress';
import { crewFx } from './loadout';
import type { ChatLine, GameState, LiveState, LiveViewer, MissionKey, Mood, Topic } from './types';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

export const MOOD_INFO: Record<Mood, { icon: string; label: string }> = {
  lol: { icon: '😂', label: 'ㅋㅋ' },
  love: { icon: '💖', label: '고마워' },
  wow: { icon: '😲', label: '헐!' },
  ask: { icon: '💬', label: '대답' },
  troll: { icon: '🚫', label: '차단' },
};
export const MOODS: Mood[] = ['lol', 'love', 'wow', 'ask', 'troll'];
const TOPIC_MOOD: Record<Topic, Mood[]> = {
  talk: ['lol', 'lol', 'ask', 'ask', 'love', 'wow'],
  game: ['wow', 'wow', 'lol', 'ask', 'love', 'lol'],
  song: ['love', 'love', 'wow', 'ask', 'lol', 'wow'],
};
const TROLL_NAMES = ['ㅇㅇ', '지나가던악플러', '광고봇3000', '익명123'];

export function decorateChats(s: GameState, chats: ChatLine[], viewers: LiveViewer[], crowdCurve: number[], newRatio: number, no: number, topic: Topic) {
  const pool = new Set([...FAN_LINES.talk, ...FAN_LINES.game, ...FAN_LINES.song, ...CROWD_LINES]);
  for (const c of chats) {
    if (c.sys) {
      c.kind = c.text.startsWith('★') ? 'raid' : 'enter';
      continue;
    }
    if (!pool.has(c.text) || !chance(s, 0.75)) continue;
    const m = pick(s, TOPIC_MOOD[topic]);
    c.mood = m;
    c.text = toneLine(s, m, rand(s)) ?? chatLine(s, m, topic);
  }
  // 남은 일반 채팅: 방송 초반은 인사, 끝 무렵은 작별, 그 사이는 분위기 채팅 (열린 채팅 팩에서)
  for (const c of chats) {
    if (c.sys || c.mood || c.kind || !pool.has(c.text)) continue;
    c.text = chatLine(s, c.t < 12 && chance(s, 0.7) ? 'open' : c.t > 62 && chance(s, 0.7) ? 'end' : 'chat', topic);
  }
  // 방장 톤 밈 (시청자가 방장을 따라 한다)
  for (const c of chats) {
    if (c.sys || c.mood || c.kind) continue;
    const l = toneLine(s, undefined, rand(s));
    if (l) c.text = l;
  }
  // 이름 있는 팬이 적을 때도 손맛이 있도록 혼잣말에 반응하는 첫 손님 채팅 보강
  const named = viewers.filter((v) => !v.id.startsWith('anon'));
  for (const v of named) {
    if (!chance(s, 0.5)) continue;
    const t = Math.min(72, v.enter + 3 + rand(s) * 20);
    if (t >= v.exit) continue;
    const m = pick(s, TOPIC_MOOD[topic]);
    chats.push({ t, who: v.name, color: v.color, shape: v.shape, text: toneLine(s, m, rand(s)) ?? chatLine(s, m, topic), mood: m, fanId: v.id });
  }
  // 악플
  const trolls = no <= 2 ? 0 : s.chapter === 1 ? randInt(s, 0, 1) : randInt(s, 1, 3);
  for (let i = 0; i < trolls; i++) chats.push({ t: 10 + rand(s) * 58, who: pick(s, TROLL_NAMES), color: '#9a96a8', shape: '·', text: chatLine(s, 'troll', topic), mood: 'troll' });
  // 후원
  const peak = Math.max(...crowdCurve) + viewers.length;
  const tips = no <= 1 || !s.monetized ? 0 : Math.min(5, Math.round(peak * 0.015) + (chance(s, 0.5) ? 1 : 0));
  const present = viewers.filter((v) => !v.id.startsWith('raid'));
  for (let i = 0; i < tips; i++) {
    const v = present.length && chance(s, 0.6) ? pick(s, present) : null;
    const sc = s.chapter >= 5 ? [5000, 10000, 20000, 50000, 100000] : s.chapter >= 3 ? [2000, 5000, 10000, 20000, 50000] : [1000, 1000, 2000, 5000, 10000];
    const amt = pick(s, sc);
    const t = v ? Math.min(70, Math.max(v.enter + 3, 8 + rand(s) * 60)) : 8 + rand(s) * 60;
    chats.push({
      t, who: v?.name ?? pick(s, ANON_NAMES), color: v?.color ?? '#B9B4CC', shape: v?.shape ?? '·',
      text: `₩${amt.toLocaleString()} · ${chatLine(s, 'tip', topic)}`, mood: 'love', kind: 'tip', tip: amt, fanId: v?.id,
    });
  }
  for (const chat of chats) {
    const voice = peerVoice(chat.fanId);
    if (!voice || chat.sys) continue;
    if (chat.kind === 'tip') chat.text = `₩${chat.tip!.toLocaleString()} · ${pick(s, voice.tip)}`;
    else if (!chat.kind) Object.assign(chat, peerChat(s, voice, topic));
  }
  // 다른 시청자에게 하는 말: 일반 채팅 일부를 바로 앞 사람에게 답하는 채팅으로
  const sorted = [...chats].sort((a, b) => a.t - b.t);
  for (let i = 1; i < sorted.length; i++) {
    const c = sorted[i];
    if (c.sys || c.mood || c.kind || c.fanId || !chance(s, 0.22)) continue;
    const prev = sorted.slice(Math.max(0, i - 4), i).reverse().find((x) => !x.sys && x.who && x.who !== c.who && c.t - x.t < 10);
    if (prev) c.text = `@${prev.who} ${chatLine(s, 'reply', topic)}`;
  }
  // 군중이 있으면 시작 인사 · 끝 인사가 조금 더
  if (Math.max(...crowdCurve) > 0) {
    for (let i = 0; i < 2; i++) chats.push({ t: 1 + rand(s) * 8, who: pick(s, ANON_NAMES), color: '#B9B4CC', shape: '·', text: chatLine(s, 'open', topic) });
    for (let i = 0; i < 2; i++) chats.push({ t: 63 + rand(s) * 9, who: pick(s, ANON_NAMES), color: '#B9B4CC', shape: '·', text: chatLine(s, 'end', topic) });
  }
  // 팔로우 알림
  for (const v of viewers) {
    if (s.fans[v.id] || !chance(s, 0.6)) continue;
    chats.push({ t: Math.min(73, v.enter + 4 + rand(s) * 8), who: v.name, color: v.color, shape: v.shape, text: `${v.name}님이 팔로우!`, sys: true, kind: 'follow' });
  }
  const crowdFollows = Math.min(6, Math.round(Math.max(...crowdCurve) * newRatio * 0.15));
  for (let i = 0; i < crowdFollows; i++) {
    const nm = pick(s, ANON_NAMES);
    chats.push({ t: 15 + rand(s) * 57, who: nm, color: '#B9B4CC', shape: '·', text: `${nm}님이 팔로우!`, sys: true, kind: 'follow' });
  }
}

let fxId = 1;
function fx(L: LiveState, text: string, good: boolean, kind?: string) {
  L.fx.push({ id: fxId++, t: L.t, text, good, kind });
  if (L.fx.length > 12) L.fx.splice(0, L.fx.length - 12);
}
function hypeMul(s: GameState, _L?: LiveState) {
  const b = bonus(s, 'hype');
  return persona(s).hypeMul * (1 + crewFx(s, 'designer') * CREW_FX.designerHype + b);
}
/** 방송 중 일어난 일에 시청자들이 반응한다 (지금 시청자가 있을 때) */
export function crowdReact(s: GameState, L: LiveState, b: Bucket, n = 1) {
  if (ccvAt(L, L.t) <= 0) return;
  for (let i = 0; i < n; i++) L.chats.push({ t: L.t + 0.4 + i * 0.6, who: pick(s, ANON_NAMES), color: '#B9B4CC', shape: '·', text: chatLine(s, b, L.topic) });
  const shown = L.chats.slice(0, L.shownChats);
  L.chats = [...shown, ...L.chats.slice(L.shownChats).sort((a, b2) => a.t - b2.t)];
}
const COMBO_REACT = [5, 10, 20, 30, 50];
function hit(s: GameState, L: LiveState, c: ChatLine) {
  c.reacted = 1;
  L.combo++;
  if (COMBO_REACT.includes(L.combo)) crowdReact(s, L, 'combo', L.combo >= 20 ? 2 : 1);
  if (c.mood === 'troll' && chance(s, 0.6)) crowdReact(s, L, 'block');
  if (c.kind === 'tip' && (c.tip ?? 0) >= 10000) crowdReact(s, L, 'bigTip');
  L.maxCombo = Math.max(L.maxCombo, L.combo);
  L.hits++;
  const pts = 10 + 2 * Math.min(L.combo, 10);
  L.score += pts;
  L.hype = clamp(L.hype + (8 + Math.min(L.combo, 6)) * hypeMul(s, L));
  if (c.mood === 'troll') { L.blocks++; bumpMission(s, 'block', 1); }
  if (c.kind === 'tip') { L.thanks++; bumpMission(s, 'thanks', 1); }
  fx(L, L.combo >= 3 ? `${L.combo} COMBO +${pts}` : `+${pts}`, true, c.mood);
}
function miss(s: GameState, L: LiveState, c: ChatLine | null) {
  if (c) c.reacted = -1;
  L.combo = 0;
  L.misses++;
  L.hype = clamp(L.hype - 6);
  if (c?.mood === 'troll' && !crewFx(s, 'mod')) s.mental = clamp(s.mental - Math.round(persona(s).mentalLossMul));
  fx(L, c ? '놓쳤다…' : '빗나감', false);
}
export const REACT_WINDOW = 6;
// 버튼 리액션: 대기 중인 채팅 중 같은 무드 가장 오래된 것
export function reactChat(s: GameState, mood: Mood): 'hit' | 'miss' | 'none' {
  const L = s.live;
  if (!L || L.finished || L.pendingCard || L.hype === undefined) return 'none';
  const pending = L.chats.slice(0, L.shownChats).filter((c) => c.mood && !c.reacted);
  const c = pending.find((x) => x.mood === mood);
  if (c) { hit(s, L, c); return 'hit'; }
  if (!pending.length) return 'none';
  miss(s, L, null);
  return 'miss';
}
// 필살기 (주제별 타이밍) acc 0~1
export const SKILL_NAME: Record<Topic, string> = { talk: '드립 한 방', game: '슈퍼 플레이', song: '고음 폭발' };
export const SKILL_CD = 12;
export function useSkill(s: GameState, acc: number): 'perfect' | 'good' | 'miss' | 'cool' {
  const L = s.live;
  if (!L || L.finished || L.pendingCard || L.hype === undefined) return 'cool';
  if (L.t < L.skillAt) return 'cool';
  const lv = skillPower(s, L.topic); // 방송 실력 + 레슨
  L.skillAt = L.t + SKILL_CD;
  let res: 'perfect' | 'good' | 'miss';
  if (acc >= 0.85) {
    L.hype = clamp(L.hype + 20 + lv);
    L.combo++;
    L.maxCombo = Math.max(L.maxCombo, L.combo);
    L.score += 50 + lv * 5;
    L.perfects++;
    L.quality = Math.min(2.5, L.quality + 0.015);
    bumpMission(s, 'perfect', 1);
    fx(L, 'PERFECT!!', true, 'skill');
    res = 'perfect';
  } else if (acc >= 0.5) {
    L.hype = clamp(L.hype + 10 + lv / 2);
    L.score += 20;
    fx(L, 'GOOD!', true, 'skill');
    res = 'good';
  } else {
    L.hype = clamp(L.hype - 3);
    fx(L, 'MISS…', false, 'skill');
    return 'miss';
  }
  crowdReact(s, L, 'skill', 2);
  return res;
}
// 라이브 중 미니게임 결과. k: S=3, A=2, B=1, C=0
export const MINI_QUALITY = 0.05; // 등급 1당 방송 품질 +5%
export const MINI_P = 2; // 등급 1당 방종 P 보너스
/** 방송 한 번에 할 수 있는 미니게임 수 (방송인 Lv.25부터 +1) */
export const miniMax = (s: GameState) => BALANCE.minigame.maxPerStream + miniMaxBonus(s);
/** 이번 방송에서 한 미니게임 수 (예전 세이브: miniK 만 있으면 1번) */
export const miniPlays = (L: LiveState) => L.miniPlays ?? (L.miniK !== undefined ? 1 : 0);
/** 미니게임 콤보가 방송에 더하는 점수 · 텐션 (상한 comboCap) */
export function miniComboBonus(maxCombo: number) {
  const M = BALANCE.minigame;
  const c = Math.max(0, Math.min(M.comboCap, Math.floor(maxCombo)));
  return { score: c * M.comboScore, hype: Math.floor(c / 10) * M.comboHype };
}
/** 미니게임 결과 반영. 방송 한 번에 BALANCE.minigame.maxPerStream 번까지, 등급(k)은 합산. 최대 콤보가 높을수록 방송 점수 · 텐션이 더 오른다 */
export function applyMiniResult(s: GameState, k: number, maxCombo = 0) {
  const L = s.live;
  if (!L || miniPlays(L) >= miniMax(s)) return;
  const bonus = miniComboBonus(maxCombo);
  L.miniPlays = miniPlays(L) + 1;
  L.miniK = (L.miniK ?? 0) + k;
  L.hype = clamp(L.hype + 10 + k * 10 + bonus.hype);
  L.score += 150 + k * 250 + bonus.score;
  L.hits += k * 2;
  L.combo += k;
  L.maxCombo = Math.max(L.maxCombo, L.combo);
  L.quality = Math.min(2.5, L.quality + k * MINI_QUALITY);
  crowdReact(s, L, k >= 2 ? 'miniGood' : 'miniBad', k >= 2 ? 2 : 1);
}
export function tickRealtime(s: GameState, L: LiveState, dt: number) {
  if (L.hype === undefined || dt <= 0) return;
  // 채팅이 적은 하꼬 시절엔 텐션이 천천히 식는다 (반응할 기회 대비 공정하게)
  const moodN = L.chats.reduce((a, c) => a + (c.mood ? 1 : 0), 0);
  L.hype = clamp(L.hype - dt * 0.9 * Math.max(0.2, Math.min(1, moodN / 30)));
  L.hypeSum += L.hype * dt;
  L.peakSeen = Math.max(L.peakSeen, ccvAt(L, L.t));
  for (let i = 0; i < L.shownChats; i++) {
    const c = L.chats[i];
    if (!c.mood || c.reacted) continue;
    const age = L.t - c.t;
    if (c.mood === 'troll' && age > 0.8 && crewFx(s, 'mod') && !c.modChecked) {
      c.modChecked = true;
      if (rand(s) < crewFx(s, 'mod') * CREW_FX.modBlock + CREW_FX.modBase) { hit(s, L, c); fx(L, '🛡️ 모더 차단!', true, 'troll'); continue; }
    }
    if (L.auto && age > 1.2) {
      if (chance(s, 0.62)) hit(s, L, c);
      else miss(s, L, c);
    } else if (age > REACT_WINDOW) miss(s, L, c);
  }
  if (L.auto && L.t >= L.skillAt) useSkill(s, 0.35 + rand(s) * 0.6);
}
export function gradeOf(avgHype: number, hits: number, misses: number): 'S' | 'A' | 'B' | 'C' {
  const acc = hits + misses ? hits / (hits + misses) : 0.7;
  const sc = avgHype + (acc - 0.6) * 30;
  return sc >= 62 ? 'S' : sc >= 46 ? 'A' : sc >= 30 ? 'B' : 'C';
}

// ===== 미션 (v3: progress.ts 로 이관) =====
export function rollMissions(s: GameState) {
  if (!s.missionLog) s.missionLog = [];
  track(s, 'day', 0);
}
export function bumpMission(s: GameState, key: MissionKey, n: number, absolute = false) {
  track(s, key, n, absolute);
}
// ===== 방송력 =====
export function broadcastPower(s: GameState) {
  const sk = s.skills.talk.lv + s.skills.game.lv + s.skills.song.lv;
  const fans = Object.values(s.fans).filter((f) => f.visits.length >= 3).length;
  return Math.round(
    100 + sk * 120 + s.items.length * 90 + Math.sqrt(s.followers) * 14 + fans * 25 + s.clips.length * 12 + s.tags.length * 30 +
      (s.flags.includes('model2') ? 300 : 0) + s.staff.length * 200 + (s.lv ?? 1) * 8 + Object.values(s.gear ?? {}).reduce((a, b) => a + b, 0) * 40 +
      Object.values(s.crew ?? {}).reduce((a, b) => a + b, 0) * 60,
  );
}
// ===== 수집 등급 =====
export function fanRarity(visits: number, rel: number): 'N' | 'R' | 'SR' | 'SSR' {
  if (rel >= 4 || visits >= 20) return 'SSR';
  if (rel >= 2 || visits >= 8) return 'SR';
  if (visits >= 3) return 'R';
  return 'N';
}
