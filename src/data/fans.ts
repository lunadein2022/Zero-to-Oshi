import { BALANCE } from './balance';
// 이름 있는 시청자(팬) 캐릭터와 팬카드 수치.
import type { BonusKind, NamedFan, Rarity } from '../game/types';

// 첫 주의 가상 시청자 6명 + 레이드 손님 + 이후 합류하는 이름 있는 팬
export const NEW_SUPPORTERS = [
  { id: 'moonpillow', name: '이불끝', title: '취침 전 청취자', r: 'N', kind: 'mental', likes: 'any', chatty: 0.1, desc: '방종 직전에만 인사하는 조용한 팬.', line: '오늘도 잘 듣고 가요. 다들 이불 잘 덮어요.', color: '#A48CD1', shape: '●' },
  { id: 'postit', name: '질문쪽지', title: '첫 질문 연습생', r: 'N', kind: 'xp', likes: 'talk', chatty: 0.35, desc: '궁금한 말을 쪽지에 모으는 낯가림쟁이.', line: '메모해 둔 거 하나만 물어봐도 돼요?', color: '#EBA776', shape: '◆' },
  { id: 'breadtimer', name: '식빵타이머', title: '오븐 앞 단골', r: 'N', kind: 'hearts', likes: 'talk', chatty: 0.35, desc: '빵이 구워지는 동안 접속하는 느긋한 제빵사.', line: '오늘 식빵 두 번째 판! 이 얘기 끝날 때까지만 더 들을게요.', color: '#91C3B1', shape: '▲' },
  { id: 'margin', name: '여백한줄', title: '한 줄 기록가', r: 'N', kind: 'xp', likes: 'any', chatty: 0.1, desc: '좋았던 순간을 딱 한 문장으로 적는 관찰자.', line: '오늘의 한 줄은 ‘실패하고도 다시 눌렀다’예요.', color: '#85A9C5', shape: '✦' },
  { id: 'wheel', name: '페달한바퀴', title: '휴게소 리스너', r: 'N', kind: 'mental', likes: 'song', chatty: 0.15, desc: '자전거를 세워 둔 휴식 시간에 신청곡을 건넨다.', line: '한 바퀴 돌고 왔어요. 아직 후렴 전이라 다행이다.', color: '#D89783', shape: '♥' },
  { id: 'rainfrog', name: '소나기개굴', title: '빗속 출석왕', r: 'N', kind: 'hype', likes: 'talk', chatty: 0.6, desc: '사소한 불운도 우스갯소리로 바꾸는 낙천파.', line: '양말까지 젖었는데 개구리는 대만족 중입니다.', color: '#DABD65', shape: '★' },
  { id: 'hintfold', name: '힌트한칸', title: '접힌 공략 지도', r: 'R', kind: 'quality', likes: 'game', chatty: 0.35, desc: '초보가 부탁할 때만 힌트를 주는 공략러.', line: '답은 접어 뒀어요. 방향만 알려드릴까요?', color: '#A48CD1', shape: '●' },
  { id: 'bracelet', name: '우정매듭', title: '첫 방문 환영단', r: 'R', kind: 'follow', likes: 'talk', chatty: 0.65, desc: '처음 온 사람의 첫 채팅을 알아보고 반기는 팬.', line: '첫 채팅 발견! 오늘부터 이쪽도 편한 자리예요.', color: '#EBA776', shape: '◆' },
  { id: 'offbeat', name: '엇박두둥', title: '엇박 수집가', r: 'R', kind: 'hype', likes: 'song', chatty: 0.6, desc: '실수한 박자까지 즉흥 합주로 받는 장난꾸러기.', line: '방금 한 박자 쉰 거죠? 제가 뒤에 두둥 붙일게요.', color: '#91C3B1', shape: '▲' },
  { id: 'splitsec', name: '스플릿초', title: '기록 단축파', r: 'R', kind: 'xp', likes: 'game', chatty: 0.45, desc: '승패보다 지난번 기록과의 차이에 집중한다.', line: '저번보다 코너를 빨리 돌았어요. 이건 저장각.', color: '#85A9C5', shape: '✦' },
  { id: 'quizpan', name: '뒤집개퀴즈', title: '채팅 퀴즈왕', r: 'R', kind: 'hearts', likes: 'talk', chatty: 0.7, desc: '방송 중 나온 이야기로 즉석 퀴즈를 내는 수다쟁이.', line: '돌발 문제! 방장님이 아까 두 번 잃어버린 물건은?', color: '#D89783', shape: '♥' },
  { id: 'caption', name: '자막한칸', title: '자막 지킴이', r: 'R', kind: 'quality', likes: 'any', chatty: 0.35, desc: '소리로만 전한 단서를 글로 옮겨 주는 관찰자.', line: '[왼쪽 문에서 노크 두 번] 같이 추리해요.', color: '#DABD65', shape: '★' },
  { id: 'foley', name: '바스락공방', title: '효과음 채집가', r: 'SR', kind: 'hype', likes: 'game', chatty: 0.45, desc: '게임 속 소리를 일상 물건으로 흉내 내는 실험가.', line: '지금 천둥, 얇은 철판 흔들면 거의 똑같아요.', color: '#A48CD1', shape: '●' },
  { id: 'panel', name: '네컷후기', title: '네 컷 만화가', r: 'SR', kind: 'follow', likes: 'talk', chatty: 0.35, desc: '방종 뒤 인상 깊은 장면을 네 컷으로 그린다.', line: '오늘 3컷째 표정 나왔어요. 결말만 기다리는 중.', color: '#EBA776', shape: '◆' },
  { id: 'fader', name: '페이더반칸', title: '믹싱룸 단골', r: 'SR', kind: 'quality', likes: 'song', chatty: 0.25, desc: '칭찬 뒤에 음향 의견 하나만 건네는 신중파.', line: '숨소리까지 예뻐요. 반주만 반 칸 내리면 어떨까요?', color: '#91C3B1', shape: '▲' },
  { id: 'stitch', name: '한땀최애', title: '미니 의상 장인', r: 'SR', kind: 'money', likes: 'any', chatty: 0.2, desc: '방송 의상을 손바닥 크기로 만드는 꼼꼼한 수예가.', line: '소매 단추 이제 봤어요. 오늘은 그거 한 땀만 더!', color: '#85A9C5', shape: '✦' },
  { id: 'archive', name: '첫날앨범', title: '데뷔 기록관', r: 'SR', kind: 'xp', likes: 'talk', chatty: 0.2, desc: '새 팬도 알도록 옛 에피소드에 맥락을 붙인다.', line: '처음 보신 분께만 살짝. 저 리본은 첫 방송 때도 있었어요.', color: '#D89783', shape: '♥' },
  { id: 'seatmap', name: '옆자리비움', title: '공연 길잡이', r: 'SR', kind: 'mental', likes: 'song', chatty: 0.6, desc: '공연이 낯선 팬에게 응원 타이밍을 알려 준다.', line: '응원 처음이면 제 옆자리로! 후렴만 같이 하면 돼요.', color: '#DABD65', shape: '★' },
  { id: 'lightcue', name: '별봉지휘자', title: '응원봉 마에스트로', r: 'SSR', kind: 'hype', likes: 'song', chatty: 0.65, desc: '숨죽여 들을 구간과 떼창 타이밍을 나누는 지휘자.', line: '마지막 음까지 기다렸다가… 지금, 별봉 들어요!', color: '#A48CD1', shape: '●' },
  { id: 'orbit', name: '궤도영사실', title: '별자리 상영회', r: 'SSR', kind: 'hearts', likes: 'talk', chatty: 0.25, desc: '채팅에 올라온 소원을 작은 별자리로 엮는 몽상가.', line: '어제 말한 작은 목표도 여기 한 점으로 켜 뒀어요.', color: '#EBA776', shape: '◆' },
  { id: 'bass', name: '저음폭죽', title: '앙코르 베이시스트', r: 'SSR', kind: 'quality', likes: 'song', chatty: 0.55, desc: '고음보다 노래를 받치는 베이스 한 음에 먼저 반응한다.', line: '방금 베이스 내려갈 때 후렴이 확 열렸어요. 한 번만 더!', color: '#91C3B1', shape: '▲' },
  { id: 'relay', name: '말잇는달', title: '다국어 중계석', r: 'SSR', kind: 'follow', likes: 'talk', chatty: 0.45, desc: '말장난의 뜻까지 풀어 다른 언어권 팬에게 전한다.', line: '이 농담은 직역하면 맛이 사라져요. 잠깐, 비슷한 말 찾았어요.', color: '#85A9C5', shape: '✦' },
  { id: 'gel', name: '큐라이트', title: '감정 조명 감독', r: 'SSR', kind: 'mental', likes: 'song', chatty: 0.3, desc: '방송의 감정을 색으로 기억하는 섬세한 무대 덕후.', line: '오늘 첫 소절은 호박색 같아요. 천천히 켜지는 조명처럼.', color: '#D89783', shape: '♥' },
  { id: 'popup', name: '종이대극장', title: '손바닥 무대 제작자', r: 'SSR', kind: 'money', likes: 'game', chatty: 0.35, desc: '보스전을 종이 팝업 무대로 만드는 끈기파.', line: '그 보스방 종이로 접었어요. 문 열면 2페이즈도 튀어나와요.', color: '#DABD65', shape: '★' },
  { id: 'a20', name: 'A20', title: '한 프레임의 잔소리', r: 'SR', kind: 'quality', likes: 'game', chatty: 0.3, desc: '마른 체구의 까칠한 게임 분석가. 칭찬은 짧지만 다음 판까지 리플레이를 돌려 본다.', line: '왼쪽 한 칸. …그래, 방금 그건 잘했네.', color: '#A78ACB', shape: '◆' },
  { id: 'kanghuindung', name: '강흰둥', title: '흰 강아지 스트리머', type: '스트리머', r: 'SSR', kind: 'hype', likes: 'any', chatty: 0.55, desc: '흰둥이 강아지를 의인화한 스트리머. 자기 방송을 끄면 친구 방송 첫 줄에 앉는 응원단이다.', line: '제 방송은 방종했고요, 이제 여기 시청자 1명 추가요. 마이크 잘 들려요!', color: '#89CBE7', shape: '★' },
  { id: 'nikle', name: '나이클', title: '악마의 합방 초대장', type: '스트리머', r: 'SSR', kind: 'follow', likes: 'any', chatty: 0.6, desc: '붉은 뿔과 박쥐 날개를 가진 장난꾸러기 스트리머. 동료의 플레이를 보다가 즉석 합방을 제안한다.', line: '다음 합방 오프닝 내가 맡을까?', color: '#BA86E6', shape: '◆' },
] as const;

export const SUPPORTER_LINES: Record<string, string> = Object.fromEntries(NEW_SUPPORTERS.map(f => [f.id, f.line]));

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
  ...NEW_SUPPORTERS,
];

export const FAN_BY_ID: Record<string, NamedFan> = Object.fromEntries(NAMED_FANS.map((f) => [f.id, f]));
export const FIRST_WEEK_FANS = ['gyul', 'dawn', 'savecat', 'lowdo', 'corner', 'lastbus'];
export const LATER_FANS = ['clipper', 'night', 'piano'];

export const ANON_NAMES = [
  '보라빛고양이', '퇴근하고싶다', '마계주민', '안경닦이', '라벤더라떼', '새벽세시', '감자칩', '은하수산책',
  '무명팬1호', '리스너A', '도토리묵', '체크무늬', '고양이발바닥', '오늘도출근', '먹구름', '별사탕', '정주행러',
  '알고리즘이끌고옴', '눈팅전문', '구독중', '방구석음악가', '라면물맞추기', '파란펭귄', '퇴마사견습', '하트눈신봉자',
];

// ===== 팬카드 (응원단) =====
// r: 등급, kind: 응원단에 넣었을 때 올라가는 능력치, title: 카드 칭호
export const CARD_DEF: Record<string, { r: Rarity; kind: BonusKind; title: string }> = {
  ...Object.fromEntries(NEW_SUPPORTERS.map(f => [f.id, { r: f.r, kind: f.kind, title: f.title }])),
  dawn: { r: 'N', kind: 'hearts', title: '잠수 응원' },
  corner: { r: 'N', kind: 'follow', title: '클립 탐험가' },
  lastbus: { r: 'N', kind: 'xp', title: '시리즈 정주행' },
  raid2: { r: 'N', kind: 'money', title: '초코 후원' },
  gyul: { r: 'R', kind: 'xp', title: '첫 번째 시청자' },
  savecat: { r: 'R', kind: 'hype', title: '선택지 장인' },
  lowdo: { r: 'R', kind: 'quality', title: '낮은 키 마니아' },
  night: { r: 'R', kind: 'mental', title: '야근 동지' },
  raid1: { r: 'SR', kind: 'follow', title: '별똥별 레이더' },
  clipper: { r: 'SR', kind: 'follow', title: '전설의 컷장인' },
  piano: { r: 'SR', kind: 'quality', title: '건반 위의 토끼' },
  raid3: { r: 'SSR', kind: 'hype', title: '리리네 대장 고양이' },
};
export const CARD_IDS = Object.keys(CARD_DEF);
export const RARITY_COLOR: Record<Rarity, string> = { N: '#9AA0B5', R: '#4FA3FF', SR: '#B66BFF', SSR: '#FFB020' };
// 응원단에 넣었을 때 보너스 (0.03 = +3%). 카드 레벨이 1 오를 때마다 이 값의 25%씩 더해진다.
export const RARITY_BASE = BALANCE.gacha.rarityBase as Record<Rarity, number>;
export const LV_NEED = BALANCE.gacha.lvNeed; // 누적 중복 수 → 레벨
/** 뽑기 가격 · 확률 · 카드 최대 레벨 (수치: public/data/balance.json 의 gacha) */
export const GACHA = BALANCE.gacha;
export const BONUS_LABEL: Record<BonusKind, string> = { xp: 'EXP', hearts: '하트', follow: '팔로워', money: '후원', hype: '텐션', mental: '멘탈', quality: '품질' };

// ===== 팬카드 뽑기 =====
// 등급별 확률(합 1). 10연차 마지막 장은 SR 이상 보장, 50번째 뽑기마다 SSR 천장.
export const FAN_CARD_RATES = BALANCE.gacha.fanCardRates as [Rarity, number][];
// 뽑기권이 없을 때 1회에 드는 스타(10연차는 10% 할인)
