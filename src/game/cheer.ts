// 응원 커맨드 (노래 미니게임): 마디마다 응원봉 방향 커맨드가 뜨고, 순서대로 친 뒤 마디 끝 박에 ♥ 로 마무리한다.
// - 방향 입력은 그 마디 안에만 치면 된다 (박자를 재지 않는다 → 폰 소리 지연과 상관없다)
// - 박자를 재는 건 마무리 ♥ 한 번뿐. 판정 폭을 넓게 두고, 치는 동안 내 평균 어긋남을 조금씩 따라가 보정한다
// - 틀린 방향을 눌러도 처음부터 다시 하지 않는다: 그 자리에서 맞는 방향을 누르면 이어지고, 대신 그 마디는 GREAT 까지만
// - 콤보 5 부터 피버: 점수 1.5배
export type Dir = 0 | 1 | 2 | 3; // ← ↓ ↑ →
export const DIR_ICON = ['←', '↓', '↑', '→'] as const;
export type CheerGrade = 'perfect' | 'great' | 'good' | 'miss';

export const CHEER = {
  judge: { perfect: 0.075, great: 0.14, good: 0.23 }, // 마무리 ♥ 판정(±초). 노트 리듬 게임보다 넓다
  minPerArrow: 0.3, // 커맨드 하나에 적어도 이만큼(초)의 시간은 준다
  feverAt: 5,
  feverMul: 1.5,
  adaptN: 6, // 최근 마무리 몇 번으로 내 어긋남을 재나
  adaptRate: 0.6, // 잰 어긋남의 이만큼만 따라간다 (한 번 실수로 크게 흔들리지 않게)
};

export interface CheerRound {
  /** 커맨드가 뜨는 시각 · 마디 첫 박 · 마무리 박 (곡 안 초) */
  show: number; barStart: number; finish: number;
  /** 이 마디의 박들 (박자 눈금) */
  beats: number[];
  cmd: Dir[];
}

/** 곡의 박으로 마디를 나눠 커맨드를 만든다. 빠른 곡은 두 마디(8박)를 한 판으로 */
export function makeRounds(beats: number[], bpm: number, songEnd: number, rnd: () => number): CheerRound[] {
  const per = bpm >= 130 ? 8 : 4;
  let i0 = beats.findIndex((b, i) => i % 4 === 0 && b >= 1.6);
  if (i0 < 0) return [];
  const out: CheerRound[] = [];
  for (let k = 0; ; k++) {
    const b0 = i0 + k * per, fi = b0 + per - 1;
    if (fi >= beats.length || beats[fi] > songEnd - 0.4) break;
    const show = k === 0 ? Math.max(0.2, beats[b0] - 1.2) : out[k - 1].finish + 0.18;
    const room = beats[fi] - show;
    const want = Math.min(8, 3 + Math.floor(k * 0.7));
    const len = Math.max(2, Math.min(want, Math.floor(room / CHEER.minPerArrow)));
    const cmd: Dir[] = [];
    for (let j = 0; j < len; j++) {
      let d = Math.floor(rnd() * 4) as Dir;
      if (j >= 2 && d === cmd[j - 1] && d === cmd[j - 2]) d = ((d + 1 + Math.floor(rnd() * 3)) % 4) as Dir; // 같은 방향 3연속은 피한다
      cmd.push(d);
    }
    out.push({ show, barStart: beats[b0], finish: beats[fi], beats: beats.slice(b0, fi + 1), cmd });
  }
  return out;
}

/** 마무리 ♥ 판정. dt = 누른 시각 − 마무리 박 (초, + 늦음) */
export function judgeFinish(dt: number): CheerGrade {
  const a = Math.abs(dt);
  return a <= CHEER.judge.perfect ? 'perfect' : a <= CHEER.judge.great ? 'great' : a <= CHEER.judge.good ? 'good' : 'miss';
}

/** 최근 마무리 어긋남들로 다음 판정을 얼마나 옮길지 (초). 늘 늦게 누르면 그만큼 뒤로 */
export function adaptOffset(recent: number[]): number {
  const xs = recent.slice(-CHEER.adaptN).filter((x) => Math.abs(x) <= CHEER.judge.good);
  if (xs.length < 3) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] * CHEER.adaptRate;
}

const GRADE_MUL: Record<CheerGrade, number> = { perfect: 1, great: 0.75, good: 0.5, miss: 0 };
/** 한 마디 점수: 커맨드 길이 × 판정 × (피버면 1.5) */
export function roundPoints(len: number, grade: CheerGrade, fever: boolean) {
  return Math.round(len * 100 * GRADE_MUL[grade] * (fever && grade !== 'miss' ? CHEER.feverMul : 1));
}
/** 미니게임 점수(0~100): 피버 없이 모두 PERFECT 면 100 */
export function cheerScore(points: number, rounds: CheerRound[]) {
  const max = rounds.reduce((a, r) => a + r.cmd.length * 100, 0);
  return max ? Math.min(100, Math.round((points / max) * 100)) : 0;
}
