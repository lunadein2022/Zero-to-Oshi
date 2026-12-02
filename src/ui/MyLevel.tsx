// 👑 내 레벨 화면: 다음 레벨 조건 · 레벨업(건설 시간) · 💎 즉시 완료 · 내 레벨이 막는 것
import { useEffect, useState } from 'react';
import { fmtLeft, now } from '../game/clock';
import { ML, ovStars, ovBuilding, ovChecks, ovLeft, ovLv, ovMax, ovNext, ovSkip, ovSkipCost, ovTick, ovUpBlock, ovUpStart } from '../game/mylevel';
import { wsLv } from '../game/gear';
import type { GameState } from '../game/types';
import { asset, won } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

const dur = (min: number) => (min >= 1440 ? `${Math.round((min / 1440) * 10) / 10}일` : min >= 60 ? `${Math.round((min / 60) * 10) / 10}시간` : `${min}분`);

export function MyLevelScreen({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [, tick] = useState(0);
  const building = ovBuilding(g);
  useEffect(() => {
    if (!building) return;
    const id = window.setInterval(() => { if (ovLeft(g) <= 0) act((s) => { if (ovTick(s)) cue('ssr'); }); else tick((n) => n + 1); }, 1000);
    return () => clearInterval(id);
  }, [building, g, act]);
  const lv = ovLv(g), n = ovNext(g), why = ovUpBlock(g);
  const G = ML.gift;
  return <div className="mylv">
    <div className="ml-hero">
      <img className="ml-crown" src={asset('cur_crown')} alt="" />
      <div><small>내 레벨</small><b>Lv.{lv}</b><small>/ {ovMax()}</small></div>
      <p className="muted">성장 전체의 중심이에요. 아이템마다 <b>뽑은 뒤 올린 별은 내 레벨까지</b>, 🔧 공방 같은 장소도 <b>내 레벨까지</b> 올릴 수 있어요. (지금 공방 Lv.{wsLv(g)})</p>
    </div>
    {n ? <div className="ml-next" data-skin="panel">
      <h4>Lv.{lv + 1} 로 올리기</h4>
      <ul className="ml-checks">{ovChecks(g).map((c) => <li key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? '✅' : '⬜'} {c.label}{c.now && !c.ok ? <small> (지금 {c.now})</small> : null}</li>)}</ul>
      <p className="muted">⏳ 걸리는 시간 {dur(n.min)} · 레벨업 선물 💎 {G.gemBase + G.gemPerLv * (lv + 1)} · 🎫 {G.tickets} · 🛠️ {G.coupons} (우편)</p>
      {building ? <div className="ml-build">
        <b>🏗️ 레벨업 중 · {fmtLeft(ovLeft(g, now()))}</b>
        <button className="btn primary" onClick={() => { let ok = false; act((s) => { ok = ovSkip(s); }); if (ok) cue('ssr'); else { cue('miss'); toast(`💎 ${ovSkipCost(g)} 필요`); } }}>💎 {ovSkipCost(g)} 바로 완료</button>
      </div> : <button className={'btn big' + (why ? '' : ' primary')} onClick={() => { let ok = false; act((s) => { ok = ovUpStart(s); }); if (ok) { cue('redeem'); toast(n.min ? `레벨업 시작! ${dur(n.min)} 뒤 완료` : `👑 내 레벨 Lv.${lv + 1}!`); } else { cue('miss'); toast(why ?? ''); } }}>
        👑 레벨업 <small>💰 {won(n.money)} · 💖 {n.hearts.toLocaleString()}{ovStars(g) ? ` · ⭐ ${ovStars(g).toLocaleString()}` : ''}</small>
      </button>}
    </div> : <p className="note">최고 레벨이에요! 👑</p>}
    <details className="ml-table"><summary>전체 레벨표 보기</summary>
      <table><thead><tr><th>Lv</th><th>방송인</th><th>레슨</th><th>💰</th><th>💖</th><th>⭐</th><th>⏳</th></tr></thead>
        <tbody>{ML.levels.slice(1).map((x, i) => <tr key={i} className={i + 2 <= lv ? 'done' : i + 2 === lv + 1 ? 'next' : ''}><td>{i + 2}</td><td>{x.need}</td><td>{x.lessons}</td><td>{won(x.money)}</td><td>{x.hearts.toLocaleString()}</td><td>{(Math.round((x.hearts * ML.starsPerHeart) / 100) * 100).toLocaleString()}</td><td>{dur(x.min)}</td></tr>)}</tbody></table>
    </details>
  </div>;
}
