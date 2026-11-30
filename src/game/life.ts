import type { GameState, Notice, StatDelta } from './types';
import { BALANCE } from '../data/balance';
import { anyLessonOpen } from './lesson';

export interface Action {
  id: string;
  name: string;
  icon: string;
  desc: string;
  effects: StatDelta;
  available?: (s: GameState) => boolean;
  costP?: number;
  tag?: string;
}

// ===== 낮: 현생 =====
export const DAY_ACTIONS: Action[] = [
  {
    id: 'work', name: '알바 출근', icon: '🏪', tag: '돈',
    desc: '편의점 오픈조. 생활비를 벌고 현생을 지킨다.',
    effects: { money: 70000, stamina: -20, life: 12, mental: -3 },
    available: (s) => !s.fullTime,
  },
  {
    id: 'study', name: '공부·자기계발', icon: '📚', tag: '현생',
    desc: '자격증 공부, 강의 듣기. 미래의 나를 위한 시간.',
    effects: { life: 10, stamina: -10, mental: -2, exp: { talk: 1 } },
  },
  {
    id: 'friend', name: '친구 만나기', icon: '☕', tag: '멘탈',
    desc: '방송 얘기 말고 그냥 사는 얘기. 돈은 조금 든다.',
    effects: { mental: 16, life: 7, money: -20000, stamina: -6 },
  },
  {
    id: 'chores', name: '장보기·집안일', icon: '🧺', tag: '생활',
    desc: '빨래, 설거지, 장보기. 방이 정리되면 마음도 정리된다.',
    effects: { life: 7, mental: 5, money: -12000, stamina: -5 },
  },
  {
    id: 'walk', name: '산책·운동', icon: '🏃', tag: '체력',
    desc: '햇빛을 쬐는 30분. 목소리도 조금 트인다.',
    effects: { stamina: 8, mental: 7, life: 2, exp: { song: 1 } },
  },
  {
    id: 'sleep', name: '푹 자기', icon: '🛌', tag: '회복',
    desc: '오늘 낮은 이불 속에서. 현생은 조금 밀린다.',
    effects: { stamina: 28, mental: 8, life: -3 },
  },
  {
    id: 'manage', name: '채널 운영 회의', icon: '🗂️', tag: '전업',
    desc: '매니저와 다음 주 편성, 굿즈, 협업 메일 정리.',
    effects: { life: 10, stamina: -8, p: 4 },
    available: (s) => s.fullTime,
  },
];

// ===== 저녁 한 시간 =====
export const EVENING_ACTIONS: Action[] = [
  {
    id: 'clip', name: '클립 편집', icon: '🎬', tag: '유입',
    desc: '오늘의 장면 하나에 제목을 붙여 올린다. 다음 방송 신규 유입 +',
    effects: { stamina: -6 },
  },
  {
    id: 'practice', name: '분야 연습', icon: '🎙️', tag: '실력',
    desc: '진행·게임·보컬 중 하나의 경험 +1 (체력이 충분하면 +2).',
    effects: { stamina: -8, mental: -1 },
  },
  {
    id: 'lesson', name: '전문 레슨', icon: '🎓', tag: '실력+',
    desc: '기초(Lv.10)를 다 익힌 분야를 전문가에게 배운다. 용돈을 내고 그 분야 방송 품질 · 필살기가 한 단계 더 강해진다.',
    effects: { stamina: -BALANCE.lesson.stamina, mental: BALANCE.lesson.mental },
    available: (s) => anyLessonOpen(s),
  },
  {
    id: 'setup', name: '굿즈 부업', icon: '🎁', tag: 'P·하트',
    desc: '굿즈를 만들어 판다. 방송 P와 하트 획득.',
    effects: { stamina: -5 },
  },
  {
    id: 'rest', name: '휴식', icon: '🍵', tag: '회복',
    desc: '다음 방송에서 "숨 고르기" 1회. 체력·멘탈 회복.',
    effects: { stamina: 12, mental: 8 },
  },
  {
    id: 'sns', name: 'SNS 홍보', icon: '📣', tag: '유입',
    desc: '다음 방송 예고와 짧은 영상. 다음 방송 신규 유입 +',
    effects: { stamina: -4, mental: -2 },
  },
  {
    id: 'ego', name: '에고서핑', icon: '🔍', tag: '도박',
    desc: '내 이름을 검색해 본다. 칭찬일까, 악플일까.',
    effects: {},
  },
  {
    id: 'upload', name: '영상 업로드', icon: '📹', tag: '커리어',
    desc: '유튜브 편집 영상 · 틱톡 쇼츠 · 인스타 릴스 중 하나를 올린다. 플랫폼마다 구독자가 따로 쌓인다.',
    effects: {},
    available: (s) => !!s.finaleDone,
  },
  {
    id: 'allnight', name: '밤샘 작업', icon: '🌙', tag: '위험',
    desc: '클립 편집과 연습을 한꺼번에. 대신 잠은 포기.',
    effects: { stamina: -24, mental: -6 },
  },
];

// ===== 현생 랜덤 이벤트 (낮 시작 시) =====
export interface LifeEvent {
  id: string;
  minDay: number;
  weight: number;
  cond?: (s: GameState) => boolean;
  notice: (s: GameState) => Notice;
}

export const LIFE_EVENTS: LifeEvent[] = [
  {
    id: 'shift', minDay: 3, weight: 3, cond: (s) => !s.fullTime,
    notice: () => ({
      id: 'shift', title: '점장님의 대타 요청', speaker: '점장님',
      body: '"오늘 저녁 타임 한 명 빵꾸 났는데… 혹시 대타 가능?" 오늘 방송 시간과 겹친다.',
      choices: [
        { label: '대타 뛴다', hint: '₩+60,000 · 현생 + · 체력 -', effects: { money: 60000, life: 12, stamina: -15 }, result: '점장님이 삼각김밥을 두 개 챙겨 주셨다.' },
        { label: '정중히 거절한다', hint: '현생 소폭 -', effects: { life: -5 }, result: '"그래 알겠어~" 조금 서운한 말투였다.' },
      ],
    }),
  },
  {
    id: 'mom', minDay: 5, weight: 2,
    notice: (s) => ({
      id: 'mom', title: '엄마의 전화', speaker: '엄마',
      body: s.followers < 100 ? '"밥은 먹고 다니니? 요즘 밤마다 뭐 한다며. 그거 돈은 되니?"' : '"요즘 네 방송 사촌동생이 봤대! …엄마도 몰래 봤어."',
      choices: [
        { label: '솔직하게 말한다', hint: '멘탈 ± · 현생 +', effects: { mental: s.followers < 100 ? -4 : 12, life: 8 }, result: s.followers < 100 ? '"…그래, 하고 싶은 거 해. 대신 밥은 꼭 먹고."' : '엄마가 채팅 치는 법을 물어봤다.' },
        { label: '바쁘다고 끊는다', hint: '현생 -', effects: { life: -6, mental: -2 }, result: '끊고 나니 조금 마음이 쓰였다.' },
      ],
    }),
  },
  {
    id: 'cold', minDay: 6, weight: 2,
    notice: () => ({
      id: 'cold', title: '목이 칼칼하다', body: '아침부터 목이 따끔거린다. 환절기 감기인가?',
      choices: [
        { label: '약 먹고 푹 쉰다', hint: '₩-8,000 · 체력 +', effects: { money: -8000, stamina: 10 }, result: '저녁쯤엔 목소리가 돌아왔다.' },
        { label: '그냥 버틴다', hint: '체력 - · 노래 품질 -', effects: { stamina: -12 }, flag: 'sorethroat', result: '목이 쉬어 버렸다. 오늘 노래는 무리일지도.' },
      ],
    }),
  },
  {
    id: 'friendbday', minDay: 8, weight: 2,
    notice: () => ({
      id: 'friendbday', title: '친구 생일 파티', speaker: '단톡방',
      body: '"오늘 지수 생일인 거 알지? 7시 고깃집!!" 방송 시간과 겹칠지도 모른다.',
      choices: [
        { label: '간다 (오늘은 짧게 방송)', hint: '멘탈 ++ · 현생 + · ₩-30,000', effects: { mental: 18, life: 10, money: -30000, stamina: -6 }, result: '"너 요즘 얼굴 좋아졌다?" 오랜만에 크게 웃었다.' },
        { label: '방송이 있어서 못 간다', hint: '현생 -', effects: { life: -10, mental: -3 }, result: '단톡방에 케이크 사진이 올라왔다.' },
      ],
    }),
  },
  {
    id: 'exam', minDay: 10, weight: 2, cond: (s) => !s.fullTime,
    notice: () => ({
      id: 'exam', title: '자격증 시험이 다가온다', body: '접수해 둔 시험이 일주일 남았다. 방송만 하다 보니 책을 펴 본 지가 오래다.',
      choices: [
        { label: '오늘은 공부에 집중', hint: '현생 ++ · 체력 -', effects: { life: 16, stamina: -10, mental: -3 }, result: '형광펜이 다 닳았다.' },
        { label: '이번 시험은 패스', hint: '현생 - · 멘탈 -', effects: { life: -8, mental: -4 }, result: '응시료가 조금 아까웠다.' },
      ],
    }),
  },
  {
    id: 'compare', minDay: 12, weight: 2,
    notice: () => ({
      id: 'compare', title: '동기가 먼저 떴다', body: '같은 달에 데뷔한 버튜버의 클립이 100만 회를 넘었다. 축하하고 싶은데, 손가락이 잘 안 움직인다.',
      choices: [
        { label: '진심으로 축하 메시지', hint: '멘탈 - 조금 · 인연 +', effects: { mental: -3 }, flag: 'congrats', result: '"고마워!! 언젠가 합방하자ㅠㅠ" 답장이 왔다.' },
        { label: 'SNS를 끄고 산책한다', hint: '멘탈 회복', effects: { mental: 6, stamina: 4 }, result: '바람이 차가웠지만 머리가 맑아졌다.' },
        { label: '밤새 비교 영상을 본다', hint: '멘탈 --', effects: { mental: -14 }, result: '새벽 네 시. 잠이 오지 않는다.' },
      ],
    }),
  },
  {
    id: 'rent', minDay: 14, weight: 1,
    notice: () => ({
      id: 'rent', title: '관리비 폭탄', body: '이번 달 전기세가 이상하게 많이 나왔다. 컴퓨터를 하루 종일 켜 둔 탓일까.',
      choices: [
        { label: '그냥 낸다', hint: '₩-40,000', effects: { money: -40000 }, result: '통장이 조금 가벼워졌다.' },
        { label: '절전 모드 생활', hint: '멘탈 - · 체력 -', effects: { mental: -5, stamina: -5 }, result: '에어컨 없이 버티는 밤.' },
      ],
    }),
  },
  {
    id: 'gift', minDay: 20, weight: 1, cond: (s) => s.followers >= 100,
    notice: (s) => ({
      id: 'gift', title: '택배가 왔다', body: `"${s.name}님께. 언제나 응원하고 있어요." 손편지와 작은 보라색 장미 한 송이.`,
      choices: [{ label: '방송에서 고맙다고 말해야지', hint: '멘탈 ++', effects: { mental: 15 }, result: '편지는 책상 위 코르크보드에 꽂았다.' }],
    }),
  },
  {
    id: 'stalker', minDay: 30, weight: 1, cond: (s) => s.followers >= 800,
    notice: () => ({
      id: 'stalker', title: '이상한 DM', body: '"어제 창밖에 비 오던데 그 동네 맞죠?" 방송 중 무심코 한 말이 단서가 되었다.',
      choices: [
        { label: '신상 보호 세팅을 강화한다', hint: '₩-20,000 · 멘탈 -', effects: { money: -20000, mental: -6, life: 4 }, flag: 'privacy', result: '배경음, 창문, 택배 상자까지 다시 점검했다.' },
        { label: '무시한다', hint: '멘탈 --', effects: { mental: -12 }, result: '그날 밤, 커튼을 몇 번이나 확인했다.' },
      ],
    }),
  },
  {
    id: 'landlord', minDay: 40, weight: 1, cond: (s) => s.followers >= 3000 && !s.fullTime,
    notice: () => ({
      id: 'landlord', title: '알바와 방송 사이', speaker: '점장님',
      body: '"요즘 많이 피곤해 보이네. 혹시 다른 일 하는 거 있어? 주말 시간 좀 줄여 줄까?"',
      choices: [
        { label: '주말 근무를 줄인다', hint: '체력 + · 현생 소폭 -', effects: { stamina: 10, life: -4 }, result: '"응원할게. 근데 유니폼은 반납하지 마라~"' },
        { label: '아직은 괜찮다고 한다', hint: '현생 +', effects: { life: 6, stamina: -4 }, result: '점장님이 박카스를 건네줬다.' },
      ],
    }),
  },
];
