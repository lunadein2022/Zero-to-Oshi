// 기능이 처음 열릴 때 한 번씩 짚어 주는 안내 (튜토리얼이 끝난 뒤). 매니저 한별이 말한다.
// - 한 번에 하나씩, 홈 화면이 한가할 때만. '알겠어요'를 누르거나 그 기능을 열면 다시 안 나온다 (s.flags 'guide_<id>')
import { agencyOpen, AGENCY } from './agency';
import { npcCollabOpen } from './collab';
import { stageOpen } from './stage';
import type { GameState } from './types';

export interface GuideDef { id: string; target: string; text: string; when: (s: GameState) => boolean }
export const GUIDES: GuideDef[] = [
  { id: 'out', target: 'side-out', when: () => true, text: '이제 동네로 외출할 수 있어요! 장비 공방 · 의원 · 편의점 · 학원 · 라이브 홀 · 광장이 있어요. 거리는 손가락으로 끌어서 둘러봐요.' },
  { id: 'phone', target: 'side-phone', when: () => true, text: '📱 내 폰이에요. 출석 · 할 일 · 우편 · 일정 · 가계부 · 팬들의 DM을 한곳에서 봐요.' },
  { id: 'mylv', target: 'mylv', when: (s) => s.day >= 2, text: '👑 내 레벨은 성장의 중심이에요. 조건을 채우면 직접 올리고, 카드 별 · 장소 레벨이 내 레벨까지 올라가요.' },
  { id: 'setup', target: 'setup-go', when: (s) => s.day >= 3, text: '📺 방송 세팅: 방송 · 합방 · 팬미팅 · 콘서트마다 팬카드 · 동료 · 장비를 따로 맞춰요. 자동으로 맞출 수도 있어요.' },
  { id: 'collab', target: 'collab-go', when: (s) => npcCollabOpen(s), text: '⚔️ 합방이 열렸어요! 다른 버튜버와 세 판 승부. 합방 세팅의 능력치가 높을수록 유리해요.' },
  { id: 'stage', target: 'side-out', when: (s) => stageOpen(s, 'fanmeet'), text: '🎪 팬미팅이 열렸어요! 외출 → 라이브 홀에서 팬미팅 · 굿즈 · 콘서트를 준비해요.' },
  { id: 'agency', target: 'side-out', when: (s) => agencyOpen(s), text: `🏢 👑 내 레벨 ${AGENCY.unlockLv}! 외출 → 기획사 빌딩에서 소속사를 만들거나 들어갈 수 있어요.` },
];
export const guideSeen = (s: GameState, id: string) => s.flags.includes('guide_' + id);
/** 지금 보여 줄 안내 (튜토리얼이 끝났고, 아직 안 본 것 중 조건이 맞는 첫 번째) */
export function nextGuide(s: GameState): GuideDef | null {
  if ((s.tut ?? 99) < 99) return null;
  return GUIDES.find((x) => !guideSeen(s, x.id) && x.when(s)) ?? null;
}
export function markGuide(s: GameState, id: string) { if (!guideSeen(s, id)) s.flags.push('guide_' + id); }
