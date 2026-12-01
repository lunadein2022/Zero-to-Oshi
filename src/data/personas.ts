// 페르소나(방장 성격) 보정치와 말투, 데뷔 설정 뽑기 표.
// 배율은 1 = 기본값. 예) incomeMul 1.1 → 후원·수익 +10%, costMul 0.75 → 생활비 −25%.
// desc(화면에 보이는 효과 설명)를 수치와 같이 고쳐야 한다.
import type { Mood, PersonaId } from '../game/types';

export interface PersonaDef {
  id: PersonaId;
  name: string;
  icon: string;
  desc: string; // 짧은 효과 설명
  color: string;
  // 수치 보정
  incomeMul: number; // 후원·수익
  costMul: number; // 주간 생활비
  shopMul: number; // 장비 비용(P)
  hypeMul: number; // 리액션 텐션 상승
  mentalLossMul: number; // 멘탈 감소
  mentalGainMul: number;
  staminaCostMul: number; // 방송 체력 소모
  songBonus: number; // 노래 방송 품질
  attendBonus: number; // 단골 출석 확률
  controMul: number; // 논란 증가
  clipMul: number; // 클립 유입
  // 방장 말투
  openers: string[];
  chat: Partial<Record<Mood, string[]>>; // 시청자가 따라 하는 말투
  meme: string; // 톤이 높아지면 생기는 채팅 밈
}

export const PERSONAS: Record<PersonaId, PersonaDef> = {
  spender: {
    id: 'spender', name: '플렉스형', icon: '💸', color: '#FFB020', desc: '장비 −25% · 생활비 +30%',
    incomeMul: 1.1, costMul: 1.3, shopMul: 0.75, hypeMul: 1.05, mentalLossMul: 1, mentalGainMul: 1, staminaCostMul: 1, songBonus: 0, attendBonus: 0, controMul: 1, clipMul: 1,
    openers: ['오늘 택배 또 왔어요ㅋㅋ 언박싱부터 갑니다!', '어제 지른 거 자랑해도 돼요?', '지갑은 가볍지만 텐션은 무겁다!'],
    chat: { lol: ['또 질렀어?ㅋㅋㅋ', '통장 괜찮냐고ㅋㅋ', '플렉스 미쳤다ㅋㅋ'], love: ['우리도 플렉스해 💸', '대신 저금해줄게요ㅋㅋ'], wow: ['그거 얼마임??', '헐 신상이다'], ask: ['이번엔 뭐 샀어요?', '월세는 냈어요?ㅋㅋ'] },
    meme: '통장 지켜',
  },
  saver: {
    id: 'saver', name: '알뜰형', icon: '🐷', color: '#7ED6A5', desc: '생활비 −25% · 장비 +15%',
    incomeMul: 1.05, costMul: 0.75, shopMul: 1.15, hypeMul: 1, mentalLossMul: 1, mentalGainMul: 1, staminaCostMul: 1, songBonus: 0, attendBonus: 0, controMul: 1, clipMul: 1,
    openers: ['오늘 점심 2,900원에 해결했어요. 칭찬해 주세요!', '쿠폰 모으는 방송 아닙니다ㅋㅋ', '전기세 아끼려고 조명 반만 켰어요~'],
    chat: { lol: ['알뜰 장인ㅋㅋㅋ', '짠순이 모드ㅋㅋ'], love: ['절약 존경합니다', '같이 아껴요 🐷'], wow: ['그 가격에?!', '살림 9단'], ask: ['오늘 가계부는요?', '할인 정보 주세요'] },
    meme: '가계부 공개해',
  },
  cool: {
    id: 'cool', name: '쿨데레', icon: '🧊', color: '#7CC6FF', desc: '멘탈 손실 −30% · 텐션 상승 −10%',
    incomeMul: 1, costMul: 1, shopMul: 1, hypeMul: 0.9, mentalLossMul: 0.7, mentalGainMul: 1, staminaCostMul: 1, songBonus: 0, attendBonus: 0.03, controMul: 0.9, clipMul: 1,
    openers: ['…왔어? 그럼 시작한다.', '오늘도 담백하게 갑니다.', '별일 없었어. 너희는?'],
    chat: { lol: ['ㅋ', '쿨하다ㅋㅋ', '표정 변화 0ㅋㅋ'], love: ['…좋다', '츤 없이 쿨 그 자체'], wow: ['방금 웃었다??', '희귀 리액션'], ask: ['오늘 기분 몇 점?', '진짜 안 떨려요?'] },
    meme: '표정 1픽셀 움직임',
  },
  timid: {
    id: 'timid', name: '소심이', icon: '🥺', color: '#C792EA', desc: '멘탈 회복 +30% · 악플 피해 ↑',
    incomeMul: 1, costMul: 1, shopMul: 1, hypeMul: 0.95, mentalLossMul: 1.25, mentalGainMul: 1.3, staminaCostMul: 1, songBonus: 0, attendBonus: 0.06, controMul: 0.8, clipMul: 1,
    openers: ['아, 안녕하세요… 오늘도 와 주셨네요…!', '저, 저기… 오늘은 이거 해 볼게요.', '떨리지만… 열심히 할게요!'],
    chat: { lol: ['귀여워ㅋㅋㅋ', '쭈굴 모드ㅋㅋ'], love: ['괜찮아요 잘하고 있어요!', '우리가 지켜줄게 🥺'], wow: ['방금 용기 냈다!!', '성장했다…'], ask: ['오늘은 덜 떨려요?', '목소리 더 크게 해도 돼요!'] },
    meme: '쭈굴쭈굴',
  },
  cheer: {
    id: 'cheer', name: '명랑 햇살', icon: '☀️', color: '#FF8A65', desc: '텐션 상승 +15%',
    incomeMul: 1, costMul: 1, shopMul: 1, hypeMul: 1.15, mentalLossMul: 1, mentalGainMul: 1.1, staminaCostMul: 1.05, songBonus: 0, attendBonus: 0, controMul: 1, clipMul: 1.05,
    openers: ['안녕안녕~!! 오늘도 텐션 MAX!', '다들 밥 먹었어?! 나는 두 그릇!', '오늘 하늘 봤어? 완전 예뻐!'],
    chat: { lol: ['텐션 미쳤다ㅋㅋㅋ', '햇살 그 자체ㅋㅋ'], love: ['보기만 해도 힐링 ☀️', '오늘도 밝다!!'], wow: ['에너지 어디서 나와요?!', '와 텐션 실화?'], ask: ['오늘 뭐 먹었어요?', '기분 좋은 일 있어요?'] },
    meme: '☀️출석☀️',
  },
  idol: {
    id: 'idol', name: '아이돌', icon: '🎀', color: '#FF6FA8', desc: '노래 품질 +10% · 체력 소모 +15%',
    incomeMul: 1.05, costMul: 1, shopMul: 1, hypeMul: 1.05, mentalLossMul: 1, mentalGainMul: 1, staminaCostMul: 1.15, songBonus: 0.1, attendBonus: 0.02, controMul: 1.05, clipMul: 1.1,
    openers: ['반짝반짝~ 오늘의 무대 시작합니다! ✨', '여러분의 아이돌 등장!', '오늘도 최고의 무대 보여줄게요!'],
    chat: { lol: ['아이돌 실수 귀여워ㅋㅋ', '팬서비스 미쳤다ㅋㅋ'], love: ['응원봉 흔드는 중 🎀', '평생 덕질합니다', '센터 해줘!!'], wow: ['무대 장인…', '킬링파트 레전드'], ask: ['오늘 신곡 있어요?', '포토타임 해줘요!'] },
    meme: '🎀응원봉🎀',
  },
  sister: {
    id: 'sister', name: '누님', icon: '🍷', color: '#9B7FE0', desc: '단골 정착 +10% · 멘탈 안정',
    incomeMul: 1.05, costMul: 1, shopMul: 1, hypeMul: 1, mentalLossMul: 0.85, mentalGainMul: 1, staminaCostMul: 1, songBonus: 0, attendBonus: 0.1, controMul: 0.9, clipMul: 1,
    openers: ['우리 애기들 왔어? 오늘도 수고했어~', '자, 누나한테 오늘 얘기 해 봐.', '힘든 일 있었으면 여기서 다 털고 가.'],
    chat: { lol: ['누나ㅋㅋㅋㅋ', '누님 드립 장인ㅋㅋ'], love: ['누나 최고 🍷', '오늘도 위로 받고 갑니다', '누나 사랑해요'], wow: ['누님 카리스마…', '어른의 여유'], ask: ['누나 오늘 뭐 마셔요?', '고민 상담 돼요?'] },
    meme: '누나 사랑해',
  },
  tsun: {
    id: 'tsun', name: '까칠 츤데레', icon: '😤', color: '#F07A8C', desc: '클립 유입 +40% · 논란 +30%',
    incomeMul: 1, costMul: 1, shopMul: 1, hypeMul: 1.05, mentalLossMul: 1, mentalGainMul: 1, staminaCostMul: 1, songBonus: 0, attendBonus: 0, controMul: 1.3, clipMul: 1.4,
    openers: ['흥, 딱히 너희 보려고 켠 거 아니거든?', '왔으면 채팅이나 쳐. …반가워.', '오늘도 내가 해 준다. 감사히 봐.'],
    chat: { lol: ['츤츤ㅋㅋㅋㅋ', '흥 거리는 거 귀엽다ㅋㅋ'], love: ['딱히 좋아서 보는 거 아님 💢', '츤데레 최고'], wow: ['방금 데레 나왔다!!', '희귀 데레 포착'], ask: ['오늘은 칭찬 해줘요?', '진짜 우리 안 반가워요?'] },
    meme: '흥이다 흥',
  },
};
export const PERSONA_LIST = Object.values(PERSONAS);

export const AGES = ['17세', '18세', '19세', '20세', '21세', '22세', '23세', '24세', '25세', '27세', '29세', '31세',
  '외견 18세 · 실제 300세', '외견 20세 · 실제 1,000세', '외견 25세 · 실제 5,000세', '나이 비밀', '생후 3개월(AI)', '회귀 3회차(정신 연령 불명)', '별의 나이로 7억 살'];
export const RACES = ['인간', '마족', '천사', '타천사', '고양이 수인', '여우 수인', '늑대 수인', '토끼 수인', '곰 수인', '엘프', '다크 엘프', '뱀파이어',
  '용족', '하프 드래곤', 'AI 안드로이드', '외계인', '요정', '인어', '정령', '유령', '슬라임', '골렘', '드워프', '악마', '반신(半神)', '언데드 기사', '펭귄 수인'];
/** 성별: 고른 캐릭터에 맞춰 뽑는다 (남성 캐릭터 · 그 외) */
export const GENDERS_F = ['여성', '여성', '여성', '비밀', '바튜버(남성)'];
export const GENDERS_M = ['남성', '남성', '남성', '비밀', '성별 개념 없음(정령)'];
/** 예전 목록 (이전 세이브 · 테스트 호환) */
export const GENDERS = GENDERS_F;
// 설정: 누구에게나 어울리는 것 + 캐릭터 성별에 맞춘 것
const LORES_ANY = [
  '우주선 불시착 후 방송으로 귀환 연료를 모으는 중',
  '게임 속에서 탈출한 NPC',
  '방송국 서버에 깃든 전자 정령',
  '학교 옥상에 사는 수수께끼 전학생',
  '커피 한 잔에 소환된 카페 정령',
  '노래로 별을 밝히는 별자리 수호자',
  '전설의 고양이 마을에서 상경한 막내',
  '데뷔 직전 회사가 망한 연습생',
  '용사 파티에서 추방된 힐러',
  '마왕성 경비 알바를 그만둔 전직 몬스터',
  '도서관 금서 속에서 튀어나온 등장인물',
  '시간 여행 중 배터리가 다 된 미래인',
  '심해 왕국의 홍보 담당',
  '은퇴한 프로게이머의 숨겨진 제자',
  '편의점 야간 알바를 하는 견습 천사',
  '회귀한 지 3번째, 이번엔 방송으로 살아남는다',
  '이세계 길드 접수처에서 퇴사한 직원',
  '신전에서 쫓겨난 점술가',
  '라면 하나로 차원을 넘은 자취생',
  '구독자 100만이 되면 봉인이 풀리는 존재',
  '세계수의 잎에서 태어난 새싹',
  '폐업한 놀이공원의 마스코트',
  '하늘섬 우편배달부',
  '꿈속에서만 방송하던 몽마',
];
const LORES_F = [
  '마계 와이파이를 찾아 인간계로 온 공주',
  '1000년 잠에서 깬 신비한 무녀',
  '인기 아이돌을 꿈꾸는 연습생 낙오자',
  '용의 둥지에서 가출한 공주님',
  '회귀한 악역 영애, 이번 생은 방송으로 갱생 중',
  '성녀 후보에서 탈락한 뒤 방송을 켠 신관',
  '파혼당한 공작 영애의 복수 브이로그',
  '계약 결혼 중인 북부 대공비',
  '마탑 최연소 수석 마법사(여)',
  '빙의한 소설 속 엑스트라 하녀',
  '몰락 백작가의 장녀, 빚 갚는 중',
  '황궁 비밀 정원의 꽃의 정령',
];
const LORES_M = [
  '왕위를 버리고 도망친 황태자',
  '북부의 얼음 대공, 사실은 수줍음 많음',
  '몰락 귀족 가문의 장남, 가문 재건 중',
  '흑막이 될 운명을 거부한 마법사',
  '은퇴한 전설의 기사단장',
  '주인님을 찾아 방송을 켠 안경 집사',
  '마왕의 아들인데 성격이 너무 착함',
  '용병단에서 막내로 구른 검사',
  '천계에서 좌천된 대천사',
  '악역 영애의 오빠, 여동생 대신 사과 중',
  '마탑 최연소 수석 마법사(남)',
  '해적선 선장 출신 요리사',
];
/** 고른 캐릭터에 맞춘 설정 목록 */
export const lorePool = (male?: boolean) => [...LORES_ANY, ...(male ? LORES_M : LORES_F)];
export const genderPool = (male?: boolean) => (male ? GENDERS_M : GENDERS_F);
/** 예전 목록 (호환) */
export const LORES = lorePool(false);
