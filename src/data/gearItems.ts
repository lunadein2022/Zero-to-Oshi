// 장비 업글: 방송이 끝나면 떨어지는 '업글 전 장비'에 줄 3개(좋은 줄 2 · 나쁜 줄 1)가 붙어 있다.
// 🎟️P를 내고 줄 하나를 골라 누르면 ◆ 성공 / ✕ 실패. 성공 확률은 75%에서 시작해 성공하면 −10%p, 실패하면 +10%p (25 ~ 75%).
// 줄마다 성공 개수가 그 효과의 세기. 등급이 높을수록 줄 칸이 많아 고점이 높다.
// 칸(마이크 · 웹캠 …)과 칸별 효과 계수는 src/data/gear.ts. 이름은 게임 안의 가상 이름이다. 수치는 밸런스 전 초안이다 (규칙: src/game/gear.ts)
import type { BonusKind } from '../game/types';

// ===== 등급: 줄 칸 수 · 한 번 누르는 값(🎟️P + 💰 용돈) · 칸 기본 세기(장비 레벨) =====
// 업글은 돈이 많이 든다: 영웅 장비 하나를 끝까지 깎으면 30번 × 150만 원
export interface Grade { id: string; name: string; color: string; cells: number; tapP: number; tapMoney: number; power: number }
export const GRADES: Grade[] = [
  { id: 'N', name: '일반', color: '#9aa3b5', cells: 6, tapP: 5, tapMoney: 10_000, power: 3 },
  { id: 'R', name: '고급', color: '#4fb3ff', cells: 8, tapP: 10, tapMoney: 50_000, power: 6 },
  { id: 'SR', name: '희귀', color: '#b36bff', cells: 9, tapP: 20, tapMoney: 250_000, power: 10 },
  { id: 'SSR', name: '영웅', color: '#ff9a3c', cells: 10, tapP: 40, tapMoney: 1_500_000, power: 14 },
];
export const UPGRADE = {
  start: 75, step: 10, min: 25, max: 75, // 성공 확률(%) 규칙
  focusShards: 2, // 💠 한계돌파석 2개로 확률을 75%로 되돌린다 ('집중')
  bag: 40, // 보관할 수 있는 장비 수
  scrapBack: 0.5, // 분해하면 들인 P 의 이만큼 + 등급 기본값 (용돈은 돌려주지 않는다)
  scrapBase: [5, 15, 40, 100],
};

/** 칸 × 등급별 장비 이름 (GRADES 순서) */
export const GEAR_NAMES: Record<string, string[]> = {
  mic: ['동네 노래방 마이크', '입문용 USB 마이크', '콘덴서 마이크', '스튜디오 진공관 마이크'],
  cam: ['노트북 내장 캠', '입문용 웹캠', '4K 스트리밍 캠', '시네마 미러리스'],
  light: ['책상 스탠드', '링 라이트', 'RGB 패널 조명', '무대 무빙 라이트'],
  chair: ['딱딱한 학교 의자', '사무용 의자', '게이밍 의자', '프로게이머 시그니처 의자'],
  pc: ['물려받은 노트북', '중고 데스크톱', '방송용 듀얼 PC', '수랭 하이엔드 PC'],
  pad: ['유선 게임패드', '무선 게임패드', '프로 컨트롤러', '커스텀 e스포츠 패드'],
  audio: ['3.5mm 젠더', 'USB 오디오 동글', '2채널 인터페이스', '스튜디오 믹서'],
  bed: ['얇은 요', '자취방 싱글 침대', '메모리폼 침대', '호텔식 퀸 침대'],
  kitchen: ['양은 냄비', '전기밥솥', '에어프라이어', '셰프의 주방 세트'],
  shoes: ['삼선 슬리퍼', '캔버스 운동화', '러닝화', '한정판 스니커즈'],
  alarm: ['휴대폰 알람', '탁상 알람시계', '스마트 조명 알람', '집사 로봇 알람'],
  planner: ['메모지', '무지 노트', '다이어리', '가죽 플래너'],
};

// ===== 줄 효과 =====
/** 좋은 줄: ◆ 하나당 보너스 (0.005 = +0.5%) */
export const GOOD: { kind: BonusKind; name: string; icon: string; per: number }[] = [
  { kind: 'quality', name: '방송 품질', icon: '🎤', per: 0.005 },
  { kind: 'follow', name: '팔로워 유입', icon: '👥', per: 0.015 },
  { kind: 'money', name: '후원', icon: '💰', per: 0.02 },
  { kind: 'hype', name: '텐션', icon: '🔥', per: 0.015 },
  { kind: 'xp', name: 'EXP', icon: '✨', per: 0.015 },
  { kind: 'hearts', name: '하트', icon: '💖', per: 0.02 },
  { kind: 'mental', name: '멘탈', icon: '💜', per: 0.015 },
];
/** 나쁜 줄: ◆ 하나당 손해. energy 는 방송 ⚡ 소모 증가, 나머지는 보너스 감소 */
export const BAD: { kind: BonusKind | 'energy'; name: string; icon: string; per: number }[] = [
  { kind: 'energy', name: '방송 에너지 소모', icon: '⚡', per: 0.02 },
  { kind: 'mental', name: '멘탈', icon: '💜', per: -0.02 },
  { kind: 'hearts', name: '하트', icon: '💖', per: -0.02 },
];

// ===== 얻는 곳 =====
/** 방송이 끝나면 업글 전 장비 드랍: 장별 등급 확률 [일반, 고급, 희귀] · 개수 (S · A 방송이면 +1) */
export const GEAR_DROP = {
  rates: { 1: [0.85, 0.15, 0], 2: [0.7, 0.27, 0.03], 3: [0.55, 0.35, 0.1], 4: [0.45, 0.4, 0.15], 5: [0.4, 0.42, 0.18], 6: [0.35, 0.43, 0.22] } as Record<number, number[]>,
  base: 1,
  goodGrade: 1,
};
/** 업글 전 장비 사기 (💰 용돈): 등급별 값 · 영웅은 방송인 레벨 shopSsrLv 부터 */
export const GEAR_SHOP = { money: [50_000, 300_000, 2_000_000, 15_000_000], shopSsrLv: 40 };
/** 콘서트 공연장 번호(0~)별 받는 장비 등급: 작은 공연장은 고급, 소공연장부터 희귀, 대극장부터 영웅 */
export const CONCERT_GEAR = [1, 1, 2, 3, 3, 3, 3];

// ===== 결과 등급 (연출) =====
/** 좋은 줄 두 개 성공 합이 칸 수 대비 이 비율 이상이면: 대박 / 굿 */
export const RESULT_TIERS = { jackpot: 0.8, great: 0.6 };
