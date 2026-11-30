// 하루 진행 단계의 상태 머신. 단계는 여기서만 바꾼다(s.phase 를 직접 바꾸지 않는다).
// 표에 없는 전환은 막지 않고(게임이 멈추지 않게) 그대로 하되, 'phase:invalid' 로 알리고 기록해 테스트에서 잡는다.
import { emit } from '../core/bus';
import type { GameState, Phase } from './types';

/** 단계 → 갈 수 있는 다음 단계 */
export const PHASE_FLOW: Record<Phase, Phase[]> = {
  day: ['studio'], // 낮 활동을 하면 방송 준비
  studio: ['live', 'collab', 'evening'], // 방송 켜기 · NPC 합방 · 휴방
  live: ['recap'], // 방종
  recap: ['evening'], // 결산 확인
  collab: ['evening', 'studio'], // 합방 정산 · 첫 판 전에 그만두기
  evening: ['night'], // 저녁 활동 하나
  night: ['day'], // 자고 다음 날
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
