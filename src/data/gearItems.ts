// 장비 아이템: 등급 · 이름 · 장비 뽑기 · 방송 드랍 · 한계돌파 · 시즌 한정 장비.
// 장비 칸(마이크 · 웹캠 …)과 칸별 효과 계수는 src/data/gear.ts (GEAR · GEAR_FX) 그대로. 여기선 '칸에 낀 장비'의 세기(장비 레벨)를 정한다.
// 이름은 게임 안의 가상 이름이다. 수치는 밸런스 전 초안이다 (규칙: src/game/gear.ts)
import type { BonusKind, Reward } from '../game/types';

// ===== 등급 =====
// 장비 레벨(효과 계산에 쓰는 값) = base + 강화 레벨 × step + 별 × starStep
// 강화 레벨 1~10: 같은 칸 · 같은 등급 장비가 또 나오면 +1. 10 이 되면 그다음부터는 별 조각
// 별 조각 frags 개 = 별 1개, 별 5개가 모이면 💰 또는 🎫 로 한계돌파 → 다음 등급 (레벨 1, 별 0 부터)
export interface Grade { id: string; name: string; color: string; base: number; step: number; frags: number; breakMoney: number; breakTickets: number }
export const GRADES: Grade[] = [
  { id: 'N', name: '일반', color: '#9aa3b5', base: 0, step: 0.5, frags: 3, breakMoney: 300_000, breakTickets: 2 },
  { id: 'R', name: '고급', color: '#4fb3ff', base: 3, step: 0.5, frags: 4, breakMoney: 1_500_000, breakTickets: 4 },
  { id: 'SR', name: '희귀', color: '#b36bff', base: 6, step: 0.6, frags: 5, breakMoney: 6_000_000, breakTickets: 6 },
  { id: 'SSR', name: '영웅', color: '#ff9a3c', base: 10, step: 0.6, frags: 6, breakMoney: 25_000_000, breakTickets: 9 },
  { id: 'UR', name: '전설', color: '#ff4f8b', base: 14, step: 0.6, frags: 8, breakMoney: 0, breakTickets: 0 }, // 마지막 등급
];
export const GEAR_ITEM = { maxLv: 10, maxStars: 5, starStep: 0.2, lowDupHearts: 20 } as const;

/** 칸 × 등급별 장비 이름 (GRADES 순서) */
export const GEAR_NAMES: Record<string, string[]> = {
  mic: ['동네 노래방 마이크', '입문용 USB 마이크', '콘덴서 마이크', '스튜디오 진공관 마이크', '황금 리본 마이크'],
  cam: ['노트북 내장 캠', '입문용 웹캠', '4K 스트리밍 캠', '시네마 미러리스', '별빛 렌즈 아이돌 캠'],
  light: ['책상 스탠드', '링 라이트', 'RGB 패널 조명', '무대 무빙 라이트', '오로라 프리즘 조명'],
  chair: ['딱딱한 학교 의자', '사무용 의자', '게이밍 의자', '프로게이머 시그니처 의자', '구름 왕좌'],
  pc: ['물려받은 노트북', '중고 데스크톱', '방송용 듀얼 PC', '수랭 하이엔드 PC', '양자 스트리밍 서버'],
  pad: ['유선 게임패드', '무선 게임패드', '프로 컨트롤러', '커스텀 e스포츠 패드', '전설의 금장 컨트롤러'],
  audio: ['3.5mm 젠더', 'USB 오디오 동글', '2채널 인터페이스', '스튜디오 믹서', '오케스트라 콘솔'],
  bed: ['얇은 요', '자취방 싱글 침대', '메모리폼 침대', '호텔식 퀸 침대', '꿈의 캐노피 침대'],
  kitchen: ['양은 냄비', '전기밥솥', '에어프라이어', '셰프의 주방 세트', '미슐랭 키친'],
  shoes: ['삼선 슬리퍼', '캔버스 운동화', '러닝화', '한정판 스니커즈', '날개 달린 신발'],
  alarm: ['휴대폰 알람', '탁상 알람시계', '스마트 조명 알람', '집사 로봇 알람', '시간 정령의 모래시계'],
  planner: ['메모지', '무지 노트', '다이어리', '가죽 플래너', '마법 서고 다이어리'],
};

// ===== 장비 뽑기 (🎟️ P) =====
export const GEAR_GACHA = { pullP: 150, tenP: 1350, rates: [0.5, 0.32, 0.14, 0.035, 0.005] }; // N R SR SSR UR
// ===== 방송이 끝나면 드랍 (일반 ~ 희귀까지) =====
/** 장별 드랍 등급 확률 [N, R, SR] · 드랍 개수 (S · A 등급 방송이면 +1) */
export const GEAR_DROP = {
  rates: { 1: [0.85, 0.15, 0], 2: [0.7, 0.27, 0.03], 3: [0.55, 0.35, 0.1], 4: [0.45, 0.4, 0.15], 5: [0.4, 0.42, 0.18], 6: [0.35, 0.43, 0.22] } as Record<number, number[]>,
  base: 1,
  goodGrade: 1, // S · A 등급 방송 추가 드랍
};

// ===== 시즌 한정 장비 (운영진이 시즌마다 내놓는 장비, 💎 스타로 구매) =====
// 시즌 = 실제 달력의 달. 시즌마다 perSeason 개가 상점에 나온다. 장비 레벨 = base + lv × step (💠 한계돌파석 · 용돈으로 강화)
// 칸 효과에 더해 bonus(종류 · %)가 붙는다. art: 그림 파일(public/assets/<art>.webp)이 없으면 칸 아이콘 + 홀로그램 테두리로 보여 준다
export interface LimitedGear { id: string; slot: string; name: string; icon: string; desc: string; bonus: { kind: BonusKind; val: number }; price: number; art: string }
export const LIMITED: LimitedGear[] = [
  { id: 'ltd_mic_moon', slot: 'mic', name: '달빛 크리스탈 마이크', icon: '🌙', desc: '달이 뜨는 밤에만 맑게 우는 수정 마이크', bonus: { kind: 'follow', val: 5 }, price: 3000, art: 'gear_ltd_mic_moon' },
  { id: 'ltd_cam_aurora', slot: 'cam', name: '오로라 아이돌 캠', icon: '🌈', desc: '찍히는 순간 무대 조명이 켜지는 렌즈', bonus: { kind: 'hearts', val: 8 }, price: 3000, art: 'gear_ltd_cam_aurora' },
  { id: 'ltd_light_galaxy', slot: 'light', name: '은하수 무대 조명', icon: '🌌', desc: '방 천장에 은하수를 띄우는 조명', bonus: { kind: 'hype', val: 6 }, price: 3000, art: 'gear_ltd_light_galaxy' },
  { id: 'ltd_chair_throne', slot: 'chair', name: '마왕의 왕좌 의자', icon: '👑', desc: '앉으면 마계 시청자가 무릎을 꿇는다', bonus: { kind: 'mental', val: 6 }, price: 3000, art: 'gear_ltd_chair_throne' },
  { id: 'ltd_pc_neon', slot: 'pc', name: '네온 사이버 PC', icon: '💠', desc: '케이스 속에서 네온 도시가 돌아가는 PC', bonus: { kind: 'xp', val: 6 }, price: 3500, art: 'gear_ltd_pc_neon' },
  { id: 'ltd_pad_dragon', slot: 'pad', name: '용비늘 게임패드', icon: '🐉', desc: '진 판에서도 손끝이 뜨거워지는 패드', bonus: { kind: 'quality', val: 4 }, price: 3500, art: 'gear_ltd_pad_dragon' },
  { id: 'ltd_audio_angel', slot: 'audio', name: '천사 날개 오디오', icon: '🪽', desc: '목소리에 날개 소리가 살짝 섞인다', bonus: { kind: 'money', val: 6 }, price: 3500, art: 'gear_ltd_audio_angel' },
  { id: 'ltd_bed_cloud', slot: 'bed', name: '구름 캐노피 침대', icon: '☁️', desc: '눕는 순간 꿈속 방송이 시작된다', bonus: { kind: 'mental', val: 5 }, price: 2500, art: 'gear_ltd_bed_cloud' },
  { id: 'ltd_kitchen_fairy', slot: 'kitchen', name: '요정의 찻잔 세트', icon: '🫖', desc: '찻잔마다 작은 요정이 산다', bonus: { kind: 'hearts', val: 6 }, price: 2500, art: 'gear_ltd_kitchen_fairy' },
  { id: 'ltd_shoes_glass', slot: 'shoes', name: '유리구두 스니커즈', icon: '👠', desc: '자정이 지나도 벗겨지지 않는 유리구두', bonus: { kind: 'follow', val: 4 }, price: 2500, art: 'gear_ltd_shoes_glass' },
  { id: 'ltd_alarm_star', slot: 'alarm', name: '별자리 알람시계', icon: '✨', desc: '내 별자리가 뜨는 시각에 울린다', bonus: { kind: 'xp', val: 5 }, price: 2500, art: 'gear_ltd_alarm_star' },
  { id: 'ltd_planner_rose', slot: 'planner', name: '장미 가죽 다이어리', icon: '🌹', desc: '적은 계획은 꼭 이루어진다는 소문', bonus: { kind: 'money', val: 5 }, price: 2500, art: 'gear_ltd_planner_rose' },
];
export const LIMITED_RULES = { perSeason: 3, base: 15, step: 0.8, maxLv: 10, upShards: 3, upMoney: 2_000_000 };
/** 이번 시즌(실제 달)에 상점에 나온 한정 장비 */
export function seasonLimited(date = new Date()): LimitedGear[] {
  const n = LIMITED.length / LIMITED_RULES.perSeason;
  const k = (date.getFullYear() * 12 + date.getMonth()) % n;
  return LIMITED.slice(k * LIMITED_RULES.perSeason, (k + 1) * LIMITED_RULES.perSeason);
}
export const seasonName = (date = new Date()) => `${date.getFullYear()}년 ${date.getMonth() + 1}월 시즌`;
/** 낮은 등급 중복은 하트로 (등급 번호 + 1) × lowDupHearts */
export const lowDupReward = (grade: number): Reward => ({ hearts: (grade + 1) * GEAR_ITEM.lowDupHearts });
