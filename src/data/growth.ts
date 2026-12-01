// 성장 (뽑기로 얻은 것 모두: 응원단 팬카드 · 신의상 · 동료 · 장비 칸)
// 레벨 1~5 (하트) × 별 1~5 (별조각) = 25단계. 5성 5레벨이 되면 한계돌파석으로 등급을 한 단계 (R → SR → SSR) 올린다.
// 등급을 올리면 별 1부터 다시 키우는데, 힘이 줄지 않게 '올리기 전 힘 이상'이 되는 단계에서 시작한다. N 은 등급을 올릴 수 없다.
import type { Rarity } from '../game/types';

export const GROWTH = {
  maxLv: 5,
  maxStar: 5,
  /** 레벨 1 올리는 하트 = 등급별 값 × 지금 단계(1~24) */
  heartPerStep: { N: 10, R: 20, SR: 35, SSR: 60 } as Record<Rarity, number>,
  /** 별 올리기에 드는 별조각: ★1→2, ★2→3, ★3→4, ★4→5 */
  fragNeed: [10, 20, 40, 80],
  /** 등급 올리기에 드는 한계돌파석 (지금 등급 기준) */
  shardNeed: { N: 0, R: 8, SR: 20, SSR: 0 } as Record<Rarity, number>,
  /** 중복 · 뽑기로 얻는 별조각 (등급별) */
  fragGain: { N: 2, R: 4, SR: 8, SSR: 16 } as Record<Rarity, number>,
};
export const GRADE_UP: Partial<Record<Rarity, Rarity>> = { R: 'SR', SR: 'SSR' };
export const RANK_OF: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3 };
