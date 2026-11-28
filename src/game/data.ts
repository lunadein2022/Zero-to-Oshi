import type { BadEndId, NamedFan, Skill, Topic } from './types';

export const TOPIC_LABEL: Record<Topic, string> = { talk: '잡담', game: '게임', song: '노래' };
export const SKILL_LABEL: Record<Skill, string> = { talk: '진행', game: '게임 실력', song: '보컬' };
export const TOPIC_SKILL: Record<Topic, Skill> = { talk: 'talk', game: 'game', song: 'song' };

// 첫 주의 가상 시청자 6명 + 레이드 손님 + 이후 합류하는 이름 있는 팬
export const NAMED_FANS: NamedFan[] = [
  { id: 'gyul', name: '귤껍질', color: '#F2A65A', shape: '●', likes: 'talk', chatty: 0.6, desc: '잡담 선호. 한마디 거들고 사라지기도 한다. 당신의 첫 방문자.' },
  { id: 'dawn', name: '새벽연필', color: '#8FB8DE', shape: '✦', likes: 'any', chatty: 0.1, desc: '작업 중 켜 두는 잠수 시청자. 채팅은 드물다.' },
  { id: 'savecat', name: '세이브냥', color: '#7ED6A5', shape: '▲', likes: 'game', chatty: 0.6, desc: '게임 선택지에 먼저 반응한다.' },
  { id: 'lowdo', name: '낮은도', color: '#C792EA', shape: '♥', likes: 'song', chatty: 0.35, desc: '노래·편곡을 좋아한다. 낮은 키여도 완곡이면 인정.' },
  { id: 'corner', name: '모서리', color: '#E8E36B', shape: '◆', likes: 'any', chatty: 0.35, desc: '클립을 보고 찾아오는 탐색형.' },
  { id: 'lastbus', name: '막차', color: '#F07A8C', shape: '■', likes: 'game', chatty: 0.35, desc: '같은 시리즈를 나눠 보는 시청자.' },
  { id: 'raid1', name: '지나가던별', color: '#B5E1F5', shape: '★', likes: 'any', chatty: 0.6, desc: '5일차 레이드로 들어온 손님.' },
  { id: 'raid2', name: '초코칩', color: '#C49A6C', shape: '●', likes: 'talk', chatty: 0.35, desc: '5일차 레이드로 들어온 손님.' },
  { id: 'raid3', name: '리리네고양이', color: '#FFB6D9', shape: '✚', likes: 'song', chatty: 0.35, desc: '동기 모모세 리리의 팬. 레이드로 처음 왔다.' },
  { id: 'clipper', name: '컷장인', color: '#9AD0C2', shape: '◆', likes: 'any', chatty: 0.35, desc: '클립을 몰래 만들어 올리는 팬. 훗날 편집자가 될지도.' },
  { id: 'night', name: '야간근무자', color: '#A0A4D9', shape: '■', likes: 'talk', chatty: 0.35, desc: '야근하며 켜 두는 직장인. 현생 얘기에 약하다.' },
  { id: 'piano', name: '건반토끼', color: '#F5C2E7', shape: '♥', likes: 'song', chatty: 0.35, desc: '피아노 커버를 해 주는 팬.' },
];

export const FAN_BY_ID: Record<string, NamedFan> = Object.fromEntries(NAMED_FANS.map((f) => [f.id, f]));
export const FIRST_WEEK_FANS = ['gyul', 'dawn', 'savecat', 'lowdo', 'corner', 'lastbus'];
export const LATER_FANS = ['clipper', 'night', 'piano'];

export const ANON_NAMES = [
  '보라빛고양이', '퇴근하고싶다', '마계주민', '안경닦이', '라벤더라떼', '새벽세시', '감자칩', '은하수산책',
  '무명팬1호', '리스너A', '도토리묵', '체크무늬', '고양이발바닥', '오늘도출근', '먹구름', '별사탕', '정주행러',
  '알고리즘이끌고옴', '눈팅전문', '구독중', '방구석음악가', '라면물맞추기', '파란펭귄', '퇴마사견습', '하트눈신봉자',
];

// ===== 장(챕터) =====
export interface Chapter {
  no: number;
  title: string;
  sub: string;
  room: string;
  goal: string;
  check: (s: { followers: number; regulars: number; milestones: string[]; day: number }) => boolean;
}

export const CHAPTERS: Chapter[] = [
  { no: 1, title: '하꼬 개인세', sub: '시청자 0명에서 시작하는 첫 주', room: 'room0', goal: '데뷔 후 7회 방송 완주', check: (s) => s.milestones.includes('week1') },
  { no: 2, title: '단골이 생긴 방', sub: '이름을 아는 사람이 생겼다', room: 'room1', goal: '팔로워 120명 · 단골(3회 이상 출석) 3명', check: (s) => s.followers >= 120 && s.regulars >= 3 },
  { no: 3, title: '알려지기 시작한 채널', sub: '모르는 사람이 나를 안다', room: 'room2', goal: '팔로워 1,200명 · 첫 합방 완료', check: (s) => s.followers >= 1200 && s.milestones.includes('collab') },
  { no: 4, title: '중견 채널', sub: '혼자서는 다 못 한다', room: 'room3', goal: '팔로워 5,000명 · 신의상 공개 · 스태프 영입', check: (s) => s.followers >= 5000 && s.milestones.includes('newmodel') && s.milestones.includes('staff') },
  { no: 5, title: '머기업 스트리머', sub: '모두의 최애가 되기 직전', room: 'studio', goal: '팔로워 20,000명 · 리허설 완료 → 대형 기념 라이브', check: (s) => s.followers >= 20000 && s.milestones.includes('rehearsal') },
];

// ===== 배드엔딩 =====
export const BAD_ENDINGS: Record<BadEndId, { title: string; body: string; cause: string; lesson: string; immuneText: string }> = {
  burnout: {
    title: 'BAD END · 꺼진 방송 화면',
    cause: '멘탈이 0이 되었다',
    body: '방송 버튼 위에서 손가락이 멈췄다. 오늘도, 내일도. 숫자를 보는 게 무서워졌고, 채팅창의 빈 줄이 내 탓처럼 느껴졌다. 결국 "잠시 쉬어갑니다"라는 공지만 남긴 채 채널은 조용해졌다.',
    lesson: '멘탈은 방송 실력만큼 중요한 자원이다. 휴식·친구·휴방도 전략이다.',
    immuneText: '한 번 무너져 본 기억이 손을 붙잡았다. "오늘은 쉬어도 괜찮아." 당신은 하루를 통째로 쉬기로 했다.',
  },
  collapse: {
    title: 'BAD END · 새벽 4시의 응급실',
    cause: '체력이 0이 되었다',
    body: '알바, 방송, 편집, 또 알바. 커피로 버티던 몸이 결국 먼저 멈췄다. 링거를 맞으며 본 휴대폰에는 "오늘 방송 없나요?"라는 알림 하나. 의사는 최소 한 달은 쉬라고 했다.',
    lesson: '체력이 바닥나기 전에 잠을 자자. 밤샘 작업은 빚이다.',
    immuneText: '어지러움이 몰려오는 순간, 지난번 응급실이 떠올랐다. 당신은 모든 걸 내려놓고 하루 종일 잤다.',
  },
  broke: {
    title: 'BAD END · 본가행 KTX',
    cause: '생활비를 2주 연속 내지 못했다',
    body: '통장 잔고는 마이너스, 집주인의 문자는 점점 짧아졌다. 마이크와 모니터를 박스에 담아 본가로 내려가는 기차 안. 창밖으로 지나가는 불빛이 방송 화면처럼 보였다.',
    lesson: '현생의 돈은 꿈의 연료다. 수익화 전까지는 알바가 방송을 지켜 준다.',
    immuneText: '그때의 기차표가 떠올랐다. 당신은 부모님께 처음으로 솔직하게 털어놓았고, 한 번만 생활비를 도움받았다.',
  },
  reallife: {
    title: 'BAD END · 현생 로그아웃',
    cause: '현생 안정도가 0이 되었다',
    body: '알바 무단결근 세 번째, 점장님의 마지막 메시지. 친구들의 단톡방은 어느새 나를 빼고 굴러가고 있었다. 방송 속 나는 빛났지만, 화면 밖의 나는 아무도 모르는 사람이 되어 있었다.',
    lesson: '현생이 무너지면 방송도 무너진다. 일·학업·관계를 꾸준히 챙기자.',
    immuneText: '그날의 단톡방이 떠올랐다. 당신은 밤새 사과 메시지를 쓰고, 다음 날 아침 누구보다 먼저 출근했다.',
  },
  scandal: {
    title: 'BAD END · 은퇴 공지',
    cause: '논란이 걷잡을 수 없이 커졌다',
    body: '캡처 한 장, 잘린 클립 하나. 해명은 또 다른 해명을 불렀고, 저격은 저격을 불렀다. 마지막 방송의 채팅창은 처음 보는 닉네임들로 가득했다. 내가 키운 방이 더 이상 내 방이 아니었다.',
    lesson: '화날 때 하는 대응은 대부분 기록으로 남는다. 한 박자 쉬고, 사과는 짧고 진심으로.',
    immuneText: '그때의 은퇴 공지가 떠올랐다. 당신은 키보드에서 손을 떼고, 짧고 진심 어린 사과문 한 줄만 올렸다.',
  },
};

// ===== 세팅 아이템 =====
export const ITEMS: Record<string, { name: string; cost: number; desc: string; chapter: number }> = {
  mic: { name: '마이크 프리셋', cost: 4, desc: '음량 사고 즉시 복구. 방송 품질 +', chapter: 1 },
  facekey: { name: '표정 단축키', cost: 5, desc: '돌발 상황에서 의도한 표정으로 전환', chapter: 1 },
  light: { name: '무대 조명', cost: 6, desc: '기념 무대 배경 전환. 노래 방송 품질 +', chapter: 1 },
  overlay: { name: '방송 오버레이', cost: 12, desc: '처음 온 사람이 머무는 비율 +', chapter: 2 },
  pad: { name: '게임 패드·캡처보드', cost: 15, desc: '게임 방송 품질 +', chapter: 2 },
  interface: { name: '오디오 인터페이스', cost: 20, desc: '노래 방송 품질 ++', chapter: 3 },
  model2: { name: '신의상 의뢰금', cost: 60, desc: '4장 신의상 공개에 필요', chapter: 4 },
};

export const ROOM_ART: Record<string, string> = {
  room0: 'bg_room0',
  room1: 'bg_room1',
  room2: 'bg_room2',
  room3: 'bg_room3',
  studio: 'bg_studio',
  cathedral: 'bg_cathedral',
};

export const WEEKLY_COST = 150000;
