// 화면에서 소리를 낼 때 쓰는 함수. 소리 모듈을 직접 부르지 않고 이벤트로 알린다 (src/managers/soundManager 가 재생).
// 버튼 누르는 '톡' 소리는 사운드 매니저가 모든 버튼에서 알아서 낸다:
//   - 다른 소리를 내려면 버튼에 data-sfx="levelup" 처럼, 소리를 끄려면 data-sfx="off" (자식까지 적용)
import { emit, type SoundCue, type VoiceKey } from '../core/bus';

export const cue = (name: SoundCue, arg?: number | string) => emit('sound', { cue: name, arg });
export const voice = (char: string, key: VoiceKey, minGap?: number) => emit('voice', { char, key, minGap });
