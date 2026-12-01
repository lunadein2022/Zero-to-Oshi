// 현생 이벤트 (실제 하루 = 게임 한 달). 비용은 '기본 + 지난달 방송 수입 × 비율' (수입이 늘면 커진다).
// - anniv: 가족 생일 · 명절 · 친구 결혼식. 7달(7일) 전부터 캘린더에 예고. 크게 · 적당히 · 마음만 중 고른다
// - tuition: 등록금 (대학생 설정만, 한 학기 = 6달마다). 14달 전 예고. 할부 가능
// - sudden: 병원 · 노트북 고장 · 이사 통보. 바로 온다. 돈이 모자라면 할부
// 규칙: src/game/life2.ts
export type LifeKind = 'anniv' | 'tuition' | 'sudden';
export interface Choice { id: 'big' | 'mid' | 'small'; label: string; base: number; pct: number; min: number; mental: number; filial: number; buff: number; text: string }
export interface LifeEvDef {
  id: string; kind: LifeKind; icon: string; title: string; body: string;
  /** 비용 (sudden · tuition): 기본 + 지난달 수입 × pct */
  base?: number; pct?: number;
  /** 다 내고 난 뒤 */
  after?: { mental?: number; tipBuff?: number; text: string };
  /** 할부로 나눌 수 있는 달 수 */
  installs?: number;
}
export const CHOICES: Choice[] = [
  { id: 'big', label: '크게', base: 0, pct: 0.3, min: 100_000, mental: 20, filial: 3, buff: 0.1, text: '마음을 듬뿍 담았다' },
  { id: 'mid', label: '적당히', base: 0, pct: 0.1, min: 30_000, mental: 10, filial: 2, buff: 0.05, text: '정성껏 챙겼다' },
  { id: 'small', label: '마음만', base: 10_000, pct: 0, min: 10_000, mental: 3, filial: 1, buff: 0, text: '마음만 전했다' },
];
/** 가족 (생일이 있는 사람). 처음에 생일 달을 무작위로 정한다 */
export const FAMILY = [
  { id: 'mom', name: '엄마', gift: '꽃바구니와 용돈' },
  { id: 'dad', name: '아빠', gift: '새 등산화' },
  { id: 'sib', name: '동생', gift: '갖고 싶다던 이어폰' },
];
export const LIFE_EVENTS: LifeEvDef[] = [
  { id: 'bday', kind: 'anniv', icon: '🎂', title: '{who} 생일', body: '다음 주면 {who} 생일이다. 뭘 해 드리면 좋을까?' },
  { id: 'seollal', kind: 'anniv', icon: '🧧', title: '설날', body: '설날이다. 오랜만에 가족들 얼굴 보러 가야지. 세뱃돈 · 선물은 어떻게 할까?' },
  { id: 'chuseok', kind: 'anniv', icon: '🌕', title: '추석', body: '추석 연휴. 송편 빚으러 본가에 간다. 빈손으로 갈 순 없지.' },
  { id: 'wedding', kind: 'anniv', icon: '💒', title: '친구 결혼식', body: '고등학교 때 단짝이 결혼한다! 청첩장에 "꼭 와 줘"라고 손글씨가 적혀 있다. 축의금은…' },
  { id: 'tuition', kind: 'tuition', icon: '🎓', title: '등록금 납부', body: '새 학기 등록금 고지서가 날아왔다. 방송과 학업, 둘 다 지키고 싶다.', base: 100_000, pct: 0.5, installs: 3, after: { mental: 5, text: '등록금 해결! 이번 학기도 힘내자.' } },
  { id: 'cold', kind: 'sudden', icon: '🤧', title: '감기 몸살', body: '목이 칼칼하더니 열이 난다. 병원에 다녀와야겠다.', base: 30_000, pct: 0.05, installs: 2, after: { mental: 3, tipBuff: 0.05, text: '"목 괜찮아요?" 채팅이 걱정으로 가득. 다음 방송 후원이 조금 늘었다.' } },
  { id: 'disc_back', kind: 'sudden', icon: '🦴', title: '허리 디스크', body: '의자에 오래 앉아 있었더니 허리가 찌릿하다. 정형외과에서 물리치료를 받아야 한다.', base: 200_000, pct: 0.3, installs: 3, after: { mental: 5, tipBuff: 0.1, text: '"디스크 생존자" 썰 방송이 반응이 좋았다. 💸 병원비 보태세요 후원!' } },
  { id: 'disc_neck', kind: 'sudden', icon: '🧣', title: '목 디스크', body: '모니터를 너무 오래 봤나 보다. 목이 잘 안 돌아간다. 도수치료 예약.', base: 200_000, pct: 0.3, installs: 3, after: { mental: 5, tipBuff: 0.1, text: '거북목 탈출 챌린지를 방송에서 같이 했다. 시청자들도 스트레칭 중!' } },
  { id: 'laptop', kind: 'sudden', icon: '💻', title: '노트북 고장', body: '편집하던 노트북이 갑자기 꺼지고 안 켜진다. 수리비 견적이 나왔다.', base: 150_000, pct: 0.2, installs: 3, after: { mental: 2, text: '데이터는 무사했다. 백업의 소중함을 배웠다.' } },
  { id: 'move', kind: 'sudden', icon: '📦', title: '이사 통보', body: '집주인이 계약 만료 전에 나가 달라고 한다. 이사 비용이 만만치 않다.', base: 300_000, pct: 0.4, installs: 3, after: { mental: 5, text: '새 집 정리 완료! 방송 자리 배치를 새로 했다.' } },
];
export const LIFE_BY_ID: Record<string, LifeEvDef> = Object.fromEntries(LIFE_EVENTS.map((e) => [e.id, e]));
/** 돌발 이벤트 무게 (디스크는 이번 달 방송이 많을수록 · 의자가 나쁠수록 ↑) */
/** 처음 이만큼 달(= 실제 날)은 등록금 · 돌발이 없다 (적응 기간) */
export const GRACE_DAYS = 14;
export const SUDDEN = { chance: 0.14, gapDays: 7, weights: { cold: 50, disc_back: 12, disc_neck: 12, laptop: 15, move: 6 } as Record<string, number> };
/** 명절 달 · 등록금 달 */
export const HOLIDAY_MONTH: Record<string, number> = { seollal: 1, chuseok: 9 };
export const TUITION_MONTHS = [3, 9];
/** 효도 게이지 단계마다 가족 응원 우편 */
export const FILIAL = { per: 10, gift: (stage: number) => ({ hearts: 500 * stage, tickets: 1 + Math.floor(stage / 2) }) };
/** 작업실 대여: 그 달 방송 수입 기준 비용 · 그 달 방송 품질 보너스 */
export const STUDIO = { pct: 0.2, min: 50_000, quality: 0.05 };
