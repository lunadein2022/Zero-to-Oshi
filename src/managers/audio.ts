// WebAudio 효과음 + BGM 관리 (파일 없이 합성)
import { degreeSemis, isFillBar, stepSec, type Song } from '../data/songs';
let ctx: AudioContext | null = null;
let master: GainNode | null = null; // 효과음 (설정의 효과음 크기)
let music: GainNode | null = null; // 리듬 곡 (설정의 배경음악 크기)
let drums: GainNode | null = null; // 리듬 게임 드럼 (설정의 효과음 크기, 압축기 없이)
/** 리듬 타격음 · 싱크 틱 크기: 노래 위에서도 또렷하게 크게 (넘치는 부분은 리미터가 잡는다) */
const DRUM_LOUD = 1.9;
let bgmVol = 0.8, sfxVol = 1; // 0~1, 설정에서 바꾼다
let enabled = true;
let bgmEl: HTMLAudioElement | null = null;
let bgmName = '';
let unlocked = false;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    // 크고 시원하게: 효과음을 크게 내되, 압축기로 여러 소리가 겹쳐도 찢어지지 않게 한다
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18;
    const out = ctx.createGain();
    out.gain.value = 1.35;
    comp.connect(out).connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.95 * sfxVol;
    master.connect(comp);
    music = ctx.createGain();
    music.gain.value = bgmVol;
    music.connect(comp);
    // 리듬 타격음 채널: 반응이 가장 빨라야 한다. 압축기 · 리미터는 소리를 미리 보고(앞서 읽기) 처리해서 그만큼 늦게 내보내므로 쓰지 않고,
    // 넘치는 부분만 곡선으로 부드럽게 눌러 주는 웨이브셰이퍼(지연 없음) 하나만 둔다
    const lim = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.abs(x) < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((Math.abs(x) - 0.8) / 0.2)); }
    lim.curve = curve; lim.oversample = 'none';
    lim.connect(ctx.destination);
    drums = ctx.createGain();
    drums.gain.value = DRUM_LOUD * sfxVol;
    drums.connect(lim);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function setSoundEnabled(v: boolean) {
  enabled = v;
  if (!v) bgmEl?.pause();
  else if (bgmEl && unlocked) bgmEl.play().catch(() => {});
}
/** 배경음악 · 효과음 크기 (0~1). 배경음악 크기는 리듬 곡에도 같이 적용된다 */
export function setVolumes(bgm: number, fx: number) {
  bgmVol = Math.max(0, Math.min(1, bgm));
  sfxVol = Math.max(0, Math.min(1, fx));
  if (master) master.gain.value = 0.95 * sfxVol;
  if (drums) drums.gain.value = DRUM_LOUD * sfxVol;
  if (music) music.gain.value = bgmVol;
  if (bgmEl && !fading) setVol(bgmEl, bgmTarget * bgmVol);
}
export function unlockAudio() {
  if (unlocked) { kickAudio(); return; }
  unlocked = true;
  ac();
  preloadSamples();
  if (bgmEl) setVol(bgmEl, volOf(bgmEl)); // 오디오가 생겼으니 배경음악을 Web Audio 크기 조절로 옮긴다
  kickAudio();
}
/**
 * 사용자가 화면을 만질 때마다: 멈춰 있는 오디오를 다시 깨운다.
 * - iPhone Safari 는 터치를 '뗄 때'(touchend · click)만 소리를 허락하고, 처음 시도가 막히면 그대로 멈춰 있다 → 매번 다시 시도
 * - 오디오 장치(AudioContext)가 잠들어 있으면 배경음악도 Web Audio 로 흐르므로 같이 소리가 안 난다 → resume
 */
export function kickAudio() {
  if (!unlocked || document.hidden) return;
  if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
  if (enabled && bgmEl && bgmEl.paused) bgmEl.play().catch(() => {});
}
/** 앱이 뒤로 가면(홈 화면 · 다른 앱) 배경음악을 멈추고, 돌아오면 다시 */
export function onVisibility(hidden: boolean) {
  if (hidden) { bgmEl?.pause(); return; }
  kickAudio();
}
export const audioUnlocked = () => unlocked;

// ===== 녹음 효과음 (public/audio/sfx, 사용자가 준 파일을 앞 무음을 잘라 넣었다) =====
// hit: 카툰 '퍽' (리듬 타격음 기본) · pop1~3: 반짝 '퐁' 세 음 (리듬 '반짝' 타격음 · 애교 탭, 차례로 올라간다)
// smack: 보너스 '짝!' (10콤보 · 업글 성공) · slam: 쾅! (리듬 풀콤보 · 방송 필살기 PERFECT · 굿즈 폭발)
// collect: 반짝 줍기 (보상 받기) · tip: 후원 '띠링' · reveal: 공개 (뽑기 결과 · 업글 결과)
// swipe: '휙' (리듬 플릭 · 굿즈 밀어 바꾸기)
// redeem: 교환 '찰랑' (사기 · 제작 · 레슨 시작) · bonus: 보너스 저장 (강화 · 완료) · msg1: 미션 달성 알림 · msg2: 팔로우 알림
export type Sample = 'swipe' | 'hit' | 'pop1' | 'pop2' | 'pop3' | 'smack' | 'slam' | 'collect' | 'tip' | 'reveal' | 'redeem' | 'bonus' | 'msg1' | 'msg2' | 'fanfare' | 'victory';
const SAMPLE_FILE: Record<Sample, string> = {
  swipe: 'swipe.wav', hit: 'hit.wav', pop1: 'pop1.wav', pop2: 'pop2.wav', pop3: 'pop3.wav', smack: 'smack.mp3', slam: 'slam.mp3', collect: 'collect.mp3', tip: 'tip.mp3',
  reveal: 'reveal.mp3', redeem: 'redeem.mp3', bonus: 'bonus.mp3', msg1: 'msg1.mp3', msg2: 'msg2.mp3',
  fanfare: 'fanfare.mp3', victory: 'victory.mp3', // 사용자가 준 곡: 뽑기 결과 반짝 팡파레 · 방종 결산 승리 징글
};
/** 파일마다 크기 맞춤 (모두 -1dBFS 로 맞춘 뒤, 들리는 크기를 비슷하게) */
const SAMPLE_GAIN: Record<Sample, number> = {
  swipe: 0.8, hit: 0.85, pop1: 1, pop2: 1, pop3: 1, smack: 0.75, slam: 0.7, collect: 0.95, tip: 0.85, reveal: 0.9, redeem: 0.95, bonus: 0.8, msg1: 0.9, msg2: 0.9, fanfare: 0.75, victory: 0.7,
};
const POPS: Sample[] = ['pop1', 'pop2', 'pop3'];
/** 지금 연주 중인 리듬 곡이 시작된 오디오 시각 (곡이 없으면 null) */
let songT0: number | null = null;
let popI = 0;
/** 반짝 '퐁': 부를 때마다 세 음을 차례로 (도 · 레 · 미처럼 올라간다) */
export function pop(vol = 1, bus: 'sfx' | 'rhythm' = 'sfx', when?: number, at?: number) { const ok = playSample(POPS[popI % 3], { vol, bus, when, at }); popI++; return ok; }
const samples = new Map<Sample, AudioBuffer>();
/** 곡에 맞춰 미리 예약한 타격음: 울릴 시각 · 끄는 법 (곡을 멈추거나 노트를 놓치면 아직 안 울린 것을 끈다) */
const booked = new Map<object, { when: number; at: number; stop: () => void }>();
function cancelBooked() { for (const b of booked.values()) b.stop(); booked.clear(); }
/** 아직 울리지 않은 예약 타격음을 끈다 (놓친 순간 부른다: 다음 노트들이 미리 울리지 않게). 끈 것들의 곡 안 시각(초)을 돌려준다 */
export function cancelUpcomingHits(): number[] {
  const c = ctx, out: number[] = [];
  if (!c) return out;
  for (const [k, b] of booked) if (b.when > c.currentTime + 0.003) { b.stop(); booked.delete(k); if (b.at >= 0) out.push(b.at); }
  return out;
}
let samplesAsked = false;
/** 첫 터치 때 한 번 받아 둔다 (작다: 모두 합쳐 100KB 남짓) */
function preloadSamples() {
  const c = ac();
  if (!c || samplesAsked) return;
  samplesAsked = true;
  for (const [k, f] of Object.entries(SAMPLE_FILE) as [Sample, string][]) {
    fetch(`${import.meta.env.BASE_URL}audio/sfx/${f}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(b, res, rej)))
      .then((buf) => { samples.set(k, buf); }).catch(() => { /* 못 받으면 합성음으로 대신한다 */ });
  }
}
/** 녹음 효과음을 바로 울린다. 아직 못 받았으면 false (부른 쪽이 합성음으로 대신) */
/** when: 오디오 시계로 이 시각에 울린다 (곡에 맞춰 미리 예약). 예약한 소리는 곡을 멈추면 같이 끈다 */
export function playSample(name: Sample, opts: { vol?: number; rate?: number; bus?: 'sfx' | 'rhythm'; skip?: number; when?: number; at?: number } = {}): boolean {
  if (!enabled) return true;
  const c = ac();
  const buf = samples.get(name);
  const bus = opts.bus === 'rhythm' ? drums ?? master : master;
  if (!c || !buf || !bus) { preloadSamples(); return false; }
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buf;
  if (opts.rate) src.playbackRate.value = opts.rate;
  g.gain.value = SAMPLE_GAIN[name] * (opts.vol ?? 1);
  src.connect(g).connect(bus);
  src.onended = () => { g.disconnect(); booked.delete(src); };
  if (opts.when !== undefined) booked.set(src, { when: opts.when, at: opts.at ?? -1, stop: () => { try { src.stop(); } catch { /* 이미 끝남 */ } } });
  src.start(opts.when ?? 0, opts.skip ?? 0); // skip: 앞부분을 건너뛴다 ('휙'은 차오르는 부분을 줄여 바로 들리게)
  return true;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number; attack?: number } = {}) {
  if (!enabled) return;
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
  const v = opts.vol ?? 0.25;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + (opts.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
function noise(dur: number, vol = 0.15, at = 0, hp = 2000) {
  if (!enabled) return;
  const c = ac();
  if (!c || !master) return;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(c.currentTime + at);
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
/** 쿵: 짧은 저음 펀치 (타격감) */
const kick = (vol = 0.5, at = 0, from = 160) => tone(from, 0.2, { type: 'sine', vol, at, slide: 0.28, attack: 0.002 });
/** 촥: 반짝이는 심벌 */
const crash = (vol = 0.18, at = 0, len = 0.6) => noise(len, vol, at, 4500);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const up = (i: number) => PENTA[Math.min(PENTA.length - 1, Math.max(0, i))];
export const sfx = {
  // ===== 리듬: 좋은 판정일수록 더 화려하게 =====
  /** PERFECT: 쿵 + 밝은 3화음 찰랑 + 반짝 */
  rPerfect: (combo = 0) => {
    const b = 79 + up(combo % 8) % 12;
    kick(0.42);
    [0, 4, 7, 12].forEach((d, i) => tone(NOTE(b + d), 0.16, { type: 'triangle', vol: 0.2, at: i * 0.018 }));
    tone(NOTE(b + 24), 0.22, { type: 'sine', vol: 0.12, at: 0.03 });
    crash(0.1, 0, 0.22);
  },
  /** GREAT: 쿵 + 두 음 찰랑 */
  rGreat: (combo = 0) => {
    const b = 76 + up(combo % 8) % 12;
    kick(0.32);
    tone(NOTE(b), 0.12, { type: 'triangle', vol: 0.2 }); tone(NOTE(b + 7), 0.14, { type: 'triangle', vol: 0.16, at: 0.03 });
  },
  /** GOOD: 톡 한 음 */
  rGood: () => { tone(NOTE(72), 0.1, { type: 'square', vol: 0.12 }); kick(0.18, 0, 120); },
  /** MISS: 둔탁한 퉁 */
  rMiss: () => { tone(130, 0.16, { type: 'sine', vol: 0.12, slide: 0.6 }); noise(0.06, 0.05, 0, 400); }, // 곡을 깨지 않게 작고 둔하게
  // ===== 굿즈 맞추기: 뽀글뽀글 터지는 소리, 연쇄일수록 높아진다 =====
  /** 터짐(chain: 연쇄 단계, combo: 콤보) */
  mPop: (chain = 1, combo = 0) => {
    const b = 67 + up(chain - 1 + Math.min(6, combo));
    tone(NOTE(b) / 2, 0.12, { type: 'sine', vol: 0.4, slide: 3.2, attack: 0.002 }); // 뽁
    tone(NOTE(b), 0.18, { type: 'triangle', vol: 0.22, at: 0.04 });
    tone(NOTE(b + 12), 0.14, { type: 'sine', vol: 0.12, at: 0.08 });
    noise(0.05, 0.18, 0, 2500);
    kick(0.3);
    if (chain >= 3) { crash(0.14, 0.05, 0.4); [0, 4, 7, 12].forEach((d, i) => tone(NOTE(b + 12 + d), 0.12, { type: 'triangle', vol: 0.12, at: 0.1 + i * 0.04 })); }
  },
  /** 특수 굿즈 터짐: 휘잉-콰광 */
  mBlast: () => {
    tone(220, 0.35, { type: 'sawtooth', vol: 0.12, slide: 4 });
    noise(0.5, 0.3, 0.12, 900); kick(0.6, 0.12, 120); crash(0.2, 0.12, 0.8);
    [72, 76, 79, 84, 88, 91].forEach((n, i) => tone(NOTE(n), 0.14, { type: 'triangle', vol: 0.14, at: 0.16 + i * 0.035 }));
  },
  /** 헛수: 뿌웅 */
  mFail: () => { tone(330, 0.12, { type: 'square', vol: 0.1, slide: 0.7 }); tone(250, 0.16, { type: 'square', vol: 0.1, at: 0.11, slide: 0.7 }); },
  // ===== 글자 퍼즐: 마림바 톡톡, 콤보마다 음계가 올라간다 =====
  tRight: (combo = 0) => {
    const n = NOTE(72 + up(combo % 10));
    tone(n, 0.18, { type: 'sine', vol: 0.32, attack: 0.002 }); tone(n * 4, 0.05, { type: 'sine', vol: 0.08 });
    noise(0.03, 0.2, 0, 6000); kick(0.2, 0, 200);
  },
  tWrong: () => { tone(160, 0.2, { type: 'square', vol: 0.14 }); tone(155, 0.2, { type: 'square', vol: 0.1, at: 0.01 }); },
  /** 문장 완성: 차라랑 글리산도 */
  tClear: () => { [72, 74, 76, 79, 81, 84, 86, 88, 91].forEach((n, i) => tone(NOTE(n), 0.16, { type: 'triangle', vol: 0.16, at: i * 0.03 })); crash(0.16, 0.2, 0.6); kick(0.4, 0.2); },
  /** 콤보 폭발 (가운데 큰 글씨와 함께): 화음 팡 + 쿵 + 촥 */
  burst: (n = 2) => {
    const b = 72 + Math.min(12, Math.floor(n / 2));
    kick(0.7); crash(0.24, 0, 0.9);
    [0, 4, 7, 12, 16].forEach((d) => { tone(NOTE(b + d), 0.45, { type: 'square', vol: 0.07 }); tone(NOTE(b + d), 0.5, { type: 'triangle', vol: 0.1 }); });
    [12, 16, 19, 24].forEach((d, i) => tone(NOTE(b + d), 0.12, { type: 'sine', vol: 0.12, at: 0.12 + i * 0.05 }));
  },
  /** 뽑기 기계 돌아가는 소리: 딸깍딸깍 상승 + 마지막 휘잉 */
  gachaSpin: (big: boolean) => {
    const n = big ? 22 : 13;
    for (let i = 0; i < n; i++) {
      tone(NOTE(55 + i * (big ? 1 : 1.4)), 0.07, { type: 'square', vol: 0.06, at: i * 0.075 });
      noise(0.05, 0.07, i * 0.075, 3500 + i * 150);
    }
    tone(300, 0.5, { type: 'sawtooth', vol: 0.07, at: n * 0.075, slide: 5 });
    noise(0.5, 0.12, n * 0.075, 1500);
  },
  /** 뽀용! 카드가 튀어나오는 소리 (k가 클수록 음이 높아짐) */
  boing: (k = 0) => {
    const f = 240 + (k % 10) * 28;
    tone(f, 0.22, { type: 'sine', vol: 0.22, slide: 2.4, attack: 0.004 });
    tone(f * 2, 0.14, { type: 'triangle', vol: 0.09, at: 0.04, slide: 1.5 });
  },
  /** 촤라라~ 반짝이는 가루 쏟아지는 소리 */
  shower: (amt = 1) => {
    for (let i = 0; i < 16 * amt; i++) tone(1800 + Math.random() * 3600, 0.09, { type: 'sine', vol: 0.05, at: i * 0.04 });
    noise(0.7, 0.07 * amt, 0, 5500);
  },
  /** SSR 대박 팡파레 */
  ssr: () => {
    tone(110, 0.7, { type: 'sawtooth', vol: 0.14, slide: 0.5 });
    noise(0.6, 0.2, 0, 1200);
    [72, 76, 79, 84, 88, 91, 96, 100].forEach((n, i) => tone(NOTE(n), 0.28, { type: 'triangle', vol: 0.14, at: 0.1 + i * 0.08 }));
    [72, 76, 79, 84].forEach((n) => tone(NOTE(n), 1.2, { type: 'sine', vol: 0.1, at: 0.8 }));
    sfx.shower(2);
    window.setTimeout(() => sfx.shower(2), 500);
  },
  tap: () => tone(880, 0.06, { type: 'triangle', vol: 0.12 }),
  chat: () => tone(1320, 0.05, { type: 'sine', vol: 0.06 }),
  hit: (combo: number) => {
    const base = 72 + Math.min(combo, 12);
    tone(NOTE(base), 0.09, { type: 'square', vol: 0.09 });
    tone(NOTE(base + 7), 0.12, { type: 'triangle', vol: 0.12, at: 0.05 });
  },
  miss: () => tone(220, 0.18, { type: 'sawtooth', vol: 0.08, slide: 0.6 }),
  block: () => { noise(0.12, 0.12, 0, 800); tone(160, 0.15, { type: 'square', vol: 0.08, slide: 0.5 }); },
  follow: () => [76, 79, 84].forEach((n, i) => tone(NOTE(n), 0.18, { type: 'triangle', vol: 0.14, at: i * 0.07 })),
  tip: () => { [84, 88, 91, 96].forEach((n, i) => tone(NOTE(n), 0.2, { type: 'sine', vol: 0.14, at: i * 0.05 })); noise(0.25, 0.04, 0.05, 6000); },
  combo: (n: number) => { tone(NOTE(84 + Math.min(n, 12)), 0.2, { type: 'square', vol: 0.08 }); tone(NOTE(91 + Math.min(n, 12)), 0.25, { type: 'triangle', vol: 0.1, at: 0.06 }); },
  perfect: () => { [72, 76, 79, 84, 88].forEach((n, i) => tone(NOTE(n), 0.22, { type: 'triangle', vol: 0.13, at: i * 0.04 })); noise(0.4, 0.05, 0.1, 5000); },
  good: () => [72, 79].forEach((n, i) => tone(NOTE(n), 0.16, { type: 'triangle', vol: 0.12, at: i * 0.06 })),
  card: () => { tone(NOTE(67), 0.12, { type: 'triangle', vol: 0.12 }); tone(NOTE(74), 0.2, { type: 'triangle', vol: 0.12, at: 0.08 }); },
  raid: () => { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), 0.16, { type: 'square', vol: 0.07, at: i * 0.05 })); noise(0.6, 0.06, 0.2, 3000); },
  levelup: () => [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => tone(NOTE(n), 0.18, { type: 'triangle', vol: 0.13, at: i * 0.08 })),
  grade: (g: string) => {
    const seq = g === 'S' ? [72, 76, 79, 84, 88, 91] : g === 'A' ? [72, 76, 79, 84] : g === 'B' ? [72, 76, 79] : [67, 64];
    seq.forEach((n, i) => tone(NOTE(n), 0.22, { type: 'triangle', vol: 0.14, at: i * 0.09 }));
    if (g === 'S') noise(0.6, 0.06, 0.4, 5000);
  },
  coin: () => { tone(NOTE(88), 0.06, { type: 'square', vol: 0.07 }); tone(NOTE(95), 0.18, { type: 'square', vol: 0.07, at: 0.06 }); },
  mission: () => [79, 84, 88].forEach((n, i) => tone(NOTE(n), 0.14, { type: 'sine', vol: 0.15, at: i * 0.06 })),
  live: () => { tone(NOTE(60), 0.12, { type: 'square', vol: 0.08 }); tone(NOTE(72), 0.3, { type: 'square', vol: 0.08, at: 0.1 }); },
  // 말할 때 나오는 짧은 목소리 블립 (캐릭터별 음높이)
  blip: (pitch: number) => tone(pitch * (0.9 + Math.random() * 0.25), 0.05, { type: 'square', vol: 0.035, attack: 0.004 }),
};

// ===== BGM =====
export type BgmName = 'room' | 'live' | 'finale' | 'street' | 'collab' | 'crisis' | '';
export function playBgm(name: BgmName) {
  if (name === bgmName) return;
  bgmName = name;
  const prev = bgmEl;
  if (prev) fade(prev, 0, 400, () => prev.pause());
  if (!name) { bgmEl = null; return; }
  const el = new Audio(`${import.meta.env.BASE_URL}audio/bgm_${name}.mp3`);
  el.loop = true;
  setVol(el, 0);
  bgmEl = el;
  if (enabled && unlocked) el.play().catch(() => {});
  bgmTarget = name === 'live' || name === 'collab' ? 0.32 : 0.38;
  fade(el, bgmTarget * bgmVol, 700);
}
let bgmTarget = 0.38;
let fading = 0;
// ===== 배경음악 크기 =====
// 아이폰(iOS)은 <audio> 의 volume 을 자바스크립트로 바꿀 수 없다(늘 1). 그래서 크기 슬라이더 · 리듬 게임 중 끄기가 먹지 않았다.
// 오디오가 준비되면 배경음악을 Web Audio(createMediaElementSource → GainNode)로 보내 거기서 크기를 바꾼다. 준비 전엔 volume 으로.
const bgmVols = new WeakMap<HTMLAudioElement, number>();
const bgmGains = new WeakMap<HTMLAudioElement, GainNode>();
function bgmGain(el: HTMLAudioElement): GainNode | null {
  if (!ctx) return null;
  let g = bgmGains.get(el);
  if (!g) {
    try {
      const src = ctx.createMediaElementSource(el);
      g = ctx.createGain();
      g.gain.value = bgmVols.get(el) ?? 0;
      src.connect(g).connect(ctx.destination);
      el.volume = 1;
      bgmGains.set(el, g);
    } catch { return null; }
  }
  return g;
}
const volOf = (el: HTMLAudioElement) => bgmVols.get(el) ?? el.volume;
function setVol(el: HTMLAudioElement, v: number) {
  v = Math.max(0, Math.min(1, v));
  bgmVols.set(el, v);
  const g = bgmGain(el);
  if (g) g.gain.value = v;
  else el.volume = v;
}
function fade(el: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const from = volOf(el);
  const t0 = performance.now();
  fading++;
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    setVol(el, from + (to - from) * k);
    if (k < 1) requestAnimationFrame(step);
    else { fading--; done?.(); }
  };
  requestAnimationFrame(step);
}

// ===== 캐릭터 음성 (public/voice/{char}_{key}.mp3) =====
import type { VoiceKey } from '../core/bus';
export type { VoiceKey };
let voiceEl: HTMLAudioElement | null = null;
let voiceAt = 0;
let voiceOn = true;
export function setVoiceEnabled(v: boolean) { voiceOn = v; if (!v) voiceEl?.pause(); }
export function say(char: string, key: VoiceKey, minGap = 1500) {
  if (!enabled || !voiceOn || !unlocked) return;
  const now = performance.now();
  if (now - voiceAt < minGap) return;
  voiceAt = now;
  try {
    voiceEl?.pause();
    voiceEl = new Audio(`${import.meta.env.BASE_URL}voice/${char}_${key}.mp3`);
    voiceEl.volume = 0.9;
    voiceEl.play().catch(() => {});
  } catch { /* 무시 */ }
}

// ===== 리듬 게임 드럼 타격음 =====
// 노트를 치면 효과음 대신 드럼(킥 · 스네어 · 하이햇 · 크래시)이 울린다. 노트마다 곡의 그 순간 실제 타악기에 맞춘 종류를 쓴다.
// 누른 순간 바로 울린다. (예전엔 박보다 40ms 안으로 일찍 치면 박까지 기다렸다 울렸는데, 폰에서는 출력 지연에 더해져 소리가 늦게 들렸다)
function noiseAt(c: BaseAudioContext, dest: AudioNode, when: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q = 0.7, atk = 0.0005) {
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + atk); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(f).connect(g).connect(dest); src.start(when); src.stop(when + dur + 0.02);
}
function toneAt(c: BaseAudioContext, dest: AudioNode, when: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, atk = 0.001) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), when + dur * 0.6);
  g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + atk); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g).connect(dest); o.start(when); o.stop(when + dur + 0.02);
}
/** 드럼 한 번. kind 0 킥 · 1 스네어 · 2 하이햇 · 3 크래시, vel 0~1 */
export function drum(kind: number, vel = 1) {
  if (!enabled) return;
  const c = ac();
  if (!c || !master) return;
  const now = c.currentTime;
  const when = now;
  drumAt(c, kind, vel, when);
}
function drumAt(c: AudioContext, kind: number, vel: number, when: number) {
  const bus = drums ?? master;
  if (!bus) return;
  const now = c.currentTime;
  const out = c.createGain();
  out.gain.value = Math.max(0.2, Math.min(1, vel));
  out.connect(bus);
  synthDrum(c, out, kind, when);
  window.setTimeout(() => out.disconnect(), (when - now + 1.2) * 1000);
}
/**
 * 드럼 소리 합성. '착! 탁!' 하고 또렷하게: 0.5ms 안에 솟는 어택 + 짧고 밝은 꼬리, 모든 드럼에 아주 짧은 '딸깍'(클릭)을 겹친다.
 * 0 킥 · 1 스네어 · 2 하이햇 · 3 크래시
 */
export function synthDrum(c: BaseAudioContext, out: AudioNode, kind: number, when: number) {
  if (kind === 0) { // 킥: 짧게 '퉁' + 비터 '딱'
    toneAt(c, out, when, 'sine', 190, 52, 0.17, 1, 0.0008);
    toneAt(c, out, when, 'triangle', 1300, 420, 0.014, 0.28, 0.0003);
    noiseAt(c, out, when, 0.008, 0.6, 'highpass', 3500);
  } else if (kind === 1) { // 스네어: '착!' 밝은 잡음이 확 터지고 빨리 사라진다
    noiseAt(c, out, when, 0.11, 0.6, 'highpass', 2800);
    noiseAt(c, out, when, 0.05, 0.32, 'bandpass', 6000, 1);
    toneAt(c, out, when, 'triangle', 270, 205, 0.06, 0.3, 0.0005);
    noiseAt(c, out, when, 0.004, 0.4, 'highpass', 8000, 0.7, 0.0002);
  } else if (kind === 2) { // 하이햇: '칙' 아주 짧고 높게
    noiseAt(c, out, when, 0.03, 0.6, 'highpass', 9000, 0.7, 0.0003);
    noiseAt(c, out, when, 0.018, 0.3, 'bandpass', 12000, 2, 0.0003);
  } else { // 크래시: '촤앙' 밝게 퍼지고 + 킥
    noiseAt(c, out, when, 0.8, 0.5, 'highpass', 6000, 0.7, 0.0008);
    noiseAt(c, out, when, 0.35, 0.25, 'bandpass', 9500, 0.8);
    noiseAt(c, out, when, 0.006, 0.5, 'highpass', 4000);
    toneAt(c, out, when, 'sine', 180, 52, 0.17, 0.9, 0.0008);
  }
}

// ===== 리듬 게임 '반짝' 타격음 (기본) =====
// 사용자가 보낸 리듬 게임 녹화(2분)에서 타격 순간 167곳의 소리를 겹쳐 재 보니, 타격 직후 45ms 동안 8~16kHz 가 3~4dB 솟고
// 7.4k · 10.3k · 12.4kHz 근처에 금속성 봉우리가 있었다. 저음 · 중음은 거의 늘지 않았다 → 드럼의 '쿵 탁'이 아니라 짧고 높은 '칭/찰칵'.
// 그 특징에 맞춰 새로 합성한다: 아주 높은 잡음 '찰' + 짧은 금속 배음 '칭' + 아주 작은 저음 '톡'.
export type HitSe = 'tap' | 'flick' | 'tail' | 'empty' | 'star';
/** 리듬 타격음 '퍽' (기본, 녹음 파일). 판정이 낮을수록 작고 조금 낮게, 플릭은 높게, 롱노트 끝은 가볍게. 10콤보마다 '짝!' */
/** 리듬 플릭: '휙' (차오르는 앞부분 80ms 를 건너뛰어 그은 순간 들리게) */
const swish = () => playSample('swipe', { vol: 0.7, bus: 'rhythm', skip: 0.08 });
export function toonHit(type: HitSe, vel = 1) {
  if (type === 'flick') swish();
  const ok = type === 'star' ? playSample('smack', { vol: 0.5, bus: 'rhythm' })
    : type === 'empty' ? playSample('hit', { vol: 0.22, rate: 1.3, bus: 'rhythm' })
    : type === 'tail' ? playSample('hit', { vol: 0.5, rate: 1.25, bus: 'rhythm' })
    : playSample('hit', { vol: Math.max(0.5, Math.min(1, vel)), rate: type === 'flick' ? 1.15 : vel >= 1 ? 1 : vel >= 0.8 ? 0.97 : 0.93, bus: 'rhythm' });
  if (!ok) hitSe(type, vel); // 파일을 아직 못 받았으면 합성음
}
/** 리듬 타격음 '반짝' (녹음 파일 Shiny Pop 1~3): 칠 때마다 세 음이 차례로. 판정이 낮을수록 작게, 10콤보마다 '짝!' */
export function sparkHit(type: HitSe, vel = 1) {
  if (type === 'flick') swish();
  const ok = type === 'star' ? playSample('smack', { vol: 0.5, bus: 'rhythm' })
    : type === 'empty' ? playSample('pop3', { vol: 0.2, rate: 0.8, bus: 'rhythm' })
    : type === 'tail' ? playSample('pop3', { vol: 0.5, rate: 1.2, bus: 'rhythm' })
    : pop(Math.max(0.45, Math.min(1, vel)) * (type === 'flick' ? 1 : 0.9), 'rhythm');
  if (!ok) hitSe(type, vel);
}

/**
 * 타격음을 곡의 그 박(곡 안 at 초)에 미리 예약한다. 곡과 같은 오디오 시계로 울리므로 폰의 소리 출력 지연이 곡과 똑같이 붙어서,
 * 노트에 맞춰 누르면 타격음이 노래 박에 딱 맞게 들린다 (누른 뒤에 내면 출력 지연만큼 늦게 들린다).
 * 이미 지난 시각이거나 곡이 없으면 false (부른 쪽이 누를 때 낸다)
 */
export function hitAt(kit: 'toon' | 'spark' | 'drum', type: HitSe, at: number, drumKind = 0): boolean {
  if (!enabled) return true;
  const c = ac();
  if (!c || songT0 === null) return false;
  const when = songT0 + at;
  if (when < c.currentTime + 0.01) return false;
  if (kit === 'drum') {
    const bus = drums ?? master;
    if (!bus) return false;
    const out = c.createGain(); out.gain.value = 1; out.connect(bus);
    synthDrum(c, out, type === 'tail' ? 2 : drumKind, when);
    booked.set(out, { when, at, stop: () => out.disconnect() });
    window.setTimeout(() => { out.disconnect(); booked.delete(out); }, (when - c.currentTime + 1.5) * 1000);
    return true;
  }
  if (kit === 'spark') return type === 'tail' ? playSample('pop3', { vol: 0.5, rate: 1.2, bus: 'rhythm', when, at }) : pop(0.9, 'rhythm', when, at);
  return type === 'tail' ? playSample('hit', { vol: 0.5, rate: 1.25, bus: 'rhythm', when, at }) : playSample('hit', { vol: 1, bus: 'rhythm', when, at });
}
/** type: 노트 종류, vel: 판정 세기(PERFECT 1 · GREAT 0.8 · GOOD 0.6) */
export function hitSe(type: HitSe, vel = 1) {
  if (!enabled) return;
  const c = ac();
  if (!c || !master) return;
  const now = c.currentTime;
  const when = now;
  const bus = drums ?? master;
  const out = c.createGain();
  out.gain.value = type === 'empty' ? 0.3 : Math.max(0.35, Math.min(1, vel));
  out.connect(bus);
  synthHit(c, out, type, vel, when);
  window.setTimeout(() => out.disconnect(), (when - now + 1.4) * 1000);
}
export function synthHit(c: BaseAudioContext, out: AudioNode, type: HitSe, vel: number, when: number) {
  const perfect = vel >= 1, good = vel < 0.7;
  const ring = (dur: number, vol: number, parts = [7450, 10300, 12400]) => { for (const f of parts) toneAt(c, out, when, 'sine', f, f, dur, vol, 0.0004); };
  if (type === 'empty') { noiseAt(c, out, when, 0.025, 0.5, 'highpass', 9000, 0.7, 0.0003); return; }
  // 공통 '찰': 아주 높은 잡음이 0.3ms 안에 솟고 짧게
  noiseAt(c, out, when, good ? 0.05 : 0.085, 0.55, 'highpass', good ? 6000 : 8500, 0.7, 0.0003);
  noiseAt(c, out, when, 0.045, 0.32, 'bandpass', 11000, 1.4, 0.0003);
  toneAt(c, out, when, 'sine', 150, 60, 0.05, 0.32, 0.0005); // 손끝에 닿는 '톡'
  if (!good) ring(perfect ? 0.12 : 0.07, perfect ? 0.1 : 0.06, perfect ? [7450, 10300, 12400] : [7450, 10300]);
  if (type === 'flick') { // '휙': 잡음이 낮은 데서 높은 데로 쓸려 올라간다
    const n = Math.floor(c.sampleRate * 0.16), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 2.2;
    f.frequency.setValueAtTime(1800, when); f.frequency.exponentialRampToValueAtTime(11000, when + 0.14);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(0.5, when + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    src.connect(f).connect(g).connect(out); src.start(when); src.stop(when + 0.18);
  } else if (type === 'tail') { // 롱노트 끝: '치잉' 길게 울리는 배음
    ring(0.32, 0.09, [5590, 7450, 9940, 12400]);
  } else if (type === 'star') { // 10콤보마다: 반짝이는 '샤라랑' (높은 배음이 차례로)
    [6640, 7450, 8860, 9940, 11170].forEach((f, i) => toneAt(c, out, when + i * 0.035, 'sine', f, f, 0.28, 0.07, 0.0004));
    noiseAt(c, out, when, 0.45, 0.22, 'highpass', 9000, 0.7, 0.001);
  }
}

/** 싱크 틱 위에 겹치는 아주 또렷한 '틱' (높은 잡음 + 짧은 음) */
function clickAt(c: AudioContext, when: number) {
  const bus = drums ?? master;
  if (!bus) return;
  const out = c.createGain(); out.gain.value = 1; out.connect(bus);
  synthHit(c, out, 'tap', 1, when);
  window.setTimeout(() => out.disconnect(), (when - c.currentTime + 1) * 1000);
}
/**
 * 싱크 맞추기용 메트로놈: interval 초 간격으로 n번 '틱'. onReady 로 i번째 틱이 '들리는' 시각(performance ms, 게임이 계산한 값)을 준다.
 * 플레이어가 소리에 맞춰 친 시각과 이 값의 차이 = 이 기기에서 게임 시계가 소리와 어긋난 만큼 (설정의 리듬 싱크로 보정)
 */
export function playClicks(n: number, interval: number, onReady: (heard: (i: number) => number) => void): () => void {
  const c = enabled ? ac() : null;
  if (!c || !master) return () => {};
  const el = bgmEl, prevVol = el ? volOf(el) : undefined;
  let restored = false;
  if (el) fade(el, 0, 200, () => { if (!restored) el.pause(); }); // 틱 소리만 들리게 배경음악은 멈춘다
  let stopped = false;
  const restore = () => { restored = true; if (el && prevVol !== undefined && el === bgmEl) { if (enabled && unlocked) el.play().catch(() => {}); fade(el, prevVol, 400); } };
  const go = async () => {
    if (c.state !== 'running') await c.resume().catch(() => {});
    if (stopped) return;
    const t0 = c.currentTime + 0.6;
    for (let i = 0; i < n; i++) { drumAt(c, i % 4 === 0 ? 0 : 1, 1, t0 + i * interval); clickAt(c, t0 + i * interval); }
    onReady((i) => heardAt(c, t0 + i * interval));
    window.setTimeout(() => { if (!stopped) restore(); }, (0.6 + n * interval + 0.5) * 1000);
  };
  void go();
  return () => { stopped = true; restore(); };
}

// ===== 리듬 곡 시계 =====
/**
 * 오디오 시계로 t0(초)에 시작한 소리가 스피커에서 실제로 들리는 시각(performance.now 기준 ms).
 * getOutputTimestamp 는 '지금 스피커로 나가는 샘플의 오디오 시각'과 그때의 performance 시각을 함께 준다 → 출력 지연이 이미 들어 있다.
 * 부를 때마다 다시 재므로, 오디오가 잠깐 멈췄다 이어지거나(아이폰) 시계가 조금씩 어긋나도 따라간다. 지원 안 하면 예전 방식으로 어림한다.
 */
function heardAt(c: AudioContext, t0: number): number {
  const ts = (c as AudioContext & { getOutputTimestamp?: () => AudioTimestamp }).getOutputTimestamp?.();
  if (ts && ts.performanceTime && ts.contextTime) return ts.performanceTime + (t0 - ts.contextTime) * 1000;
  const lag = (c as AudioContext & { outputLatency?: number }).outputLatency || c.baseLatency || 0;
  return performance.now() + (t0 - c.currentTime + lag) * 1000;
}

// ===== 리듬 미니게임 곡 (src/data/songs.ts 악보를 그 자리에서 합성) =====
/** 곡을 지금부터 seconds 초 동안 연주한다. 돌려준 함수를 부르면 멈춘다. BGM 은 그동안 0 으로 끈다 */
/** 곡을 연주하고 멈추는 함수를 돌려준다. onStart 로 첫 박이 실제로 들리는 시각(performance.now 기준 ms)을 알려 준다 */
export function playSong(song: Song, seconds: number, onStart?: (startPerf: number, heard?: () => number) => void): () => void {
  const c = enabled ? ac() : null;
  // 곡이 나오는 동안 배경음악은 완전히 끈다(0), 끝나면 원래 크기로 되돌린다
  const el = bgmEl, prevVol = el ? volOf(el) : undefined;
  let restored = false;
  if (el) fade(el, 0, 250, () => { if (!restored) el.pause(); });
  const restore = () => { restored = true; if (el && prevVol !== undefined && el === bgmEl) { if (enabled && unlocked) el.play().catch(() => {}); fade(el, prevVol, 500); } };
  if (!c || !master) { onStart?.(performance.now()); return restore; }
  const out = c.createGain();
  out.gain.value = 0.9;
  out.connect(music ?? master);
  const t0 = c.currentTime + 0.05;
  songT0 = t0;

  // 첫 박이 스피커에서 실제로 들리는 시각 (출력 지연 포함, 부를 때마다 오디오 시계로 다시 잰다)
  onStart?.(heardAt(c, t0), () => heardAt(c, t0));
  const sec = stepSec(song);
  const steps = Math.ceil(seconds / sec);
  const osc = (type: OscillatorType, freq: number, at: number, dur: number, vol: number, slide?: number) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out); o.start(at); o.stop(at + dur + 0.02);
  };
  const hiss = (at: number, dur: number, vol: number, hp: number) => {
    const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
    src.connect(f).connect(g).connect(out); src.start(at);
  };
  const freq = (semis: number) => NOTE(song.root + semis);
  for (let i = 0; i < steps; i++) {
    const at = t0 + i * sec, bar = Math.floor(i / 16), st = i % 16, fill = isFillBar(bar);
    // 멜로디: 다음 음이 나올 때까지 길게
    const line = song.melody[bar % song.melody.length];
    const ch = line[st];
    if (ch >= '1' && ch <= '9') {
      let len = 1; while (st + len < 16 && line[st + len] === '.' && len < 4) len++;
      osc(song.lead, freq(degreeSemis(song.scale, Number(ch))), at, sec * len * 0.95, song.lead === 'sawtooth' ? 0.07 : 0.1);
    }
    // 베이스 · 화음 (마디 첫 칸과 8칸)
    if (st === 0 || st === 8) {
      const root = degreeSemis(song.scale, song.chords[bar % song.chords.length]) - 24;
      osc('triangle', freq(root), at, sec * 7.5, 0.22);
      if (st === 0) for (const d of [0, 2, 4]) osc('sine', freq(degreeSemis(song.scale, song.chords[bar % song.chords.length] + d) - 12), at, sec * 15, 0.035);
    }
    // 드럼
    if ((fill ? song.fillKick : song.kick)[st] === 'x') osc('sine', 120, at, 0.16, 0.5, 0.35);
    if ((fill ? song.fillSnare : song.snare)[st] === 'x') hiss(at, 0.12, 0.18, 1200);
    if (song.hat[st] === 'x') hiss(at, 0.04, 0.07, 7000);
  }
  let stopped = false;
  return () => {
    if (stopped) return; stopped = true;
    songT0 = null; cancelBooked();
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(0, now + 0.25);
    window.setTimeout(() => out.disconnect(), 400);
    restore();
  };
}

// ===== 리듬 미니게임 곡 파일 (public/audio/songs) =====
const trackCache = new Map<string, Promise<AudioBuffer | null>>();
/** 곡 파일을 미리 받아 둔다 (미니게임 준비 3초 동안) */
export function preloadTrack(file: string): Promise<AudioBuffer | null> {
  const c = ac();
  if (!c) return Promise.resolve(null);
  let p = trackCache.get(file);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}${file}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((buf) => new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(buf, res, rej)))
      .catch(() => { trackCache.delete(file); return null; });
    trackCache.set(file, p);
  }
  return p;
}
/** 곡 파일 재생. 받아지는 대로 시작하고, 첫 소리가 실제로 들리는 시각을 onStart 로 알린다. 돌려준 함수로 멈춘다 */
export function playTrack(file: string, onStart?: (startPerf: number, heard?: () => number) => void): () => void {
  const el = bgmEl, prevVol = el ? volOf(el) : undefined;
  let restored = false, stopped = false;
  if (el) fade(el, 0, 250, () => { if (!restored) el.pause(); });
  const restore = () => { restored = true; if (el && prevVol !== undefined && el === bgmEl) { if (enabled && unlocked) el.play().catch(() => {}); fade(el, prevVol, 500); } };
  let src: AudioBufferSourceNode | null = null, out: GainNode | null = null;
  const c = enabled ? ac() : null;
  if (!c || !master) { onStart?.(performance.now()); return restore; }
  preloadTrack(file).then(async (buf) => {
    if (stopped) return;
    if (!buf || !master) { onStart?.(performance.now()); return; } // 못 받으면 소리 없이 채보만
    // 오디오가 멈춰 있으면(아이폰은 잠깐 쉬면 멈춘다) 먼저 깨운다. 멈춘 채로 예약하면 실제 시작이 늦어져 판정이 통째로 밀린다
    if (c.state !== 'running') await c.resume().catch(() => {});
    if (stopped) return;
    out = c.createGain(); out.gain.value = 0.8; out.connect(music ?? master); // 타격음이 곡에 묻히지 않게 곡은 조금 낮게
    src = c.createBufferSource(); src.buffer = buf; src.connect(out);
    const t0 = c.currentTime + 0.08;
    src.start(t0);
    songT0 = t0;

    onStart?.(heardAt(c, t0), () => heardAt(c, t0));
  });
  return () => {
    if (stopped) return; stopped = true;
    songT0 = null; cancelBooked();
    if (out && src) { const now = c.currentTime; out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(0, now + 0.25); const s = src; window.setTimeout(() => { try { s.stop(); } catch { /* 이미 멈춤 */ } }, 300); }
    restore();
  };
}
