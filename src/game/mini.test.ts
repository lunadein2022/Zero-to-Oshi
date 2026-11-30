// 미니게임 규칙: 리듬 채보 · 판정 · 점수, 글자 퍼즐
import { describe, expect, it } from 'vitest';
import { SONGS } from '../data/songs';
import { CHART_NAMES, RHYTHM, hand, judgeOffset, makeChart, randomChart, rhythmScore, trackChart } from './rhythm';
import { TRACKS } from '../data/userSongs';
import { PHRASES, PUZZLE, letters, makePuzzle, puzzleScore } from './puzzle';

const synth = SONGS.flatMap((_, s) => CHART_NAMES.map((__, v) => makeChart(s, v)));
const tracks = TRACKS.flatMap((_, s) => CHART_NAMES.map((__, v) => trackChart(s, v)));
const all = [...synth, ...tracks];

describe('리듬 채보', () => {
  it('사용자 곡 8개 × 채보 3개 = 24개(게임), 합성 곡 3개 × 3 = 9개(예비), 모두 서로 다르다', () => {
    expect(tracks).toHaveLength(24);
    expect(synth).toHaveLength(9);
    expect(new Set(all.map((c) => JSON.stringify(c.notes))).size).toBe(33);
  });
  it.each(TRACKS.map((t) => [t.title, t] as const))('%s: 1절쯤(45~80초), 소리 파일이 있다', (_, tr) => {
    const files = import.meta.glob('/public/audio/songs/*.mp3');
    expect(Object.keys(files)).toContain('/' + 'public/' + tr.file);
    expect(tr.duration).toBeGreaterThanOrEqual(45);
    expect(tr.duration).toBeLessThanOrEqual(80);
  });
  it.each(all.map((c) => [`${c.song.title} ${c.name}`, c] as const))('%s: 시간 안 · 동시 최대 2개 · 같은 레인 간격', (_, c) => {
    expect(c.notes.length).toBeGreaterThan(40);
    const last = [-9, -9, -9, -9];
    for (const n of c.notes) {
      expect(n.at).toBeGreaterThanOrEqual(c.song.file ? 0.5 : RHYTHM.firstNote);
      expect(n.at).toBeLessThanOrEqual(c.song.file ? c.song.duration : RHYTHM.lastNote);
      expect(c.notes.filter((x) => Math.abs(x.at - n.at) < 0.001).length).toBeLessThanOrEqual(2);
      expect(n.at - last[n.lane]).toBeGreaterThanOrEqual(RHYTHM.laneGap - 1e-9);
      last[n.lane] = n.at;
    }
  });
  it('쉽지 않게: 곡 채보 평균 초당 2.5노트 이상, 믹스 채보엔 동시 누르기', () => {
    const nps = tracks.reduce((a, c) => a + c.notes.length / c.song.duration, 0) / tracks.length;
    expect(nps).toBeGreaterThan(2.5);
    for (const c of all.filter((x) => x.name === '믹스')) expect(c.notes.some((n, i) => i > 0 && Math.abs(c.notes[i - 1].at - n.at) < 0.001), c.song.title).toBe(true);
  });
  it('무작위 고르기는 사용자 곡 24개를 모두 낼 수 있다', () => {
    const seen = new Set(Array.from({ length: 24 }, (_, i) => { const c = randomChart((i + 0.5) / 24); return `${c.song.id}-${c.variant}`; }));
    expect(seen.size).toBe(24);
  });
  it.each(all.map((c) => [`${c.song.title} ${c.name}`, c] as const))('%s: 두 엄지로 칠 수 있다', (_, c) => {
    const last = [{ at: -9, lane: 0 }, { at: -9, lane: 2 }];
    for (const n of c.notes) {
      const chord = c.notes.filter((x) => Math.abs(x.at - n.at) < 0.001);
      if (chord.length === 2) expect(hand(chord[0].lane), '동시 노트는 양손에 하나씩').not.toBe(hand(chord[1].lane));
      const h = last[hand(n.lane)];
      expect(n.at - h.at, `${n.at}s 레인${n.lane}`).toBeGreaterThanOrEqual((h.lane === n.lane ? RHYTHM.handGap : RHYTHM.handSwitchGap) - 1e-9);
      last[hand(n.lane)] = { at: n.at, lane: n.lane };
    }
  });
  it('판정 창과 점수', () => {
    expect(judgeOffset(0.05)).toBe('perfect');
    expect(judgeOffset(-0.12)).toBe('great');
    expect(judgeOffset(0.2)).toBeNull();
    expect(rhythmScore(100, 0, 100, 100)).toBe(100);
    expect(rhythmScore(0, 0, 100, 0)).toBe(0);
    expect(rhythmScore(60, 20, 100, 20)).toBeLessThan(70);
  });
});

describe('글자 퍼즐', () => {
  it('띄어쓰기 없는 글자 + 엉뚱한 글자 3개, 겹치지 않게 흩어진다', () => {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const p of PHRASES) {
      const { target, tiles } = makePuzzle(p, rand);
      expect(target.join('')).toBe(p.replace(/\s/g, ''));
      expect(tiles.filter((t) => !t.decoy).map((t) => t.ch).sort()).toEqual([...letters(p)].sort());
      expect(tiles.filter((t) => t.decoy)).toHaveLength(PUZZLE.decoys);
      for (const t of tiles.filter((x) => x.decoy)) expect(target).not.toContain(t.ch);
      for (const a of tiles) for (const b of tiles) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y), p).toBeGreaterThan(5);
    }
  });
  it('점수: 많이 · 정확하게 맞힐수록 높다', () => {
    expect(puzzleScore(0, 0)).toBe(0);
    expect(puzzleScore(48, 0)).toBe(100);
    expect(puzzleScore(48, 10)).toBeLessThan(100);
    expect(puzzleScore(24, 0)).toBeLessThan(puzzleScore(40, 0));
  });
});
