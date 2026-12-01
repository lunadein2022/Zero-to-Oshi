// 전문 레슨: 방송 실력(진행 · 게임 · 보컬)이 기초 상한(Lv.10)에 닿은 뒤, 용돈을 써서 더 키운다.
// 저녁 한 시간 활동 하나로 1단계씩. 레슨 단계는 그 분야 방송 품질과 필살기(텐션 · 점수)에 더해진다.
// 수치: public/data/balance.json 의 lesson
import { BALANCE } from '../data/balance';
import type { GameState, Skill, Topic } from './types';
import { myLevel } from './level';

export const LESSON = BALANCE.lesson;
export const LESSON_NAME: Record<Skill, string> = { talk: '스피치 레슨', game: '프로게이머 코칭', song: '보컬 레슨' };
export const LESSON_ICON: Record<Skill, string> = { talk: '🎤', game: '🕹️', song: '🎼' };
const TOPIC_SKILL: Record<Topic, Skill> = { talk: 'talk', game: 'game', song: 'song' };

/** 그 분야 레슨 단계 (0 ~ max) */
export const lessonLv = (s: GameState, k: Skill) => s.lessons?.[k] ?? 0;
/** 레슨이 열렸나: 그 분야 방송 실력이 기초 상한에 닿았을 때 */
export const lessonOpen = (s: GameState, k: Skill) => (s.skills[k]?.lv ?? 0) >= LESSON.unlockLv;
// ===== 레슨 과정: 방송인 레벨이 오르면 새 과정이 열려 단계가 이어진다 (balance.json lesson.tiers) =====
export type LessonTier = (typeof LESSON.tiers)[number];
/** 전체 과정 중 n단계째(1부터)가 속한 과정 */
export function tierOfStep(n: number): LessonTier | null {
  let acc = 0;
  for (const t of LESSON.tiers) { acc += t.steps; if (n <= acc) return t; }
  return null;
}
/** 지금 방송인 레벨로 배울 수 있는 최대 단계 */
export const lessonMax = (s: GameState) => LESSON.tiers.filter((t) => myLevel(s) >= t.lv).reduce((a, t) => a + t.steps, 0);
/** 모든 과정을 다 열면 최대 단계 */
export const lessonCap = () => LESSON.tiers.reduce((a, t) => a + t.steps, 0);
/** 다음에 열릴 과정 (없으면 null) */
export const nextTier = (s: GameState) => LESSON.tiers.find((t) => myLevel(s) < t.lv) ?? null;
/** lv단계 → lv+1단계 레슨비(원): 1단계 costBase 에서 단계마다 그 과정의 growth 배 */
export function stepCost(lv: number) {
  let c = LESSON.costBase;
  for (let i = 1; i <= lv; i++) c *= tierOfStep(i)?.growth ?? 1;
  return Math.round(c / 1000) * 1000;
}
/** 다음 단계 레슨비(원). 지금 열린 과정을 다 배웠으면 null */
export function lessonCost(s: GameState, k: Skill): number | null {
  const lv = lessonLv(s, k);
  if (lv >= lessonMax(s)) return null;
  return stepCost(lv);
}
/** 다음 단계의 과정 이름 */
export const lessonTierName = (s: GameState, k: Skill) => tierOfStep(lessonLv(s, k) + 1)?.name ?? tierOfStep(lessonLv(s, k))?.name ?? '';
export function canLesson(s: GameState, k: Skill) {
  const c = lessonCost(s, k);
  return lessonOpen(s, k) && c !== null && s.money >= c;
}
/** 레슨 한 번 (용돈 차감 · 단계 +1). 체력 · 멘탈은 저녁 활동 효과로 따로 */
export function takeLesson(s: GameState, k: Skill): number | null {
  if (!canLesson(s, k)) return null;
  const c = lessonCost(s, k)!;
  s.money -= c;
  s.lessons = { ...(s.lessons ?? {}), [k]: lessonLv(s, k) + 1 };
  return lessonLv(s, k);
}
/** 레슨이 더하는 방송 품질 */
export const lessonQuality = (s: GameState, topic: Topic) => lessonLv(s, TOPIC_SKILL[topic]) * LESSON.quality;
/** 필살기에 쓰는 실력 = 방송 실력 레벨 + 레슨 단계 × power */
export const skillPower = (s: GameState, topic: Topic) => (s.skills[TOPIC_SKILL[topic]]?.lv ?? 0) + lessonLv(s, TOPIC_SKILL[topic]) * LESSON.power;
/** 아직 레슨을 하나라도 열 수 있나 (저녁 활동 목록에 보일지) */
export const anyLessonOpen = (s: GameState) => (['talk', 'game', 'song'] as Skill[]).some((k) => lessonOpen(s, k));
