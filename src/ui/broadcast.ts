// 방송·결산 개별 이미지 (design/landscape/assets/broadcast → public/landscape/broadcast)
// CSS 에서 쓰는 이미지 경로를 배포 기준 경로(BASE_URL)에 맞춰 CSS 변수로 넘긴다
import type { CSSProperties } from 'react';

export const bcast = (id: string) => `${import.meta.env.BASE_URL}landscape/broadcast/${id}.svg`;
const VARS: Record<string, string> = {
  score: 'live-score-frame', combo: 'live-combo-frame', 'combo-spark': 'combo-particle', 'tip-row': 'tip-chat-highlight', buff: 'buff-card-frame',
  tip1: 'tip-cut-in', tip2: 'tip-special-frame', tip3: 'tip-jackpot-frame', rays: 'tip-jackpot-rays', particle: 'tip-jackpot-particle',
  grade: 'recap-grade-frame', medal1: 'recap-medal-1', medal2: 'recap-medal-2', medal3: 'recap-medal-3',
  'xp-track': 'recap-xp-track', 'xp-stream': 'recap-xp-fill-stream', 'xp-regular': 'recap-xp-fill-regular', 'xp-fanclub': 'recap-xp-fill-fanclub',
};
export const broadcastVars = Object.fromEntries(Object.entries(VARS).map(([k, id]) => [`--img-${k}`, `url(${bcast(id)})`])) as CSSProperties;
