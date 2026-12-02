// 🚶 외출: 홈의 [외출] → 거리(건물을 눌러 이동) → 장소(실내 배경 · 캐릭터 방문 · 오른쪽에 할 일)
// 거리 · 실내 그림은 src/data/outing.ts 에서 바꿔 끼운다. 그림이 없으면 임시 그림(건물 블록 · 그러데이션)으로 그린다.
import { useEffect, useMemo, useRef, useState } from 'react';
import { OUT_BY_ID, OUT_PLACES, OUT_ROOM_AR, OUT_STREET_AR, OUT_STREET_ART, OUT_STREET_BOARD, OUT_STREET_TIMES, OUT_STREET_ZOOM, type OutDef, type OutPlace } from '../data/outing';
import { fmtLeft, now } from '../game/clock';
import { PL, placeBuilding, placeLeft, placeLv, placeNext, placeOpen, placeSkip, placeSkipCost, placeUp, placeUpBlock, placesTick, type PlaceId } from '../game/places';
import { agencyOpen, AGENCY } from '../game/agency';
import { PATH, pathOf, pathSwitchBlock, switchPath, type Path } from '../game/path';
import { ovLv } from '../game/mylevel';
import { wsBuilding, wsLv } from '../game/gear';
import type { GameState } from '../game/types';
import { Avatar, asset, won } from './common';
import { cue } from './cue';
import { HospitalPanel, ShopPanel } from './Town';
import { AgencyScreen, GemShop, RankScreen } from './Online';
import { LessonMap } from './LessonMap';
import { StageScreen } from './Stage';
import { WorkshopBar } from './Workshop';
import type { Act } from './Sheets';

type Toast = (m: string) => void;
export type OutView = 'street' | OutPlace;

/** 지금 실제 시각으로 거리 분위기 (낮 · 저녁 · 밤) */
const timeOfDay = () => { const h = new Date().getHours(); return h >= 6 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night'; };
/** 장소가 잠겨 있으면 이유 */
export function outLock(g: GameState, id: OutPlace): string | null {
  if (id === 'hospital' || id === 'shop') return placeOpen(g, id) ? null : `방송인 Lv.${PL.open[id]} 부터`;
  if (id === 'agency') return agencyOpen(g) ? null : `👑 내 레벨 ${AGENCY.unlockLv} 부터`;
  return null;
}
/** 잠겨 있어도 들어가서 구경할 수 있는 곳 (안에서 무엇인지 · 언제 열리는지 보여 준다) */
const PEEK = new Set<OutPlace>(['agency']);
const isPlace = (id: OutPlace): id is PlaceId & OutPlace => id === 'hospital' || id === 'shop';

export function Outing({ g, act, toast, view, onView, onHome, onGear, reduce }: {
  g: GameState; act: Act; toast: Toast; view: OutView; onView: (v: OutView) => void; onHome: () => void; onGear: () => void; reduce: boolean;
}) {
  const tod = useMemo(timeOfDay, [view]);
  // 장소 공사 타이머
  const [, tick] = useState(0);
  const busy = (['hospital', 'shop'] as PlaceId[]).some((p) => placeBuilding(g, p));
  useEffect(() => {
    if (!busy) return;
    const id = window.setInterval(() => { if ((['hospital', 'shop'] as PlaceId[]).some((p) => placeBuilding(g, p) && placeLeft(g, p) <= 0)) act((s) => { if (placesTick(s)) cue('bonus'); }); else tick((n) => n + 1); }, 1000);
    return () => clearInterval(id);
  }, [busy, g, act]);
  const go = (id: OutPlace) => {
    const why = outLock(g, id);
    if (why && !PEEK.has(id)) { cue('miss'); toast(`🔒 ${OUT_BY_ID[id].name}: ${why}`); return; }
    cue('tap'); onView(id);
  };
  if (view === 'street') return <>
    <div className={'out-world tod-' + tod}>
      <StreetStrip>
        {OUT_STREET_ART ? <img className="out-art" src={asset(OUT_STREET_TIMES[tod])} alt="" draggable={false} /> : <TmpStreet />}
        {OUT_STREET_ART && <Billboard g={g} at={OUT_STREET_BOARD} small />}
        {OUT_PLACES.map((p) => { const lock = outLock(g, p.id); return <button key={p.id} type="button" className={'out-spot' + (lock ? ' locked' : '') + (OUT_STREET_ART ? '' : ' tmp')} onClick={() => go(p.id)}
          style={{ left: `${p.hit[0]}%`, top: `${p.hit[1]}%`, width: `${p.hit[2]}%`, height: `${p.hit[3]}%`, ['--bc' as string]: p.tmp.color }}>
          {!OUT_STREET_ART && <TmpBuilding p={p} />}
          <span className="out-tag"><b>{p.name}</b><small>{lock ? `🔒 ${lock}` : spotState(g, p.id)}</small></span>
        </button>; })}
      </StreetStrip>
      {!OUT_STREET_ART && <div className="out-tint" />}
    </div>
    <div className="outing at-street">
      <button type="button" className="btn out-home" onClick={() => { cue('tap'); onHome(); }}>🏠 집으로</button>
    </div>
  </>;
  const p = OUT_BY_ID[view];
  return <PlaceScene key={view} g={g} act={act} toast={toast} p={p} reduce={reduce} onBack={() => { cue('tap'); onView('street'); }} onGear={onGear} />;
}

function spotState(g: GameState, id: OutPlace) {
  if (id === 'workshop') return wsBuilding(g) ? '🏗️ 공사 중' : `Lv.${wsLv(g)}`;
  if (isPlace(id)) return placeBuilding(g, id) ? '🏗️ 공사 중' : `Lv.${placeLv(g, id)}`;
  return OUT_BY_ID[id].sub;
}

function PlaceScene({ g, act, toast, p, reduce, onBack, onGear }: { g: GameState; act: Act; toast: Toast; p: OutDef; reduce: boolean; onBack: () => void; onGear: () => void }) {
  const [hello] = useState(() => p.hello[Math.floor(Math.random() * p.hello.length)]);
  return <>
    <div className={'out-world at-place p-' + p.id} style={p.art ? undefined : { background: `radial-gradient(120% 90% at 30% 85%, ${p.tmpBg[0]}, ${p.tmpBg[1]})` }}>
      {p.art ? <CoverBox ar={OUT_ROOM_AR}><img className="out-art" src={asset(p.art)} alt="" draggable={false} />{p.board && <Billboard g={g} at={p.board} />}</CoverBox> : <TmpRoom id={p.id} />}
      <div className={'out-char' + (reduce ? '' : ' walk') + (p.charSide ? ' side-' + p.charSide : '') + (p.npc ? ' with-npc' : '')}><Avatar frame="thigh" outfit={g.outfit} expr="happy" reduce={reduce} model2={g.flags.includes('model2')} /></div>
      {p.npc && <img className={'out-npc' + (reduce ? '' : ' in')} src={asset(p.npc.art)} alt={p.npc.name} draggable={false} />}
      <div className="out-say"><b>{speaker(hello, p)}</b><span>{line(hello)}</span></div>
    </div>
    <div className="outing at-place">
      <button type="button" className="btn small out-back" onClick={onBack}>← 거리로</button>
      <div className="out-panel">
        <PlaceBody g={g} act={act} toast={toast} id={p.id} onGear={onGear} />
      </div>
    </div>
  </>;
}

/** 거리 띠: 화면 높이에 맞춰 그리고(조금 확대) 손가락(마우스)으로 끌어서 옆으로 본다. 놓으면 조금 미끄러진다. 마지막 위치를 기억한다 */
let streetScroll = 0;
let streetHinted = false;
function StreetStrip({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; left: number; moved: boolean; vx: number; t: number; lx: number } | null>(null);
  const spin = useRef(0);
  const swallow = useRef(false);
  const [hint, setHint] = useState(!streetHinted);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = streetScroll;
    if (!streetHinted) { streetHinted = true; const t = window.setTimeout(() => setHint(false), 3200); return () => { clearTimeout(t); cancelAnimationFrame(spin.current); }; }
    return () => cancelAnimationFrame(spin.current);
  }, []);
  const down = (e: React.PointerEvent) => {
    cancelAnimationFrame(spin.current);
    const el = ref.current;
    if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { id: e.pointerId, x: e.clientX, left: el.scrollLeft, moved: false, vx: 0, t: performance.now(), lx: e.clientX };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current, el = ref.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; setHint(false); try { el.setPointerCapture(e.pointerId); } catch { /* 이미 놓음 */ } }
    if (!d.moved) return;
    el.scrollLeft = d.left - dx;
    const now = performance.now(), dt = Math.max(1, now - d.t);
    d.vx = 0.8 * ((e.clientX - d.lx) / dt) + 0.2 * d.vx; d.t = now; d.lx = e.clientX;
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current, el = ref.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!el) return;
    streetScroll = el.scrollLeft;
    if (!d.moved) return;
    swallow.current = true; // 끌기 끝에 붙는 클릭은 건물을 누른 게 아니다
    window.setTimeout(() => { swallow.current = false; }, 0);
    let v = -d.vx * 16; // 픽셀/프레임
    const glide = () => { if (Math.abs(v) < 0.4) { streetScroll = el.scrollLeft; return; } el.scrollLeft += v; v *= 0.93; spin.current = requestAnimationFrame(glide); };
    if (performance.now() - d.t < 80) spin.current = requestAnimationFrame(glide);
  };
  return <>
    <div ref={ref} className="out-scroll" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClickCapture={(e) => { if (swallow.current) { e.stopPropagation(); e.preventDefault(); } }}
      onScroll={() => { if (!drag.current) streetScroll = ref.current?.scrollLeft ?? 0; }}>
      <div className="out-strip" style={{ height: `${OUT_STREET_ZOOM * 100}%`, top: `${-(OUT_STREET_ZOOM - 1) * 50}%`, aspectRatio: String(OUT_STREET_AR) }}>{children}</div>
    </div>
    {hint && <div className="out-hint" aria-hidden>👆 밀어서 거리 둘러보기</div>}
  </>;
}

/** 그림 비율(ar)을 유지한 채 부모를 꽉 채우는 상자 (background-size: cover 와 같은 자르기). 안의 % 좌표가 그림과 맞는다 */
function CoverBox({ ar, children }: { ar: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const fit = () => { const W = el.clientWidth, H = el.clientHeight; setBox(W / H > ar ? { w: W, h: W / ar } : { w: H * ar, h: H }); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ar]);
  return <div ref={ref} className="out-cover" style={box ? { width: box.w, height: box.h } : undefined}>{children}</div>;
}

/** 대사 '사장님: 오늘은…' → 말한 사람 · 대사. 설명 문장이면 장소 이름 */
const speaker = (h: string, p: OutDef) => (/^[^:]{1,8}: /.test(h) ? h.split(': ')[0] : p.name);
const line = (h: string) => (/^[^:]{1,8}: /.test(h) ? h.slice(h.indexOf(': ') + 2) : h);

function PlaceBody({ g, act, toast, id, onGear }: { g: GameState; act: Act; toast: Toast; id: OutPlace; onGear: () => void }) {
  switch (id) {
    case 'workshop': return <div className="out-body"><WorkshopBar g={g} act={act} toast={toast} />
      <p className="muted">장비를 고르고 돌깎기 · 성장 · 계승 · 합성을 해요. 공방 레벨이 오르면 할 수 있는 게 늘어요.</p>
      <button className="btn big primary" onClick={onGear}>🔧 작업대 열기 (장비)</button></div>;
    case 'hospital': return <div className="out-body"><PlaceBar g={g} act={act} toast={toast} id="hospital" /><HospitalPanel g={g} act={act} toast={toast} /></div>;
    case 'shop': return <div className="out-body"><PlaceBar g={g} act={act} toast={toast} id="shop" /><ShopPanel g={g} act={act} toast={toast} /><h4 className="out-h">💎 보석 코너</h4><GemShop g={g} act={act} toast={toast} /></div>;
    case 'agency': return <div className="out-body"><PathPanel g={g} act={act} toast={toast} /><AgencyScreen g={g} act={act} toast={toast} /></div>;
    case 'academy': return <div className="out-body"><LessonMap g={g} act={act} toast={toast} /></div>;
    case 'hall': return <div className="out-body"><StageScreen g={g} act={act} toast={toast} /></div>;
    case 'plaza': return <div className="out-body"><RankScreen g={g} /></div>;
  }
}

/** 🛤️ 개인세 · 기획사 계약 (실장님 사무실) */
function PathPanel({ g, act, toast }: { g: GameState; act: Act; toast: Toast }) {
  const cur = pathOf(g), why = pathSwitchBlock(g);
  const A = PATH.agency, I = PATH.indie;
  const pct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
  const go = (to: Path) => { let ok = false; act((s) => { ok = switchPath(s, to); }); if (ok) { cue(to === 'agency' ? 'ssr' : 'redeem'); toast(to === 'agency' ? '🤝 기획사와 계약했어요!' : '🌱 개인세로 독립했어요!'); } else { cue('miss'); toast(why ?? ''); } };
  return <div className="pl-panel path-panel">
    <h4>🛤️ 활동 방식 <small>{cur === 'agency' ? '🤝 기획사 소속' : cur === 'indie' ? '🌱 개인세' : g.chapter < PATH.offerChapter ? `${PATH.offerChapter}장에 실장님이 제안해요` : '아직 정하지 않았어요'}</small></h4>
    <div className="path-cmp">
      <div className={'path-opt' + (cur === 'indie' ? ' on' : '')}><b>🌱 개인세</b><small>후원 수익 {pct(I.tip - 1)} · 생활은 내 힘으로</small>
        {cur !== 'indie' && g.chapter >= PATH.offerChapter && <button className="btn small" onClick={() => go('indie')}>{cur ? '독립하기' : '개인세로'}</button>}</div>
      <div className={'path-opt' + (cur === 'agency' ? ' on' : '')}><b>🤝 기획사</b><small>고정 지출 {pct(A.fixed - 1)} · 새 팔로워 {pct(A.follow)} · 후원 수익 {pct(A.tip - 1)}{g.flags.includes('path_bonus') ? '' : ` · 계약금 💎${A.bonus.gems}`}</small>
        {cur !== 'agency' && g.chapter >= PATH.offerChapter && <button className="btn small primary" onClick={() => go('agency')}>계약하기</button>}</div>
    </div>
    {cur && why && <small className="muted">{why}</small>}
  </div>;
}

/** 장소 레벨 · 공사 (병원 · 상점) */
function PlaceBar({ g, act, toast, id }: { g: GameState; act: Act; toast: Toast; id: PlaceId }) {
  const lv = placeLv(g, id), n = placeNext(g, id), why = placeUpBlock(g, id);
  const dur = (min: number) => (min >= 60 ? `${Math.round((min / 60) * 10) / 10}시간` : `${min}분`);
  return <div className="ws-bar">
    <b>{OUT_BY_ID[id as OutPlace].name} <em>Lv.{lv}</em><small> (👑 내 레벨 {ovLv(g)}까지)</small></b>
    {placeBuilding(g, id) ? <>
      <span className="ws-timer">🏗️ Lv.{lv + 1} 공사 중 · {fmtLeft(placeLeft(g, id, now()))}</span>
      <button className="btn small" onClick={() => { let ok = false; act((s) => { ok = placeSkip(s, id); }); if (ok) cue('ssr'); else { cue('miss'); toast(`💎 ${placeSkipCost(g, id)} 필요`); } }}>💎 {placeSkipCost(g, id)} 바로 완료</button>
    </> : n && <button className={'btn small' + (why ? '' : ' primary')} onClick={() => { let ok = false; act((s) => { ok = placeUp(s, id); }); if (ok) cue('redeem'); else { cue('miss'); toast(why ?? ''); } }}>Lv.{lv + 1} 올리기<small>💰 {won(n.money)} · ⏳ {dur(n.min)}</small></button>}
  </div>;
}

/** 그림 속 전광판에 흐르는 글자 (LED 느낌) */
function Billboard({ g, at, small }: { g: GameState; at: [number, number, number, number]; small?: boolean }) {
  const msg = small ? `🔴 LIVE · ${g.name} · 팔로워 ${g.followers.toLocaleString()}명 · ZERO TO OSHI` : `이번 주도 방송 중인 ${g.name} · 팔로워 ${g.followers.toLocaleString()}명 · 언젠가 1위를! · ZERO TO OSHI`;
  return <div className={'out-board' + (small ? ' small' : ' big')} style={{ left: `${at[0]}%`, top: `${at[1]}%`, width: `${at[2]}%`, height: `${at[3]}%` }} aria-hidden>
    {!small && <div className="ob-title">🏆 ZERO TO OSHI 랭킹</div>}
    <div className="ob-run"><span>{msg}</span><span>{msg}</span></div>
  </div>;
}

// ===== 임시 그림 (진짜 그림이 오기 전까지) =====
function TmpStreet() {
  return <div className="tmp-street" aria-hidden><i className="sky" /><i className="far" /><i className="walk" /><i className="road" />
    {[8, 24, 40, 56, 72, 88].map((x) => <i key={x} className="lamp" style={{ left: `${x}%` }} />)}</div>;
}
function TmpBuilding({ p }: { p: OutDef }) {
  return <span className="tmp-bld" aria-hidden>
    <span className="roof" />
    {Array.from({ length: p.tmp.floors }, (_, i) => <span key={i} className="floor"><i /><i /><i /></span>)}
    <span className="door"><img src={asset(p.icon)} alt="" /></span>
  </span>;
}
function TmpRoom({ id }: { id: OutPlace }) {
  return <div className={'tmp-room r-' + id} aria-hidden><i className="wall" /><i className="win" /><i className="floor" /></div>;
}
