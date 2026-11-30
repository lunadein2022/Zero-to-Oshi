import { GACHA } from '../data/fans';
import { useState } from 'react';
import { COS, COS_BY_ID, SLOT_ICON, SLOT_LABEL, type Slot } from '../data/cosmetics';
import { BONUS_LABEL, RARITY_COLOR } from '../data/fans';
import { crisisBlocks } from '../game/crisis';
import { equipKey, PLATFORMS, cosPull, drawerItems, equipCos, perception, snsStats } from '../game/closet';
import type { GameState } from '../game/types';
import { asset, short } from './common';
import type { Act } from './Sheets';
import { sfx } from './sound';
export function DrawerPage({ g }: { g: GameState }) {
  const items = drawerItems(g);
  const [sel, setSel] = useState(items[0]?.id);
  const cur = items.find((i) => i.id === sel) ?? items[0];
  return (
    <div className="xpage">
      <div className="xhead ribbon">내 서랍</div>
      <div className="drawer-grid">
        {items.map((i) => (
          <button key={i.id} className={'dslot' + (i.id === cur.id ? ' on' : '')} onClick={() => { sfx.tap(); setSel(i.id); }}>
            <span className="di">{i.icon}</span><em>{short(i.n)}</em>
          </button>
        ))}
        {Array.from({ length: Math.max(0, 20 - items.length) }).map((_, i) => <div key={'e' + i} className="dslot empty" />)}
      </div>
      <div className="dinfo"><b>{cur.icon} {cur.name}</b> <i>x {cur.n.toLocaleString()}</i><p>{cur.desc}</p></div>
    </div>
  );
}
export function CafePage({ g }: { g: GameState }) {
  const per = perception(g);
  return (
    <div className="xpage">
      <div className="xhead ribbon">팬카페 · SNS</div>
      <div className="sns-list">
        {PLATFORMS.map((p) => {
          const open = g.lv >= p.minLv;
          return (
            <div key={p.id} className={'sns' + (open ? '' : ' lock')} style={{ ['--c' as string]: p.color }}>
              <span className="si">{p.icon}</span>
              <div><b>{p.name}</b><small>{open ? (p.id === 'cafe' ? '회원수' : '팔로워') : `Lv.${p.minLv}에 오픈`}</small></div>
              <em>{open ? short(snsStats(g, p.id)) : '🔒'}</em>
            </div>
          );
        })}
      </div>
      <div className="xhead sm">밖에서 보는 나</div>
      <div className="per-list">{per.map((p) => <div key={p.tag} className="per"><span>#{p.tag}</span><p>{p.text}</p></div>)}</div>
    </div>
  );
}
export function WardrobePage({ g, act, onBack }: { g: GameState; act: Act; onBack?: () => void }) {
  const [slot, setSlot] = useState<Slot>('look');
  const [got, setGot] = useState<{ id: string; isNew: boolean }[] | null>(null);
  const run = (n: 1 | 10) => {
    let r: { id: string; isNew: boolean }[] | null = null;
    act((s) => { r = cosPull(s, n); });
    if (r) { sfx.perfect(); setGot(r); } else sfx.miss();
  };
  const list = COS.filter((c) => c.slot === slot);
  const locked = crisisBlocks(g, 'cosPull');
  return (
    <div className="xpage">
      <div className="xhead ribbon">꾸미기 가챠</div>
      <div className="pullbar">
        <button className="pbtn" disabled={locked} onClick={() => run(1)}>1회<small>💖 {GACHA.cosCost}</small></button>
        <button className="pbtn big" disabled={locked} onClick={() => run(10)}>10회<small>💖 {Math.round(GACHA.cosCost * 9)}</small></button>
        <span className="mine">💖 {short(g.hearts)}</span>
      </div>
      {locked && <p className="note">💸 생활비 연체 중에는 꾸미기 뽑기를 할 수 없어요. 빚을 갚으면 다시 열려요.</p>}
      {got && (
        <div className="got-strip">{got.map((x, i) => { const d = COS_BY_ID[x.id]; return <span key={i} style={{ borderColor: RARITY_COLOR[d.r] }}>{d.icon}<i>{d.r}</i>{x.isNew && <em>NEW</em>}</span>; })}</div>
      )}
      <div className="slot-tabs">{(Object.keys(SLOT_LABEL) as Slot[]).map((k) => <button key={k} className={k === slot ? 'on' : ''} onClick={() => setSlot(k)}>{SLOT_ICON[k]} {SLOT_LABEL[k]}</button>)}</div>
      <div className="cos-list">
        {list.map((c) => {
          const n = g.wardrobe?.[c.id] ?? 0;
          const on = g.equip?.[equipKey(c)] === c.id;
          return (
            <button key={c.id} className={'cos' + (n ? '' : ' off') + (on ? ' on' : '')} disabled={!n} onClick={() => { sfx.tap(); act((s) => equipCos(s, c.id)); }}
              style={{ ['--rc' as string]: RARITY_COLOR[c.r], backgroundImage: c.art ? `linear-gradient(rgba(20,10,40,.55),rgba(20,10,40,.75)),url(${asset(c.art)})` : undefined }}>
              {c.slot === 'look' ? <img className="cthumb" src={asset(`avatar_${c.char}_${c.look}_neutral`)} alt="" style={{ filter: n ? 'none' : 'brightness(0)' }} /> : <span className="ci">{n ? c.icon : '❔'}</span>}
              <b>{n ? c.name : '???'}</b><i className="r">{c.r}</i>
              <small>{n ? `${c.desc} · ${BONUS_LABEL[c.kind]} +${c.val}%` : '뽑기에서 만나요'}</small>
              {n > 0 && <em>{on ? '장착중' : `x${n}`}</em>}
            </button>
          );
        })}
      </div>
      <p className="note">의상·헤어는 해당 캐릭터에게 실제로 입혀져요! 캐릭터마다 룩 2종씩. 룩 보너스는 그 캐릭터로 플레이할 때만 적용돼요.</p>
      {onBack && <button className="pbtn" onClick={onBack}>닫기</button>}
    </div>
  );
}
