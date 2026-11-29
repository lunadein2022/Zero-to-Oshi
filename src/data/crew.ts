// 동료(매니저 · 모더 · 편집자 · 디자이너), 레벨당 효과 계수, 강화 비용 곡선.

export interface CrewDef { id: string; name: string; role: string; icon: string; eff: string; join: string; line: string }
export const CREW: CrewDef[] = [
  { id: 'manager', name: '한별', role: '매니저', icon: 'comp_manager', eff: '후원 +4% · 생활비 −2% · 방치 하트 +15% (레벨당)', join: '2장 시작 시 합류', line: '스케줄은 제가 챙길게요. 방송에만 집중해요!' },
  { id: 'mod', name: '방패', role: '모더레이터', icon: 'comp_mod', eff: '악플 자동 차단 +8% (레벨당)', join: '3장 시작 시 합류', line: '악플은 저한테 맡기세요. 쾅!' },
  { id: 'editor', name: '컷장인', role: '편집자', icon: 'comp_editor', eff: '자동 클립 · 팔로워 +2% (레벨당)', join: '편집자 제안 수락', line: '오늘 하이라이트, 벌써 잘라 놨어요.' },
  { id: 'designer', name: '하루', role: '디자이너', icon: 'comp_designer', eff: '품질 +0.4% · 텐션 +2% (레벨당)', join: '신의상 공개 후 합류', line: '새 의상, 제가 제일 예쁘게 만들어 줄게요.' },
];
export const CREW_BY_ID: Record<string, CrewDef> = Object.fromEntries(CREW.map((c) => [c.id, c]));
export const CREW_MAX = 10;

// 강화 비용: P = pBase × pGrowth^현재레벨, 하트 = heartBase × (현재레벨+1)^heartExp
export const CREW_COST = { pBase: 6, pGrowth: 1.38, heartBase: 80, heartExp: 1.7 };

// 동료 레벨 1당 효과 (0.04 = +4%). 위 CREW.eff 설명 문구와 같이 고쳐야 한다.
export const CREW_FX = {
  managerMoney: 0.04, // 매니저: 후원 수익
  managerCost: 0.02, // 매니저: 주간 생활비 절약
  managerIdle: 0.15, // 매니저: 방치 하트
  modBase: 0.1, // 모더: 악플 자동 차단 기본 확률
  modBlock: 0.08, // 모더: 악플 자동 차단 확률
  editorFollow: 0.02, // 편집자: 새 팔로워
  designerQuality: 0.004, // 디자이너: 방송 품질
  designerHype: 0.02, // 디자이너: 텐션 상승
};
