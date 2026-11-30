// 플레이 캐릭터 8명. 이름·칭호·특기·테마색·목소리 높이·첫 대사.
// 새 캐릭터를 추가하면 public/assets 의 avatar_<id>_*.webp 와 public/voice/<id>_*.mp3 도 함께 넣어야 한다.
import type { Outfit, Skill } from '../game/types';

export interface CharDef {
  id: Outfit;
  name: string;
  title: string;
  skill: Skill;
  color: string;
  voice: number; // 목소리 블립 기본 음높이(Hz)
  line: string;
  male?: boolean;
}
export const CHARACTERS: CharDef[] = [
  { id: 'luna', name: '루나', title: '수다 요정', skill: 'talk', color: '#9B7FE0', voice: 520, line: '오늘도 수다 떨러 왔어요~!' },
  { id: 'momo', name: '모모', title: '노래하는 아이돌', skill: 'song', color: '#FF6FA8', voice: 660, line: '모모의 노래, 들어줄래?' },
  { id: 'mint', name: '민트', title: '게임 장인', skill: 'game', color: '#2EC4A6', voice: 440, line: '한 판만 더! 진짜 한 판만!' },
  { id: 'duke', name: '카일런', title: '북부의 대공', skill: 'song', color: '#4C7DBF', voice: 180, line: '…왔는가. 조용히 경청하도록.', male: true },
  { id: 'butler', name: '세바스', title: '안경 집사', skill: 'talk', color: '#A0394B', voice: 220, line: '어서 오십시오, 주인님.', male: true },
  { id: 'undine', name: '리안', title: '물의 정령', skill: 'game', color: '#2BB5C9', voice: 380, line: '안녕… 같이 물결 타자.', male: true },
  { id: 'sera', name: '세라', title: '한밤의 서큐버스', skill: 'talk', color: '#A53565', voice: 360, line: '잠이 안 와? 내 방송에서 조금 더 놀다 가.' },
  { id: 'ian', name: '이안', title: '수줍은 공략 천재', skill: 'game', color: '#65866C', voice: 245, line: '잠깐만요. 이 게임 얘기라면 저 할 말 많아요.', male: true },
];
export const CHAR_BY_ID: Record<string, CharDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
