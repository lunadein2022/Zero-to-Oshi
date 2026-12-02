// 🏙️ 동네: 🏠 내 방 · 🔧 장비 공방 · 🏥 병원 · 🛒 상점. 장소마다 레벨 · 공사(💎 즉시 완료) · 할 수 있는 것
import { useEffect, useState } from 'react';
import { fmtLeft, now } from '../game/clock';
import { PL, PLACES, clean, crisisName, iv, ivAmount, ivBlock, ivCost, ivLeft, medDiscount, placeBuilding, placeLeft, placeLv, placeNext, placeOpen, placeSkip, placeSkipCost, placeUp, placeUpBlock, placesTick, roomMood, shopBlock, shopBuy, shopItems, shopLeft, shopLocked, shopPriceOf, treat, treatBlock, treatCost, treatCut, treatable, trashCount, type PlaceId } from '../game/places';
import { wsBuilding, wsLv } from '../game/gear';
import { ovLv } from '../game/mylevel';
import type { GameState } from '../game/types';
import { asset, won } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

type Toast = (m: string) => void;
const dur = (min: number) => (min >= 60 ? `${Math.round((min / 60) * 10) / 10}시간` : `${min}분`);
const PLACE_ART: Record<PlaceId | 'workshop', string> = { room: 'place_room', workshop: 'place_workshop', hospital: 'place_hospital', shop: 'place_shop' };
const PlaceArt = ({ id }: { id: PlaceId | 'workshop' }) => <img className="pl-art" src={asset(PLACE_ART[id])} alt="" />;
const MOOD: Record<string, string> = { shiny: '✨ 반짝반짝', ok: '🙂 보통', messy: '😣 지저분', filthy: '🤢 엉망' };

export function TownScreen({ g, act, toast, onWorkshop }: { g: GameState; act: Act; toast: Toast; onWorkshop: () => void }) {
  const [, tick] = useState(0);
  const [open, setOpen] = useState<PlaceId | null>(null);
  const busy = PLACES.some((p) => placeBuilding(g, p.id));
  useEffect(() => {
    if (!busy) return;
    const id = window.setInterval(() => { if (PLACES.some((p) => placeBuilding(g, p.id) && placeLeft(g, p.id) <= 0)) act((s) => { if (placesTick(s)) cue('bonus'); }); else tick((n) => n + 1); }, 1000);
    return () => clearInterval(id);
  }, [busy, g, act]);
  return <div className="town">
    <p className="muted">장소는 💰 와 시간을 들여 키워요. 레벨은 👑 내 레벨(Lv.{ovLv(g)})까지.</p>
    <div className="town-grid">
      {PLACES.map((p) => <PlaceCard key={p.id} g={g} id={p.id} act={act} toast={toast} on={open === p.id} onOpen={() => setOpen(open === p.id ? null : p.id)} />)}
      <button type="button" className="place" onClick={onWorkshop}><PlaceArt id="workshop" /><b>장비 공방 <em>Lv.{wsLv(g)}</em></b><small>{wsBuilding(g) ? '🏗️ 공사 중' : '장비 키우기 · 돌깎기 · 계승 · 합성'}</small><small className="pl-go">장비 탭으로 →</small></button>
    </div>
    {open === 'room' && <RoomPanel g={g} />}
    {open === 'hospital' && <HospitalPanel g={g} act={act} toast={toast} />}
    {open === 'shop' && <ShopPanel g={g} act={act} toast={toast} />}
  </div>;
}

function PlaceCard({ g, id, act, toast, on, onOpen }: { g: GameState; id: PlaceId; act: Act; toast: Toast; on: boolean; onOpen: () => void }) {
  const p = PLACES.find((x) => x.id === id)!;
  const lv = placeLv(g, id), n = placeNext(g, id), why = placeUpBlock(g, id);
  if (!placeOpen(g, id)) return <div className="place locked"><PlaceArt id={id} /><b>{p.name}</b><small>🔒 방송인 Lv.{PL.open[id]} 부터</small></div>;
  return <div className={'place' + (on ? ' on' : '')}>
    <button type="button" className="pl-main" onClick={onOpen}><PlaceArt id={id} /><b>{p.name} <em>Lv.{lv}</em></b><small>{p.desc}</small>
      {id === 'room' && <small className="pl-stat">{MOOD[roomMood(g)]} · 청결 {clean(g)}</small>}</button>
    {placeBuilding(g, id) ? <div className="pl-build"><small>🏗️ Lv.{lv + 1} 공사 중 · {fmtLeft(placeLeft(g, id, now()))}</small>
      <button className="btn small" onClick={() => { let ok = false; act((s) => { ok = placeSkip(s, id); }); if (ok) cue('ssr'); else { cue('miss'); toast(`💎 ${placeSkipCost(g, id)} 필요`); } }}>💎{placeSkipCost(g, id)} 완료</button></div>
      : n && <button className={'btn small' + (why ? '' : ' primary')} onClick={() => { let ok = false; act((s) => { ok = placeUp(s, id); }); if (ok) cue('redeem'); else { cue('miss'); toast(why ?? ''); } }}>Lv.{lv + 1} 올리기<small>💰 {won(n.money)} · ⏳ {dur(n.min)}</small></button>}
  </div>;
}

function RoomPanel({ g }: { g: GameState }) {
  const R = PL.room, lv = Math.max(1, placeLv(g, 'room'));
  return <div className="pl-panel">
    <h4>🏠 내 방 · 청결 {clean(g)} ({MOOD[roomMood(g)]})</h4>
    <div className="pl-bar"><i style={{ width: `${clean(g)}%` }} /></div>
    <p>홈 화면 바닥의 쓰레기를 톡톡 눌러 치워요 (하나에 청결 +{R.perTrash}). 다 치우면 하루 한 번 💖 {R.cleanHearts * lv} · 멘탈 +3.{trashCount(g) ? ` 지금 쓰레기 ${trashCount(g)}개!` : ''}</p>
    <ul className="pl-list">
      <li>✨ 청결 70 이상: 하루마다 멘탈 +{R.goodMental}</li>
      <li>😣 40 미만: 하루마다 멘탈 −{R.badMental} · 방치 하트 −{Math.round(R.badIdle * 100)}% · 캐릭터 시무룩</li>
      <li>🤢 20 미만: 방송 품질 −{Math.round(R.messQuality * 100)}% · 캐릭터 꾀죄죄</li>
      <li>하루마다 청결 −{Math.round(R.dayDecay * (1 - R.decayCutPerLv * (lv - 1)))}, 방송마다 −{R.streamDecay} · 레벨마다 덜 더러워지고 방치 하트 상한 +{R.idleCapPerLv}시간</li>
    </ul>
  </div>;
}

export function HospitalPanel({ g, act, toast }: { g: GameState; act: Act; toast: Toast }) {
  return <div className="pl-panel">
    <h4>🏥 병원 · Lv.{placeLv(g, 'hospital')}</h4>
    <div className="pl-row"><div><b>위기 치료</b><small>번아웃 · 쓰러짐 남은 대기 −{Math.round(treatCut(g) * 100)}% · 💰 {won(treatCost(g))}{treatable(g) ? ` · 지금: ${crisisName(g)}` : ''}</small></div>
      <button className={'btn small' + (treatable(g) ? ' primary' : '')} onClick={() => { const why = treatBlock(g); if (why) { cue('miss'); toast(why); return; } act((s) => { treat(s); }); cue('bonus'); toast('🏥 치료 받았어요! 회복이 빨라져요'); }}>치료</button></div>
    <div className="pl-row"><div><b>💉 수액</b><small>⚡ +{ivAmount(g)} · 💰 {won(ivCost(g))} · {PL.hospital.ivHours}시간마다{ivLeft(g) ? ` · ${fmtLeft(ivLeft(g))} 뒤` : ''}</small></div>
      <button className="btn small" onClick={() => { const why = ivBlock(g); if (why) { cue('miss'); toast(why); return; } act((s) => { iv(s); }); cue('bonus'); toast(`💉 ⚡ +${ivAmount(g)}`); }}>맞기</button></div>
    <p className="muted">감기 · 디스크 진료비 −{Math.round(medDiscount(g) * 100)}% (레벨마다 −4%, 최대 −40%)</p>
  </div>;
}

export function ShopPanel({ g, act, toast }: { g: GameState; act: Act; toast: Toast }) {
  return <div className="pl-panel">
    <h4>🛒 상점 · Lv.{placeLv(g, 'shop')} <small>하루 한도는 실제 날짜로 바뀌어요</small></h4>
    <div className="shop-grid">{shopItems(g).map((it) => { const p = shopPriceOf(g, it), left = shopLeft(g, it); return <button key={it.id} type="button" className="shop-item" disabled={left <= 0} onClick={() => {
      const why = shopBlock(g, it.id); if (why) { cue('miss'); toast(why); return; }
      let got: string | null = null; act((s) => { got = shopBuy(s, it.id); }); if (got) { cue('redeem'); toast(`🛒 ${got}`); }
    }}><b>{it.name}</b><small>{p.gems ? `💎 ${p.gems}` : `💰 ${won(p.money)}`} · 오늘 {left}번</small></button>; })}</div>
    {shopLocked(g).length > 0 && <p className="muted">🔒 {shopLocked(g).map((x) => `${x.name} (상점 Lv.${x.lv})`).join(' · ')}</p>}
  </div>;
}
