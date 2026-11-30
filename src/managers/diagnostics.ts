// 진단 매니저: 상태 머신 표에 없는 전환이 일어나면 콘솔에 남긴다 (게임은 멈추지 않는다)
import { on } from '../core/bus';

export function startDiagnostics() {
  return on('phase:invalid', (e) => console.warn(`[fsm] 표에 없는 단계 전환: ${e.from} → ${e.to}`));
}
