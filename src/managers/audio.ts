// WebAudio 효과음 + BGM 관리 (파일 없이 합성)
import { degreeSemis, isFillBar, stepSec, type Song } from '../data/songs';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let bgmEl: HTMLAudioElement | null = null;
let bgmName = '';
let unlocked = false;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function setSoundEnabled(v: boolean) {
  enabled = v;
  if (!v) bgmEl?.pause();
  else if (bgmEl && unlocked) bgmEl.play().catch(() => {});
}
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  ac();
  if (enabled && bgmEl) bgmEl.play().catch(() => {});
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
export const sfx = {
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
export function playBgm(name: 'room' | 'live' | 'finale' | '') {
  if (name === bgmName) return;
  bgmName = name;
  const prev = bgmEl;
  if (prev) fade(prev, 0, 400, () => prev.pause());
  if (!name) { bgmEl = null; return; }
  const el = new Audio(`${import.meta.env.BASE_URL}audio/bgm_${name}.mp3`);
  el.loop = true;
  el.volume = 0;
  bgmEl = el;
  if (enabled && unlocked) el.play().catch(() => {});
  fade(el, name === 'live' ? 0.32 : 0.38, 700);
}
function fade(el: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const from = el.volume;
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
    else done?.();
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

// ===== 리듬 미니게임 곡 (src/data/songs.ts 악보를 그 자리에서 합성) =====
/** 곡을 지금부터 seconds 초 동안 연주한다. 돌려준 함수를 부르면 멈춘다. BGM 은 그동안 0 으로 끈다 */
/** 곡을 연주하고 멈추는 함수를 돌려준다. onStart 로 첫 박이 실제로 들리는 시각(performance.now 기준 ms)을 알려 준다 */
export function playSong(song: Song, seconds: number, onStart?: (startPerf: number) => void): () => void {
  const c = enabled ? ac() : null;
  // 곡이 나오는 동안 배경음악은 완전히 끈다(0), 끝나면 원래 크기로 되돌린다
  const el = bgmEl, prevVol = el?.volume;
  let restored = false;
  if (el) fade(el, 0, 250, () => { if (!restored) el.pause(); });
  const restore = () => { restored = true; if (el && prevVol !== undefined && el === bgmEl) { if (enabled && unlocked) el.play().catch(() => {}); fade(el, prevVol, 500); } };
  if (!c || !master) { onStart?.(performance.now()); return restore; }
  const out = c.createGain();
  out.gain.value = 0.9;
  out.connect(master);
  const t0 = c.currentTime + 0.05;
  // 소리가 스피커로 나오기까지의 지연(기기마다 다름)까지 더해 첫 박 시각을 알린다
  const lag = (c as AudioContext & { outputLatency?: number }).outputLatency || c.baseLatency || 0;
  onStart?.(performance.now() + (t0 - c.currentTime + lag) * 1000);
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
export function playTrack(file: string, onStart?: (startPerf: number) => void): () => void {
  const el = bgmEl, prevVol = el?.volume;
  let restored = false, stopped = false;
  if (el) fade(el, 0, 250, () => { if (!restored) el.pause(); });
  const restore = () => { restored = true; if (el && prevVol !== undefined && el === bgmEl) { if (enabled && unlocked) el.play().catch(() => {}); fade(el, prevVol, 500); } };
  let src: AudioBufferSourceNode | null = null, out: GainNode | null = null;
  const c = enabled ? ac() : null;
  if (!c || !master) { onStart?.(performance.now()); return restore; }
  preloadTrack(file).then((buf) => {
    if (stopped) return;
    if (!buf || !master) { onStart?.(performance.now()); return; } // 못 받으면 소리 없이 채보만
    out = c.createGain(); out.gain.value = 0.95; out.connect(master);
    src = c.createBufferSource(); src.buffer = buf; src.connect(out);
    const t0 = c.currentTime + 0.05;
    const lag = (c as AudioContext & { outputLatency?: number }).outputLatency || c.baseLatency || 0;
    src.start(t0);
    onStart?.(performance.now() + (t0 - c.currentTime + lag) * 1000);
  });
  return () => {
    if (stopped) return; stopped = true;
    if (out && src) { const now = c.currentTime; out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(0, now + 0.25); const s = src; window.setTimeout(() => { try { s.stop(); } catch { /* 이미 멈춤 */ } }, 300); }
    restore();
  };
}
