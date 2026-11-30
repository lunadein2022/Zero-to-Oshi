import { BALANCE } from './balance';
// 방송·현생 장비, 레벨당 효과 계수, 강화 비용 곡선, 구버전 세팅 아이템.

export interface GearDef {
  id: string;
  name: string;
  kind: 'live' | 'life';
  icon: string; // 에셋 이름
  eff: string; // 효과 한 줄 (레벨당)
  ch: number; // 해금 장
  item?: string; // 구 아이템 호환 (Lv1 이상이면 보유)
  base: number; // P 기본 비용
}
// ch: 해금되는 장, base: 1레벨 강화에 드는 P
export const GEAR: GearDef[] = [
  { id: 'mic', name: '마이크', kind: 'live', icon: 'eq_mic', eff: '방송 품질', ch: 1, item: 'mic', base: 3 },
  { id: 'cam', name: '웹캠', kind: 'live', icon: 'eq_cam', eff: '표정 연출 · 품질', ch: 1, item: 'facekey', base: 4 },
  { id: 'light', name: '조명', kind: 'live', icon: 'eq_light', eff: '노래 방송 품질', ch: 1, item: 'light', base: 4 },
  { id: 'chair', name: '게이밍 의자', kind: 'live', icon: 'eq_chair', eff: '방송 체력 소모 ↓', ch: 1, base: 4 },
  { id: 'pc', name: '방송 PC', kind: 'live', icon: 'eq_pc', eff: '유입 · 품질', ch: 2, item: 'overlay', base: 8 },
  { id: 'pad', name: '게임패드', kind: 'live', icon: 'eq_pad', eff: '게임 방송 품질', ch: 2, item: 'pad', base: 8 },
  { id: 'audio', name: '오디오 인터페이스', kind: 'live', icon: 'eq_audio', eff: '노래 방송 품질', ch: 3, item: 'interface', base: 12 },
  { id: 'bed', name: '포근한 침대', kind: 'life', icon: 'eq_bed', eff: '수면 체력 회복 ↑', ch: 1, base: 3 },
  { id: 'kitchen', name: '전기밥솥', kind: 'life', icon: 'eq_kitchen', eff: '매일 멘탈 회복', ch: 1, base: 3 },
  { id: 'shoes', name: '운동화', kind: 'life', icon: 'eq_shoes', eff: '현생 감소 ↓', ch: 1, base: 4 },
  { id: 'alarm', name: '알람시계', kind: 'life', icon: 'eq_alarm', eff: '매일 현생 회복', ch: 2, base: 5 },
  { id: 'planner', name: '다이어리', kind: 'life', icon: 'eq_planner', eff: '생활비 절약', ch: 2, base: 6 },
];
export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(GEAR.map((g) => [g.id, g]));
/** 장비 최대 레벨 · 강화 비용 · 효과 (수치: public/data/balance.json 의 gear) */
export const GEAR_RULES = BALANCE.gear;

// 강화 비용: P = base × pGrowth^현재레벨 × 페르소나 장비 배율, 하트 = heartBase × (현재레벨+1)^heartExp
export const GEAR_COST = BALANCE.gear.cost;

// 장비 레벨 1당 효과 (0.006 = 방송 품질 +0.6%, 0.03 = −3%)
export const GEAR_FX = BALANCE.gear.fx;

// ===== 구버전 세팅 아이템 =====
// 이벤트 카드 선택지의 '○○ 필요' 조건에 쓰인다. 장비 Lv1 이상이면 보유로 친다(GEAR.item).
export const ITEMS: Record<string, { name: string; cost: number; desc: string; chapter: number }> = {
  mic: { name: '마이크 프리셋', cost: 4, desc: '음량 사고 즉시 복구. 방송 품질 +', chapter: 1 },
  facekey: { name: '표정 단축키', cost: 5, desc: '돌발 상황에서 의도한 표정으로 전환', chapter: 1 },
  light: { name: '무대 조명', cost: 6, desc: '기념 무대 배경 전환. 노래 방송 품질 +', chapter: 1 },
  overlay: { name: '방송 오버레이', cost: 12, desc: '처음 온 사람이 머무는 비율 +', chapter: 2 },
  pad: { name: '게임 패드·캡처보드', cost: 15, desc: '게임 방송 품질 +', chapter: 2 },
  interface: { name: '오디오 인터페이스', cost: 20, desc: '노래 방송 품질 ++', chapter: 3 },
  model2: { name: '신의상 의뢰금', cost: 60, desc: '4장 신의상 공개에 필요', chapter: 4 },
};

// 4장 신의상 의뢰 비용(P)
export const MODEL_COST = ITEMS.model2.cost;
