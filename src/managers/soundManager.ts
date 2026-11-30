// 사운드 매니저: 배경음악을 이벤트로 고른다.
// - 화면(App)은 지금 장면만 알리고('ui:scene'), 게임 로직은 단계 전환만 알린다('phase:change').
// - 어떤 곡을 틀지는 여기서만 정한다. 새 장면 · 새 곡을 더할 때 이 파일만 고친다.
import { on } from '../core/bus';
import type { Phase } from '../game/types';
import { playBgm } from '../ui/sound';

type Scene = 'title' | 'game' | 'finale' | 'silent';
let scene: Scene = 'title';
let phase: Phase | null = null;

export function bgmFor(sc: Scene, ph: Phase | null): 'room' | 'live' | 'finale' | '' {
  if (sc === 'finale') return 'finale';
  if (sc === 'silent') return '';
  if (sc === 'game' && ph === 'live') return 'live';
  return 'room';
}
const apply = () => playBgm(bgmFor(scene, phase));

/** 앱 시작 때 한 번. 돌려준 함수로 구독을 끊는다 */
export function startSoundManager() {
  const offs = [
    on('ui:scene', (e) => { scene = e.scene; if (e.phase) phase = e.phase; apply(); }),
    on('phase:change', (e) => { phase = e.to; apply(); }),
  ];
  return () => offs.forEach((off) => off());
}
