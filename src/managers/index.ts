// 매니저 시작: 게임 로직(src/game)과 화면(src/ui)은 서로를 직접 부르지 않고 이벤트 버스(src/core/bus)로 이어진다.
// - soundManager: 배경음악
// - diagnostics: 잘못된 단계 전환 기록
// 네트워크 매니저는 없다(이 게임은 서버 없이 브라우저 저장소만 쓴다). 서버가 생기면 같은 방식으로 구독하는 매니저를 더한다.
import { startDiagnostics } from './diagnostics';
import { startSoundManager } from './soundManager';

let started = false;
export function startManagers() {
  if (started) return;
  started = true;
  startSoundManager();
  startDiagnostics();
}
