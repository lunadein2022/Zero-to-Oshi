// 레슨 맵 (기술 연구처럼): 앞 단계를 마치고 방송인 레벨이 되면 다음 레슨이 열린다.
// 용돈을 내고 시작하면 실제 시간이 흐른 뒤 끝난다(5분 ~ 2일). 💎로 즉시 끝낼 수 있다. 동시에 1개(기본기에서 2개로)
// 데이터: src/data/research.ts
import { LESSONS, LESSON_BY_ID, LESSON_RULES, TIER, TRACKS, type LessonFx, type LessonNode, type Track } from '../data/research';
import { now } from './clock';
import { myLevel } from './level';
import type { BonusKind, GameState, Skill, Topic } from './types';

export const LESSON_NAME: Record<Skill, string> = { talk: '진행 레슨', game: '게임 레슨', song: '보컬 레슨' };
export const LESSON_ICON: Record<Skill, string> = { talk: '🎤', game: '🕹️', song: '🎼' };
const rs = (s: GameState) => (s.research ??= { done: [], active: [] });
export const isDone = (s: GameState, id: string) => !!s.research?.done.includes(id);
const fxSum = (s: GameState, pick: (fx: LessonFx, n: LessonNode) => number) => (s.research?.done ?? []).reduce((a, id) => { const n = LESSON_BY_ID[id]; return n ? a + pick(n.fx, n) : a; }, 0);

// ===== 효과 =====
/** 그 분야 방송 품질에 더하는 값 */
export const lessonQuality = (s: GameState, topic: Topic) => fxSum(s, (fx, n) => (n.track === topic ? fx.quality ?? 0 : 0));
/** 필살기에 쓰는 실력 = 방송 실력 레벨 + 그 분야 레슨 */
export const skillPower = (s: GameState, topic: Topic) => (s.skills[topic as Skill]?.lv ?? 0) + fxSum(s, (fx, n) => (n.track === topic ? fx.power ?? 0 : 0));
/** 기본기 레슨의 보너스 (팔로워 · EXP · 후원 · 하트, 0.03 = +3%) */
export const lessonBonus = (s: GameState, kind: BonusKind) => fxSum(s, (fx) => (fx.bonus?.kind === kind ? fx.bonus.val / 100 : 0));
export const energyMaxBonus = (s: GameState) => fxSum(s, (fx) => fx.energyMax ?? 0);
export const regenBonus = (s: GameState) => fxSum(s, (fx) => fx.regen ?? 0);
const speedBonus = (s: GameState) => Math.min(0.5, fxSum(s, (fx) => fx.speed ?? 0));
export const lessonSlots = (s: GameState) => LESSON_RULES.baseSlots + fxSum(s, (fx) => fx.slots ?? 0);
/** 그 분야 레슨을 몇 단계까지 마쳤나 */
export const lessonLv = (s: GameState, k: Track) => LESSONS.filter((n) => n.track === k && isDone(s, n.id)).length;

// ===== 열림 · 시작 · 끝 =====
export const lessonMins = (s: GameState, n: LessonNode) => Math.max(1, Math.round(TIER.mins[n.tier - 1] * (1 - speedBonus(s))));
export const lessonMoney = (n: LessonNode) => TIER.money[n.tier - 1];
export const lessonNeedLv = (n: LessonNode) => TIER.lv[n.tier - 1];
const prevOf = (n: LessonNode) => LESSONS.find((x) => x.track === n.track && x.tier === n.tier - 1);
export type LessonState = 'done' | 'active' | 'ready' | 'locked';
export function lessonState(s: GameState, n: LessonNode): LessonState {
  if (isDone(s, n.id)) return 'done';
  if (rs(s).active.some((a) => a.id === n.id)) return 'active';
  const prev = prevOf(n);
  if ((prev && !isDone(s, prev.id)) || myLevel(s) < lessonNeedLv(n)) return 'locked';
  return 'ready';
}
/** 왜 잠겼나 */
export function lockReason(s: GameState, n: LessonNode) {
  const prev = prevOf(n);
  if (prev && !isDone(s, prev.id)) return `'${prev.name}' 먼저`;
  if (myLevel(s) < lessonNeedLv(n)) return `방송인 Lv.${lessonNeedLv(n)}`;
  return '';
}
export const slotFree = (s: GameState) => rs(s).active.length < lessonSlots(s);
export const canStart = (s: GameState, n: LessonNode) => lessonState(s, n) === 'ready' && slotFree(s) && s.money >= lessonMoney(n);
export function startLesson(s: GameState, id: string, at = now()) {
  const n = LESSON_BY_ID[id];
  if (!n || !canStart(s, n)) return false;
  s.money -= lessonMoney(n);
  rs(s).active.push({ id, start: at, end: at + lessonMins(s, n) * 60_000 });
  return true;
}
/** 💎 즉시 완료 값 (남은 분 / minPerStar) */
export const rushCost = (s: GameState, id: string, at = now()) => {
  const a = rs(s).active.find((x) => x.id === id);
  return a ? Math.max(1, Math.ceil((a.end - at) / 60_000 / LESSON_RULES.minPerStar)) : 0;
};
export function rushLesson(s: GameState, id: string, at = now()) {
  const c = rushCost(s, id, at);
  if (!c || s.stars < c) return false;
  s.stars -= c;
  const a = rs(s).active.find((x) => x.id === id)!;
  a.end = at;
  tickLessons(s, at);
  return true;
}
/** 시간이 다 된 레슨을 끝낸다 (끝난 레슨 목록) */
export function tickLessons(s: GameState, at = now()): LessonNode[] {
  const R = rs(s);
  const done = R.active.filter((a) => a.end <= at);
  if (!done.length) return [];
  R.active = R.active.filter((a) => a.end > at);
  const out = done.map((a) => LESSON_BY_ID[a.id]).filter(Boolean);
  for (const n of out) {
    if (!R.done.includes(n.id)) R.done.push(n.id);
    s.missionLog.push(`🎓 레슨 완료: ${TRACKS.find((t) => t.id === n.track)?.name} · ${n.name}`);
  }
  return out;
}
/** 예전 세이브: 단계식 레슨(s.lessons) → 그 분야 맵의 앞 단계들을 마친 것으로 */
export function migrateLessons(s: GameState) {
  const R = rs(s);
  if (!s.lessons) return;
  for (const k of ['talk', 'game', 'song'] as Skill[]) {
    const n = Math.min(10, Math.ceil((s.lessons[k] ?? 0) / 2));
    for (let t = 1; t <= n; t++) if (!R.done.includes(`${k}${t}`)) R.done.push(`${k}${t}`);
  }
  delete s.lessons;
}
export { LESSONS, TRACKS };
