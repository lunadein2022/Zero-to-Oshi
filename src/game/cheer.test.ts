import { describe, expect, it } from 'vitest';
import { adaptOffset, cheerScore, judgeFinish, makeRounds, roundPoints } from './cheer';
import { TRACKS } from '../data/userSongs';

const seq = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
describe('응원 커맨드', () => {
  it('모든 곡에서 마디가 만들어지고, 마무리는 박 위 · 커맨드는 시간 안에 칠 수 있는 길이', () => {
    for (const tr of TRACKS) {
      const rs = makeRounds(tr.beats!, tr.bpm, tr.duration, seq(7));
      expect(rs.length, tr.title).toBeGreaterThan(3);
      for (const r of rs) {
        expect(tr.beats).toContain(r.finish);
        expect(r.finish - r.show).toBeGreaterThanOrEqual(r.cmd.length * 0.3 - 1e-9);
        expect(r.cmd.length).toBeGreaterThanOrEqual(2);
        expect(r.cmd.length).toBeLessThanOrEqual(8);
      }
      for (let i = 1; i < rs.length; i++) expect(rs[i].show).toBeGreaterThan(rs[i - 1].finish); // 앞 판이 끝나야 다음 커맨드
    }
  });
  it('같은 씨앗이면 같은 커맨드 (합방에서 상대와 같은 문제)', () => {
    const tr = TRACKS[0];
    expect(makeRounds(tr.beats!, tr.bpm, tr.duration, seq(3)).map((r) => r.cmd)).toEqual(makeRounds(tr.beats!, tr.bpm, tr.duration, seq(3)).map((r) => r.cmd));
  });
  it('마무리 판정은 노트 리듬 게임보다 넓다', () => {
    expect(judgeFinish(0.07)).toBe('perfect');
    expect(judgeFinish(-0.13)).toBe('great');
    expect(judgeFinish(0.2)).toBe('good');
    expect(judgeFinish(0.3)).toBe('miss');
  });
  it('늘 늦게 누르면 판정이 그쪽으로 따라간다 (한 번 튀는 값은 무시)', () => {
    expect(adaptOffset([0.1, 0.11])).toBe(0);
    expect(adaptOffset([0.1, 0.12, 0.09, 0.5, 0.11])).toBeCloseTo(0.1 * 0.6 + 0.005 * 0.6, 2);
  });
  it('점수: 모두 PERFECT 면 100, 피버는 넘쳐도 100 까지', () => {
    const tr = TRACKS[0];
    const rs = makeRounds(tr.beats!, tr.bpm, tr.duration, seq(1));
    const all = rs.reduce((a, r) => a + roundPoints(r.cmd.length, 'perfect', false), 0);
    expect(cheerScore(all, rs)).toBe(100);
    expect(cheerScore(all * 1.5, rs)).toBe(100);
    expect(roundPoints(4, 'miss', true)).toBe(0);
  });
});
