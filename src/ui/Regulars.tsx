// 📺 지난 방송에 와 준 단골: 홈 방송 준비 칸 위에 얼굴로 보여 준다 (이 게임의 '기억되는 시청자')
// 얼굴을 누르면 그 팬의 한마디 · 애청 레벨 · 몇 번째 방문인지
import { useState } from 'react';
import { CARD_DEF, FAN_BY_ID } from '../data/fans';
import type { GameState } from '../game/types';
import { asset } from './common';
import { cue } from './cue';

/** 지난 방송 참석자 중 이름 있는 팬 (애청 경험치 많이 얻은 순) */
export function lastRegulars(g: GameState, n = 6) {
  const log = g.logs[g.logs.length - 1];
  const ids = (log?.fanGrowth ?? []).map((f) => f.id).filter((id) => FAN_BY_ID[id]);
  return ids.slice(0, n);
}
export function Regulars({ g }: { g: GameState }) {
  const [sel, setSel] = useState<string | null>(null);
  const ids = lastRegulars(g);
  if (!ids.length) return null;
  const f = sel ? FAN_BY_ID[sel] : null;
  const rec = sel ? g.fans[sel] : null;
  return <div className="regulars">
    <small className="rg-cap">📺 지난 방송에 와 준 단골</small>
    <div className="rg-faces">{ids.map((id) => <button key={id} type="button" className={'rg-face' + (sel === id ? ' on' : '') + (g.squad.includes(id) ? ' squad' : '')} onClick={() => { cue('pop'); setSel(sel === id ? null : id); }} title={FAN_BY_ID[id].name}>
      <img src={asset('fan_' + id)} alt="" draggable={false} /><span>{FAN_BY_ID[id].name}</span></button>)}</div>
    {f && <div className="rg-say"><b>{f.name}</b> <small>{CARD_DEF[sel!]?.title ?? '단골'} · 💜{g.fanExp?.[sel!]?.lv ?? 1}{rec ? ` · ${rec.visits.length}번째 방문` : ''}</small><p>{f.desc}</p></div>}
  </div>;
}
