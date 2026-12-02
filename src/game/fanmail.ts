// 💌 팬레터(📱 DM) · 🎁 시청자 선물 (데이터: src/data/fanMail.ts)
// - 방송이 끝날 때 확률로 팬레터(하루 3통까지) · 선물(하루 3번까지, 대부분 💖 · 가끔 장비 · 드물게 🎫)
// - 힘든 달(멘탈 낮음 · 위기 · 큰 지출)엔 위로 편지, 오래 쉬다 오면 '돌아와서 반가워요', 기념일엔 축하 편지
// - 답장을 고르면 멘탈 +1, 응원단 팬이면 친밀도 +1 (편지 하나에 한 번)
import { FANMAIL, GIFT_NOTES, LETTERS, NICKS, REPLIES, type LetterCat } from '../data/fanMail';
import { FAN_BY_ID } from '../data/fans';
import { contentDrop } from './gear';
import { sendMail } from './progress';
import { rand } from './store';
import type { GameState, Topic } from './types';

export interface Dm { id: string; from: string; fan?: string; cat: LetterCat; text: string; day: number; read?: boolean; reply?: number }
const pick = <T,>(s: GameState, a: T[]) => a[Math.floor(rand(s) * a.length)];
const TOPIC_WORD: Record<string, string> = { talk: '수다', game: '게임', song: '노래' };
function sender(s: GameState) {
  const squad = (s.squad ?? []).filter((id): id is string => !!id && !!FAN_BY_ID[id]);
  if (squad.length && rand(s) < 0.5) { const id = pick(s, squad); return { from: FAN_BY_ID[id].name, fan: id }; }
  return { from: pick(s, NICKS) };
}
const fill = (s: GameState, t: string, topic?: Topic | null) => t.replace(/\{name\}/g, s.name || '방송인').replace(/\{topic\}/g, TOPIC_WORD[topic ?? 'talk'] ?? '방송');
const today = (s: GameState, prefix: string) => (s.dms ?? []).filter((d) => d.day === s.day && d.id.startsWith(prefix)).length;
let serial = 0;
/** 편지 한 통 (cat 을 정하지 않으면 지금 상황에 맞춰) */
export function sendLetter(s: GameState, cat?: LetterCat, topic?: Topic | null) {
  const c: LetterCat = cat ?? ((s.mental < 40 || s.crisis || (s.monthSpend ?? 0) > (s.lastIncome ?? 0) * 0.3 && (s.monthSpend ?? 0) > 50_000) ? 'comfort'
    : topic && rand(s) < 0.5 && (topic === 'talk' || topic === 'game' || topic === 'song') ? topic : 'general');
  const who = sender(s);
  const dm: Dm = { id: `dm${s.day}_${++serial}_${Math.floor(rand(s) * 1e6)}`, ...who, cat: c, text: fill(s, pick(s, LETTERS[c]), topic), day: s.day };
  s.dms = [dm, ...(s.dms ?? [])].slice(0, FANMAIL.keep);
  return dm;
}
/** 방송이 끝난 뒤: 팬레터 · 선물 (good = S · A 방송) */
export function afterStreamFans(s: GameState, topic: Topic | null, hearts: number, good: boolean) {
  if (today(s, 'dm') < FANMAIL.lettersPerDay && rand(s) < FANMAIL.letterChance + (good ? FANMAIL.letterGood : 0)) sendLetter(s, undefined, topic);
  if (s.giftDay !== s.day) { s.giftDay = s.day; s.giftsToday = 0; }
  if ((s.giftsToday ?? 0) >= FANMAIL.giftsPerDay || rand(s) >= FANMAIL.giftChance) return;
  s.giftsToday = (s.giftsToday ?? 0) + 1;
  const who = sender(s), note = pick(s, GIFT_NOTES);
  const x = rand(s);
  const id = `vgift_${s.day}_${s.giftsToday}`;
  if (x < FANMAIL.ticketChance) sendMail(s, id, `🎁 ${who.from}: ${note}`, who.from, { tickets: 1 });
  else if (x < FANMAIL.ticketChance + FANMAIL.gearChance) {
    const g = contentDrop(s, 'stream');
    sendMail(s, id, `🎁 ${who.from}: ${note}${g ? ' (장비는 가방에 넣어 뒀어요)' : ''}`, who.from, { hearts: Math.max(20, Math.round(hearts * FANMAIL.giftHearts)) });
  } else sendMail(s, id, `🎁 ${who.from}: ${note}`, who.from, { hearts: Math.max(20, Math.round(hearts * FANMAIL.giftHearts)) });
}
/** 하루가 바뀔 때: 오래 쉬다 왔으면 반가움 편지, 데뷔 기념일(매년 1월)엔 축하 편지 */
export function dailyFans(s: GameState, skipped: number) {
  if (skipped >= 3) sendLetter(s, 'comeback');
  if (s.day > 12 && (s.day - 1) % 12 === 0) sendLetter(s, 'anniv');
}
/** 레벨업 · 기록 경신 등 */
export const milestoneLetter = (s: GameState) => sendLetter(s, 'milestone');
export const unreadDms = (s: GameState) => (s.dms ?? []).filter((d) => !d.read).length;
/** 안 읽은 DM 모두 읽음 (답장은 따로) */
export function readAllDms(s: GameState) { for (const d of s.dms ?? []) d.read = true; }
export function readDm(s: GameState, id: string) { const d = s.dms?.find((x) => x.id === id); if (d) d.read = true; }
/** 답장: 멘탈 +1, 응원단 팬이면 친밀도 +1 */
export function replyDm(s: GameState, id: string, k: number) {
  const d = s.dms?.find((x) => x.id === id);
  if (!d || d.reply !== undefined) return false;
  d.reply = k; d.read = true;
  s.mental = Math.min(100, s.mental + 1);
  if (d.fan && s.fans?.[d.fan]) s.fans[d.fan].rel = Math.min(5, s.fans[d.fan].rel + 1);
  return true;
}
export const replyOptions = (d: Dm) => REPLIES[d.cat];
