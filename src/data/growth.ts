// 성장 수치 (응원단 팬카드 · 신의상 · 동료 · 장비 공통). 값은 public/data/balance.json 의 growth.
// 레벨업 1번 = 별 1/5칸. 다섯 칸이 차면 💠 한계돌파석으로 별을 완성하고, 5성이면 💠로 다음 등급으로 승급한다.
// N 0★ → N 5★ → R 0★ … → SSR 5★ 까지 '사다리' 20칸. 뽑은 등급에서 출발한다 (SSR 로 뽑으면 15칸째).
import { BALANCE } from './balance';
import type { Rarity } from '../game/types';

type G = typeof BALANCE.growth;
export const GROWTH: G & { starShards: Record<Rarity, number[]>; gradeShards: Record<Rarity, number>; heartBase: Record<Rarity, number>; dupNeed: Record<Rarity, number>; crewDup: Record<Rarity, number>; starCoupons: Record<Rarity, number> } = BALANCE.growth as never;
export const GRADE_UP: Partial<Record<Rarity, Rarity>> = { N: 'R', R: 'SR', SR: 'SSR' };
export const RANK_OF: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3 };
/** 사다리 끝 (SSR 5★) */
export const LADDER_TOP = 20;
