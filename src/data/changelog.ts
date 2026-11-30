// 업데이트 내역. 배포할 때마다 맨 위에 한 줄 더한다.
// version 은 public/sw.js 의 VERSION('zto-v' + version)과 같아야 한다 (테스트가 확인).
// 게임 타이틀을 지나 홈에 들어오면, 이 기기에서 아직 못 본 버전이면 팝업으로 한 번 보여 준다.
export interface Release { version: string; date: string; notes: string[] }

export const CHANGELOG: Release[] = [
  {
    version: '3.23', date: '2026-11-30',
    notes: [
      '가로 화면을 두 엄지로 쓰기 편하게: 이동은 왼쪽 아래, 할 일 버튼은 오른쪽 아래',
      '방송 반응 버튼을 양쪽 엄지로 나눴어요 (왼쪽 ㅋㅋ · 고마워 · 헐! / 오른쪽 대답 · 차단 · 필살기)',
      '위 상태줄 · 메뉴를 얇게, 꾸밈 띠를 줄이고 캐릭터를 크게',
      '미션 · 출석 같은 창은 화면 가운데 큰 창으로',
    ],
  },
  {
    version: '3.22', date: '2026-11-30',
    notes: [
      '아이폰에서 결산 배경 · 점수판 틀 · 메달 · 경험치 게이지가 안 보이던 문제를 고쳤어요',
      '방송 화면: 텐션 · 배속 · AUTO 줄은 위로, 반응 버튼은 맨 아래로',
      '가로 타이틀: 로고와 메뉴를 가운데로, 캐릭터는 화면 아래까지',
      '미션 알림은 결산을 닫은 뒤에 떠요',
    ],
  },
  {
    version: '3.21', date: '2026-11-30',
    notes: [
      '새 로고와 이름: Zero to Oshi 제로 투 오시',
      '아이폰 카메라 · 홈 인디케이터 자리를 피해서 버튼 · 글자를 배치했어요',
      '효과음 · 음성 관리 구조를 정리했어요 (소리는 그대로)',
    ],
  },
  {
    version: '3.20', date: '2026-11-30',
    notes: [
      '업데이트하면 홈에서 바뀐 내용을 알려 주는 팝업이 떠요',
      '밸런스 수치를 한 파일로 모아, 수치 조정이 더 빨라졌어요',
      '하루 진행 단계 · 배경음악 관리 구조를 정리했어요 (플레이는 그대로)',
    ],
  },
  {
    version: '3.19', date: '2026-11-30',
    notes: [
      '리듬 게임: 노트가 멀리서 다가오는 원근 트랙, 곡이 나오는 동안 배경음악은 꺼져요',
      '모든 화면에서 가려지거나 잘리던 버튼 · 글자를 고쳤어요',
    ],
  },
  {
    version: '3.18', date: '2026-11-30',
    notes: [
      '게임 이름이 Bang ON!(뱅온!)으로 바뀌었어요',
      '게임 전체 가로 화면 지원 (세로로 들면 세로 화면)',
      '미니게임 개편: 리듬 곡 3개 × 채보 3개, 더 어려워진 슈팅, 잡담은 글자 퍼즐',
      '방송 전환 연출 · 방종 결산(방송 성적 · 후원 랭킹 · 팬 성장)',
    ],
  },
];
export const APP_VERSION = CHANGELOG[0].version;

/** 이 기기에서 마지막으로 본 버전 이후의 내역 (최대 3개) */
export function unseenReleases(seen: string | undefined): Release[] {
  const i = seen ? CHANGELOG.findIndex((r) => r.version === seen) : -1;
  return (i < 0 ? CHANGELOG.slice(0, 1) : CHANGELOG.slice(0, i)).slice(0, 3);
}
