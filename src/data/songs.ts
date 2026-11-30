// 리듬 미니게임 곡 (게임 안에서 합성하는 오리지널 곡 3개). 소리 파일 없이 WebAudio 로 연주한다.
// 악보 표기: 한 마디 = 16칸(16분음표). 멜로디 숫자 1~9 = 음계 도수(8 = 한 옥타브 위 1, 9 = 위 2), '.' = 쉼.
// 드럼: 'x' = 친다. 4마디마다 fill 패턴을 쓴다.
export interface Song {
  id: string;
  title: string;
  bpm: number;
  root: number; // MIDI 음 번호 (1도)
  scale: 'major' | 'minor';
  chords: number[]; // 마디마다 화음 근음 도수 (반복)
  melody: string[]; // 마디마다 16칸 (반복)
  kick: string; snare: string; hat: string;
  fillKick: string; fillSnare: string;
  lead: OscillatorType; // 멜로디 음색
}

export const SONGS: Song[] = [
  {
    id: 'first', title: '첫 방송의 설렘', bpm: 128, root: 72, scale: 'major', lead: 'square',
    chords: [1, 5, 6, 4],
    melody: [
      '5.5.6.5.3...1...', '2.2.3.2.7.......', '1.1.2.3.5...3.2.', '3...........5.6.',
      '8.8.6.5.8...6.5.', '4.4.5.4.2...7.6.', '5.3.1.3.5.6.5.3.', '1...........5.6.',
    ],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    fillKick: 'x...x...x.x.x.x.', fillSnare: '....x...xx.xxxxx',
  },
  {
    id: 'dawn', title: '새벽 채팅', bpm: 100, root: 69, scale: 'minor', lead: 'triangle',
    chords: [1, 6, 3, 7],
    melody: [
      '1..3..5.4..3.2..', '1.......6..5.3..', '3..5..8.7..5.3..', '2.......5.......',
      '8..7..5.6..5.3..', '4..3..1.2..3.5..', '5.5.6.5.3..2.1..', '1...........3.5.',
    ],
    kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.xx.xx.x.xx.xx.',
    fillKick: 'x.....x...x.x.x.', fillSnare: '....x...x.xx.xxx',
  },
  {
    id: 'star', title: '별빛 콘서트', bpm: 150, root: 64, scale: 'major', lead: 'sawtooth',
    chords: [4, 5, 3, 6],
    melody: [
      '8.8.7.8.9.8.7.5.', '6.6.5.6.7.......', '5.5.4.5.6.5.4.3.', '4.......3.4.5.6.',
      '8.8.7.8.9.8.7.8.', '9.9.8.7.6.5.4.5.', '3.4.5.6.7.8.9.8.', '8...........5.7.',
    ],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x',
    fillKick: 'x.x.x.x.x.x.x.x.', fillSnare: '....x...xxxxxxxx',
  },
];

const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
/** 도수(1~9) → 근음에서 반음 수 */
export function degreeSemis(scale: Song['scale'], deg: number) {
  const s = SCALE[scale];
  const i = deg - 1;
  return s[i % 7] + 12 * Math.floor(i / 7);
}
export const stepSec = (song: Song) => 60 / song.bpm / 4;
export const isFillBar = (bar: number) => bar % 4 === 3;
