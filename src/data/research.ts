// 레슨 맵 (기술 연구처럼): 진행 · 게임 · 보컬 · 기본기 네 갈래, 갈래마다 입문부터 마스터까지 10단계.
// 레슨은 실제 시간이 걸린다(5분 ~ 2일). 앞 단계를 마치고 방송인 레벨이 되면 다음 단계가 열린다. 용돈을 내고 시작한다.
// 수치는 밸런스 전 초안이다 (규칙: src/game/lesson.ts)
import type { BonusKind, Skill } from '../game/types';

export type Track = Skill | 'base';
export interface LessonFx { quality?: number; power?: number; bonus?: { kind: BonusKind; val: number }; regen?: number; speed?: number; slots?: number }
export interface LessonNode { id: string; track: Track; tier: number; name: string; icon: string; fx: LessonFx }

/** 단계(1~10)별: 걸리는 시간(분) · 레슨비(원) · 필요한 방송인 레벨 */
export const TIER = {
  mins: [5, 15, 30, 60, 120, 240, 480, 960, 1440, 2880],
  money: [5_000, 20_000, 60_000, 150_000, 400_000, 1_000_000, 2_500_000, 6_000_000, 15_000_000, 40_000_000],
  lv: [1, 3, 6, 10, 15, 20, 28, 36, 45, 55],
};
export const TRACKS: { id: Track; name: string; icon: string; color: string }[] = [
  { id: 'talk', name: '진행', icon: '🎤', color: '#ff8fc8' },
  { id: 'game', name: '게임', icon: '🕹️', color: '#5fd0ff' },
  { id: 'song', name: '보컬', icon: '🎼', color: '#b48cff' },
  { id: 'base', name: '기본기', icon: '📋', color: '#ffbf5a' },
];
const SKILL_NAMES: Record<Skill, [string, string][]> = {
  talk: [['발성 기초', '🗣️'], ['리액션 연습', '😆'], ['진행 대본', '📝'], ['즉흥 토크', '💬'], ['게스트 인터뷰', '🎙️'], ['라디오 진행', '📻'], ['예능 MC', '🎪'], ['시상식 진행', '🏆'], ['토크쇼 기획', '📺'], ['토크 마스터', '👑']],
  game: [['손풀기', '🖐️'], ['공략 노트', '📒'], ['실황 해설', '🎧'], ['하드 모드', '🔥'], ['스피드런', '⏱️'], ['대회 해설', '🏟️'], ['프로 스크림', '⚔️'], ['게임 디렉팅', '🧠'], ['e스포츠 캐스터', '📡'], ['게임 마스터', '👑']],
  song: [['호흡 기초', '🌬️'], ['음정 연습', '🎵'], ['고음 트레이닝', '📈'], ['라이브 무대', '🎤'], ['작사 수업', '✍️'], ['작곡 수업', '🎹'], ['보컬 디렉팅', '🎚️'], ['밴드 합주', '🎸'], ['단독 콘서트 리허설', '🌟'], ['디바 마스터', '👑']],
};
// 진행 · 게임 · 보컬: 단계마다 그 분야 방송 품질 +0.04 · 필살기 +1
const skillNodes = (k: Skill): LessonNode[] => SKILL_NAMES[k].map(([name, icon], i) => ({ id: `${k}${i + 1}`, track: k, tier: i + 1, name, icon, fx: { quality: 0.04, power: 1 } }));
// 기본기: 방송 전반 (팔로워 · EXP · 후원 · 하트 · 에너지 회복 · 레슨 속도 · 동시 레슨)
const BASE: [string, string, LessonFx][] = [
  ['방송 기획', '🗂️', { bonus: { kind: 'follow', val: 3 } }],
  ['체력 관리', '💪', { regen: 0.1 }],
  ['스케줄 관리', '🗓️', { speed: 0.1 }],
  ['썸네일 디자인', '🖼️', { bonus: { kind: 'xp', val: 5 } }],
  ['수면 루틴', '🛌', { regen: 0.1 }],
  ['퍼스널 브랜딩', '💎', { bonus: { kind: 'money', val: 8 } }],
  ['두 번째 레슨실', '🚪', { slots: 1 }],
  ['팬 서비스', '💖', { bonus: { kind: 'hearts', val: 10 } }],
  ['채널 매니지먼트', '📊', { bonus: { kind: 'follow', val: 5 }, speed: 0.15 }],
  ['방송인의 품격', '👑', { regen: 0.2, bonus: { kind: 'quality', val: 4 } }],
];
export const LESSONS: LessonNode[] = [
  ...skillNodes('talk'), ...skillNodes('game'), ...skillNodes('song'),
  ...BASE.map(([name, icon, fx], i) => ({ id: `base${i + 1}`, track: 'base' as const, tier: i + 1, name, icon, fx })),
];
export const LESSON_BY_ID: Record<string, LessonNode> = Object.fromEntries(LESSONS.map((n) => [n.id, n]));
/** 즉시 완료: 남은 분 / minPerStar 만큼 💎 */
export const LESSON_RULES = { minPerStar: 3, baseSlots: 1 };
