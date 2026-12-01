// 🔧 장비 공방: 공방 레벨(건설 시간 · 💎 즉시 완료)과 장비 하나를 손보는 탭 (돌깎기 · 성장 · 계승 · 합성 · 재조율)
// 규칙: src/game/gear.ts · 성장: src/game/growth.ts
import { useEffect, useState } from 'react';
import { GROWTH } from '../data/growth';
import { AFFS, AFF_BY_ID, CONTENTS, TIER_COLOR, type AffId } from '../data/gearItems';
import { fmtLeft, now } from '../game/clock';
import {
  WS, affMul, canBeFodder, feedExpOf, feedPiece, gradeOf, inheritBlock, inheritCost, inheritPiece, inheritRatio, inheritStars, isEquipped, isLife, pieceAff, pieceById,
  pieceGrowth, pieceName, pieceScore, pieceStar, pieceTier, retuneBlock, retuneCost, retunePiece, segNeed, synthBlock, synthCost, synthPieces, wsBuilding, wsLeft, wsLv, wsMax,
  wsNext, wsOpen, wsSkip, wsSkipCost, wsTick, wsUpBlock, wsUpStart,
} from '../game/gear';
import { capBlock, canGrade, canStar, gradeCost, gradeNext, nextAction, starCost } from '../game/growth';
import type { GameState, GearPiece } from '../game/types';
import { won } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

type Toast = (m: string) => void;
export type Mode = 'tap' | 'grow' | 'inherit' | 'synth' | 'retune';
const MODES: { id: Mode; name: string; open: keyof typeof WS.open | null }[] = [
  { id: 'tap', name: '돌깎기', open: 'tap' }, { id: 'grow', name: '성장', open: null }, { id: 'inherit', name: '계승', open: 'inherit' },
  { id: 'synth', name: '합성', open: 'synth' }, { id: 'retune', name: '재조율', open: 'retune' },
];
/** 공방 레벨별로 새로 생기는 것 (설명용) */
function wsPerk(lv: number) {
  const out: string[] = [];
  for (const [k, v] of Object.entries(WS.open)) if (v === lv) out.push({ tap: '돌깎기', inherit: '계승', synth: '합성', retune: '성향 재조율', synthPick: '합성 성향 고르기' }[k] ?? k);
  const r = WS.inherit[lv - 1], r0 = WS.inherit[lv - 2] ?? 0;
  if (r && r !== r0 && lv > WS.open.inherit) out.push(`계승 ${Math.round(r * 100)}%`);
  for (const [l, v] of WS.tapDiscount) if (l === lv) out.push(`돌깎기 💰 -${Math.round(v * 100)}%`);
  for (const [l, v] of WS.feedBonus) if (l === lv) out.push(`재료 경험치 +${Math.round(v * 100)}%`);
  return out.join(' · ');
}
export const tierChip = (p: GearPiece) => <em className="tier-chip" style={{ ['--tc' as string]: TIER_COLOR[pieceTier(p) - 1] }}>T{pieceTier(p)}</em>;
export const affText = (p: GearPiece) => (isLife(p) ? '생활' : AFF_BY_ID[pieceAff(p)].name);

/** 공방 레벨 · 공사 중 타이머 · 즉시 완료 */
export function WorkshopBar({ g, act, toast }: { g: GameState; act: Act; toast: Toast }) {
  const [, tick] = useState(0);
  const building = wsBuilding(g);
  useEffect(() => {
    if (!building) return;
    const id = window.setInterval(() => { if (wsLeft(g) <= 0) act((s) => { if (wsTick(s)) cue('bonus'); }); else tick((n) => n + 1); }, 1000);
    return () => clearInterval(id);
  }, [building, g, act]);
  const lv = wsLv(g), next = wsNext(g), why = wsUpBlock(g);
  return <div className="ws-bar">
    <b>🔧 장비 공방 <em>Lv.{lv}</em>{lv >= wsMax() && <small> 최고</small>}</b>
    {building ? <>
      <span className="ws-timer">🏗️ Lv.{lv + 1} 공사 중 · {fmtLeft(wsLeft(g, now()))}</span>
      <button className="btn small" onClick={() => { let ok = false; act((s) => { ok = wsSkip(s); }); if (ok) cue('ssr'); else { cue('miss'); toast(`💎 ${wsSkipCost(g)} 필요`); } }}>💎 {wsSkipCost(g)} 바로 완료</button>
    </> : next && <>
      <small className="ws-perk">다음 Lv.{lv + 1}: {wsPerk(lv + 1) || '공방이 더 커져요'}</small>
      <button className={'btn small' + (why ? '' : ' primary')} onClick={() => { let ok = false; act((s) => { ok = wsUpStart(s); }); if (ok) cue('redeem'); else { cue('miss'); toast(why ?? ''); } }}>
        Lv.{lv + 1} 올리기<small>💰 {won(next.money)} · ⏳ {next.min >= 60 ? `${Math.round(next.min / 6) / 10}시간` : `${next.min}분`}</small>
      </button>
    </>}
  </div>;
}

export function ModeTabs({ g, mode, onMode }: { g: GameState; mode: Mode; onMode: (m: Mode) => void }) {
  return <nav className="ws-tabs">{MODES.map((m) => {
    const lock = m.open && !wsOpen(g, m.open);
    return <button key={m.id} type="button" className={(mode === m.id ? 'on' : '') + (lock ? ' locked' : '')} onClick={() => { cue('tap'); onMode(m.id); }}>
      {lock ? `🔒 ${m.name} Lv.${WS.open[m.open!]}` : m.name}
    </button>;
  })}</nav>;
}

/** 별 5개 + 지금 별의 칸 5개 */
export function StarSegs({ star, lv }: { star: number; lv: number }) {
  return <span className="ws-stars">
    {Array.from({ length: GROWTH.maxStar }, (_, i) => <i key={i} className={i < star ? 'on' : ''}>★</i>)}
    {star < GROWTH.maxStar && <span className="ws-segs">{Array.from({ length: GROWTH.segs }, (_, i) => <b key={i} className={i < lv ? 'on' : ''} />)}</span>}
  </span>;
}

/** 장비 정보 한 줄: 세대 · 등급 · 성향 · 별 */
export function PieceHead({ g, p }: { g: GameState; p: GearPiece }) {
  const gr = pieceGrowth(g, p);
  return <div className="ws-piece">
    {tierChip(p)}<b style={{ color: gradeOf(p.grade).color }}>{gradeOf(p.grade).name}</b> <span>{pieceName(p)}</span>
    <small className="ws-aff">{affText(p)}{!isLife(p) && <> · {CONTENTS.map((c) => <i key={c.id} className={affMul(p, c.id) > 1 ? 'fit' : ''} title={c.name}>{c.icon}</i>)}</>}</small>
    <StarSegs star={gr.star} lv={gr.lv} />
  </div>;
}

/** 성장: 재료를 골라 먹이기 → 별 완성 · 승급 */
export function GrowPanel({ g, p, act, toast }: { g: GameState; p: GearPiece; act: Act; toast: Toast }) {
  const gr = pieceGrowth(g, p), next = nextAction(gr), need = segNeed(g, p);
  const [pick, setPick] = useState<string[]>([]);
  const fodder = (g.gearBag ?? []).filter((x) => canBeFodder(g, p.id, x.id)).sort((a, b) => pieceScore(g, a) - pieceScore(g, b));
  const exp = pick.reduce((a, id) => a + (pieceById(g, id) ? feedExpOf(g, pieceById(g, id)!) : 0), 0);
  const auto = () => setPick(fodder.filter((x) => x.grade <= 1).slice(0, 10).map((x) => x.id));
  return <div className="ws-panel">
    <PieceHead g={g} p={p} />
    {next === 'lv' && <>
      <div className="ws-exp"><i style={{ width: `${Math.min(100, ((gr.xp ?? 0) / need.exp) * 100)}%` }} /><small>경험치 {gr.xp ?? 0} / {need.exp} · 한 칸에 💰 {won(need.money)}</small></div>
      <div className="ws-fodder">
        {fodder.length ? fodder.slice(0, 24).map((x) => <button key={x.id} type="button" className={'up-chip' + (pick.includes(x.id) ? ' on' : '')} style={{ ['--gc' as string]: gradeOf(x.grade).color }}
          onClick={() => setPick((l) => (l.includes(x.id) ? l.filter((y) => y !== x.id) : [...l, x.id]))}>{tierChip(x)}<em>{gradeOf(x.grade).id}</em>{pieceName(x).slice(0, 8)} <small>+{feedExpOf(g, x)}</small></button>)
          : <small className="up-hint">재료로 쓸 장비가 없어요 (장착 중인 장비는 못 써요)</small>}
      </div>
      <div className="up-foot">
        <button className="btn small" onClick={auto} disabled={!fodder.length}>낮은 장비 자동 선택</button>
        <button className={'btn small' + (pick.length ? ' primary' : '')} disabled={!pick.length} onClick={() => {
          let r: { exp: number; segs: number } | null = null;
          act((s) => { r = feedPiece(s, p.id, pick); });
          const res = r as { exp: number; segs: number } | null;
          setPick([]);
          if (res) { cue(res.segs ? 'bonus' : 'collect'); toast(`🔧 경험치 +${res.exp}${res.segs ? ` · 별 ${res.segs}칸 채움!` : ''}`); }
        }}>재료 {pick.length}개 넣기 (+{Math.round(exp * 10) / 10})</button>
      </div>
    </>}
    {next === 'star' && <div className="up-foot"><span>칸이 다 찼어요! 💠 한계돌파석으로 ★{gr.star + 1} 완성</span>
      <button className={'btn small' + (canStar(g, gr) ? ' primary' : '')} onClick={() => { let ok = false; act((s) => { ok = pieceStar(s, p.id, 'star'); }); if (ok) { cue('ssr'); toast(`★${gr.star + 1} 완성! 🛠️ 쿠폰이 우편으로 와요`); } else { cue('miss'); toast(capBlock(g, gr) ?? `💠 ${starCost(gr)}개 필요 (합방 · 콘서트 · 팬미팅)`); } }}>★ 완성<small>💠 {g.shards ?? 0}/{starCost(gr)}</small></button></div>}
    {next === 'grade' && <div className="up-foot"><span>5성 달성! 💠로 {gradeOf(p.grade + 1).name} 승급 (줄 칸 +)</span>
      <button className={'btn small' + (canGrade(g, gr) ? ' primary' : '')} onClick={() => { let ok = false; act((s) => { ok = pieceStar(s, p.id, 'grade'); }); if (ok) { cue('slam'); toast(`${gradeOf(p.grade + 1).name} 승급!`); } else { cue('miss'); toast(capBlock(g, gr) ?? `💠 ${gradeCost(gr)}개 필요`); } }}>{gr.grade} → {gradeNext(gr)}<small>💠 {g.shards ?? 0}/{gradeCost(gr)}</small></button></div>}
    {next === 'max' && <p className="up-hint">최고 단계 (영웅 5성)예요</p>}
  </div>;
}

/** 계승: 이 장비(옛 장비)를 같은 칸 더 높은 세대 장비로 */
export function InheritPanel({ g, p, act, toast }: { g: GameState; p: GearPiece; act: Act; toast: Toast }) {
  const targets = (g.gearBag ?? []).filter((x) => x.slot === p.slot && pieceTier(x) > pieceTier(p));
  const [to, setTo] = useState<string | null>(targets[0]?.id ?? null);
  const [line, setLine] = useState<0 | 1 | undefined>(undefined);
  const t = to ? pieceById(g, to) : undefined;
  const why = t ? inheritBlock(g, p.id, t.id) : '받을 장비를 골라 주세요';
  return <div className="ws-panel">
    <PieceHead g={g} p={p} />
    <p className="up-hint">이 장비에서 키운 별의 <b>{Math.round(inheritRatio(g) * 100)}%</b>(지금 {inheritStars(g, p)}개)를 같은 칸의 더 높은 세대 장비로 넘겨요. 돌깎기 좋은 줄 하나도 옮길 수 있어요. 이 장비는 사라져요.</p>
    <div className="ws-fodder">{targets.length ? targets.map((x) => <button key={x.id} type="button" className={'up-chip' + (to === x.id ? ' on' : '')} style={{ ['--gc' as string]: gradeOf(x.grade).color }} onClick={() => setTo(x.id)}>{tierChip(x)}<em>{gradeOf(x.grade).id}</em>{pieceName(x)}</button>)
      : <small className="up-hint">더 높은 세대의 같은 칸 장비가 없어요. 레벨이 오르면 새 세대 장비가 나와요</small>}</div>
    {t && <div className="ws-lines">옮길 줄: {([undefined, 0, 1] as const).map((l) => <button key={String(l)} type="button" className={'up-chip' + (line === l ? ' on' : '')} onClick={() => setLine(l)}>{l === undefined ? '안 옮김' : `좋은 줄 ${l + 1}`}</button>)}</div>}
    {t && <div className="up-foot"><span>💰 {won(inheritCost(t).money)} · 🛠️ {inheritCost(t).coupons}</span>
      <button className={'btn small' + (why ? '' : ' primary')} onClick={() => { let r: { stars: number } | null = null; act((s) => { r = inheritPiece(s, p.id, t.id, line); }); const res = r as { stars: number } | null; if (res) { cue('ssr'); toast(`계승 완료! 별 ${res.stars}개를 넘겼어요`); } else { cue('miss'); toast(why ?? ''); } }}>계승</button></div>}
  </div>;
}

/** 합성: 같은 세대 · 같은 등급 3개 → 한 등급 위 */
export function SynthPanel({ g, p, act, toast }: { g: GameState; p: GearPiece; act: Act; toast: Toast }) {
  const mates = (g.gearBag ?? []).filter((x) => x.id !== p.id && x.grade === p.grade && pieceTier(x) === pieceTier(p) && !isEquipped(g, x.id));
  const [pick, setPick] = useState<string[]>([]);
  const ids = [p.id, ...pick].slice(0, 3);
  const why = synthBlock(g, ids);
  return <div className="ws-panel">
    <PieceHead g={g} p={p} />
    <p className="up-hint">같은 세대 · 같은 등급 장비 3개를 합쳐 <b>{gradeOf(p.grade + 1)?.name ?? '-'}</b> 장비 1개를 만들어요. 칸이 다르면 그중 하나, 성향은 무작위{wsOpen(g, 'synthPick') ? ' (Lv10: 이 장비의 성향을 물려받아요)' : ''}. 키운 성장은 사라져요.</p>
    <div className="ws-fodder">{mates.length ? mates.slice(0, 24).map((x) => <button key={x.id} type="button" className={'up-chip' + (pick.includes(x.id) ? ' on' : '')} style={{ ['--gc' as string]: gradeOf(x.grade).color }}
      onClick={() => setPick((l) => (l.includes(x.id) ? l.filter((y) => y !== x.id) : l.length < 2 ? [...l, x.id] : l))}>{tierChip(x)}<em>{gradeOf(x.grade).id}</em>{pieceName(x)}</button>) : <small className="up-hint">같은 세대 · 같은 등급 장비가 더 필요해요</small>}</div>
    <div className="up-foot"><span>재료 {ids.length}/3 · 💰 {won(synthCost(p))}</span>
      <button className={'btn small' + (why ? '' : ' primary')} onClick={() => { let np: GearPiece | null = null; act((s) => { np = synthPieces(s, ids, p.id); }); const r = np as GearPiece | null; setPick([]); if (r) { cue('ssr'); toast(`합성 성공! ${gradeOf(r.grade).name} ${pieceName(r)} (${affText(r)})`); } else { cue('miss'); toast(why ?? ''); } }}>합성</button></div>
  </div>;
}

/** 성향 재조율: 맞는 콘텐츠 바꾸기 */
export function RetunePanel({ g, p, act, toast }: { g: GameState; p: GearPiece; act: Act; toast: Toast }) {
  const c = retuneCost(p);
  return <div className="ws-panel">
    <PieceHead g={g} p={p} />
    <p className="up-hint">성향을 바꿔요. 전문형은 맞는 콘텐츠 ×1.30 · 나머지 ×0.80, 겸용 ×1.15 / ×0.85, 다용도 ×1.05 / ×0.90, 만능은 어디서나 ×0.95. 비용 💰 {won(c.money)} · 🛠️ {c.coupons}</p>
    <div className="ws-fodder">{AFFS.map((a) => <button key={a.id} type="button" className={'up-chip' + (pieceAff(p) === a.id ? ' on' : '')} disabled={isLife(p)}
      onClick={() => { const why = retuneBlock(g, p.id, a.id as AffId); if (why) { cue('miss'); toast(why); return; } act((s) => { retunePiece(s, p.id, a.id as AffId); }); cue('bonus'); toast(`성향을 ${a.name}(으)로 바꿨어요`); }}>
      {a.name} <small>{a.fits.map((f) => CONTENTS.find((x) => x.id === f)!.icon).join('')}</small></button>)}</div>
  </div>;
}
