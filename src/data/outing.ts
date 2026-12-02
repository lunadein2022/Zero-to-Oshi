// 🚶 외출: 홈 → 거리 → 건물(장소). 건물 위치는 거리 그림 위의 % 좌표다.
// 그림이 오면: public/assets/out_street.webp (거리, 건물이 함께 그려진 한 장) · out_<장소>.webp (장소 실내)를 넣고
// art 값을 채운 뒤 hit(누르는 곳)를 그림의 건물 입구에 맞춘다. 그림이 없으면 임시 건물 그림으로 그린다.
export type OutPlace = 'workshop' | 'hospital' | 'shop' | 'agency' | 'academy' | 'hall' | 'plaza';
export interface OutDef {
  id: OutPlace; name: string; sub: string; icon: string;
  /** 거리 그림 위 누르는 곳 (%: 왼쪽 · 위 · 너비 · 높이) */
  hit: [number, number, number, number];
  /** 임시 건물: 색 · 층 수 */
  tmp: { color: string; floors: number };
  /** 장소 실내 그림 (없으면 임시 배경) */
  art?: string; tmpBg: [string, string];
  /** 그림 속 전광판 화면 (%: 왼쪽 · 위 · 너비 · 높이) — 게임 글자를 띄운다 */
  board?: [number, number, number, number];
  /** 그 장소 사람 (그림 public/assets/npc_*.webp · 이름) */
  npc?: { art: string; name: string };
  /** 캐릭터 서는 곳: 기본은 왼쪽 가운데, 'edge' 는 화면 왼쪽 끝 (그림 속 볼거리를 가리지 않게) */
  charSide?: 'edge';
  /** 들어가면 들리는 한마디 */
  hello: string[];
}
export const OUT_STREET_ART: string | undefined = 'out_street_day'; // 거리 띠 (받은 왼쪽 · 오른쪽 그림을 이어 붙이고 위로 하늘을 늘림). 노을 · 밤은 OUT_STREET_TIMES
/** 거리 그림 가로:세로 (누르는 곳 좌표가 이 비율의 그림 기준) */
export const OUT_STREET_AR = 4368 / 1059;
/** 시간대별 거리 그림 (실제 시각으로 고른다) */
export const OUT_STREET_TIMES = { day: 'out_street_day', dusk: 'out_street_sunset', night: 'out_street_night' } as const;
/** 거리 띠를 화면 높이의 몇 배로 그릴지 (위아래는 조금 잘리고, 옆으로 밀어 본다) */
export const OUT_STREET_ZOOM = 1.2;
/** 실내 그림 가로:세로 */
export const OUT_ROOM_AR = 1672 / 941;
/** 거리 그림 속 전광판 화면 */
export const OUT_STREET_BOARD: [number, number, number, number] = [74.2, 47.36, 7.61, 16.86];
export const OUT_PLACES: OutDef[] = [
  { id: 'workshop', name: '장비 공방', sub: '돌깎기 · 성장 · 계승 · 합성', icon: 'place_workshop', npc: { art: 'npc_workshop', name: '사장님' }, hit: [20.03, 47.69, 6.41, 32.22], tmp: { color: '#8a7f73', floors: 1 }, art: 'out_workshop', tmpBg: ['#6f655c', '#2f2a26'],
    hello: ['사장님: 오늘은 뭘 손봐 줄까?', '사장님: 마이크 소리 좀 튀지? 가져와 봐.', '납땜 냄새가 난다. 작업대가 오늘도 어수선하다.'] },
  { id: 'hospital', name: '동네 의원', sub: '위기 치료 · 수액', icon: 'place_hospital', npc: { art: 'npc_hospital', name: '간호사' }, hit: [26.76, 42.73, 7.89, 36.69], tmp: { color: '#dfe7ea', floors: 2 }, art: 'out_hospital', tmpBg: ['#e9f1f2', '#a9bfc4'],
    hello: ['간호사: 어디 불편한 데 있으세요?', '간호사: 요즘 밤새 방송하시죠? 얼굴에 다 써 있어요.', '소독약 냄새. 대기실이 조용하다.'] },
  { id: 'shop', name: '편의점', sub: '하루 한도 상품 · 💎 보석', icon: 'place_shop', npc: { art: 'npc_shop', name: '알바생' }, hit: [34.94, 42.73, 7.45, 36.69], tmp: { color: '#5d8fb8', floors: 1 }, art: 'out_shop', tmpBg: ['#f4f1e8', '#b9c6cf'],
    hello: ['알바생: 어서 오세요~', '알바생: 또 에너지 드링크요? 오늘 벌써 두 번째예요.', '딩동— 문이 열리고 냉장고 소리가 웅웅 울린다.'] },
  { id: 'agency', name: '기획사 빌딩', sub: '계약 · 🏢 소속사 · 연합', icon: 'ic_chest', npc: { art: 'npc_agency', name: '실장님' }, hit: [42.47, 23.73, 5.81, 55.69], tmp: { color: '#4b5263', floors: 4 }, art: 'out_agency', tmpBg: ['#d9dde3', '#7c8796'],
    hello: ['실장님: 오, 왔어? 요즘 반응 좋더라.', '사무실 블라인드 사이로 오후 햇빛이 들어온다.', '실장님: 다음 달 스케줄 얘기 좀 할까?'] },
  { id: 'academy', name: '보컬 · 방송 학원', sub: '레슨 맵', icon: 'ic_mission', npc: { art: 'npc_academy', name: '선생님' }, hit: [48.56, 40.25, 14.94, 38.83], tmp: { color: '#b89a6e', floors: 3 }, art: 'out_academy', tmpBg: ['#f1d9c0', '#9a6f5a'],
    hello: ['선생님: 오늘도 발성부터 갈까요?', '연습실 거울에 노을이 비친다.', '선생님: 저번보다 호흡이 길어졌네요!'] },
  { id: 'hall', name: '라이브 홀', sub: '콘서트 · 팬미팅 · 굿즈', icon: 'bg_stage', npc: { art: 'npc_hall', name: '음향 감독' }, hit: [64.18, 47.69, 7.73, 31.73], tmp: { color: '#3b2f45', floors: 2 }, art: 'out_hall', tmpBg: ['#3a2b45', '#120c18'],
    hello: ['음향 감독: 리허설 한 번 맞춰 볼까?', '빈 객석에 조명 하나가 켜져 있다.', '스태프: 오늘 무대 체크 끝났어요!'] },
  { id: 'plaza', name: '광장 전광판', sub: '🏆 일간 · 주간 · 월간 랭킹', icon: 'ic_star', hit: [73.64, 45.21, 8.89, 29.75], tmp: { color: '#2d3a4f', floors: 5 }, art: 'out_plaza', board: [12.32, 39.53, 32.66, 21.04], charSide: 'edge', tmpBg: ['#f0b67f', '#4a4e7a'],
    hello: ['노을 진 광장, 전광판에 순위가 흘러간다.', '퇴근길 사람들이 전광판을 올려다본다.', '저기… 언젠가 내 이름도 저기 1위에!'] },
];
export const OUT_BY_ID = Object.fromEntries(OUT_PLACES.map((p) => [p.id, p])) as Record<OutPlace, OutDef>;
