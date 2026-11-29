// 게임 규칙 수치 (생활비 · 도전 방송 · 방치 보상). 화면 문구도 이 값을 읽는다.

// 7일마다 내는 생활비(₩). 실제 금액 = 이 값 × 페르소나 생활비 배율 × (1 − 다이어리·매니저 절약)
export const WEEKLY_COST = 150000;

// 도전 방송: A등급 이상이면 성공
export const CHALLENGE = {
  winFollowMul: 1.5, // 성공 시 새 팔로워 배율
  winFollowAdd: 2, // 성공 시 새 팔로워 추가
  winP: 10, // 성공 시 P 보너스
  loseFollowMul: 0.8, // 실패 시 새 팔로워 배율
  loseMental: 8, // 실패 시 멘탈 감소
};

// 방치 하트는 최대 이 시간만큼 쌓인다
export const IDLE_CAP_HOURS = 8;
