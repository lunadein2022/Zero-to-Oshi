// 방송 켜기 전환 연출 (design/landscape/transition.html 기준, 약 1.5초)
// 화면 연출만 한다. 게임 상태(방송 시작 · 무대 진입)는 부르는 쪽에서 이미 한 번 바뀐 뒤다.
// 모션 감소 설정이면 연출 없이 바로 끝난다.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Outfit } from '../game/types';
import { Avatar } from './common';
import './live-landscape.css';

const land = (n: string) => `${import.meta.env.BASE_URL}landscape/${n}`;
export const TRANSITION_MS = 1500;

export function OnAirTransition({ outfit, fromBg, toBg, idol, arena, reduce, model2, onDone }: {
  outfit: Outfit; fromBg: string; toBg: string; idol?: boolean; arena?: boolean; reduce: boolean; model2?: boolean; onDone: () => void;
}) {
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; onDone(); } };
  useEffect(() => {
    if (reduce) { finish(); return; }
    const id = window.setTimeout(finish, TRANSITION_MS);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (reduce) return null;
  return createPortal(
    <div className={'onair-tr' + (arena ? ' arena' : '')} onClick={finish} role="presentation" aria-label="방송 켜는 중">
      <div className="tr-day" style={{ backgroundImage: `url(${fromBg})` }}>
        <Avatar frame="bust" outfit={outfit} expr="happy" reduce className="tr-actor" model2={model2} />
      </div>
      <div className="tr-night" style={{ backgroundImage: `url(${toBg})` }}>
        {arena && <div className="tr-arena" aria-hidden>{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>}
        {idol
          ? <div className="tr-actor"><img src={land('luna-idol.webp')} alt="" /></div>
          : <Avatar frame="bust" outfit={outfit} expr="happy" pose="cheer" reduce className="tr-actor" model2={model2} />}
      </div>
      <img className="tr-charm" src={land('keychain.svg')} alt="" />
      <div className="tr-wash" />
    </div>,
    document.body,
  );
}
