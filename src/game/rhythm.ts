// 리듬 미니게임 채보: 곡마다 3가지 채보(멜로디 · 비트 · 믹스).
// - 게임에서 나오는 곡: 사용자 곡 8개(src/data/userSongs.ts) × 3 채보 = 24개 중 무작위 (trackChart / randomChart)
// - 게임 안에서 합성하는 곡 3개(src/data/songs.ts)의 채보(makeChart)는 소리 파일이 없을 때를 위한 예비
// 어느 쪽이든 두 엄지 규칙(playable)을 거친다.
import { BALANCE } from '../data/balance';
import { SONGS, isFillBar, stepSec, type Song } from '../data/songs';
import { TRACKS } from '../data/userSongs';

/** 판정 · 속도 수치 (public/data/balance.json 의 rhythm) */
export const RHYTHM = BALANCE.rhythm;
/** 레인을 맡는 엄지: 0 왼쪽(레인 0·1), 1 오른쪽(레인 2·3) */
export const hand = (lane: number) => (lane < 2 ? 0 : 1);
export const CHART_NAMES = ['멜로디', '비트', '믹스'] as const;
/** drum: 노트를 칠 때 나는 드럼 소리 (0 킥 · 1 스네어 · 2 하이햇). 곡의 그 순간 실제 타악기에 맞춘 값 */
export type Drum = 0 | 1 | 2;
/** hold: 롱노트면 누르고 있어야 하는 시간(초) · flick: 옆으로 긋는 노트면 방향(-1 왼쪽 · 1 오른쪽) */
export interface ChartNote { at: number; lane: number; drum?: Drum; hold?: number; flick?: -1 | 0 | 1 }
/** 플릭을 긋고 같은 엄지로 다음 노트를 치기까지 필요한 시간(초) */
export const FLICK_GAP = 0.3;
/** 노트가 그 엄지를 쓰는 마지막 시각 (롱노트는 끝까지) */
export const noteEnd = (n: ChartNote) => n.at + (n.hold ?? 0);
/** 곡 정보: 파일 곡이면 file, 합성 곡이면 synth */
export interface ChartSong { id: string; title: string; bpm: number; duration: number; file?: string; synth?: Song; beats?: number[] }
export interface Chart { song: ChartSong; variant: number; name: string; notes: ChartNote[] }

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const hit = (pattern: string, step: number) => pattern[step % 16] === 'x';

/** 곡의 16분음표 칸마다 무엇이 울리는지 */
function events(song: Song) {
  const sec = stepSec(song);
  const out: { at: number; step: number; bar: number; mel: number | null; kick: boolean; snare: boolean; hat: boolean }[] = [];
  const steps = Math.ceil((RHYTHM.lastNote + 0.5) / sec);
  for (let i = 0; i < steps; i++) {
    const bar = Math.floor(i / 16), st = i % 16, fill = isFillBar(bar);
    const ch = song.melody[bar % song.melody.length][st];
    out.push({
      at: i * sec, step: st, bar, mel: ch >= '1' && ch <= '9' ? Number(ch) : null,
      kick: hit(fill ? song.fillKick : song.kick, st), snare: hit(fill ? song.fillSnare : song.snare, st), hat: hit(song.hat, st),
    });
  }
  return out;
}

export function makeChart(songIndex: number, variant: number): Chart {
  const song = SONGS[songIndex % SONGS.length];
  const v = variant % CHART_NAMES.length;
  const rand = seeded(1000 * (songIndex + 1) + 77 * (v + 1));
  const raw: ChartNote[] = [];
  let lane = 1, prevMel = 0, kickSide = 0;
  for (const e of events(song)) {
    if (e.at < RHYTHM.firstNote || e.at > RHYTHM.lastNote) continue;
    const drum: Drum = e.kick ? 0 : e.snare ? 1 : 2; // 합성 곡은 그 칸에서 실제로 울리는 드럼
    const add = (l: number) => raw.push({ at: e.at, lane: ((l % 4) + 4) % 4, drum });
    if (v === 0) { // 멜로디: 음이 오르면 오른쪽, 내리면 왼쪽으로. 마디 첫 박은 화음
      if (e.mel === null) continue;
      lane = e.mel > prevMel ? lane + 1 : e.mel < prevMel ? lane - 1 : lane + (rand() < 0.5 ? 2 : 0);
      prevMel = e.mel; add(lane);
      if (e.step === 0 && e.bar % 2 === 1) add(lane + 2);
    } else if (v === 1) { // 비트: 킥은 바깥(0·3), 스네어는 안쪽(1·2). 짝수 마디는 하이햇도 친다
      if (e.kick) { add(kickSide ? 3 : 0); kickSide ^= 1; }
      if (e.snare) add(rand() < 0.5 ? 1 : 2);
      else if (e.hat && e.bar % 2 === 0 && !e.kick && e.step % 4 === 2) add(rand() < 0.5 ? 1 : 2);
      if (e.kick && e.step === 0 && e.bar % 2 === 1) add(kickSide ? 0 : 3);
    } else { // 믹스: 멜로디 + 킥이 겹치면 두 레인 동시, fill 마디는 16분음 계단
      if (isFillBar(e.bar) && e.step >= 8) { add(e.step % 4); continue; }
      if (e.mel !== null) { lane = e.mel > prevMel ? lane + 1 : e.mel < prevMel ? lane - 1 : lane; prevMel = e.mel; add(lane); }
      if (e.kick && e.step % 8 === 0) add(e.mel !== null ? lane + 2 : Math.floor(rand() * 4)); // 강박의 킥만
    }
  }
  const notes = playable(raw);
  const beats = Array.from({ length: Math.ceil(RHYTHM.duration / (stepSec(song) * 4)) }, (_, i) => Math.round(i * stepSec(song) * 4 * 1000) / 1000);
  return { song: { id: song.id, title: song.title, bpm: song.bpm, duration: RHYTHM.duration, synth: song, beats }, variant: v, name: CHART_NAMES[v], notes };
}

/** 두 엄지 규칙을 적용한 노트 */
export function playable(raw: ChartNote[]): ChartNote[] {
  // 두 엄지로 칠 수 있게: 왼쪽 엄지 = 레인 0·1, 오른쪽 엄지 = 레인 2·3
  //  - 동시 노트는 최대 2개, 반드시 양손에 하나씩 (한 엄지로 두 레인 동시는 불가능)
  //  - 같은 엄지로 같은 레인 다시: handGap 이상, 옆 레인으로 옮기기: handSwitchGap 이상
  //  - 같은 레인 노트 사이 laneGap 이상
  //  - 롱노트를 누르는 동안 그 엄지는 다른 노트를 못 친다 (롱노트 끝부터 간격을 잰다)
  raw = [...raw].sort((a, b) => a.at - b.at || a.lane - b.lane);
  const notes: ChartNote[] = [];
  const lastAt = [-9, -9, -9, -9];
  const handLast: { at: number; lane: number }[] = [{ at: -9, lane: 0 }, { at: -9, lane: 2 }];
  for (const n of raw) {
    const same = notes.filter((x) => Math.abs(x.at - n.at) < 0.001);
    if (same.length >= 2 || same.some((x) => hand(x.lane) === hand(n.lane))) continue;
    if (n.at - lastAt[n.lane] < RHYTHM.laneGap) continue;
    const h = handLast[hand(n.lane)];
    if (n.at - h.at < (h.lane === n.lane ? RHYTHM.handGap : RHYTHM.handSwitchGap)) continue;
    if (n.hold) { // 롱노트 끝이 같은 엄지의 다음 노트를 넘어서면 롱노트를 그 앞에서 끊는다
      const nextSame = raw.find((x) => x.at > n.at && hand(x.lane) === hand(n.lane));
      if (nextSame && n.at + n.hold > nextSame.at - RHYTHM.handSwitchGap) n.hold = Math.max(0, Math.round((nextSame.at - RHYTHM.handSwitchGap - n.at) * 20) / 20);
      if (n.hold < 0.35) n.hold = 0; // 너무 짧으면 그냥 탭
    }
    if (n.flick) { // 긋고 나서 같은 엄지의 다음 노트까지 여유가 없으면 그냥 탭
      const nextSame = raw.find((x) => x.at > n.at && hand(x.lane) === hand(n.lane));
      if (n.hold || (nextSame && nextSame.at - n.at < FLICK_GAP)) n.flick = 0;
    }
    notes.push(n); lastAt[n.lane] = noteEnd(n); handLast[hand(n.lane)] = { at: noteEnd(n), lane: n.lane };
  }
  return notes;
}

const VARIANT_KEY = ['melody', 'beat', 'mix'] as const;
/** 사용자 곡 채보 */
export function trackChart(trackIndex: number, variant: number): Chart {
  const tr = TRACKS[trackIndex % TRACKS.length];
  const v = variant % CHART_NAMES.length;
  const raw = tr.charts[VARIANT_KEY[v]].map(([at, lane, drum, hold, flick]) => ({ at, lane, drum: (drum ?? (lane === 0 || lane === 3 ? 0 : 1)) as Drum, hold: hold || 0, flick: (Math.sign(flick || 0) as -1 | 0 | 1) })).filter((n) => n.at <= tr.duration - 0.2).sort((a, b) => a.at - b.at);
  // 0.03초 안에 다른 손 노트가 있으면 같은 순간(동시 누르기)으로 맞춘다. 채보가 실제 소리 시작점에 찍혀 있으니 크게 옮기지 않는다
  for (let i = 1; i < raw.length; i++) if (raw[i].at - raw[i - 1].at < 0.03 && hand(raw[i].lane) !== hand(raw[i - 1].lane)) raw[i].at = raw[i - 1].at;
  return { song: { id: tr.id, title: tr.title, bpm: tr.bpm, duration: tr.duration, file: tr.file, beats: tr.beats }, variant: v, name: CHART_NAMES[v], notes: playable(raw) };
}
/** 사용자 곡 × 3 채보 중 하나 (pick = 0~1 난수). songs: 앞에서부터 몇 곡까지 (방송인 레벨로 열린 곡 수, 없으면 전부) */
export function randomChart(pick: number, songs = TRACKS.length): Chart {
  const total = Math.max(1, Math.min(TRACKS.length, songs)) * CHART_NAMES.length;
  const i = Math.min(total - 1, Math.floor(pick * total));
  return trackChart(Math.floor(i / CHART_NAMES.length), i % CHART_NAMES.length);
}

/** 노트가 박의 어디에 있나: 4 정박 · 8 반 박 · 16 16분 · 0 그 밖 (박자선 위 표시용) */
export function subdivision(at: number, beats: number[] | undefined): 4 | 8 | 16 | 0 {
  if (!beats || beats.length < 2) return 0;
  let i = beats.findIndex((b) => b > at) - 1;
  if (i < 0) i = at < beats[0] ? -1 : beats.length - 2;
  if (i < 0 || i >= beats.length - 1) return 0;
  const f = (at - beats[i]) / (beats[i + 1] - beats[i]);
  if (f < 0.1 || f > 0.9) return 4;
  if (f > 0.4 && f < 0.6) return 8;
  if ((f > 0.15 && f < 0.35) || (f > 0.65 && f < 0.85)) return 16;
  return 0;
}
/**
 * 누른 순간 어느 노트를 판정하나: 판정 범위 안에서 '가장 먼저 와야 하는' 노트 (리듬 게임의 일반적인 방식).
 * 다만 먼저 온 노트가 이미 GREAT 범위를 넘겨 늦었고, 다음 노트가 더 가까우면 다음 노트 (늦은 앞 노트에 다음 탭을 빼앗기지 않게)
 */
export function pickNote<T extends { at: number }>(cands: T[], now: number): T | undefined {
  const c = cands.filter((n) => Math.abs(n.at - now) <= RHYTHM.good).sort((a, b) => a.at - b.at);
  if (c.length > 1 && now - c[0].at > RHYTHM.great && Math.abs(c[1].at - now) < Math.abs(c[0].at - now)) return c[1];
  return c[0];
}
/** 판정 */
export type Judge = 'perfect' | 'great' | 'good';
export function judgeOffset(dt: number): Judge | null {
  const a = Math.abs(dt);
  return a <= RHYTHM.perfect ? 'perfect' : a <= RHYTHM.great ? 'great' : a <= RHYTHM.good ? 'good' : null;
}
/** 점수 0~100: 정확도 90% + 최대 콤보 15% (상한 100). GREAT 0.65 · GOOD 0.3 */
export function rhythmScore(perfect: number, great: number, good: number, total: number, maxCombo: number) {
  if (!total) return 0;
  const acc = (perfect + great * 0.65 + good * 0.3) / total;
  return Math.max(0, Math.min(100, 100 * (acc * 0.9 + 0.15 * (maxCombo / total))));
}
