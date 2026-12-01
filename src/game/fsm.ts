// 하루 진행 단계의 상태 머신. 단계는 여기서만 바꾼다(s.phase 를 직접 바꾸지 않는다).
// 표에 없는 전환은 막지 않고(게임이 멈추지 않게) 그대로 하되, 'phase:invalid' 로 알리고 기록해 테스트에서 잡는다.
import { emit } from '../core/bus';
import type { GameState, Phase } from './types';

/** 단계 → 갈 수 있는 다음 단계 */
export const PHASE_FLOW: Record<Phase, Phase[]> = {
  // 실제 시간: 'day' 가 늘 머무는 홈. 에너지가 있으면 언제든 방송, 현생 · 저녁 활동은 각자 쿨타임
  day: ['studio', 'live', 'collab'],
  studio: ['live', 'collab', 'day'], // 방송 준비 (예전 흐름 호환)
  live: ['recap'], // 방종
  recap: ['day'], // 결산 확인 → 홈
  collab: ['day', 'studio'], // 합방 정산 · 첫 판 전에 그만두기
  evening: ['day', 'night'], // (예전 세이브) 실제 시간에선 쓰지 않는다
  night: ['day'],
};
export const canGo = (from: Phase, to: Phase) => from === to || PHASE_FLOW[from].includes(to);

/** 지금까지 일어난 잘못된 전환 (테스트 · 진단용) */
export const invalidLog: { from: Phase; to: Phase }[] = [];

export function goPhase(s: GameState, to: Phase) {
  const from = s.phase;
  if (from === to) return;
  if (!canGo(from, to)) { invalidLog.push({ from, to }); emit('phase:invalid', { from, to }); }
  s.phase = to;
  emit('phase:change', { from, to, day: s.day });
}
/** 복구용 강제 전환 (세이브 불러오기 · 관리자 도구). 이유를 남긴다 */
export function forcePhase(s: GameState, to: Phase, reason: string) {
  const from = s.phase;
  if (from === to) return;
  s.phase = to;
  emit('phase:change', { from, to, day: s.day, forced: reason });
}
