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

// ===== 위기 (엔딩 대신) =====
// 게이지가 바닥나면 게임이 끝나지 않고 위기 상태가 된다. 위기 중에는 blocks 에 적힌 활동이 막힌다.
// 회복 경로: 무료(실시간 대기 · 현생 행동 · 빚 상환) / 게임 재화(하트·스타) / 유료(준비 중)
// 수치는 밸런스 전 초안이다.
import type { BadEndId } from '../game/types';
export type CrisisId = BadEndId;
export type CrisisBlock = 'stream' | 'evening' | 'work' | 'friend' | 'sns' | 'cosPull';
export interface CrisisDef {
  name: string;
  icon: string;
  cause: string; // 위기에 들어간 이유
  start: string; // 위기에 들어갈 때 이야기
  recover: string; // 회복할 때 이야기
  tip: string; // 다음에 피하는 법
  blocks: CrisisBlock[];
  waitHours?: number; // 실시간 대기로 풀리는 위기
  lifeActions?: number; // 낮 현생 행동 횟수로 풀리는 위기
  repayDebt?: boolean; // 용돈이 0 이상이 되면 풀리는 위기
  restore?: { stat: 'mental' | 'stamina' | 'life' | 'controversy'; value: number }; // 회복 시 게이지 (논란은 이 값 이하로)
}
export const CRISIS: Record<CrisisId, CrisisDef> = {
  burnout: {
    name: '번아웃 휴방', icon: '🌧️', cause: '멘탈이 0이 되었다',
    start: '방송 버튼 위에서 손가락이 멈췄다. 숫자를 보는 게 무서워졌다. "잠시 쉬어갑니다" 공지를 올리고 화면을 껐다.',
    recover: '푹 쉬고 나니 채팅창의 빈 줄이 더 이상 내 탓처럼 보이지 않는다. 다시 켜 볼까.',
    tip: '멘탈은 방송 실력만큼 중요한 자원이다. 휴식 · 친구 · 휴방도 전략이다.',
    blocks: ['stream', 'evening'], waitHours: 4, restore: { stat: 'mental', value: 35 },
  },
  collapse: {
    name: '입원', icon: '🏥', cause: '체력이 0이 되었다',
    start: '알바, 방송, 편집, 또 알바. 커피로 버티던 몸이 먼저 멈췄다. 링거를 맞으며 "오늘 방송 없나요?" 알림을 껐다.',
    recover: '퇴원 수속을 마쳤다. 의사 선생님이 "잠은 꼭 자요"라고 몇 번이나 말했다.',
    tip: '체력이 바닥나기 전에 잠을 자자. 밤샘 작업은 빚이다.',
    blocks: ['stream', 'work'], waitHours: 4, restore: { stat: 'stamina', value: 35 },
  },
  broke: {
    name: '생활비 연체', icon: '💸', cause: '생활비를 2주 연속 내지 못했다',
    start: '통장 잔고가 마이너스가 됐다. 집주인의 문자가 점점 짧아진다. 빚을 다 갚을 때까지 꾸미기 뽑기와 친구 약속은 미루자.',
    recover: '마지막 연체금을 보냈다. 통장 앱을 여는 손이 조금 덜 떨린다.',
    tip: '현생의 돈은 꿈의 연료다. 수익화 전까지는 알바가 방송을 지켜 준다.',
    blocks: ['friend', 'cosPull'], repayDebt: true,
  },
  reallife: {
    name: '현생 비상', icon: '🏠', cause: '현생 안정도가 0이 되었다',
    start: '알바 무단결근 세 번째, 단톡방은 나를 빼고 굴러간다. 방송은 잠시 쉬고 현생부터 챙기자.',
    recover: '밀린 일을 하나씩 정리했다. 단톡방에 오랜만에 "나 왔어"를 보냈다.',
    tip: '현생이 무너지면 방송도 무너진다. 일 · 학업 · 관계를 꾸준히 챙기자.',
    blocks: ['stream'], lifeActions: 3, restore: { stat: 'life', value: 35 },
  },
  scandal: {
    name: '자숙', icon: '🔕', cause: '논란이 걷잡을 수 없이 커졌다',
    start: '캡처 한 장, 잘린 클립 하나. 해명은 또 다른 해명을 불렀다. 짧고 진심 어린 사과문을 올리고 잠시 방송을 쉰다.',
    recover: '자숙 기간이 끝났다. 첫 방송 공지에 "기다렸어요" 댓글이 달렸다.',
    tip: '화날 때 하는 대응은 대부분 기록으로 남는다. 한 박자 쉬고, 사과는 짧고 진심으로.',
    blocks: ['stream', 'sns'], waitHours: 8, restore: { stat: 'controversy', value: 40 },
  },
};
export const CRISIS_RULES = {
  repeatDays: 7, // 같은 위기가 이 일수 안에 다시 오면
  repeatMul: 1.5, // 대기 시간과 재화 비용이 이 배율만큼 늘어난다
  shortenHeartBase: 100, // 하트로 남은 대기 시간 절반 단축: 하트 = base + 레벨 × perLv
  shortenHeartPerLv: 5,
  lifeActionHearts: 150, // 현생 비상: 하트로 현생 행동 1번 대신
  debtStars: 100, // 생활비 연체: 스타 debtStars 개로
  debtWon: 50000, // 빚 이만큼 상환
};

/** 방종 결산의 팬 성장 (팬카드 강화 레벨과 별개). 후원 금액은 EXP에 더하지 않는다 */
export const FAN_GROWTH = {
  base: 5, // 방송에 참석하면
  perChat: 2, // 일반 채팅 1회당
  chatCap: 10, // 채팅 EXP를 주는 최대 횟수
  clubPerFan: 5, // 참석자 1명당 팬클럽 EXP
  fanNeed: 20, // 애청자 다음 레벨까지 = 현재 레벨 × 20
  clubNeed: 30, // 팬클럽 다음 레벨까지 = 현재 레벨 × 30
  logMax: 20, // 방송 기록에 남기는 애청자 수
};
