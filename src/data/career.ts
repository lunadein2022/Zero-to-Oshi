// 커리어 단계와 1단계(멀티 플랫폼 크리에이터)의 업로드 · 퀘스트 수치. 수치는 밸런스 전 초안이다.
import type { Reward } from '../game/types';

export interface CareerStage { id: number; name: string; icon: string; desc: string; ready: boolean }
// 데뷔 편(1~5장 + 대형 기념 라이브)을 마치면 1단계가 열린다. ready=false 는 아직 만들지 않은 단계
export const CAREER_STAGES: CareerStage[] = [
  { id: 1, name: '멀티 플랫폼 크리에이터', icon: '📹', desc: '유튜브 · 틱톡 · 인스타에 영상을 올리고, NPC 스트리머와 합방한다.', ready: true },
  { id: 2, name: '대형 소속사', icon: '🏢', desc: '소속사에 들어가거나 직접 세운다.', ready: false },
  { id: 3, name: '방송 출연', icon: '📺', desc: '예능 · 라디오 게스트로 섭외된다.', ready: false },
  { id: 4, name: '가수 데뷔', icon: '💿', desc: '음원을 내고 차트에 오른다.', ready: false },
  { id: 5, name: '글로벌 스타', icon: '🌍', desc: '해외 팬덤과 월드 투어.', ready: false },
];

// ===== 영상 업로드 (저녁 활동) =====
export type PlatformId = 'yt' | 'tt' | 'ig';
export interface UploadDef {
  name: string;
  icon: string;
  color: string;
  content: string; // 올리는 콘텐츠 이름
  stamina: number; // 체력 소모
  reach: number; // 방송 팔로워 중 보러 오는 비율
  subReach: number; // 이 플랫폼 구독자 중 보러 오는 비율
  spread: [number, number]; // 조회수 운 (최소 ~ 최대 배율). 틱톡은 터지거나 묻히거나
  subRate: number; // 조회수 → 새 구독자 비율
  wonPerView: number; // 조회수당 수익(₩)
  p: number; // 업로드 1번 P
  cross: number; // 새 구독자 중 방송 팔로워로도 넘어오는 비율
}
export const UPLOADS: Record<PlatformId, UploadDef> = {
  yt: { name: 'YouTube', icon: '▶️', color: '#FF5A5A', content: '편집 영상', stamina: 10, reach: 0.25, subReach: 0.3, spread: [0.6, 1.4], subRate: 0.03, wonPerView: 3, p: 8, cross: 0.2 },
  tt: { name: 'TikTok', icon: '🎵', color: '#2BD3C8', content: '쇼츠', stamina: 5, reach: 0.6, subReach: 0.2, spread: [0.2, 3.0], subRate: 0.01, wonPerView: 0.5, p: 4, cross: 0.1 },
  ig: { name: 'Instagram', icon: '📷', color: '#C45BE6', content: '릴스', stamina: 6, reach: 0.35, subReach: 0.25, spread: [0.5, 1.6], subRate: 0.02, wonPerView: 1, p: 5, cross: 0.15 },
};
export const PLATFORM_IDS: PlatformId[] = ['yt', 'tt', 'ig'];
// 영상 완성도 = base + perSkill × (진행·게임·보컬 레벨 평균), 최대 max
export const UPLOAD_QUALITY = { base: 0.7, perSkill: 0.05, max: 1.3 };
// 플랫폼별 구독자 달성 보상
export const SUB_MILESTONES: { at: number; reward: Reward }[] = [
  { at: 1_000, reward: { tickets: 3, stars: 300 } },
  { at: 10_000, reward: { tickets: 5, stars: 500 } },
  { at: 100_000, reward: { tickets: 10, stars: 1000 } },
  { at: 1_000_000, reward: { tickets: 20, stars: 2000 } },
];

// ===== 커리어 1단계 퀘스트 (홈 퀘스트 바) =====
export type CareerGoal =
  | { kind: 'uploads'; n: number }
  | { kind: 'allPlatforms' }
  | { kind: 'subs'; platform: PlatformId; n: number }
  | { kind: 'totalSubs'; n: number }
  | { kind: 'collabWins'; n: number };
export const CAREER1_QUESTS: { text: string; goal: CareerGoal; reward: Reward }[] = [
  { text: '첫 영상 업로드', goal: { kind: 'uploads', n: 1 }, reward: { tickets: 3, stars: 200 } },
  { text: '세 플랫폼 모두 업로드', goal: { kind: 'allPlatforms' }, reward: { stars: 300 } },
  { text: 'NPC 합방 첫 승리', goal: { kind: 'collabWins', n: 1 }, reward: { tickets: 3 } },
  { text: '유튜브 구독자 1만', goal: { kind: 'subs', platform: 'yt', n: 10_000 }, reward: { tickets: 5, hearts: 1000 } },
  { text: '합방 5승', goal: { kind: 'collabWins', n: 5 }, reward: { tickets: 5, stars: 500 } },
  { text: '전체 구독자 10만', goal: { kind: 'totalSubs', n: 100_000 }, reward: { tickets: 10, stars: 1000 } },
];
