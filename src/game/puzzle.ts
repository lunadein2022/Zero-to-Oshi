// 채팅 글자 퍼즐 (잡담 미니게임): 문장을 띄어쓰기 없이 글자 단위로 흩어 놓고, 맞는 순서대로 누른다.
export const PUZZLE = {
  phraseTime: 9, // 문장 하나 제한 시간(초)
  decoys: 3, // 섞어 넣는 엉뚱한 글자 수
  wrongPenalty: 0.8, // 틀리면 남은 시간에서 빼는 초
  fullChars: 48, // 이만큼 맞히면 속도 점수 만점
};
export const PHRASES = [
  '오늘도 방송 켰어요', '구독 좋아요 알림설정', '치킨 먹고 싶다', '다들 어서 와요',
  '오늘 텐션 완전 최고', '잠깐 물 마시고 올게', '내 최애는 바로 너', '이거 완전 럭키잖아',
  '채팅창 왜 이렇게 빨라', '우리 내일 또 만나요', '지금부터 찐막이에요', '오히려 좋아',
];
const DECOY_POOL = Array.from('가나다라마바사아자차카타파하별빛달콤꿈팬방송노래게임하트');

export interface Tile { id: number; ch: string; x: number; y: number; decoy: boolean }
export const letters = (phrase: string) => Array.from(phrase.replace(/\s/g, ''));

/** 글자 타일을 겹치지 않게 흩어 놓는다 (x, y 는 0~100 %) */
export function makePuzzle(phrase: string, rand: () => number): { target: string[]; tiles: Tile[] } {
  const target = letters(phrase);
  const decoys: string[] = [];
  while (decoys.length < PUZZLE.decoys) {
    const c = DECOY_POOL[Math.floor(rand() * DECOY_POOL.length)];
    if (!target.includes(c) && !decoys.includes(c)) decoys.push(c);
  }
  const all = [...target.map((ch) => ({ ch, decoy: false })), ...decoys.map((ch) => ({ ch, decoy: true }))];
  const cols = 5, rows = Math.ceil(all.length / cols) + 1;
  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const tiles = all.map((t, i) => {
    const c = cells[i], cx = c % cols, cy = Math.floor(c / cols);
    return { id: i, ch: t.ch, decoy: t.decoy, x: (cx + 0.5) / cols * 100 + (rand() - 0.5) * 8, y: (cy + 0.5) / rows * 100 + (rand() - 0.5) * 8 };
  });
  return { target, tiles };
}
/** 점수 0~100: 맞힌 글자 수(속도) × 정확도 */
export function puzzleScore(correct: number, wrong: number) {
  if (!correct) return 0;
  const acc = correct / (correct + wrong);
  return Math.min(100, 100 * Math.min(1, correct / PUZZLE.fullChars) * (0.6 + 0.4 * acc));
}
