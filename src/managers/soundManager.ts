// 사운드 매니저: 게임의 모든 소리를 여기서만 낸다.
// - 배경음악: 화면 장면('ui:scene')과 단계 전환('phase:change')으로 고른다
// - 효과음 · 음성: 'sound' · 'voice' 이벤트를 받아 낸다 (화면은 src/ui/cue.ts 로 알리기만)
// - 버튼 '톡' 소리: 모든 버튼 누름을 한곳에서 듣는다. data-sfx="이름" 이면 그 소리, "off" 면 소리 없음
// - 리듬 곡 재생 · 소리/음성 설정 · 첫 터치 때 오디오 잠금 해제
import { on, type SoundCue } from '../core/bus';
import { SONGS } from '../data/songs';
import type { Phase } from '../game/types';
import { cancelUpcomingHits, drum, hitAt, type HitSe, playBgm, playSample, pop, sparkHit, toonHit, playClicks, playSong, playTrack, preloadTrack, say, setSoundEnabled, setVoiceEnabled, setVolumes, sfx, unlockAudio, onVisibility, type BgmName } from './audio';

type Scene = 'title' | 'game' | 'finale' | 'silent';
let scene: Scene = 'title';
let phase: Phase | null = null;
let mood: 'outing' | 'crisis' | null = null;

/**
 * 곡 고르기: 마지막 무대 > 방송 · 합방 > 외출 · 위기 > 기본(타이틀 · 홈 = ON AIR 곡)
 * - 외출(거리 · 장소): Sunny Afternoon Walk · 합방: Rivalry Rumble · 위기(번아웃 등): Rainy Window Hope
 */
export function bgmFor(sc: Scene, ph: Phase | null, md: 'outing' | 'crisis' | null = null): BgmName {
  if (sc === 'finale') return 'finale';
  if (sc === 'silent') return '';
  if (sc === 'game' && ph === 'live') return 'live';
  if (sc === 'game' && ph === 'collab') return 'collab';
  if (sc === 'game' && md === 'outing') return 'street';
  if (sc === 'game' && md === 'crisis') return 'crisis';
  return 'room';
}
const apply = () => playBgm(bgmFor(scene, phase, mood));

/** 효과음 이름 → 소리. 모든 이름이 빠짐없이 있어야 한다(타입 검사) */
export const CUES: Record<SoundCue, (arg?: number | string) => void> = {
  tap: () => sfx.tap(), chat: () => sfx.chat(), hit: (n) => sfx.hit(Number(n ?? 0)), miss: () => sfx.miss(), block: () => sfx.block(),
  follow: () => { if (!playSample('msg2', { vol: 0.8 })) sfx.follow(); }, tip: () => { if (!playSample('tip')) sfx.tip(); }, combo: (n) => sfx.combo(Number(n ?? 1)), perfect: () => sfx.perfect(), good: () => sfx.good(),
  card: () => sfx.card(), raid: () => sfx.raid(), levelup: () => sfx.levelup(), grade: (g) => sfx.grade(String(g ?? 'B')), coin: () => sfx.coin(),
  mission: () => { if (!playSample('msg1')) sfx.mission(); }, live: () => sfx.live(), blip: (p) => sfx.blip(Number(p ?? 300)), gachaSpin: (b) => sfx.gachaSpin(!!b),
  boing: (k) => sfx.boing(Number(k ?? 0)), shower: (a) => sfx.shower(Number(a ?? 1)), ssr: () => sfx.ssr(),
  fanfare: () => { if (!playSample('fanfare')) sfx.ssr(); }, victory: () => { if (!playSample('victory')) sfx.levelup(); },
  rPerfect: (c) => sfx.rPerfect(Number(c ?? 0)), rGreat: (c) => sfx.rGreat(Number(c ?? 0)), rGood: () => sfx.rGood(), rMiss: () => sfx.rMiss(),
  mPop: (a) => { const [ch, co] = String(a ?? '1:0').split(':').map(Number); sfx.mPop(ch || 1, co || 0); }, mBlast: () => sfx.mBlast(), mFail: () => sfx.mFail(),
  tRight: (c) => sfx.tRight(Number(c ?? 0)), tWrong: () => sfx.tWrong(), tClear: () => sfx.tClear(), burst: (n) => sfx.burst(Number(n ?? 2)),
  drum: (a) => { const [k, v] = String(a ?? '1:1').split(':'); drum(Number(k) || 0, Number(v) || 1); },
  toon: (a) => { const [k, v] = String(a ?? 'tap:1').split(':'); toonHit((['tap', 'flick', 'tail', 'empty', 'star'].includes(k) ? k : 'tap') as HitSe, Number(v) || 1); },
  // 녹음 효과음. 아직 못 받았으면 비슷한 합성음
  smack: () => { if (!playSample('smack')) sfx.perfect(); },
  collect: () => { if (!playSample('collect')) sfx.coin(); },
  redeem: () => { if (!playSample('redeem')) sfx.coin(); },
  bonus: () => { if (!playSample('bonus')) sfx.levelup(); },
  pop: () => { if (!pop(0.8)) sfx.blip(800); },
  slam: () => { if (!playSample('slam')) sfx.ssr(); },
  swipe: () => { if (!playSample('swipe', { vol: 0.6, skip: 0.05 })) sfx.tap(); },
  reveal: () => { if (!playSample('reveal')) sfx.good(); },
  rHit: (a) => { const [k, v] = String(a ?? 'tap:1').split(':'); sparkHit((['tap', 'flick', 'tail', 'empty', 'star'].includes(k) ? k : 'tap') as HitSe, Number(v) || 1); },
};

/** 버튼을 누르면 '톡' (또는 data-sfx 로 정한 소리) */
function onPointerDown(e: PointerEvent) {
  unlockAudio();
  const el = (e.target as Element | null)?.closest?.('button, [role="button"], a[href]') as HTMLElement | null;
  if (!el || (el as HTMLButtonElement).disabled) return;
  const pick = (el.closest('[data-sfx]') as HTMLElement | null)?.dataset.sfx;
  if (pick === 'off') return;
  (CUES[(pick as SoundCue) ?? 'tap'] ?? CUES.tap)();
}

let stopSong: (() => void) | null = null;

/** 앱 시작 때 한 번. 돌려준 함수로 구독을 끊는다 */
export function startSoundManager() {
  window.addEventListener('pointerdown', onPointerDown, true);
  // iPhone 은 손을 뗄 때 · 클릭 · 키 입력에서만 소리를 허락한다: 그때마다 오디오를 깨운다
  const wake = () => unlockAudio();
  for (const ev of ['touchend', 'click', 'keydown'] as const) window.addEventListener(ev, wake, true);
  const vis = () => onVisibility(document.hidden);
  document.addEventListener('visibilitychange', vis);
  const offs = [
    on('ui:scene', (e) => { scene = e.scene; if (e.phase) phase = e.phase; if (e.mood !== undefined) mood = e.mood; apply(); }),
    on('phase:change', (e) => { phase = e.to; apply(); }),
    on('sound', (e) => CUES[e.cue]?.(e.arg)),
    on('sound:hitAt', (e) => e.done(hitAt(e.kit, e.type, e.at, e.drum))),
    on('sound:cancelHits', (e) => e.done(cancelUpcomingHits())),
    on('voice', (e) => say(e.char, e.key, e.minGap)),
    on('settings:audio', (e) => { setSoundEnabled(e.sound); setVoiceEnabled(e.voice); setVolumes(e.bgm, e.sfx); }),
    on('song:preload', (e) => { void preloadTrack(e.file); }),
    on('song:play', (e) => { stopSong?.(); if (e.file) { stopSong = playTrack(e.file, e.onStart); return; } const song = SONGS.find((x) => x.id === e.songId); stopSong = song ? playSong(song, e.seconds, e.onStart) : null; if (!song) e.onStart?.(performance.now()); }),
    on('song:stop', () => { stopSong?.(); stopSong = null; }),
    on('sync:clicks', (e) => { stopSong?.(); stopSong = playClicks(e.n, e.interval, e.onReady); }),
  ];
  return () => { window.removeEventListener('pointerdown', onPointerDown, true); for (const ev of ['touchend', 'click', 'keydown'] as const) window.removeEventListener(ev, wake, true); document.removeEventListener('visibilitychange', vis); offs.forEach((off) => off()); };
}
