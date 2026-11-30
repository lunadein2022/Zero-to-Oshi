import { BALANCE } from './balance';
// 이름 있는 시청자(팬) 캐릭터와 팬카드 수치.
import type { BonusKind, NamedFan, Rarity } from '../game/types';

// 첫 주의 가상 시청자 6명 + 레이드 손님 + 이후 합류하는 이름 있는 팬
export const NAMED_FANS: NamedFan[] = [
  { id: 'gyul', name: '귤껍질', color: '#F2A65A', shape: '●', likes: 'talk', chatty: 0.6, desc: '잡담 선호. 한마디 거들고 사라지기도 한다. 당신의 첫 방문자.' },
  { id: 'dawn', name: '새벽연필', color: '#8FB8DE', shape: '✦', likes: 'any', chatty: 0.1, desc: '작업 중 켜 두는 잠수 시청자. 채팅은 드물다.' },
  { id: 'savecat', name: '세이브냥', color: '#7ED6A5', shape: '▲', likes: 'game', chatty: 0.6, desc: '게임 선택지에 먼저 반응한다.' },
  { id: 'lowdo', name: '낮은도', color: '#C792EA', shape: '♥', likes: 'song', chatty: 0.35, desc: '노래·편곡을 좋아한다. 낮은 키여도 완곡이면 인정.' },
  { id: 'corner', name: '모서리', color: '#E8E36B', shape: '◆', likes: 'any', chatty: 0.35, desc: '클립을 보고 찾아오는 탐색형.' },
  { id: 'lastbus', name: '막차', color: '#F07A8C', shape: '■', likes: 'game', chatty: 0.35, desc: '같은 시리즈를 나눠 보는 시청자.' },
  { id: 'raid1', name: '지나가던별', color: '#B5E1F5', shape: '★', likes: 'any', chatty: 0.6, desc: '5일차 레이드로 들어온 손님.' },
  { id: 'raid2', name: '초코칩', color: '#C49A6C', shape: '●', likes: 'talk', chatty: 0.35, desc: '5일차 레이드로 들어온 손님.' },
  { id: 'raid3', name: '리리네고양이', color: '#FFB6D9', shape: '✚', likes: 'song', chatty: 0.35, desc: '동기 모모세 리리의 팬. 레이드로 처음 왔다.' },
  { id: 'clipper', name: '컷장인', color: '#9AD0C2', shape: '◆', likes: 'any', chatty: 0.35, desc: '클립을 몰래 만들어 올리는 팬. 훗날 편집자가 될지도.' },
  { id: 'night', name: '야간근무자', color: '#A0A4D9', shape: '■', likes: 'talk', chatty: 0.35, desc: '야근하며 켜 두는 직장인. 현생 얘기에 약하다.' },
  { id: 'piano', name: '건반토끼', color: '#F5C2E7', shape: '♥', likes: 'song', chatty: 0.35, desc: '피아노 커버를 해 주는 팬.' },
];

export const FAN_BY_ID: Record<string, NamedFan> = Object.fromEntries(NAMED_FANS.map((f) => [f.id, f]));
export const FIRST_WEEK_FANS = ['gyul', 'dawn', 'savecat', 'lowdo', 'corner', 'lastbus'];
export const LATER_FANS = ['clipper', 'night', 'piano'];

export const ANON_NAMES = [
  '보라빛고양이', '퇴근하고싶다', '마계주민', '안경닦이', '라벤더라떼', '새벽세시', '감자칩', '은하수산책',
  '무명팬1호', '리스너A', '도토리묵', '체크무늬', '고양이발바닥', '오늘도출근', '먹구름', '별사탕', '정주행러',
  '알고리즘이끌고옴', '눈팅전문', '구독중', '방구석음악가', '라면물맞추기', '파란펭귄', '퇴마사견습', '하트눈신봉자',
];

// ===== 팬카드 (응원단) =====
// r: 등급, kind: 응원단에 넣었을 때 올라가는 능력치, title: 카드 칭호
export const CARD_DEF: Record<string, { r: Rarity; kind: BonusKind; title: string }> = {
  dawn: { r: 'N', kind: 'hearts', title: '잠수 응원' },
  corner: { r: 'N', kind: 'follow', title: '클립 탐험가' },
  lastbus: { r: 'N', kind: 'xp', title: '시리즈 정주행' },
  raid2: { r: 'N', kind: 'money', title: '초코 후원' },
  gyul: { r: 'R', kind: 'xp', title: '첫 번째 시청자' },
  savecat: { r: 'R', kind: 'hype', title: '선택지 장인' },
  lowdo: { r: 'R', kind: 'quality', title: '낮은 키 마니아' },
  night: { r: 'R', kind: 'mental', title: '야근 동지' },
  raid1: { r: 'SR', kind: 'follow', title: '별똥별 레이더' },
  clipper: { r: 'SR', kind: 'follow', title: '전설의 컷장인' },
  piano: { r: 'SR', kind: 'quality', title: '건반 위의 토끼' },
  raid3: { r: 'SSR', kind: 'hype', title: '리리네 대장 고양이' },
};
export const CARD_IDS = Object.keys(CARD_DEF);
export const RARITY_COLOR: Record<Rarity, string> = { N: '#9AA0B5', R: '#4FA3FF', SR: '#B66BFF', SSR: '#FFB020' };
// 응원단에 넣었을 때 보너스 (0.03 = +3%). 카드 레벨이 1 오를 때마다 이 값의 25%씩 더해진다.
export const RARITY_BASE = BALANCE.gacha.rarityBase as Record<Rarity, number>;
export const LV_NEED = BALANCE.gacha.lvNeed; // 누적 중복 수 → 레벨
/** 뽑기 가격 · 확률 · 카드 최대 레벨 (수치: public/data/balance.json 의 gacha) */
export const GACHA = BALANCE.gacha;
export const BONUS_LABEL: Record<BonusKind, string> = { xp: 'EXP', hearts: '하트', follow: '팔로워', money: '후원', hype: '텐션', mental: '멘탈', quality: '품질' };

// ===== 팬카드 뽑기 =====
// 등급별 확률(합 1). 10연차 마지막 장은 SR 이상 보장, 50번째 뽑기마다 SSR 천장.
export const FAN_CARD_RATES = BALANCE.gacha.fanCardRates as [Rarity, number][];
// 뽑기권이 없을 때 1회에 드는 스타(10연차는 10% 할인)
