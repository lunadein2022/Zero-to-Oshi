// 이벤트 버스: 게임 로직은 "무슨 일이 일어났다"만 알리고(emit), 사운드 · 화면 같은 매니저가 구독(on)해서 반응한다.
// 기능을 더할 때 로직 코드를 고치지 않고 구독자만 더하면 된다.
// 게임 로직(src/game)은 이 파일만 알고, 사운드 · UI 는 모른다.
import type { CrisisId } from '../data/rules';
import type { Phase, Topic } from '../game/types';

export interface GameEvents {
  'phase:change': { from: Phase; to: Phase; day: number; forced?: string };
  'phase:invalid': { from: Phase; to: Phase };
  'live:start': { topic: Topic; day: number };
  'live:finish': { topic: Topic; grade: 'S' | 'A' | 'B' | 'C'; score: number };
  'level:up': { from: number; to: number; tierUp: boolean };
  'crisis:enter': { id: CrisisId };
  'crisis:resolve': { id: CrisisId };
  'collab:start': { rival: string };
  'collab:finish': { rival: string; win: boolean };
  // 소리: 화면은 '어떤 소리가 날 상황'만 알리고, 사운드 매니저가 실제로 낸다
  'sound': { cue: SoundCue; arg?: number | string };
  // 리듬 타격음을 곡의 그 박에 미리 예약 (곡과 같은 오디오 시계). done(false) 면 못 했다 → 누를 때 낸다
  'sound:cancelHits': { done: (ats: number[]) => void }; // 놓쳤다: 아직 안 울린 예약 타격음을 끈다. 끈 것들의 곡 안 시각을 알려 준다
  'sound:hitAt': { kit: 'toon' | 'spark' | 'drum'; type: 'tap' | 'flick' | 'tail'; at: number; drum: number; done: (ok: boolean) => void };
  'voice': { char: string; key: VoiceKey; minGap?: number };
  'song:play': { songId: string; seconds: number; file?: string; onStart?: (startPerf: number, heardAt?: () => number) => void }; // heardAt: 지금 오디오 시계로 다시 잰 첫 소리 시각(ms)
  'song:preload': { file: string };
  'song:stop': Record<string, never>;
  // 리듬 싱크 자동 맞추기: 메트로놈 n번. onReady 로 i번째 틱이 들리는 시각(performance ms)을 준다
  'sync:clicks': { n: number; interval: number; onReady: (heard: (i: number) => number) => void };
  'settings:audio': { sound: boolean; voice: boolean; bgm: number; sfx: number }; // 크기는 0~1
  // 화면 쪽에서 알리는 장면 (매니저가 배경음악 등을 고른다)
  'ui:scene': { scene: 'title' | 'game' | 'finale' | 'silent'; phase?: Phase; mood?: 'outing' | 'crisis' | null };
}
export type GameEvent = keyof GameEvents;
/** 효과음 이름 (사운드 매니저가 소리로 바꾼다) */
export type SoundCue =
  | 'tap' | 'chat' | 'hit' | 'miss' | 'block' | 'follow' | 'tip' | 'combo' | 'perfect' | 'good' | 'card' | 'raid'
  | 'levelup' | 'grade' | 'coin' | 'mission' | 'live' | 'blip' | 'gachaSpin' | 'boing' | 'shower' | 'ssr' | 'fanfare' | 'victory'
  // 미니게임: 리듬(r) · 굿즈 맞추기(m) · 글자 퍼즐(t) 각각 다른 소리, 콤보 폭발(burst)
  | 'rPerfect' | 'rGreat' | 'rGood' | 'rMiss' | 'mPop' | 'mBlast' | 'mFail' | 'tRight' | 'tWrong' | 'tClear' | 'burst'
  // 리듬 게임 드럼 타격음: arg = '종류:세기:곡 안 박자 시각' (src/managers/audio.ts drum)
  | 'drum'
  // 리듬 게임 '반짝' 타격음 (기본): arg = '종류(tap · flick · tail · empty · star):세기:곡 안 박자 시각' (audio.ts hitSe)
  | 'rHit'
  // 리듬 게임 '퍽' 타격음 (기본, 녹음 파일): arg = '종류:세기' (audio.ts toonHit)
  | 'toon'
  // 녹음 효과음: 짝!(콤보 · 업글 성공) · 반짝 줍기(보상 받기) · 교환(사기 · 제작 · 시작) · 보너스(강화 · 완료)
  | 'smack' | 'collect' | 'redeem' | 'bonus'
  // 녹음 효과음: 반짝 '퐁'(세 음 차례로) · 쾅!(풀콤보 · 필살기) · 공개(뽑기 · 업글 결과)
  | 'pop' | 'slam' | 'reveal' | 'swipe';
export type VoiceKey = 'hello' | 'tap' | 'live' | 'skill' | 'thanks' | 'lvup';
type Handler<K extends GameEvent> = (payload: GameEvents[K]) => void;

const handlers: { [K in GameEvent]?: Handler<K>[] } = {};

/** 구독. 돌려준 함수를 부르면 구독을 끊는다 */
export function on<K extends GameEvent>(type: K, fn: Handler<K>): () => void {
  const list = (handlers[type] ??= []) as Handler<K>[];
  list.push(fn);
  return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); };
}
/** 발행. 구독자 하나가 실패해도 게임 로직과 다른 구독자는 계속 간다 */
export function emit<K extends GameEvent>(type: K, payload: GameEvents[K]) {
  for (const fn of [...((handlers[type] ?? []) as Handler<K>[])]) {
    try { fn(payload); } catch (e) { console.error(`[bus] ${type} 구독자 오류`, e); }
  }
}
/** 테스트용: 모든 구독 해제 */
export function clearBus() { for (const k of Object.keys(handlers)) delete handlers[k as GameEvent]; }
