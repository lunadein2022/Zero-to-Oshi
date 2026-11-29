// 일러스트 버튼 키트: 콘셉트 아트(방과 후 데뷔)의 버튼들을 SVG · CSS 로 그린 부품
// 글자는 코드로 올린다 (문구 변경 · 번역이 쉽도록)
import type { CSSProperties, ReactNode } from 'react';
import './kit.css';
import { Icon, type IconName } from './icons';

/** 네 갈래 반짝이 */
export function Sparkle({ size = 20, color = '#fff', style, delay = 0 }: { size?: number; color?: string; style?: CSSProperties; delay?: number }) {
  return (
    <svg className="kit-sparkle twinkle" style={{ ...style, ['--d' as string]: `${delay}s` }} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 0c.8 5.6 3.6 8.6 10 10-6.4 1.4-9.2 4.4-10 10-.8-5.6-3.6-8.6-10-10C6.4 8.6 9.2 5.6 10 0z" fill={color} />
    </svg>
  );
}

/** 날개 달린 금별 + 보석 (메인 버튼 위 장식) */
export function CrownStar({ width = 150 }: { width?: number }) {
  return (
    <svg className="kit-crown" width={width} height={width * 0.48} viewBox="0 0 150 72" aria-hidden="true">
      <defs>
        <linearGradient id="kcGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6cf" /><stop offset=".45" stopColor="#f6c95c" /><stop offset="1" stopColor="#c98d24" /></linearGradient>
        <linearGradient id="kcWing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#f1e6ff" /></linearGradient>
        <radialGradient id="kcGem" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#ffb8d6" /><stop offset="1" stopColor="#c86bff" /></radialGradient>
      </defs>
      {/* 날개 */}
      <g stroke="#d9ad4f" strokeWidth="2" fill="url(#kcWing)" strokeLinejoin="round">
        <path d="M62 46C44 50 20 44 2 28c10-1 18 0 26 3C20 25 14 18 12 10c12 6 24 12 34 15-4-6-6-12-6-18 10 8 18 18 22 28z" />
        <path d="M88 46c18 4 42-2 60-18-10-1-18 0-26 3 8-6 14-13 16-21-12 6-24 12-34 15 4-6 6-12 6-18-10 8-18 18-22 28z" />
        <path d="M14 26c10 6 22 10 36 12M136 26c-10 6-22 10-36 12" fill="none" strokeWidth="1.4" />
      </g>
      {/* 금별 */}
      <path d="M75 4l9.4 19 21 3-15.2 14.8 3.6 20.9L75 51.8 56.2 61.7l3.6-20.9L44.6 26l21-3z" fill="url(#kcGold)" stroke="#b9801f" strokeWidth="2" strokeLinejoin="round" />
      <path d="M75 14l5 10.5 11.5 1.6-8.3 8.1 2 11.4L75 40.2l-10.2 5.4 2-11.4-8.3-8.1 11.5-1.6z" fill="url(#kcGem)" stroke="#fff" strokeWidth="1.4" />
      <path d="M70 22l3-4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path className="kc-glint" d="M82 16c.6 3 2 4.4 5 5-3 .6-4.4 2-5 5-.6-3-2-4.4-5-5 3-.6 4.4-2 5-5z" fill="#fff" />
      {/* 작은 별 */}
      <path d="M40 10l1.6 3.4 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#ffe08a" />
      <path d="M112 8l1.3 2.8 3 .4-2.2 2 .5 3-2.6-1.4-2.6 1.4.5-3-2.2-2 3-.4z" fill="#ffe08a" />
    </svg>
  );
}

/** 흘러내리는 리본 꼬리 (버튼 양옆 뒤) */
export function RibbonTail({ color = 'pink', flip, width = 130 }: { color?: 'pink' | 'lavender' | 'blue'; flip?: boolean; width?: number }) {
  const c = { pink: ['#ffd3e4', '#ff8fb8', '#ff5a92'], lavender: ['#efe6ff', '#c3adff', '#8f74f0'], blue: ['#dcecff', '#9cc2ff', '#5f8df5'] }[color];
  const id = `kr-${color}`;
  return (
    <svg className={'kit-ribbon sway' + (flip ? ' flip' : '')} width={width} height={width * 0.42} viewBox="0 0 130 54" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c[2]} /><stop offset=".5" stopColor={c[1]} /><stop offset="1" stopColor={c[0]} /></linearGradient></defs>
      <path d="M130 14C96 4 58 2 22 16c-8 3-14 8-20 14l16 2-8 16c24-16 52-24 82-24 14 0 26 2 38 6z" fill={`url(#${id})`} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M118 16C90 10 60 10 34 20" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".75" />
    </svg>
  );
}

type GemColor = 'pink' | 'blue' | 'violet' | 'twilight' | 'char';
/**
 * 메인 보석 버튼: 금테 · 흰 안쪽 테 · 광택 · 반짝이.
 * crown: 위에 날개 별 장식, ribbons: 양옆 리본, play: 오른쪽 ▶
 */
export function GemButton({ children, color = 'pink', icon, size = 'l', crown, ribbons, play, onClick, disabled, className = '', charColor }: {
  children: ReactNode; color?: GemColor; icon?: IconName; size?: 'l' | 'm' | 's'; crown?: boolean; ribbons?: boolean; play?: boolean;
  onClick?: () => void; disabled?: boolean; className?: string; charColor?: string; // color='char' 일 때 캐릭터 테마색
}) {
  const rib: [('pink' | 'lavender' | 'blue'), ('pink' | 'lavender' | 'blue')] = color === 'pink' ? ['pink', 'lavender'] : color === 'twilight' ? ['blue', 'pink'] : ['blue', 'lavender'];
  return (
    <button className={`kit-gem c-${color} s-${size} ${className}`} onClick={onClick} disabled={disabled} style={charColor ? { ['--cc' as string]: charColor } : undefined}>
      {ribbons && <><RibbonTail color={rib[0]} width={size === 'l' ? 190 : 140} /><RibbonTail color={rib[1]} flip width={size === 'l' ? 190 : 140} /></>}
      {size === 'l' && <><Sparkle size={32} color="#fff1b0" delay={0.4} style={{ position: 'absolute', left: -22, top: '50%', marginTop: -16, zIndex: 4 }} /><Sparkle size={32} color="#fff1b0" delay={1.6} style={{ position: 'absolute', right: -22, top: '50%', marginTop: -16, zIndex: 4 }} /><Sparkle size={16} color="#fff" delay={2.4} style={{ position: 'absolute', right: '30%', top: -14, zIndex: 4 }} /></>}
      <span className="kg-rim">
        <span className="kg-body">
          <span className="kg-glitter" />
          <span className="kg-gloss" />
          <span className="kg-under" />
          <span className="kg-sweep" />
          <Sparkle size={size === 'l' ? 24 : 17} color="#fff8d8" delay={0} style={{ position: 'absolute', left: '6.5%', top: '50%', marginTop: size === 'l' ? -12 : -8.5 }} />
          <Sparkle size={size === 'l' ? 24 : 17} color="#fff8d8" delay={0.7} style={{ position: 'absolute', right: '6.5%', top: '50%', marginTop: size === 'l' ? -12 : -8.5 }} />
          <Sparkle size={size === 'l' ? 14 : 10} color="#fff" delay={1.3} style={{ position: 'absolute', right: '17%', top: '12%' }} />
          <Sparkle size={size === 'l' ? 10 : 8} color="#fff" delay={2.1} style={{ position: 'absolute', left: '22%', bottom: '14%' }} />
          <span className="kg-label">
            {icon && <span className="kg-icon"><Icon name={icon} size={size === 'l' ? 62 : size === 'm' ? 52 : 36} /></span>}
            <span className="kg-text">{children}</span>
            {play && <span className="kg-play"><Icon name="play" size={size === 'l' ? 40 : 30} /></span>}
          </span>
        </span>
      </span>
      <span className="kg-gemdot" />
      {crown && <CrownStar width={size === 'l' ? 200 : 140} />}
    </button>
  );
}

/** 흰 보조 버튼 (알바 가기): 라벤더 테 + 일러스트 아이콘 */
export function SoftButton({ children, icon, onClick, disabled }: { children: ReactNode; icon?: IconName; onClick?: () => void; disabled?: boolean }) {
  return (
    <button className="kit-soft" onClick={onClick} disabled={disabled}>
      <span className="ks-body">
        <span className="kg-gloss" />
        <span className="kg-sweep" />
        {icon && <span className="ks-icon"><Icon name={icon} size={60} /></span>}
        <span className="ks-text">{children}</span>
      </span>
      <Sparkle size={20} color="#ffe08a" delay={0.9} style={{ position: 'absolute', left: -6, top: -8 }} />
    </button>
  );
}

/** 동그란 아이콘 버튼 (설정 · 음성) */
export function RoundButton({ icon, label, onClick }: { icon: IconName; label: string; onClick?: () => void }) {
  return (
    <button className="kit-round" onClick={onClick}>
      <Icon name={icon} size={38} />
      <span>{label}</span>
    </button>
  );
}

/** 흰 알약 버튼 (이벤트 · 공지사항 · 계정 연동) */
export function PillButton({ icon, label, onClick, stacked }: { icon: IconName; label: string; onClick?: () => void; stacked?: boolean }) {
  return (
    <button className={'kit-pill' + (stacked ? ' stacked' : '')} onClick={onClick}>
      <Icon name={icon} size={stacked ? 44 : 34} />
      <span>{label}</span>
    </button>
  );
}

/** 하단 메뉴 바: 선택된 칸은 분홍 알약 + 반짝이 */
export function NavBar({ items, active, onPick }: { items: { id: string; label: string; icon: IconName }[]; active: string; onPick?: (id: string) => void }) {
  return (
    <nav className="kit-nav">
      {items.map((it, i) => (
        <span key={it.id} className="kn-cell">
          {i > 0 && <i className="kn-sep" />}
          <button className={'kn-item' + (it.id === active ? ' on' : '')} onClick={() => onPick?.(it.id)}>
            {it.id === active && <><span className="kg-sweep" /><Sparkle size={14} delay={0.5} style={{ position: 'absolute', left: 18, top: '50%', marginTop: -7 }} /><Sparkle size={14} delay={1.5} style={{ position: 'absolute', right: 18, top: '50%', marginTop: -7 }} /></>}
            <Icon name={it.icon} size={44} color={it.id === active ? '#fff' : '#3d2a66'} />
            <span>{it.label}</span>
          </button>
        </span>
      ))}
    </nav>
  );
}

/** 재화 칸: 아이콘 · 값 · + */
export function CurrencyPill({ icon, value, onPlus }: { icon: IconName; value: string; onPlus?: () => void }) {
  return (
    <span className="kit-cur">
      <span className="kc-ic"><Icon name={icon} size={34} /></span>
      <b>{value}</b>
      {onPlus !== undefined && <button className="kc-plus" onClick={onPlus} aria-label="충전"><Icon name="plus" size={18} color="#8a74e6" /></button>}
    </span>
  );
}

/** 닫기 X (분홍 테 흰 원) */
export function CloseButton({ onClick }: { onClick?: () => void }) {
  return <button className="kit-close" onClick={onClick} aria-label="닫기"><Icon name="x" size={26} color="#ff4f86" /></button>;
}

/** LIVE 배지 · 시청자 수 */
export function LiveBadge() {
  return <span className="kit-live"><Icon name="onair" size={26} color="#fff" /><b>LIVE</b></span>;
}
export function ViewerPill({ n }: { n: number }) {
  return <span className="kit-viewers"><Icon name="person" size={22} color="#6b4fd8" />시청 중 {n.toLocaleString()}명</span>;
}
