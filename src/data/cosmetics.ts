import { BALANCE } from './balance';
// 꾸미기 아이템(마이크 · 배경 · 캐릭터별 의상·헤어)과 꾸미기 뽑기 확률.
import type { BonusKind, Rarity } from '../game/types';

export type Slot = 'mic' | 'bg' | 'look';
export interface CosDef { id: string; slot: Slot; name: string; r: Rarity; icon: string; desc: string; kind: BonusKind; val: number; art?: string; hue?: number; glow?: string; char?: string; look?: 'a' | 'b' }
export const SLOT_LABEL: Record<Slot, string> = { mic: '마이크', bg: '배경', look: '의상·헤어' };
export const SLOT_ICON: Record<Slot, string> = { mic: '🎤', bg: '🖼️', look: '👗' };
// slot: 장착 칸, r: 등급, kind/val: 장착 보너스 종류와 크기(val 은 퍼센트, 15 = +15%. 룩은 그 캐릭터로 플레이할 때만 적용), art: 배경 그림, char/look: 캐릭터별 룩(a/b 그림)
export const COS: CosDef[] = [
  { id: 'mic0', slot: 'mic', name: '동네 콘덴서', r: 'N', icon: '🎙️', desc: '그래도 소리는 잘 들려요.', kind: 'quality', val: 2 },
  { id: 'mic1', slot: 'mic', name: '핑크 리본 마이크', r: 'R', icon: '🎀', desc: '목소리가 말랑해져요.', kind: 'hearts', val: 5 },
  { id: 'mic2', slot: 'mic', name: '스튜디오 암 마이크', r: 'SR', icon: '🎚️', desc: '방송 품질이 확 올라요.', kind: 'quality', val: 8 },
  { id: 'mic3', slot: 'mic', name: '황금 별 마이크', r: 'SSR', icon: '🌟', desc: '후원이 자꾸 터져요.', kind: 'money', val: 15 },
  { id: 'bg0', slot: 'bg', name: '내 자취방', r: 'N', icon: '🛏️', desc: '기본 방송 배경.', kind: 'mental', val: 2, art: 'bg_room0' },
  { id: 'bg1', slot: 'bg', name: '아늑한 방송실', r: 'R', icon: '🛋️', desc: '멘탈 회복이 빨라져요.', kind: 'mental', val: 5, art: 'bg_room1' },
  { id: 'bg2', slot: 'bg', name: '네온 스튜디오', r: 'SR', icon: '💡', desc: '텐션이 오르기 쉬워요.', kind: 'hype', val: 8, art: 'bg_studio' },
  { id: 'bg3', slot: 'bg', name: '꿈의 무대', r: 'SSR', icon: '🎪', desc: '팔로워가 크게 늘어요.', kind: 'follow', val: 15, art: 'bg_stage' },
  { id: 'look_luna_a', slot: 'look', char: 'luna', look: 'a', name: '사이버 후디 룩', r: 'SR', icon: '🧥', desc: '테크웨어 후디! EXP 획득량 증가.', kind: 'xp', val: 8 },
  { id: 'look_luna_b', slot: 'look', char: 'luna', look: 'b', name: '라벤더 레이스 룩', r: 'R', icon: '🌷', desc: '청초한 롱헤어. 하트가 더 모여요.', kind: 'hearts', val: 5 },
  { id: 'look_momo_a', slot: 'look', char: 'momo', look: 'a', name: '별빛 무대의상', r: 'SSR', icon: '⭐', desc: '아이돌 무대의상! 팔로워 대폭 증가.', kind: 'follow', val: 14 },
  { id: 'look_momo_b', slot: 'look', char: 'momo', look: 'b', name: '딸기 번헤어 룩', r: 'R', icon: '🍓', desc: '말랑한 번헤어. 하트 증가.', kind: 'hearts', val: 5 },
  { id: 'look_mint_a', slot: 'look', char: 'mint', look: 'a', name: '바시티 재킷 룩', r: 'SR', icon: '🧢', desc: '스포티 재킷. 텐션이 쉽게 올라요.', kind: 'hype', val: 8 },
  { id: 'look_mint_b', slot: 'look', char: 'mint', look: 'b', name: '땋은머리 테크 룩', r: 'R', icon: '🎧', desc: '깔끔한 땋은머리. 방송 품질 증가.', kind: 'quality', val: 5 },
  { id: 'look_duke_a', slot: 'look', char: 'duke', look: 'a', name: '설원의 모피 코트', r: 'SSR', icon: '❄️', desc: '대공의 위엄! 후원이 터져요.', kind: 'money', val: 15 },
  { id: 'look_duke_b', slot: 'look', char: 'duke', look: 'b', name: '서리 기사 룩', r: 'R', icon: '🗡️', desc: '낮게 묶은 머리. EXP 증가.', kind: 'xp', val: 5 },
  { id: 'look_butler_a', slot: 'look', char: 'butler', look: 'a', name: '캐주얼 니트 룩', r: 'SR', icon: '🧶', desc: '편안한 니트. 멘탈 회복.', kind: 'mental', val: 8 },
  { id: 'look_butler_b', slot: 'look', char: 'butler', look: 'b', name: '올백 정장 룩', r: 'R', icon: '🎩', desc: '올백 헤어. 팔로워 증가.', kind: 'follow', val: 5 },
  { id: 'look_undine_a', slot: 'look', char: 'undine', look: 'a', name: '물빛 여름 의상', r: 'SSR', icon: '🌊', desc: '청량한 여름 의상. 팔로워 대폭 증가.', kind: 'follow', val: 14 },
  { id: 'look_undine_b', slot: 'look', char: 'undine', look: 'b', name: '물방울 땋은머리', r: 'R', icon: '💧', desc: '긴 머리+물방울핀. 멘탈 회복.', kind: 'mental', val: 5 },
];
export const COS_BY_ID: Record<string, CosDef> = Object.fromEntries(COS.map((c) => [c.id, c]));
// 꾸미기 뽑기 1회 비용(하트). 10연차는 10% 할인
// 꾸미기 뽑기 등급별 확률(합 1)
export const COS_RATES = BALANCE.gacha.cosRates as [Rarity, number][]; // 1회 하트 = GACHA.cosCost
