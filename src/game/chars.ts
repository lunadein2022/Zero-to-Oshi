import type { Outfit, Skill } from './types';

export interface CharDef {
  id: Outfit;
  name: string;
  title: string;
  skill: Skill;
  color: string;
  voice: number; // 목소리 블립 기본 음높이(Hz)
  line: string;
}
export const CHARACTERS: CharDef[] = [
  { id: 'luna', name: '루나', title: '수다 요정', skill: 'talk', color: '#9B7FE0', voice: 520, line: '오늘도 수다 떨러 왔어요~!' },
  { id: 'momo', name: '모모', title: '노래하는 아이돌', skill: 'song', color: '#FF6FA8', voice: 660, line: '모모의 노래, 들어줄래?' },
  { id: 'mint', name: '민트', title: '게임 장인', skill: 'game', color: '#2EC4A6', voice: 440, line: '한 판만 더! 진짜 한 판만!' },
];
export const CHAR_BY_ID: Record<string, CharDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
