// 미니게임 규칙: 리듬 채보 · 판정 · 점수, 글자 퍼즐
import { describe, expect, it } from 'vitest';
import { SONGS } from '../data/songs';
import { CHART_NAMES, FLICK_GAP, RHYTHM, hand, judgeOffset, makeChart, randomChart, rhythmScore, trackChart } from './rhythm';
import { TRACKS } from '../data/userSongs';
import { PHRASES, PUZZLE, letters, makePuzzle, puzzleScore } from './puzzle';
import { MATCH, comboMul, findMove, findRuns, matchScore, newBoard, nextCombo, play } from './match3';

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
      expect(n.at - h.at, `${n.at}s 레인${n.lane} (롱노트를 누르는 동안 그 엄지는 못 친다)`).toBeGreaterThanOrEqual((h.lane === n.lane ? RHYTHM.handGap : RHYTHM.handSwitchGap) - 1e-9);
      last[hand(n.lane)] = { at: n.at + (n.hold ?? 0), lane: n.lane };
    }
  });
  it.each(tracks.map((c) => [`${c.song.title} ${c.name}`, c] as const))('%s: 플릭은 탭 노트에만, 긋고 나서 같은 엄지 다음 노트까지 여유', (_, c) => {
    const flicks = c.notes.filter((n) => n.flick);
    expect(flicks.length, '플릭이 몇 개는 있다').toBeGreaterThan(2);
    for (const n of flicks) {
      expect(n.hold ?? 0).toBe(0);
      const next = c.notes.find((x) => x.at > n.at && hand(x.lane) === hand(n.lane));
      if (next) expect(next.at - n.at).toBeGreaterThanOrEqual(FLICK_GAP - 1e-9);
    }
  });
  it('판정 창과 점수', () => {
    expect(judgeOffset(0.05)).toBe('perfect');
    expect(judgeOffset(-0.1)).toBe('great');
    expect(judgeOffset(0.15)).toBe('good');
    expect(judgeOffset(0.2)).toBeNull();
    expect(rhythmScore(100, 0, 0, 100, 100)).toBe(100);
    expect(rhythmScore(0, 0, 0, 100, 0)).toBe(0);
    expect(rhythmScore(60, 20, 0, 100, 20)).toBeLessThan(70);
    expect(rhythmScore(50, 0, 50, 100, 100)).toBeGreaterThan(rhythmScore(50, 0, 0, 100, 50));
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

describe('굿즈 맞추기 (3매치)', () => {
  const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  it('새 판: 처음부터 터지는 줄이 없고 둘 수 있는 수가 있다', () => {
    const rand = seeded(11);
    for (let i = 0; i < 30; i++) {
      const b = newBoard(rand);
      expect(b).toHaveLength(MATCH.rows);
      expect(b[0]).toHaveLength(MATCH.cols);
      expect(findRuns(b)).toHaveLength(0);
      expect(findMove(b)).not.toBeNull();
    }
  });
  it('수를 두면 줄이 터지고 판이 다시 꽉 찬다 · 안 되는 수는 거절', () => {
    const rand = seeded(5);
    let b = newBoard(rand);
    for (let i = 0; i < 40; i++) {
      const mv = findMove(b)!;
      const res = play(b, mv[0], mv[1], rand)!;
      expect(res.steps.length).toBeGreaterThan(0);
      expect(res.steps[0].cleared.length).toBeGreaterThanOrEqual(3);
      b = res.board;
      expect(b.flat().every((g) => g && g.k >= 0 && g.k < MATCH.kinds)).toBe(true);
      expect(findRuns(b)).toHaveLength(0);
      expect(findMove(b)).not.toBeNull();
      expect(new Set(b.flat().map((g) => g.id)).size).toBe(MATCH.rows * MATCH.cols);
    }
    expect(play(b, { r: 0, c: 0 }, { r: 2, c: 0 }, rand)).toBeNull();
  });
  it('4개 한 줄은 줄 폭탄, 5개 한 줄은 무지개 별을 만든다', () => {
    // 둘째 줄 가운데 칸과 위 칸을 바꾸면 가로 4개 / 5개
    const g = (k: number) => ({ id: Math.random(), k });
    const row = (ks: number[]) => ks.map(g);
    const four = [row([2, 3, 1, 4, 5]), row([1, 1, 0, 1, 2]), row([3, 4, 5, 2, 3]), row([4, 5, 3, 4, 5])];
    const r4 = play(four, { r: 0, c: 2 }, { r: 1, c: 2 }, seeded(3))!;
    expect(r4.steps[0].made.map((m) => m.sp)).toContain('row');
    const five = [row([2, 3, 1, 4, 5]), row([1, 1, 0, 1, 1]), row([3, 4, 5, 2, 3]), row([4, 5, 3, 4, 5])];
    const r5 = play(five, { r: 0, c: 2 }, { r: 1, c: 2 }, seeded(3))!;
    expect(r5.steps[0].made.map((m) => m.sp)).toContain('star');
  });
  it('연쇄일수록 점수가 커지고, 점수는 0~100', () => {
    expect(matchScore(0)).toBe(0);
    expect(matchScore(MATCH.fullPoints * 2)).toBe(100);
    expect(matchScore(MATCH.fullPoints / 2)).toBeCloseTo(50);
  });
});

describe('미니게임 콤보 → 방송 점수', () => {
  it('최대 콤보가 높을수록 방송 점수 · 텐션이 더 오르고, 상한이 있다', async () => {
    const { miniComboBonus } = await import('./realtime');
    const { BALANCE } = await import('../data/balance');
    expect(miniComboBonus(0).score).toBe(0);
    expect(miniComboBonus(20).score).toBeGreaterThan(miniComboBonus(10).score);
    expect(miniComboBonus(999)).toEqual(miniComboBonus(BALANCE.minigame.comboCap));
  });
  it('굿즈 맞추기 콤보: 시간 안에 이어 맞히면 오르고, 늦거나 헛수면 끊긴다', () => {
    expect(nextCombo(3, MATCH.comboWindow - 0.1, true)).toBe(4);
    expect(nextCombo(3, MATCH.comboWindow + 0.1, true)).toBe(1);
    expect(nextCombo(3, 0.1, false)).toBe(0);
    expect(comboMul(1)).toBe(1);
    expect(comboMul(5)).toBeGreaterThan(comboMul(2));
    expect(comboMul(999)).toBe(comboMul(MATCH.comboMax + 1));
  });
});

describe('리듬 다듬기', async () => {
  const { pickNote, subdivision } = await import('./rhythm');
  it('누르면 판정 범위 안에서 먼저 온 노트를 판정한다 (앞 노트를 건너뛰고 MISS 되지 않게)', () => {
    const a = { at: 1.0 }, b = { at: 1.12 };
    expect(pickNote([b, a], 1.07)).toBe(a); // 뒤 노트가 더 가까워도 앞 노트가 먼저
    expect(pickNote([a, b], 1.0 + RHYTHM.great + 0.02)).toBe(b); // 앞 노트가 이미 많이 늦었고 뒤 노트가 더 가까우면 뒤 노트
    expect(pickNote([a], 1.0 + RHYTHM.good + 0.01)).toBeUndefined();
  });
  it('박 격자: 정박 · 반 박 · 16분 구분, 곡 채보 노트 대부분이 격자 위에 있다', () => {
    const beats = [0, 0.5, 1, 1.5, 2];
    expect(subdivision(1.01, beats)).toBe(4);
    expect(subdivision(1.25, beats)).toBe(8);
    expect(subdivision(1.12, beats)).toBe(16);
    for (const c of tracks) {
      expect(c.song.beats?.length, c.song.title).toBeGreaterThan(20);
      const on = c.notes.filter((n) => subdivision(n.at, c.song.beats) !== 0).length;
      expect(on / c.notes.length, `${c.song.title} ${c.name}`).toBeGreaterThan(0.75);
    }
  });
  it('곡 채보 노트는 모두 박자 격자(16분 · 셋잇단) 위에 정확히 있고, 박자선은 고르다', () => {
    for (const tr of TRACKS) {
      const b = tr.beats!, sub = tr.sub ?? 4;
      const gaps = b.slice(1).map((x, i) => x - b[i]);
      const mean = gaps.reduce((a, x) => a + x, 0) / gaps.length;
      expect(Math.max(...gaps.map((g) => Math.abs(g - mean))), `${tr.title} 박 간격`).toBeLessThan(mean * 0.12);
      for (const notes of Object.values(tr.charts)) for (const n of notes) {
        const k = b.findIndex((x) => x > n[0]); const i = k < 0 ? b.length - 2 : Math.max(0, k - 1);
        if (n[0] < b[0] || n[0] > b[b.length - 1]) continue;
        const L = b[i + 1] - b[i], ph = (n[0] - b[i]) / L;
        expect(Math.abs(ph - Math.round(ph * sub) / sub) * L, `${tr.title} ${n[0]}`).toBeLessThan(0.004);
      }
    }
  });
});
