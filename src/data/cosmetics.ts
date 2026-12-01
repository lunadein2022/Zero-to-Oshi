import { BALANCE } from './balance';
// 꾸미기 아이템(마이크 · 배경 · 캐릭터별 의상·헤어)과 꾸미기 뽑기 확률.
import type { BonusKind, Rarity } from '../game/types';

type WearSlot = 'body' | 'hair' | 'pin';
export type Slot = 'mic' | 'bg' | 'look' | WearSlot;
export interface CosDef { id: string; slot: Slot; name: string; r: Rarity; icon: string; desc: string; kind: BonusKind; val: number; art?: string; part?: string; hue?: number; glow?: string; char?: string; look?: 'a' | 'b' | 'reaction';
  /** 전신 신의상 두 표정 그림 (assets/portraits/ 아래 경로). 없으면 portraits/<캐릭터>.png */ sheet?: string;
  /** 이 의상이 나오는 뽑기 (src/data/gacha.ts 배너 id) */ banner?: string }
export const SLOT_LABEL: Record<Slot, string> = { mic: '마이크', bg: '배경', look: '세트 룩', body: '의상', hair: '헤어', pin: '액세서리' };
export const SLOT_ICON: Record<Slot, string> = { mic: '🎤', bg: '🖼️', look: '👗', body: '🧥', hair: '💇', pin: '💎' };
// slot: 장착 칸, r: 등급, kind/val: 장착 보너스 종류와 크기(val 은 퍼센트, 15 = +15%. 룩은 그 캐릭터로 플레이할 때만 적용), art: 배경 그림, char/look: 캐릭터별 룩(a/b 그림)
// ===== 제로 투 오시 클로즈베타 기념 신의상 (버튜버 신의상 뽑기 'cbt') =====
// 그림: public/assets/portraits/cbt/<캐릭터>-<이름>.webp (왼쪽 평소 · 오른쪽 웃는 표정 두 장이 한 장에)
const cbt = (char: string, key: string, name: string, kind: BonusKind, desc: string): CosDef =>
  ({ id: `look_${char}_cbt_${key}`, slot: 'look', char, look: 'reaction', sheet: `cbt/${char}-${key}.webp`, banner: 'cbt', name, r: 'SSR', icon: '🌟', desc: `클로즈베타 기념 · ${desc}`, kind, val: 12 });
const CBT_OUTFITS: CosDef[] = [
  cbt('luna', 'cargo', '라벤더 카고 테크웨어', 'xp', '크롭 재킷과 카고 팬츠'),
  cbt('luna', 'hanbok', '달빛 구름 한복', 'mental', '달과 구름 자수 한복'),
  cbt('luna', 'sailor', '라벤더 세일러', 'hearts', '마이크 브로치 세일러복'),
  cbt('momo', 'berry', '딸기 피크닉 드레스', 'hearts', '딸기 프릴 원피스'),
  cbt('momo', 'sailor', '하트 세일러 아이돌', 'follow', '하트 리본 세일러'),
  cbt('mint', 'racer', '네온 레이서 슈트', 'hype', '체커 라인 레이싱 슈트'),
  cbt('mint', 'overall', '정비공 오버올', 'quality', '공구 벨트 오버올'),
  cbt('duke', 'guard', '설원 근위대 정복', 'money', '모피 망토와 사파이어 정복'),
  cbt('butler', 'rose', '백장미 연미복', 'follow', '흰 연미복과 와인 조끼'),
  cbt('butler', 'dopo', '흑매화 도포', 'mental', '은사 자수 검은 도포'),
  cbt('undine', 'pearl', '진주 물결 예복', 'follow', '진주 장식 물빛 예복'),
  cbt('sera', 'knit', '와인 니트 소악마', 'hearts', '오프숄더 니트와 레이스 스커트'),
  cbt('sera', 'hanbok', '진홍 박쥐 한복', 'money', '박쥐 자수 진홍 한복'),
  cbt('ian', 'tweed', '하운드투스 서재 수트', 'xp', '쓰리피스 수트와 낡은 수첩'),
  // 2차 추가 13벌
  cbt('luna', 'holo', '홀로 문라이트 점프슈트', 'hype', '헤드폰과 오프숄더 점프슈트'),
  cbt('luna', 'amethyst', '자수정 고딕 드레스', 'follow', '크리스털 장식 고딕 드레스'),
  cbt('momo', 'winter', '스노우 하트 케이프', 'hype', '퍼 케이프와 눈꽃 프릴 드레스'),
  cbt('momo', 'rose', '로즈 스타 프릴 드레스', 'quality', '장미와 별 장식 프릴 드레스'),
  cbt('duke', 'dragon', '은룡 자수 대공 예복', 'follow', '모피 숄과 은룡 자수 예복'),
  cbt('butler', 'tail', '은사 흑연미복', 'money', '은사 자수 검은 연미복과 크라바트'),
  cbt('undine', 'coral', '심해 산호 예복', 'quality', '산호 자수 청록 벨벳 예복'),
  cbt('undine', 'mist', '물안개 실크 예복', 'mental', '흰 물결 자수 실크 예복'),
  cbt('sera', 'velvet', '와인 벨벳 수트', 'follow', '레이스 이너와 벨벳 수트'),
  cbt('sera', 'frill', '진홍 프릴 롱코트', 'hype', '견장 코르셋과 프릴 롱코트'),
  cbt('ian', 'apron', '올리브 책방 앞치마', 'quality', '줄무늬 셔츠와 캔버스 앞치마'),
  cbt('ian', 'arcade', '레트로 아케이드 후디', 'hype', '픽셀 오락기 후디와 하이탑'),
  cbt('ian', 'dopo', '매화 자수 서생 도포', 'mental', '매화 자수 올리브 도포'),
];
const wearNames: Record<string, Record<WearSlot, string[]>> = {
  sera: {
    body: ["자수정 레이스 볼레로","악마 궁정 재킷","석류석 실크 드레스","한밤의 고딕 망토","자줏빛 박쥐 당의"],
    hair: ["와인 보브","흑각 포니테일","가시관 브레이드","장미 옆쪽머리","흑각 궁중 올림머리"],
    pin: ["가시장미","흑요석 초승달","박쥐 카메오","석류석 하트","석류석 박쥐 노리개"],
  },
  ian: {
    body: ["체크 연구 조끼","픽셀 아케이드 후디","캠퍼스 블레이저","올리브 워크 셔츠","서재의 쑥빛 도포"],
    hair: ["단정한 숏컷","곱슬 쉼표 앞머리","책방 가르마","미니 번","곱슬머리 서생 상투"],
    pin: ["회로 기판","별빛 망원경","다면체 주사위","플로피 디스크","먹빛 벼루 노리개"],
  },
  luna: {
    body: ["별무리 망토","보랏빛 바시티","월야 벨벳 드레스","달빛 시인의 블라우스","월하 라일락 당의"],
    hair: ["은보라 단발","브레이드 크라운","별사탕 양갈래 번","혜성 포니테일","달꽃 쪽머리"],
    pin: ["초승달","라일락 카메오","유성","라벤더 리본","초승달 옥노리개"],
  },
  momo: {
    body: ["딸기 세일러","복숭아 발레복","로즈 체크 슈트","라즈베리 퍼레이드","복숭아 색동저고리"],
    hair: ["핑크 보브","하트 땋은 머리","쌍둥이 번","리본 포니테일","꽃댕기 양갈래"],
    pin: ["딸기","하트 로켓","장미 리본","벚꽃","복사꽃 노리개"],
  },
  mint: {
    body: ["민트 레이서","체커보드 베스트","아케이드 봄버","네온 게이머 재킷","비취 승부복 저고리"],
    hair: ["언더컷 픽시","더블 브레이드","루프 포니테일","민트 울프컷","청록 리본 땋은 머리"],
    pin: ["픽셀 하트","조이스틱","번개","고양이 패드","비취 매듭 노리개"],
  },
  duke: {
    body: ["왕실 승마복","백야의 예복","남빛 음유시인","매사냥 재킷","설야의 곤룡포"],
    hair: ["서리 올백","은빛 옆땋기","북풍 로우 포니","은발 웨이브","은발 익선관"],
    pin: ["사파이어 눈꽃","은빛 매","북극성","푸른 백합","금룡 패옥"],
  },
  butler: {
    body: ["와인 벨벳 정장","티타임 베스트","지휘자 연미복","서재의 카디건","매화빛 두루마기"],
    hair: ["클래식 언더컷","가르마 웨이브","댄디 로우테일","단정한 앞머리","망건 상투"],
    pin: ["가넷 카메오","황동 열쇠","와인 장미","은회중시계","은매화 노리개"],
  },
  undine: {
    body: ["라군 세일러","진주빛 예복","조수 탐험 코트","산호 악사의 튜닉","물결 자수 도포"],
    hair: ["물결 보브","인어 옆땋기","밀물 포니테일","바다안개 숏컷","옥비녀 반묶음"],
    pin: ["해마","진주조개","물방울 보석","산호 가지","비취 파도 노리개"],
  },
};
const wearSlots: WearSlot[] = ['body', 'hair', 'pin'];
const wearRarity: Rarity[] = ['N', 'R', 'SR', 'SSR', 'SR'];
const wearItems: CosDef[] = Object.entries(wearNames).flatMap(([char, names]) =>
  wearSlots.flatMap(slot => names[slot].map((name, index) => ({
    id: `wear_${char}_${slot}_${index + 1}`, char, slot, name,
    part: `wear/${char}_${slot}_${index + 1}`, r: wearRarity[index], icon: SLOT_ICON[slot],
    desc: slot === 'pin' ? (index === 4 ? '허리춤에 다는 한복 장신구' : '가슴에 다는 브로치') : SLOT_LABEL[slot],
    kind: slot === 'hair' ? 'hearts' as const : slot === 'pin' ? 'follow' as const : 'quality' as const,
    val: [2, 5, 8, 14, 8][index],
  })))
);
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
  { id: 'look_mint_reaction', slot: 'look', char: 'mint', look: 'reaction', name: '아케이드 피트 크루', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_momo_reaction', slot: 'look', char: 'momo', look: 'reaction', name: '오로라 마칭 아이돌', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_luna_reaction', slot: 'look', char: 'luna', look: 'reaction', name: '심야 라디오 DJ', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_duke_reaction', slot: 'look', char: 'duke', look: 'reaction', name: '사파이어 펜싱', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_butler_reaction', slot: 'look', char: 'butler', look: 'reaction', name: '시계탑 소믈리에', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_undine_reaction', slot: 'look', char: 'undine', look: 'reaction', name: '조수의 지휘자', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_sera_reaction', slot: 'look', char: 'sera', look: 'reaction', name: '가넷 서커스 단장', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  { id: 'look_ian_reaction', slot: 'look', char: 'ian', look: 'reaction', name: '별지도 관측원', r: 'SR', icon: '✨', desc: '전신 신의상과 캐릭터 전용 표정 2종', kind: 'hearts', val: 8 },
  ...CBT_OUTFITS,
  ...wearItems,
];
export const COS_BY_ID: Record<string, CosDef> = Object.fromEntries(COS.map((c) => [c.id, c]));
// 꾸미기 뽑기 1회 비용(하트). 10연차는 10% 할인
// 꾸미기 뽑기 등급별 확률(합 1)
export const COS_RATES = BALANCE.gacha.cosRates as [Rarity, number][]; // 1회 하트 = GACHA.cosCost
