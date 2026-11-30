// 수집: 팬카드 세트 · 도감 달성 보상 · 칭호(업적). 규칙은 src/game/collection.ts
import type { BonusKind, Reward } from '../game/types';

/** 팬카드 세트: 다 모으면 한 번 보상 + 그 능력치 영구 보너스 + 칭호. 39장이 한 세트에만 들어간다 */
export interface CardSet { id: string; name: string; icon: string; cards: string[]; kind: BonusKind; pct: number; reward: Reward }
export const CARD_SETS: CardSet[] = [
  { id: 'firstweek', name: '첫 주의 시청자들', icon: '🍊', cards: ['gyul', 'dawn', 'savecat', 'lowdo', 'corner', 'lastbus'], kind: 'xp', pct: 0.03, reward: { tickets: 3, stars: 300 } },
  { id: 'raid', name: '레이드 손님', icon: '🌠', cards: ['raid1', 'raid2', 'raid3'], kind: 'follow', pct: 0.02, reward: { tickets: 2, stars: 200 } },
  { id: 'record', name: '기록하는 사람들', icon: '📔', cards: ['margin', 'archive', 'panel', 'clipper', 'caption'], kind: 'follow', pct: 0.03, reward: { tickets: 3, stars: 300 } },
  { id: 'crafts', name: '무대 뒤의 장인들', icon: '🧵', cards: ['foley', 'fader', 'stitch', 'popup', 'bass'], kind: 'quality', pct: 0.03, reward: { tickets: 4, stars: 400 } },
  { id: 'cheer', name: '노래방 응원석', icon: '🎤', cards: ['offbeat', 'seatmap', 'lightcue', 'gel', 'piano', 'wheel'], kind: 'hype', pct: 0.03, reward: { tickets: 4, stars: 400 } },
  { id: 'gamers', name: '게임 친구들', icon: '🎮', cards: ['hintfold', 'splitsec', 'a20'], kind: 'quality', pct: 0.02, reward: { tickets: 2, stars: 250 } },
  { id: 'talk', name: '수다방 단골', icon: '💬', cards: ['postit', 'breadtimer', 'rainfrog', 'quizpan', 'bracelet', 'relay', 'orbit'], kind: 'hearts', pct: 0.04, reward: { tickets: 4, stars: 400 } },
  { id: 'night', name: '밤의 청취자', icon: '🌙', cards: ['moonpillow', 'night'], kind: 'mental', pct: 0.02, reward: { tickets: 2, stars: 150 } },
  { id: 'peers', name: '동료 스트리머', icon: '🐾', cards: ['kanghuindung', 'nikle'], kind: 'money', pct: 0.03, reward: { tickets: 3, stars: 300 } },
];

/** 도감(모은 팬카드 수) 달성 보상 */
export const ALBUM_MILESTONES: { pct: number; reward: Reward }[] = [
  { pct: 10, reward: { tickets: 2 } },
  { pct: 25, reward: { tickets: 3, stars: 300 } },
  { pct: 50, reward: { tickets: 5, stars: 500 } },
  { pct: 75, reward: { tickets: 8, stars: 800 } },
  { pct: 100, reward: { tickets: 15, stars: 2000 } },
];

/** 칭호: 조건을 이루면 얻고, 하나를 골라 이름 옆에 단다. 세트 칭호는 세트를 다 모으면 따로 생긴다 */
export interface TitleDef { id: string; name: string; how: string; icon: string }
export const TITLES: TitleDef[] = [
  { id: 'debut', name: '갓 데뷔한', how: '첫 방송', icon: '🎙️' },
  { id: 'stream30', name: '꾸준함의 아이콘', how: '방송 30번', icon: '📅' },
  { id: 'stream100', name: '방송 장인', how: '방송 100번', icon: '🏅' },
  { id: 'streak7', name: '일주일 개근', how: '방송 출석 7일 연속', icon: '🔥' },
  { id: 'streak30', name: '한 달 개근', how: '방송 출석 30일 연속', icon: '🌋' },
  { id: 'fol1k', name: '천 명의 별', how: '팔로워 1,000명', icon: '⭐' },
  { id: 'fol10k', name: '만 명의 최애', how: '팔로워 10,000명', icon: '🌟' },
  { id: 'fol100k', name: '십만 대군', how: '팔로워 100,000명', icon: '👑' },
  { id: 'sgrade10', name: 'S급 스트리머', how: 'S등급 방송 10번', icon: '🏆' },
  { id: 'combo50', name: '콤보 장인', how: '한 방송에서 50콤보', icon: '💥' },
  { id: 'collab5', name: '합방의 신', how: '합방 5승', icon: '🤝' },
  { id: 'pvp3', name: '실시간 승부사', how: '실시간 합방 3승', icon: '⚔️' },
  { id: 'cards20', name: '응원단장', how: '팬카드 20장 모으기', icon: '🎴' },
  { id: 'ssr3', name: 'SSR 수집가', how: 'SSR 팬카드 3장', icon: '💎' },
  { id: 'allcards', name: '모두의 최애', how: '팬카드 전부 모으기', icon: '💖' },
  { id: 'gear10', name: '장비 덕후', how: '장비 하나를 Lv.10까지', icon: '🔧' },
  { id: 'story30', name: '사연 수집가', how: '팬 사연 30화 열기', icon: '📖' },
];
