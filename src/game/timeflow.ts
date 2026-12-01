// 실제 시간 흐름: 화면을 볼 때마다(몇 초마다) 불러, 시간이 다 된 일을 처리한다.
// ⚡ 에너지 회복 · 하루 바뀜(실제 날짜) · 레슨 맵 완료
import { BALANCE } from '../data/balance';
import { daysBetween, now } from './clock';
import { rolloverDay } from './engine';
import { forcePhase } from './fsm';
import { regenBonus, tickLessons } from './lesson';
import type { GameState } from './types';
import { sendMail } from './progress';
import { runEventDaily } from '../events/runtime';

export const ENERGY = BALANCE.energy;
/** ⚡ 1을 채우는 데 걸리는 실제 시간(ms) */
export const msPerEnergy = (s: GameState) => (ENERGY.fullHours * 3_600_000) / ENERGY.max / (1 + regenBonus(s));
/** 가득 찰 때까지 남은 ms (가득이면 0) */
export function energyFullIn(s: GameState, at = now()) {
  if (s.stamina >= ENERGY.max) return 0;
  const per = msPerEnergy(s);
  return Math.max(0, Math.ceil((ENERGY.max - s.stamina) * per - (at - (s.energyAt ?? at))));
}
/** need 만큼 찰 때까지 남은 ms */
export function energyIn(s: GameState, need: number, at = now()) {
  if (s.stamina >= need) return 0;
  return Math.max(0, Math.ceil((need - s.stamina) * msPerEnergy(s) - (at - (s.energyAt ?? at))));
}
/** 지난 시간만큼 ⚡ 를 채운다 (자투리 시간은 다음으로 넘긴다) */
export function regenEnergy(s: GameState, at = now()) {
  s.energyAt ??= at;
  if (s.stamina >= ENERGY.max) { s.energyAt = at; return; }
  const per = msPerEnergy(s);
  const gain = Math.floor((at - s.energyAt) / per);
  if (gain <= 0) return;
  s.stamina = Math.min(ENERGY.max, s.stamina + gain);
  s.energyAt = s.stamina >= ENERGY.max ? at : s.energyAt + gain * per;
}
/** 실제 날짜가 바뀌었으면 하루를 넘긴다 (며칠이 지났어도 게이지 감소는 하루치) */
export function rollDays(s: GameState, at = now()) {
  s.dateAt ??= at;
  const days = daysBetween(s.dateAt, at);
  if (days <= 0) return 0;
  rolloverDay(s, days);
  s.dateAt = at;
  return days;
}
export function tickTime(s: GameState, at = now()) {
  if (s.phase === 'evening' || s.phase === 'night') forcePhase(s, 'day', '실제 시간 흐름'); // 예전 세이브
  regenEnergy(s, at);
  const days = s.phase === 'live' ? 0 : rollDays(s, at);
  const done = tickLessons(s, at);
  if (s.phase !== 'live') runEventDaily(s, sendMail, at); // 켜진 이벤트의 하루 한 번 우편
  for (const n of done) s.noticeQueue.push({ id: `lesson_${n.id}`, title: `🎓 레슨 완료: ${n.name}`, body: '레슨이 끝났어요. 다음 레슨을 시작해 볼까요? (메뉴 → 🎓 레슨 맵)', speaker: '매니저' });
  return { lessons: done, days };
}
