// 🛤️ 개인세 vs 기획사: 3장(알려지기 시작한 채널)이 되면 기획사 실장님이 계약을 제안한다.
// - 개인세로 남기: 후원 수익을 모두 내가 (+10% 팬들의 '개인세 응원'), 대신 생활비는 혼자
// - 기획사 계약: 회사가 작업실 · 장비를 대 줘 월 고정 지출 −40% · 홍보로 새 팔로워 +10% · 계약금 💎300, 대신 후원 수익의 20%는 회사 몫
// 나중에 외출 → 기획사 빌딩에서 바꿀 수 있다 (한 번 바꾸면 게임 12달(실제 12일) 뒤에 다시)
// 온라인 '소속사'(길드)는 기획사 계약이면 '소속사', 개인세면 '개인세 연합'이라 부른다 (같은 기능)
import { sendMail } from './progress';
import type { GameState, Notice } from './types';

export type Path = 'indie' | 'agency';
export const PATH = { offerChapter: 3, agency: { tip: 0.8, follow: 0.1, fixed: 0.6, bonus: { gems: 300, tickets: 5 } }, indie: { tip: 1.1, follow: 0, fixed: 1 }, switchDays: 12 };
export const pathOf = (s: GameState): Path | null => (s.flags.includes('path_agency') ? 'agency' : s.flags.includes('path_indie') ? 'indie' : null);
export const isAgencyPath = (s: GameState) => pathOf(s) === 'agency';
/** 후원 · 광고 수익 배율 */
export const pathTipMul = (s: GameState) => { const p = pathOf(s); return p ? PATH[p].tip : 1; };
/** 새 팔로워 + */
export const pathFollow = (s: GameState) => { const p = pathOf(s); return p ? PATH[p].follow : 0; };
/** 월 고정 지출 배율 */
export const pathFixedMul = (s: GameState) => { const p = pathOf(s); return p ? PATH[p].fixed : 1; };
/** 온라인 모임(길드) 이름 */
export const crewName = (s: GameState) => (isAgencyPath(s) ? '소속사' : '개인세 연합');

/** 하루가 바뀔 때: 3장이 되면 한 번 제안 */
export function pathOffer(s: GameState) {
  if (pathOf(s) || s.flags.includes('path_offered') || s.chapter < PATH.offerChapter) return;
  s.flags.push('path_offered');
  const n: Notice = {
    id: 'path_offer', title: '🏢 기획사에서 온 연락', speaker: '기획사 실장님', art: 'out_agency',
    body: '"요즘 방송 잘 보고 있어요. 우리 회사랑 같이 해 볼래요?" (나중에 기획사 빌딩에서 바꿀 수 있어요)',
    choices: [
      { label: '🌱 개인세로 남기 · 후원 +10%', flag: 'path_indie', result: '"그래요, 그 자유로움이 매력이니까. 언제든 연락 줘요." 혼자 걷는 길이지만, 시청자들이 더 가까이 있는 느낌이다.' },
      { label: '🤝 기획사 계약 · 지출 −40% · 팔로워 +10% · 후원 −20%', flag: 'path_agency', result: '"잘 부탁해요!" 사원증 대신 받은 출입증이 조금 어색하다. 계약금이 우편으로 왔다.' },
    ],
  };
  s.noticeQueue.push(n);
}
/** 고른 뒤: 계약금 (기획사 · 처음 한 번) */
export function pathChosen(s: GameState, flag: string) {
  if (flag !== 'path_agency' && flag !== 'path_indie') return;
  s.flags = s.flags.filter((f) => f !== (flag === 'path_agency' ? 'path_indie' : 'path_agency'));
  s.pathDay = s.day;
  if (flag === 'path_agency' && !s.flags.includes('path_bonus')) {
    s.flags.push('path_bonus');
    sendMail(s, 'path_bonus', '🤝 기획사 계약금', '기획사 실장님', PATH.agency.bonus);
  }
}
export function pathSwitchBlock(s: GameState): string | null {
  if (!pathOf(s)) return s.chapter < PATH.offerChapter ? `${PATH.offerChapter}장부터 정할 수 있어요` : null;
  const left = (s.pathDay ?? -99) + PATH.switchDays - s.day;
  return left > 0 ? `${left}달 뒤에 다시 바꿀 수 있어요` : null;
}
export function switchPath(s: GameState, to: Path) {
  if (pathOf(s) === to || pathSwitchBlock(s)) return false;
  const flag = to === 'agency' ? 'path_agency' : 'path_indie';
  if (!s.flags.includes(flag)) s.flags.push(flag);
  if (!s.flags.includes('path_offered')) s.flags.push('path_offered');
  pathChosen(s, flag);
  return true;
}
