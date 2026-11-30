import type { Mood, Topic } from '../game/types';
import { pick } from './store';

type PeerVoice = Record<Topic, [Mood, string][]> & { event: string[]; tip: string[] };
const voices: Record<string, PeerVoice | undefined> = {
  nikle: {
    talk: [["lol","내 방송에선 이 얘기 꺼냈다가 클립만 세 개 땄어. 여기 채팅도 벌써 수상한데?"],["ask","다음 합방 오프닝 내가 맡을까? 사고 치면 네가 마이크 내려."]],
    game: [["wow","그 패턴을 정면으로 뚫네? 내 방송에서 세 번이나 바닥 본 구간인데."],["ask","다음에 이거 듀오 켤래? 썸네일에 내 뿔 한 자리만 비워 둬."]],
    song: [["love","내 방송 대기 화면에 방금 그 후렴 틀고 싶다. 선곡 진짜 잘했네."],["lol","저 음은 합방 때 네 파트다. 나는 옆에서 악마 웃음으로 화음 넣을게."]],
    event: ["나였으면 거기서 말 꼬였어. 그 선택, 다음 합방 뒤풀이 때 썰 풀어 줘.","내 방송에서도 저 상황 오면 방금 네 표정부터 떠오르겠다."],
    tip: ["오늘 연출 잘 봤다. 다음 합방 간식은 내가 쏜다!","클립각 만들어 준 동료한테 편집비 놓고 간다."],
  },
  kanghuindung: {
    talk: [["love","저 방종하고 헤드셋도 안 벗고 왔어요. 오늘은 여기서 같이 수다 떨래요."],["ask","합방 때 채팅 읽는 순서 어떻게 맞출까요? 저는 닉네임 읽다가 자꾸 웃어서요."]],
    game: [["wow","저도 방송 켜고 그 보스 만나 봤는데, 채팅 보면서 피하는 게 진짜 어렵더라고요!"],["ask","다음 듀오 방송 땐 제가 길 안내할까요? 길 잃으면 둘이 같이 웃는 걸로요."]],
    song: [["love","방금 숨 고르는 소리까지 잘 들렸어요. 저도 다음 노래 방송 전에 이렇게 체크해 볼래요."],["ask","다음 합방에서 이 곡 같이 불러요? 제가 낮은 쪽 화음 연습해 올게요."]],
    event: ["저도 방송 중에 그런 선택 앞에서 한참 고민했어요. 옆자리에서 보는 기분이네요.","저라면 채팅만 읽다가 놓쳤을 텐데, 진행 자연스러웠어요!"],
    tip: ["오늘 방송 잘 듣고 있어요. 다음 합방 때 따뜻한 차 같이 마셔요!","동료 방송 응원 왔어요. 오늘 마이크 소리 참 좋네요!"],
  },
};

export function peerVoice(id?: string) {
  return id ? voices[id] : undefined;
}

export function peerChat(rng: { rng: number }, voice: PeerVoice, topic: Topic) {
  const [mood, text] = pick(rng, voice[topic]);
  return { mood, text };
}
