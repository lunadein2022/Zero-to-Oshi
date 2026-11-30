// 굿즈 맞추기 (게임 미니게임): 같은 굿즈 3개 이상을 가로 · 세로로 이어 터뜨리는 3매치 퍼즐.
// 화면과 분리된 순수 규칙이다. 판은 rows × cols 배열이고, 칸마다 고유 id 를 둬서 화면이 떨어지는 움직임을 그릴 수 있게 한다.
// - 이웃한 두 칸을 바꿔 줄이 생기면 터지고, 위 칸이 떨어지고, 새 칸이 채워진다. 새로 생긴 줄은 연쇄로 이어 터진다.
// - 4개 한 줄 → 줄 폭탄(그 줄 전체) · ㄱ/ㅗ 모양 → 폭죽(주변 3×3) · 5개 한 줄 → 무지개 별(바꾼 굿즈를 전부)
// - 바꿀 수 있는 수가 없으면 판을 새로 섞는다.
import { BALANCE } from '../data/balance';

/** 판 크기 · 시간 · 점수 (public/data/balance.json 의 match) */
export const MATCH = BALANCE.match;
/** 굿즈 종류 (게임 내 이모지 아이콘) */
export const GOODS = ['💖', '⭐', '🎤', '🎀', '🍰', '💎', '🎧'];

export type Special = 'row' | 'col' | 'bomb' | 'star';
/** fall: 이번에 떨어진 칸 수 · nu: 새로 채워진 칸(위에서 떨어져 들어온다) */
export interface Gem { id: number; k: number; sp?: Special; fall?: number; nu?: boolean }
export type Board = Gem[][];
export interface Pos { r: number; c: number }
export interface Step { cleared: Gem[]; made: Gem[]; points: number; chain: number }

type Rand = () => number;
let serial = 0;
const gem = (k: number, sp?: Special): Gem => ({ id: ++serial, k, sp });
const kinds = () => Math.min(GOODS.length, MATCH.kinds);
const at = (b: Board, p: Pos) => b[p.r]?.[p.c];
export const adjacent = (a: Pos, b: Pos) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;

/** 터지는 줄: 같은 종류 3개 이상(무지개 별은 줄을 만들지 않는다) */
export function findRuns(b: Board): { cells: Pos[]; dir: 'h' | 'v' }[] {
  const runs: { cells: Pos[]; dir: 'h' | 'v' }[] = [];
  const rows = b.length, cols = b[0].length;
  const scan = (len: number, other: number, get: (i: number, j: number) => Pos, dir: 'h' | 'v') => {
    for (let j = 0; j < other; j++) {
      let start = 0;
      for (let i = 1; i <= len; i++) {
        const prev = at(b, get(i - 1, j)), cur = i < len ? at(b, get(i, j)) : undefined;
        const same = cur && prev && prev.sp !== 'star' && cur.sp !== 'star' && cur.k === prev.k;
        if (!same) {
          if (i - start >= 3 && prev && prev.sp !== 'star') runs.push({ cells: Array.from({ length: i - start }, (_, x) => get(start + x, j)), dir });
          start = i;
        }
      }
    }
  };
  scan(cols, rows, (i, j) => ({ r: j, c: i }), 'h');
  scan(rows, cols, (i, j) => ({ r: i, c: j }), 'v');
  return runs;
}

const key = (p: Pos) => `${p.r},${p.c}`;

/** 새 판: 처음부터 터지는 줄이 없고, 둘 수 있는 수가 하나 이상 */
export function newBoard(rand: Rand, rows = MATCH.rows, cols = MATCH.cols): Board {
  for (;;) {
    const b: Board = [];
    for (let r = 0; r < rows; r++) {
      b.push([]);
      for (let c = 0; c < cols; c++) {
        let k = 0;
        do k = Math.floor(rand() * kinds());
        while ((c >= 2 && b[r][c - 1].k === k && b[r][c - 2].k === k) || (r >= 2 && b[r - 1][c].k === k && b[r - 2][c].k === k));
        b[r].push(gem(k));
      }
    }
    if (findMove(b)) return b;
  }
}

const swapped = (b: Board, a: Pos, z: Pos): Board => {
  const n = b.map((row) => [...row]);
  [n[a.r][a.c], n[z.r][z.c]] = [n[z.r][z.c], n[a.r][a.c]];
  return n;
};

/** 이 두 칸을 바꾸면 무언가 터지는가 */
export function swapWorks(b: Board, a: Pos, z: Pos): boolean {
  if (!adjacent(a, z) || !at(b, a) || !at(b, z)) return false;
  if (at(b, a).sp === 'star' || at(b, z).sp === 'star') return true;
  return findRuns(swapped(b, a, z)).length > 0;
}

/** 둘 수 있는 수 하나 (힌트 · 막힘 확인) */
export function findMove(b: Board): [Pos, Pos] | null {
  for (let r = 0; r < b.length; r++)
    for (let c = 0; c < b[0].length; c++)
      for (const z of [{ r, c: c + 1 }, { r: r + 1, c }])
        if (z.r < b.length && z.c < b[0].length && swapWorks(b, { r, c }, z)) return [{ r, c }, z];
  return null;
}

/** 특수 칸이 터지면서 함께 지우는 칸 */
function blast(b: Board, p: Pos, g: Gem, out: Set<string>, colorOf?: number) {
  const rows = b.length, cols = b[0].length;
  const add = (r: number, c: number) => { if (r >= 0 && c >= 0 && r < rows && c < cols) out.add(key({ r, c })); };
  if (g.sp === 'row') for (let c = 0; c < cols; c++) add(p.r, c);
  if (g.sp === 'col') for (let r = 0; r < rows; r++) add(r, p.c);
  if (g.sp === 'bomb') for (let r = p.r - 1; r <= p.r + 1; r++) for (let c = p.c - 1; c <= p.c + 1; c++) add(r, c);
  if (g.sp === 'star') {
    const k = colorOf ?? g.k;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (b[r][c].k === k && b[r][c].sp !== 'star') add(r, c);
  }
}

/**
 * 한 수를 둔다. 성공하면 바뀐 판과 연쇄 단계들을 돌려준다(화면은 단계별로 보여 준다). 안 터지면 null.
 * 점수: 지운 칸 × 10 × 연쇄 배수(1, 1.5, 2, …) + 특수 칸을 만들면 보너스
 */
export function play(b0: Board, a: Pos, z: Pos, rand: Rand): { board: Board; steps: Step[]; boards: Board[] } | null {
  if (!swapWorks(b0, a, z)) return null;
  let b = swapped(b0, a, z);
  const steps: Step[] = [];
  const boards: Board[] = [];
  // 무지개 별을 바꾸면: 상대 굿즈를 전부 지운다 (별끼리면 판 전체)
  const ga = at(b, z), gz = at(b, a); // 바꾼 뒤 a 자리엔 원래 z 의 칸
  let first: Set<string> | null = null;
  if (ga.sp === 'star' || gz.sp === 'star') {
    first = new Set<string>();
    if (ga.sp === 'star' && gz.sp === 'star') b.forEach((row, r) => row.forEach((_, c) => first!.add(key({ r, c }))));
    else {
      const [sp, other] = ga.sp === 'star' ? [z, gz] : [a, ga];
      first.add(key(sp));
      blast(b, sp, { ...at(b, sp) }, first, other.k);
    }
  }
  for (let chain = 1; chain < 50; chain++) {
    const runs = first ? [] : findRuns(b);
    if (!first && !runs.length) break;
    const clear = first ?? new Set<string>();
    first = null;
    // 특수 칸 만들기: 줄이 겹친 묶음별로
    const made: { p: Pos; g: Gem }[] = [];
    const used = new Set<number>();
    for (let i = 0; i < runs.length; i++) {
      if (used.has(i)) continue;
      const group = [i];
      used.add(i);
      for (let g = 0; g < group.length; g++)
        for (let j = 0; j < runs.length; j++)
          if (!used.has(j) && runs[j].cells.some((p) => runs[group[g]].cells.some((q) => p.r === q.r && p.c === q.c))) { used.add(j); group.push(j); }
      const cells = group.flatMap((g) => runs[g].cells);
      cells.forEach((p) => clear.add(key(p)));
      const longest = group.map((g) => runs[g]).sort((x, y) => y.cells.length - x.cells.length)[0];
      const sp: Special | undefined = longest.cells.length >= 5 ? 'star' : group.length > 1 ? 'bomb' : longest.cells.length === 4 ? (longest.dir === 'h' ? 'row' : 'col') : undefined;
      if (!sp) continue;
      // 바꾼 자리에 생긴다(없으면 줄 가운데)
      const spot = chain === 1 ? cells.find((p) => (p.r === a.r && p.c === a.c) || (p.r === z.r && p.c === z.c)) : undefined;
      const p = spot ?? longest.cells[Math.floor(longest.cells.length / 2)];
      made.push({ p, g: gem(at(b, p).k, sp) });
    }
    // 지우는 칸 중 특수 칸은 연달아 터진다
    const queue = [...clear];
    const fired = new Set<string>();
    while (queue.length) {
      const k = queue.pop()!;
      if (fired.has(k)) continue;
      fired.add(k);
      const [r, c] = k.split(',').map(Number);
      const g = b[r][c];
      if (g.sp && g.sp !== 'star') {
        const more = new Set<string>();
        blast(b, { r, c }, g, more);
        for (const m of more) if (!clear.has(m)) { clear.add(m); queue.push(m); }
      }
    }
    const cleared: Gem[] = [];
    const n = b.map((row) => [...row]) as (Gem | null)[][];
    for (const k of clear) { const [r, c] = k.split(',').map(Number); if (n[r][c]) cleared.push(n[r][c]!); n[r][c] = null; }
    for (const m of made) n[m.p.r][m.p.c] = m.g;
    const bonus = made.reduce((s, m) => s + (m.g.sp === 'star' ? 60 : m.g.sp === 'bomb' ? 40 : 20), 0);
    steps.push({ cleared, made: made.map((m) => m.g), points: Math.round(cleared.length * 10 * (1 + (chain - 1) * 0.5)) + bonus, chain });
    // 떨어뜨리고 채우기
    const rows = n.length, cols = n[0].length;
    const next: Board = Array.from({ length: rows }, () => new Array<Gem>(cols));
    for (let c = 0; c < cols; c++) {
      let w = rows - 1;
      for (let r = rows - 1; r >= 0; r--) {
        const g = n[r][c];
        if (g) { next[w][c] = { ...g, fall: w - r, nu: false }; w--; }
      }
      const fresh = w + 1;
      for (let r = w; r >= 0; r--) next[r][c] = { ...gem(Math.floor(rand() * kinds())), fall: fresh, nu: true };
    }
    b = next;
    boards.push(b);
  }
  // 막히면 새로 섞는다
  if (!findMove(b)) { b = newBoard(rand, b.length, b[0].length); boards.push(b); }
  return { board: b, steps, boards };
}

/** 콤보 배율: 앞 수를 맞힌 뒤 comboWindow 초 안에 또 맞히면 콤보가 이어지고, 콤보마다 점수가 커진다 */
export function comboMul(combo: number): number {
  return 1 + Math.min(Math.max(0, combo - 1), MATCH.comboMax) * MATCH.comboStep;
}
/** 다음 콤보 수: 시간 안에 맞히면 +1, 늦거나 헛수면 처음부터 */
export function nextCombo(combo: number, sinceLast: number, ok: boolean): number {
  if (!ok) return 0;
  return sinceLast <= MATCH.comboWindow ? combo + 1 : 1;
}

/** 점수 0~100: 얻은 점수 / 만점 기준 */
export function matchScore(points: number): number {
  return Math.max(0, Math.min(100, (100 * points) / MATCH.fullPoints));
}
