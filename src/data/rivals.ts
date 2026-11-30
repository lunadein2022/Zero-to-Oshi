import { BALANCE } from './balance';
// NPC 합방: 라이벌 스트리머와 합방 규칙. 수치는 밸런스 전 초안이다.
// 라이벌은 플레이 캐릭터 중 내가 고르지 않은 캐릭터다 (그림 · 음성을 그대로 쓴다).
import type { Outfit, Reward, Topic } from '../game/types';

export interface RivalDef {
  id: string;
  char: Outfit; // 그림 · 음성
  rating: number; // 라운드 평균 점수 (미니게임 0~100점 기준)
  best: Topic; // 잘하는 라운드
  hello: string; // 합방 시작 대사
  win: string; // 라이벌이 이겼을 때
  lose: string; // 내가 이겼을 때
}
export const RIVALS: RivalDef[] = [
  { id: 'luna', char: 'luna', rating: 50, best: 'talk', hello: '같이 수다 떨면서 이겨 볼게요~!', win: '헤헤, 오늘은 제 입담이 더 셌네요!', lose: '우와, 완전 졌다! 다음엔 꼭 이길 거예요.' },
  { id: 'undine', char: 'undine', rating: 58, best: 'game', hello: '…천천히, 하지만 지지는 않아.', win: '물결이 내 쪽으로 흘렀네.', lose: '…강하구나. 다음 물결엔 내가 탈게.' },
  { id: 'mint', char: 'mint', rating: 64, best: 'game', hello: '한 판만! 진짜 한 판만 이기고 갈게!', win: 'GG! 오늘 손 풀렸다~', lose: '말도 안 돼… 리매치 신청합니다!' },
  { id: 'butler', char: 'butler', rating: 70, best: 'talk', hello: '정중하게, 그러나 전력으로 상대해 드리겠습니다.', win: '실례했습니다. 오늘은 제가 한 수 위였군요.', lose: '훌륭하십니다. 차라도 한 잔 대접하지요.' },
  { id: 'momo', char: 'momo', rating: 76, best: 'song', hello: '모모의 무대, 따라올 수 있어?', win: '센터는 역시 모모 자리!', lose: '와… 오늘 무대는 네가 주인공이었어.' },
  { id: 'duke', char: 'duke', rating: 84, best: 'song', hello: '…북부의 이름으로, 봐주지 않겠다.', win: '아직 북부의 눈보라를 넘기엔 이르다.', lose: '…인정하지. 그대가 이겼다.' },
  { id: 'sera', char: 'sera', rating: 72, best: 'talk', hello: '내 눈 보고도 대사 안 틀릴 자신 있어?', win: '어머, 방금 그 표정 클립으로 남겨야겠다.', lose: '오늘은 내가 네 꿈에 초대받은 것 같네.' },
  { id: 'ian', char: 'ian', rating: 66, best: 'game', hello: '합방용 공략표 만들었어요. 딱 열두 장이에요.', win: '어, 계산대로 됐다! 방금 보셨어요?', lose: '잠깐만요. 그 루트 제 노트에 적어도 돼요?' },
];
export const RIVAL_BY_ID: Record<string, RivalDef> = Object.fromEntries(RIVALS.map((r) => [r.id, r]));

// 합방 규칙 (제안서: 리듬 · 굿즈 맞추기 · 글자 퍼즐 3라운드, 승리 100% · 패배 60%)
/** 합방 규칙 (수치: public/data/balance.json 의 collab) */
export const COLLAB = BALANCE.collab as unknown as Omit<typeof BALANCE.collab, 'rounds' | 'reward'> & { rounds: Topic[]; reward: Reward };
