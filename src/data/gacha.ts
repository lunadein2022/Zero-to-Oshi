// 뽑기 배너. 뽑기 메뉴는 종류(탭) 4개: 버튜버 신의상 · 버생현생 장비 · 동료 · 응원단.
// 시즌 뽑기를 더하려면 BANNERS 에 한 줄 (기간 starts/ends 를 주면 그 사이에만 보인다). 뽑는 규칙은 src/game/gacha.ts
import type { Rarity } from '../game/types';

export type GachaKind = 'outfit' | 'gear' | 'crew' | 'squad';
export const GACHA_KINDS: { id: GachaKind; name: string; icon: string; desc: string }[] = [
  { id: 'outfit', name: '버튜버 신의상', icon: '👗', desc: '캐릭터 전신 신의상 (표정 2종) · 마이크 · 배경' },
  { id: 'gear', name: '버생현생 장비', icon: '🎙️', desc: '업글 전 장비 (방송 장비 · 생활 장비)' },
  { id: 'crew', name: '동료', icon: '🤝', desc: '동료 강화권 (매니저 · 모더 · 편집자 · 디자이너)' },
  { id: 'squad', name: '응원단', icon: '🎴', desc: '팬카드 (응원단 · 콘서트 팀)' },
];

export type Currency = 'stars' | 'hearts' | 'tickets';
export const CURRENCY: Record<Currency, { icon: string; name: string }> = {
  stars: { icon: '💎', name: '스타' }, hearts: { icon: '💖', name: '하트' }, tickets: { icon: '🎫', name: '뽑기권' },
};
export interface Banner {
  id: string;
  kind: GachaKind;
  name: string;
  /** 배너 위 작은 글씨 (기념 · 시즌 이름) */
  tag?: string;
  desc: string;
  /** 보이는 기간(ISO). 없으면 늘 */
  starts?: string; ends?: string;
  cost: { cur: Currency; one: number; ten: number };
  /** 등급 확률 (합 1). 장비는 일반 N · 고급 R · 희귀 SR · 영웅 SSR */
  rates: [Rarity, number][];
  /** 이 횟수째에 SSR 확정 (배너마다 따로 센다) */
  pity: number;
  /** 10회 뽑기 마지막 칸 SR 이상 확정 */
  tenSR?: boolean;
}

export const BANNERS: Banner[] = [
  {
    id: 'cbt', kind: 'outfit', tag: '제로 투 오시 클로즈베타 기념', name: '클로즈베타 기념 신의상',
    desc: '8명의 신의상 14벌. SSR 은 모두 클로즈베타 기념 전신 의상이에요. 한 벌에 두 표정이 함께 열려요.',
    cost: { cur: 'stars', one: 300, ten: 2700 },
    rates: [['SSR', 0.03], ['SR', 0.12], ['R', 0.25], ['N', 0.6]], pity: 60, tenSR: true,
  },
  {
    id: 'gear', kind: 'gear', name: '버생현생 장비 뽑기',
    desc: '업글 전 장비가 나와요. 열린 칸(마이크 · 웹캠 … 침대 · 알람) 중에서 무작위.',
    cost: { cur: 'stars', one: 150, ten: 1350 },
    rates: [['SSR', 0.02], ['SR', 0.1], ['R', 0.33], ['N', 0.55]], pity: 40, tenSR: true,
  },
  {
    id: 'crew', kind: 'crew', name: '동료 뽑기',
    desc: '합류한 동료의 강화권이 나와요. 강화권이 모이면 아래 버튼으로 바로 동료 레벨을 올려요.',
    cost: { cur: 'hearts', one: 150, ten: 1350 },
    rates: [['SSR', 0.03], ['SR', 0.12], ['R', 0.3], ['N', 0.55]], pity: 40,
  },
  {
    id: 'squad', kind: 'squad', name: '응원단 뽑기',
    desc: '팬카드가 나와요. 응원단에 넣으면 보너스, 중복이면 카드 레벨이 올라요.',
    cost: { cur: 'stars', one: 150, ten: 1350 }, // 뽑기권이 있으면 뽑기권부터
    rates: [['SSR', 0.035], ['SR', 0.135], ['R', 0.33], ['N', 0.5]], pity: 50, tenSR: true,
  },
];
export const BANNER_BY_ID: Record<string, Banner> = Object.fromEntries(BANNERS.map((b) => [b.id, b]));

/** 신의상 뽑기에서 N 이 나오면: 하트 꾸러미 · 중복 의상은 스타로 돌려준다 */
export const OUTFIT_FILLER = { hearts: [60, 150] as [number, number], dupStars: { SSR: 900, SR: 200, R: 40, N: 10 } as Record<Rarity, number> };
/** 동료 뽑기: 등급별 강화권 수 · 만렙 동료 강화권 1장 = P */
export const CREW_TIX = { per: { N: 1, R: 2, SR: 4, SSR: 8 } as Record<Rarity, number>, maxToP: 6 };
