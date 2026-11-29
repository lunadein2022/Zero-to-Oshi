import type { Skill, Topic } from './types';

export const TOPIC_LABEL: Record<Topic, string> = { talk: '잡담', game: '게임', song: '노래' };
export const SKILL_LABEL: Record<Skill, string> = { talk: '진행', game: '게임 실력', song: '보컬' };
export const TOPIC_SKILL: Record<Topic, Skill> = { talk: 'talk', game: 'game', song: 'song' };

// ===== 장(챕터) =====
export interface Chapter {
  no: number;
  title: string;
  sub: string;
  room: string;
  goal: string;
  check: (s: { followers: number; regulars: number; milestones: string[]; day: number }) => boolean;
}

export const CHAPTERS: Chapter[] = [
  { no: 1, title: '하꼬 개인세', sub: '시청자 0명에서 시작하는 첫 주', room: 'room0', goal: '데뷔 후 7회 방송 완주', check: (s) => s.milestones.includes('week1') },
  { no: 2, title: '단골이 생긴 방', sub: '이름을 아는 사람이 생겼다', room: 'room1', goal: '팔로워 120명 · 단골(3회 이상 출석) 3명', check: (s) => s.followers >= 120 && s.regulars >= 3 },
  { no: 3, title: '알려지기 시작한 채널', sub: '모르는 사람이 나를 안다', room: 'room2', goal: '팔로워 1,200명 · 첫 합방 완료', check: (s) => s.followers >= 1200 && s.milestones.includes('collab') },
  { no: 4, title: '중견 채널', sub: '혼자서는 다 못 한다', room: 'room3', goal: '팔로워 5,000명 · 신의상 공개 · 스태프 영입', check: (s) => s.followers >= 5000 && s.milestones.includes('newmodel') && s.milestones.includes('staff') },
  { no: 5, title: '머기업 스트리머', sub: '모두의 최애가 되기 직전', room: 'studio', goal: '팔로워 20,000명 · 리허설 완료 → 대형 기념 라이브', check: (s) => s.followers >= 20000 && s.milestones.includes('rehearsal') },
];

export const ROOM_ART: Record<string, string> = {
  room0: 'bg_room0',
  room1: 'bg_room1',
  room2: 'bg_room2',
  room3: 'bg_room3',
  studio: 'bg_studio',
  stage: 'bg_stage',
};

