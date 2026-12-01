import { myLevel } from '../game/level';
import { useState } from 'react';
import { COS, SLOT_ICON, SLOT_LABEL, type Slot } from '../data/cosmetics';
import { BONUS_LABEL, RARITY_COLOR } from '../data/fans';
import { equipKey, PLATFORMS, equipCos, perception, snsStats } from '../game/closet';
import type { GameState } from '../game/types';
import { CHARACTERS, CHAR_BY_ID } from '../data/characters';
import { Avatar, ReactionPortrait, WearFigure, asset, short } from './common';
import type { Act } from './Sheets';
export function CafePage({ g }: { g: GameState }) {
  const per = perception(g);
  return (
    <div className="xpage">
      <div className="xhead ribbon">팬카페 · SNS</div>
      <div className="sns-list">
        {PLATFORMS.map((p) => {
          const open = myLevel(g) >= p.minLv;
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
  const [alternate, setAlternate] = useState(false);
  const [model, setModel] = useState(g.outfit);
  const list = COS.filter((c) => c.slot === slot && (!c.char || (c.char === model && c.look === 'reaction')));
  return (
    <div className="xpage wardrobe-page">
      <div className="xhead ribbon">꾸미기 옷장</div>
      <p className="note">새 의상 · 마이크 · 배경은 뽑기 탭 → 👗 버튜버 신의상 뽑기에서 얻어요.</p>
      <div className="wardrobe-columns">
      <section className="wardrobe-model" aria-label="착용 미리보기">
        <div className="wardrobe-controls">
<label>착용 캐릭터 <select value={model} onChange={e => setModel(CHAR_BY_ID[e.target.value].id)}>{CHARACTERS.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}</select></label>
        </div>
        {g.equip?.[`look_${model}`] === `look_${model}_reaction` &&
          <button className="pbtn" aria-pressed={alternate} onClick={() => setAlternate(!alternate)}>표정 바꾸기</button>}
        <div className="wardrobe-stage"><Avatar outfit={model} expr={alternate ? 'shy' : 'neutral'} reduce className="wear-preview" /></div>
      </section>
      <section className="wardrobe-items" aria-label="꾸미기 아이템">
      <div className="slot-tabs" style={{ flexWrap: 'wrap' }}>{(['look', 'mic', 'bg'] as Slot[]).map((k) => <button key={k} className={k === slot ? 'on' : ''} onClick={() => setSlot(k)}>{SLOT_ICON[k]} {SLOT_LABEL[k]}</button>)}</div>
      <div className="cos-list">
        {list.map((c) => {
          const n = g.wardrobe?.[c.id] ?? 0;
          const on = g.equip?.[equipKey(c)] === c.id;
          return (
            <button key={c.id} className={'cos' + (n ? '' : ' off') + (on ? ' on' : '')} disabled={!n} onClick={() => { act((s) => equipCos(s, c.id)); }}
              style={{ ['--rc' as string]: RARITY_COLOR[c.r], backgroundImage: c.art ? `linear-gradient(rgba(20,10,40,.55),rgba(20,10,40,.75)),url(${asset(c.art)})` : undefined }}>
              {c.part && c.char && (c.slot === 'body' || c.slot === 'hair') && n ? <WearFigure outfit={c.char} body={c.slot === 'body' ? c.part : undefined} hair={c.slot === 'hair' ? c.part : undefined} thumbnail={c.slot} /> : c.part ? <svg className="cthumb" viewBox={c.slot === 'hair' ? '100 0 280 245' : c.slot === 'body' ? '15 210 450 385' : c.part.endsWith('_5') ? '260 415 85 125' : '260 272 65 65'} aria-hidden="true" style={{ filter: n ? 'none' : 'brightness(0)' }}><image href={asset(c.part)} width="480" height="600" /></svg> : c.look === 'reaction' && c.char ? <ReactionPortrait char={c.char} sheet={c.sheet} thumb locked={!n} /> : c.slot === 'look' ? <img className="cthumb" src={asset(`avatar_${c.char}_${c.look}_neutral`)} alt="" style={{ filter: n ? 'none' : 'brightness(0)' }} /> : <span className="ci">{n ? c.icon : '❔'}</span>}
              <b>{n ? c.name : '???'}</b><i className="r">{c.r}</i>
              <small>{n ? `${c.char ? CHAR_BY_ID[c.char].name + ' · ' : ''}${c.desc} · ${BONUS_LABEL[c.kind]} +${c.val}%` : '뽑기에서 만나요'}</small>
              {n > 0 && <em>{on ? '장착중' : `x${n}`}</em>}
            </button>
          );
        })}
      </div>
      </section>
      </div>
      <p className="note">전신 신의상 한 벌을 획득하면 두 표정이 함께 열려요. 입고 있는 신의상을 다시 누르면 기본 전신으로 돌아가요.</p>
      {onBack && <button className="pbtn" onClick={onBack}>닫기</button>}
    </div>
  );
}
