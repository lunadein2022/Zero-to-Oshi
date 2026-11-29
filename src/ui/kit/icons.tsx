// 일러스트 아이콘 (SVG). 콘셉트 아트의 버튼 아이콘을 벡터로 그린 것
import type { ReactElement } from 'react';

export type IconName =
  | 'cap' | 'note' | 'hand' | 'onair' | 'home' | 'sprout' | 'fans' | 'menu' | 'gear' | 'headphones'
  | 'gift' | 'notice' | 'person' | 'diamond' | 'coin' | 'heart' | 'mail' | 'bell' | 'play' | 'chat' | 'x' | 'plus' | 'trophy' | 'download' | 'moon';

const OUT = '#3d2a66'; // 선 색 (짙은 보라)

/** 아이콘 하나. color 는 선 아이콘(메뉴·설정 등)의 색 */
export function Icon({ name, size = 40, color = OUT }: { name: IconName; size?: number; color?: string }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>{ICONS[name](color)}</svg>;
}

const ICONS: Record<IconName, (c: string) => ReactElement> = {
  // 파란 야구모자 + 흰 별 (알바 가기)
  cap: () => (
    <g>
      <defs>
        <linearGradient id="capG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe0ff" /><stop offset=".55" stopColor="#6ea2ff" /><stop offset="1" stopColor="#4a6fe0" /></linearGradient>
      </defs>
      <path d="M7 31c0-11 7-19 17-19s15 7 16 15l-1 4z" fill="url(#capG)" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M7 31c8 3 22 3 33 0 4-1 7 0 6 3-1 4-10 6-23 6S5 37 7 31z" fill="#5b82ec" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M13 22c2-5 6-7 10-7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity=".8" />
      <path d="M27 18l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="#fff" />
    </g>
  ),
  // 음표 두 개 (노래로 답하기)
  note: (c) => (
    <g fill={c === OUT ? '#fff' : c} stroke="none">
      <path d="M18 9l20-5v27a6 5 0 1 1-4-4.6V13l-12 3v19a6 5 0 1 1-4-4.6z" />
    </g>
  ),
  // 흔드는 손 + 움직임 선 (인사하기)
  hand: () => (
    <g stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 40c-6-5-9-11-9-15 0-2 2-3 4-1l4 5V11c0-2 3-2 3 0v11-15c0-2 3-2 3 0v15-13c0-2 3-2 3 0v13-9c0-2 3-2 3 0v17c0 8-4 12-10 13z" fill="#ffd9c6" />
      <path d="M38 8l4-3M40 14l5-1M37 3l1-3" fill="none" />
    </g>
  ),
  // 방송 전파 (방송 켜기 · LIVE)
  onair: (c) => (
    <g fill="none" stroke={c === OUT ? '#fff' : c} strokeWidth="3.4" strokeLinecap="round">
      <circle cx="24" cy="22" r="4" fill={c === OUT ? '#fff' : c} stroke="none" />
      <path d="M24 26v14M20 40h8" />
      <path d="M16 14a11 11 0 0 0 0 16M32 14a11 11 0 0 1 0 16M10 9a18 18 0 0 0 0 26M38 9a18 18 0 0 1 0 26" />
    </g>
  ),
  home: (c) => <path d="M7 23L24 9l17 14M12 20v18h9v-9h6v9h9V20" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />,
  sprout: (c) => (
    <g fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 40V22" />
      <path d="M24 24c-1-8-8-12-16-11 0 8 7 12 16 11zM24 22c1-8 8-12 16-11 0 8-7 12-16 11z" />
    </g>
  ),
  fans: (c) => (
    <g fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="18" r="5" /><circle cx="36" cy="18" r="5" />
      <path d="M24 13c-2-3-6-2-6 1 0 3 6 6 6 6s6-3 6-6c0-3-4-4-6-1z" />
      <path d="M3 38c1-6 4-9 9-9s8 3 9 9M27 38c1-6 4-9 9-9s8 3 9 9M15 40c1-5 4-8 9-8s8 3 9 8" />
    </g>
  ),
  menu: (c) => <path d="M9 13h30M9 24h30M9 35h30" stroke={c} strokeWidth="3.6" strokeLinecap="round" />,
  gear: (c) => (
    <g fill={c}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="20.5" y="4" width="7" height="10" rx="2" transform={`rotate(${a} 24 24)`} />)}
      <circle cx="24" cy="24" r="14" />
      <circle cx="24" cy="24" r="5.5" fill="#fff" />
    </g>
  ),
  headphones: (c) => (
    <g fill={c}>
      <path d="M8 28v-4a16 16 0 0 1 32 0v4" fill="none" stroke={c} strokeWidth="3.6" />
      <rect x="5" y="26" width="10" height="15" rx="4" />
      <rect x="33" y="26" width="10" height="15" rx="4" />
    </g>
  ),
  // 분홍 선물 상자 (이벤트)
  gift: () => (
    <g stroke="#ff4f86" strokeWidth="3" strokeLinejoin="round" fill="none">
      <rect x="8" y="19" width="32" height="8" rx="2" />
      <path d="M11 27v13h26V27M24 19v21" />
      <path d="M24 19c-3-6-11-9-11-3 0 3 6 3 11 3zM24 19c3-6 11-9 11-3 0 3-6 3-11 3z" />
    </g>
  ),
  // 분홍 카드 (공지사항)
  notice: () => (
    <g stroke="#ff4f86" strokeWidth="3" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <rect x="6" y="11" width="36" height="27" rx="4" />
      <circle cx="17" cy="22" r="4" /><path d="M11 33c1-4 3-6 6-6s5 2 6 6M28 20h9M28 26h9M28 32h6" />
    </g>
  ),
  person: (c) => <g fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round"><circle cx="24" cy="16" r="8" /><path d="M9 41c1-9 7-13 15-13s14 4 15 13z" strokeLinejoin="round" /></g>,
  // 보석 (다이아)
  diamond: () => (
    <g stroke="#fff" strokeWidth="1.6" strokeLinejoin="round">
      <defs>
        <linearGradient id="dmG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e7f6ff" /><stop offset=".5" stopColor="#8fc7ff" /><stop offset="1" stopColor="#b48cff" /></linearGradient>
      </defs>
      <path d="M12 8h24l9 11-21 23L3 19z" fill="url(#dmG)" />
      <path d="M3 19h42M12 8l6 11 6-11 6 11 6-11M18 19l6 23 6-23" fill="none" opacity=".9" />
      <path d="M14 13l3 4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  // 금화 + 별 (코인)
  coin: () => (
    <g>
      <defs>
        <radialGradient id="cnG" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff4b8" /><stop offset=".55" stopColor="#ffcc4d" /><stop offset="1" stopColor="#d9962a" /></radialGradient>
      </defs>
      <circle cx="24" cy="24" r="19" fill="url(#cnG)" stroke="#b97a1c" strokeWidth="2" />
      <circle cx="24" cy="24" r="14" fill="none" stroke="#fff3c0" strokeWidth="1.6" opacity=".8" />
      <path d="M24 14l3 6.3 6.9.8-5.1 4.6 1.4 6.8-6.2-3.5-6.2 3.5 1.4-6.8-5.1-4.6 6.9-.8z" fill="#fff7d6" stroke="#c9871f" strokeWidth="1.2" />
    </g>
  ),
  // 분홍 하트
  heart: () => (
    <g>
      <defs>
        <linearGradient id="htG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb3cf" /><stop offset="1" stopColor="#ff3d7f" /></linearGradient>
      </defs>
      <path d="M24 42S5 30 5 17C5 10 10 6 15.5 6c3.8 0 6.6 2 8.5 5 1.9-3 4.7-5 8.5-5C38 6 43 10 43 17c0 13-19 25-19 25z" fill="url(#htG)" stroke="#fff" strokeWidth="2.4" />
      <path d="M11 15c1-3 3-4 6-4" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
    </g>
  ),
  mail: (c) => <g fill="none" stroke={c} strokeWidth="3.2" strokeLinejoin="round"><rect x="5" y="11" width="38" height="27" rx="4" /><path d="M7 14l17 13 17-13" /></g>,
  bell: (c) => <g fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 33V22a12 12 0 0 1 24 0v11l3 4H9z" /><path d="M20 41a4 4 0 0 0 8 0M24 6v4" /></g>,
  play: (c) => <path d="M14 8l26 16-26 16z" fill={c === OUT ? '#fff' : c} />,
  chat: () => (
    <g>
      <path d="M6 10h36a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-9 8v-8H6a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="#8a6cf0" />
      <circle cx="15" cy="22" r="2.6" fill="#fff" /><circle cx="24" cy="22" r="2.6" fill="#fff" /><circle cx="33" cy="22" r="2.6" fill="#fff" />
    </g>
  ),
  // 금 트로피 (기록)
  trophy: () => (
    <g stroke="#c98d24" strokeWidth="2.2" strokeLinejoin="round">
      <path d="M14 7h20v10c0 8-4 13-10 13S14 25 14 17z" fill="#ffd35c" />
      <path d="M14 10H7c0 7 3 11 8 11M34 10h7c0 7-3 11-8 11" fill="none" />
      <path d="M20 30h8v5h4v6H16v-6h4z" fill="#f6b93b" />
      <path d="M19 12v7" stroke="#fff6cf" strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  // 폰 + 내려받기 (앱 설치)
  download: () => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x="12" y="4" width="24" height="40" rx="5" fill="#eef3ff" stroke="#6f97ff" strokeWidth="3" />
      <path d="M24 13v14M18 22l6 6 6-6" fill="none" stroke="#ff4f86" strokeWidth="3.2" />
      <path d="M20 37h8" stroke="#6f97ff" strokeWidth="3" />
    </g>
  ),
  // 초승달 + 별 (휴방)
  moon: () => (
    <g>
      <path d="M30 6a18 18 0 1 0 12 30A15 15 0 0 1 30 6z" fill="#ffd96b" stroke="#e0a43a" strokeWidth="2" />
      <path d="M12 12l1.5 3 3.2.4-2.4 2.2.6 3.2-2.9-1.6-2.9 1.6.6-3.2-2.4-2.2 3.2-.4z" fill="#b9a6ff" />
    </g>
  ),
  x: (c) => <path d="M14 14l20 20M34 14L14 34" stroke={c} strokeWidth="5" strokeLinecap="round" />,
  plus: (c) => <path d="M24 12v24M12 24h24" stroke={c} strokeWidth="5" strokeLinecap="round" />,
};
