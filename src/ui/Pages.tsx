import { useState } from 'react';
import { GachaShop, GachaTabs, type GachaTab } from './GachaHub';
import { GrowthCenter } from './Growth';
import { getGrowth, nextAction } from '../game/growth';
import { release } from '../game/loadout';
import { GrowPanel, InheritPanel, ModeTabs, RetunePanel, SynthPanel, WorkshopBar, affText, tierChip, type Mode } from './Workshop';
/** 동료 탭: 지금 레벨을 올릴 수 있는 단계인가 (칸이 다 차면 별을 먼저) */
const canLevelNow = (g: GameState, id: string) => { const gr = getGrowth(g, 'crew', id); return !!gr && nextAction(gr) === 'lv'; };
import { CREW } from '../data/crew';
import { BONUS_LABEL, CARD_DEF, CARD_IDS, FAN_BY_ID, GACHA, RARITY_COLOR } from '../data/fans';
import { GEAR, GEAR_BY_ID } from '../data/gear';
import { BAD, GOOD, GRADES, UPGRADE } from '../data/gearItems';
import { buyPiece, shopOpen, shopPrice, canFocus, equipPiece, equippedIn, focusPiece, gearName, gradeOf, lineFull, pieceById, pieceDone, pieceName, pieceTier, resultOf, resultTier, scrapPiece, succ, tapBlock, tapCost, tapLine, type GearGain, type TapResult } from '../game/gear';
import { createPortal } from 'react-dom';
import { MODEL_COST, buyModel } from '../game/engine';
import {
  bonus, canCrewUp, canPull,
  cardNextNeed, clv, fanLv, memberBonus, crewCost, crewUp, gearEffectText, pull, type PullResult,
} from '../game/progress';
import type { BonusKind, GameState, GearPiece } from '../game/types';
import { Portrait, Confetti, Ico, Sheet, asset, short, won } from './common';
import type { Act } from './Sheets';
import { cue } from './cue';


// ===================================================================
// 강화 (방송 장비 · 현생 장비 · 신의상)
// ===================================================================
export function GearPage({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [kind, setKind] = useState<'live' | 'life'>('live');
  const [slot, setSlot] = useState<string>('mic');
  const list = GEAR.filter((x) => x.kind === kind);
  const d = GEAR.find((x) => x.id === slot && x.kind === kind) ?? list[0];
  const pieces = (g.gearBag ?? []).filter((p) => p.slot === d.id).sort((a, b) => Number(g.gearEquip?.[b.slot] === b.id) - Number(g.gearEquip?.[a.slot] === a.id) || pieceTier(b) - pieceTier(a) || b.grade - a.grade);
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('tap');
  const cur = pieces.find((p) => p.id === sel) ?? pieces.find((p) => !pieceDone(p)) ?? equippedIn(g, d.id) ?? pieces[0];
  const modelOk = g.chapter >= 4;
  const modelOwned = g.items.includes('model2');
  return (
    <div className="page gear-page">
      <div className="page-head" style={{ backgroundImage: `url(${asset('bg_studio')})` }}>
        <b>🔧 장비 공방</b>
        <div className="seg">
          <button className={kind === 'live' ? 'on' : ''} data-skin="tab_chip" onClick={() => { setKind('live'); setSlot('mic'); setSel(null); }}>🎙️ 방송</button>
          <button className={kind === 'life' ? 'on' : ''} data-skin="tab_chip" onClick={() => { setKind('life'); setSlot('bed'); setSel(null); }}>🏠 현생</button>
        </div>
      </div>
      <div className="gear-grid up-strip">
        {list.map((x) => {
          const p = equippedIn(g, x.id);
          const lock = x.ch > g.chapter;
          const todo = (g.gearBag ?? []).filter((q) => q.slot === x.id && !pieceDone(q)).length;
          return (
            <button key={x.id} className={'gtile' + (x.id === d.id ? ' on' : '') + (lock ? ' locked' : '') + (p && pieceDone(p) && resultTier(p) === 'jackpot' ? ' ltd' : '')}
              style={{ ['--gc' as string]: p ? gradeOf(p.grade).color : '#ddd' }} data-skin="tile" onClick={() => { setSlot(x.id); setSel(null); }}>
              <img src={asset(x.icon)} alt="" />
              <b>{x.name}</b>
              <span className="glv">{lock ? `🔒 ${x.ch}장` : p ? `${gradeOf(p.grade).name} ${resultOf(p).join('·')}` : '빈 칸'}</span>
              {todo > 0 && <em className="up-arrow">{todo}</em>}
            </button>
          );
        })}
        {kind === 'live' && (
          <button className={'gtile model' + (modelOk ? '' : ' locked') + (modelOwned ? ' owned' : '')} data-skin="tile"
            onClick={() => {
              if (!modelOk || modelOwned) { toast(modelOwned ? '👗 신의상 준비 완료! 공개 이벤트를 기다려요' : '🔒 4장에서 열려요'); return; }
              let r = false; act((s) => { r = buyModel(s); });
              if (r) { cue('perfect'); toast('👗 신의상 제작 완료! 곧 공개 방송이…'); } else toast(`🎟️ ${MODEL_COST} 필요`);
            }}>
            <Portrait char={g.outfit} frame="bust" className="tile-face" />
            <b>신의상</b>
            <span className="glv">{modelOwned ? '보유' : modelOk ? `🎟️${MODEL_COST}` : '🔒 4장'}</span>
          </button>
        )}
      </div>
      <div className="gear-detail up-detail" data-skin="panel">
        <WorkshopBar g={g} act={act} toast={toast} />
        <div className="up-bag">
          <b>{d.name} 장비 {pieces.length}개 <small>{d.eff}</small></b>
          {!pieces.some((p) => !pieceDone(p)) && <small className="up-hint">업글할 장비가 없어요 · 방송이 끝나면 떨어지고, 아래에서 살 수도 있어요</small>}
          <div className="up-shop">
            <small>🛒 업글 전 장비 사기</small>
            {GRADES.map((G, gi) => shopOpen(g, gi) && (
              <button key={G.id} className="btn small" style={{ ['--gc' as string]: G.color }} disabled={d.ch > g.chapter} onClick={() => {
                let p: GearPiece | null = null; act((s2) => { p = buyPiece(s2, d.id, gi); });
                if (p) { cue('redeem'); setSel((p as GearPiece).id); toast(`🛒 ${G.name} ${pieceName(p as GearPiece)} 구매! 줄을 골라 업글해요`); } else { cue('miss'); toast(`💰 ${won(shopPrice(gi))} 필요`); }
              }}><em>{G.name}</em> {won(shopPrice(gi))}</button>
            ))}
          </div>
          <div className="up-chips">{pieces.map((p) => (
            <button key={p.id} className={'up-chip' + (p.id === cur?.id ? ' on' : '') + (g.gearEquip?.[p.slot] === p.id ? ' eq' : '')} style={{ ['--gc' as string]: gradeOf(p.grade).color }} onClick={() => setSel(p.id)}>
              {tierChip(p)}<em>{gradeOf(p.grade).id}</em>{pieceDone(p) ? resultOf(p).join('·') : p.marks.some((m) => m.length) ? '업글 중' : '업글 전'}<small className="up-aff">{affText(p)}</small>
            </button>))}</div>
        </div>
        {cur && <ModeTabs g={g} mode={mode} onMode={setMode} />}
        {cur && mode === 'tap' && <UpgradeBoard key={cur.id} g={g} p={cur} act={act} toast={toast} />}
        {cur && mode === 'grow' && <GrowPanel key={cur.id} g={g} p={cur} act={act} toast={toast} />}
        {cur && mode === 'inherit' && <InheritPanel key={cur.id} g={g} p={cur} act={act} toast={toast} />}
        {cur && mode === 'synth' && <SynthPanel key={cur.id} g={g} p={cur} act={act} toast={toast} />}
        {cur && mode === 'retune' && <RetunePanel key={cur.id} g={g} p={cur} act={act} toast={toast} />}
      </div>
    </div>
  );
}
type Fx = { id: number; line: number; ok: boolean };
type Show = { tier: 'jackpot' | 'great' | 'ok'; r: number[]; best: boolean; name: string };
/** 업글 판: 줄 3개 × 칸, 지금 확률, 누르면 ◆ / ✕. 좋은 결과일수록 화려하게 */
function UpgradeBoard({ g, p, act, toast }: { g: GameState; p: GearPiece; act: Act; toast: (m: string) => void }) {
  const G = gradeOf(p.grade);
  const c = tapCost(g, p);
  const [fx, setFx] = useState<Fx | null>(null);
  const [streak, setStreak] = useState(0);
  const [show, setShow] = useState<Show | null>(null);
  const done = pieceDone(p);
  const equipped = g.gearEquip?.[p.slot] === p.id;
  const lines = [{ ...GOOD[p.good[0]], good: true }, { ...GOOD[p.good[1]], good: true }, { ...BAD[p.bad], good: false }];
  const tap = (line: number) => {
    const why = tapBlock(g, p.id, line);
    if (why) { cue('miss'); toast(why); return; }
    let r: TapResult | null = null;
    act((s) => { r = tapLine(s, p.id, line); });
    const res = r as TapResult | null;
    if (!res) return;
    setFx({ id: Date.now(), line, ok: res.ok });
    const goodHit = res.ok && line < 2;
    const ns = goodHit ? streak + 1 : line < 2 ? 0 : streak;
    setStreak(ns);
    if (line < 2) cue(res.ok ? (ns >= 3 ? 'ssr' : 'smack') : 'miss');
    else cue(res.ok ? 'miss' : 'good'); // 나쁜 줄은 실패가 좋은 것
    if (res.done && res.tier) {
      const pp = pieceById(g, p.id);
      setShow({ tier: res.tier, r: pp ? resultOf(pp) : [0, 0, 0], best: !!res.best, name: pieceName(p) });
      cue(res.tier === 'jackpot' ? 'ssr' : res.tier === 'great' ? 'bonus' : 'reveal');
    }
  };
  const chanceCls = p.chance >= 65 ? 'hi' : p.chance >= 45 ? 'mid' : 'lo';
  return (
    <div className={'up-board' + (done ? ' done' : '')} style={{ ['--gc' as string]: G.color }}>
      <div className="up-head">
        <img src={asset(GEAR_BY_ID[p.slot].icon)} alt="" />
        <div><b>{tierChip(p)} {pieceName(p)}</b><small>{G.name} · {affText(p)} · {gearEffectText(p.slot, G.power)}{equipped ? ' · 장착 중' : ''}</small></div>
        {!done && <div className={'up-chance ' + chanceCls}><small>성공 확률</small><b key={p.chance}>{p.chance}%</b></div>}
      </div>
      {lines.map((L, i) => {
        const marks = p.marks[i];
        const full = lineFull(p, i);
        return (
          <div key={i} className={'up-line ' + (L.good ? 'good' : 'bad') + (fx?.line === i ? (fx.ok ? ' hit' : ' fail') : '')}>
            <span className="up-name">{L.icon} {L.name}<small>{L.good ? `◆당 +${Math.round(L.per * 1000) / 10}%` : L.kind === 'energy' ? `◆당 ⚡ +${Math.round(L.per * 100)}%` : `◆당 ${Math.round(L.per * 1000) / 10}%`}</small></span>
            <span className="up-cells">{Array.from({ length: G.cells }, (_, k) => {
              const m = marks[k];
              const isNew = fx && fx.line === i && k === marks.length - 1;
              return <i key={k + (isNew ? '-' + fx!.id : '')} className={(m === 1 ? 'ok' : m === 0 ? 'no' : '') + (isNew ? ' new' : '')}>{m === 1 ? '◆' : m === 0 ? '✕' : '◇'}{isNew && m === 1 && L.good && <><b className="burst" /><b className="spk s1" /><b className="spk s2" /><b className="spk s3" /></>}</i>;
            })}</span>
            <b className="up-sum">{succ(p, i)}</b>
            {!done && <button className={'btn small up-go' + (L.good ? '' : ' bad')} data-tut={i === 0 ? 'gear-up' : undefined} disabled={full} onClick={() => tap(i)}>{full ? '완료' : '업글'}</button>}
          </div>
        );
      })}
      {streak >= 3 && !done && <div className="up-streak" key={streak}>🔥 {streak}연속 성공!</div>}
      <div className="up-foot">
        {!done ? <>
          <span>한 번에 🛠️{c.coupons} · 💰{won(c.money)} <small>(🛠️ {g.coupons ?? 0}장)</small></span>
          <button className="btn small" disabled={!canFocus(g, p.id)} onClick={() => act((s) => { if (focusPiece(s, p.id)) cue('bonus'); })}>💠{UPGRADE.focusShards} 집중 (75%로)</button>
        </> : <>
          <span className={'up-final t-' + resultTier(p)}>{resultOf(p).join(' · ')}</span>
          {!equipped && <button className="btn primary small" onClick={() => { act((s) => equipPiece(s, p.id)); cue('card'); }}>장착</button>}
          {!equipped && <button className="btn small" onClick={() => { let back = 0; act((s) => { back = scrapPiece(s, p.id); }); toast(`분해: 💰 +${won(back)}`); }}>분해</button>}
        </>}
      </div>
      {show && <UpgradeShow show={show} onClose={() => setShow(null)} />}
    </div>
  );
}
/** 업글 완료 연출: 대박이면 빛줄기 · 색종이 · 무지개 글씨 */
function UpgradeShow({ show, onClose }: { show: Show; onClose: () => void }) {
  return createPortal(
    <div className={'up-show t-' + show.tier} onClick={onClose} role="dialog">
      {show.tier !== 'ok' && <div className="up-rays" aria-hidden />}
      {show.tier === 'jackpot' && <Confetti n={60} />}
      <div className="up-show-card">
        <small>{show.name}</small>
        <h2>{show.tier === 'jackpot' ? '✨ 대박 업글! ✨' : show.tier === 'great' ? '💖 굿 업글!' : '업글 완료'}</h2>
        <div className="up-show-num">{show.r.map((n, i) => <b key={i} className={i === 2 ? 'bad' : ''} style={{ animationDelay: `${0.25 + i * 0.25}s` }}>{n}</b>)}</div>
        {show.best && <p className="up-best">🏆 최고 기록 갱신!</p>}
        <button className="btn primary">확인</button>
      </div>
    </div>, document.querySelector('.app') ?? document.body);
}
export function GearGains({ list }: { list: GearGain[] }) {
  return <div className="gear-gains">{list.map((x, i) => { const G = gradeOf(x.grade); return (
    <span key={i} className="gg gg-new" style={{ ['--gc' as string]: G.color }}>
      <img src={asset(GEAR_BY_ID[x.slot].icon)} alt="" />
      <em>{G.id}</em>
      <small>{x.tier ? `T${x.tier} ` : ''}{gearName(x.slot, x.grade, x.tier)}</small>
      <b>업글 전 장비!</b>
    </span>); })}</div>;
}

// ===================================================================
// 팬카드 (가챠 · 응원단 · 도감)
// ===================================================================
export function GachaPage({ g, act, onPull, toast, onGear }: { g: GameState; act: Act; onPull: (r: PullResult[], n: 1 | 10) => void; toast: (m: string) => void; onGear: () => void }) {
  const [book, setBook] = useState(false);
  const [slot, setSlot] = useState<number | null>(null);
  // 튜토리얼 중에는 응원단(팬카드) 탭부터, 그 뒤에는 신의상 탭부터
  const [tab, setTab] = useState<GachaTab>(() => ((g.tut ?? 99) < 99 ? 'squad' : 'outfit'));
  const doPull = (n: 1 | 10) => {
    if (!canPull(g, n)) { cue('miss'); toast('🎫 뽑기권 / ⭐ 스타가 부족해요'); return; }
    let res: PullResult[] | null = null;
    act((s) => { res = pull(s, n); });
    if (res) onPull(res, n);
  };
  const pity = 50 - ((g.pulls ?? 0) % 50);
  const kinds = [...new Set((g.squad ?? []).filter(Boolean).map((id) => CARD_DEF[id!].kind))] as BonusKind[];
  const owned = Object.keys(g.cards).length;
  return (
    <div className="page gacha-page">
      <GachaTabs tab={tab} onTab={setTab} />
      {tab === 'grow' ? <GrowthCenter g={g} act={act} toast={toast} /> : tab !== 'squad' ? <>
        <GachaShop g={g} kind={tab} act={act} toast={toast} />
        {tab === 'gear' && <button className="btn small" onClick={onGear}>장비 업글로 가기</button>}
      </> : <>
      <div className="banner">
        <div className="banner-bg" style={{ backgroundImage: `url(${asset('bg_stage')})` }} />
        <div className="banner-fans">
          {['raid3', 'clipper', 'piano'].map((id, i) => <img key={id} src={asset('fan_' + id)} alt="" className={'bf bf' + i} />)}
        </div>
        <img className="banner-machine" src={asset('prop_gacha')} alt="" />
        <div className="banner-title"><b>응원단 뽑기</b><small>SSR 3.5% · 10연 SR↑ 확정</small></div>
        <div className="pity">SSR 확정까지 <b>{pity}</b>회</div>
      </div>
      <div className="pull-row">
        <button className="btn gacha" data-skin="gacha_btn1" onClick={() => doPull(1)} data-tut="pull1">
          <span className="ico"><b>1회</b></span>
          <small>{g.tickets >= 1 ? <><img src={asset('ic_ticket')} alt="" />1</> : <><img src={asset('ic_star')} alt="" />{GACHA.pullStar}</>}</small>
        </button>
        <button className="btn gacha ten" data-skin="gacha_btn10" onClick={() => doPull(10)}>
          <span className="ico"><b>10회</b></span>
          <small>{g.tickets >= 10 ? <><img src={asset('ic_ticket')} alt="" />10</> : <><img src={asset('ic_star')} alt="" />{GACHA.pullStar * 9}</>}</small>
        </button>
      </div>
      <div className="squad" data-skin="panel">
        <div className="sq-head"><b>응원단</b><small className="sq-how">카드 Lv × 💜애청 Lv(내 방송에 올수록 ↑)</small><small>{kinds.length ? kinds.map((k) => `${BONUS_LABEL[k]} +${Math.round(bonus(g, k) * 100)}%`).join(' · ') : '카드를 넣으면 보너스!'}</small></div>
        <div className="sq-slots" style={{ ['--n' as string]: Math.min(6, g.squad.length + (g.squad.length < 5 ? 1 : 0)) }}>
          {g.squad.map((_, i) => {
            const id = g.squad[i];
            return (
              <button key={i} className={'sq-slot' + (id ? ' r-' + CARD_DEF[id].r : ' empty')} data-skin={id ? undefined : 'card_slot_empty'} style={id ? { ['--rc' as string]: RARITY_COLOR[CARD_DEF[id].r] } : undefined}
                onClick={() => { setSlot(i); }}>
                {id ? <><img src={asset('fan_' + id)} alt="" /><em>{CARD_DEF[id].r}</em><small>Lv.{g.cards[id]?.lv} · 💜{fanLv(g, id)}</small></> : <span>＋</span>}
              </button>
            );
          })}
          {g.squad.length < 5 && <div className="sq-slot locked" aria-label="잠긴 칸"><span>🔒</span><small>Lv.{g.squad.length === 3 ? 15 : 30}</small></div>}
          <button className="sq-book" onClick={() => { setBook(true); }}><Ico n="ic_chest" /><small>도감 {owned}/{CARD_IDS.length}</small></button>
        </div>
      </div>
      {(book || slot !== null) && (
        <Sheet title={slot !== null ? `응원단 ${slot + 1}번 자리` : '팬카드 도감'} icon={<Ico n="ic_star" />} onClose={() => { setBook(false); setSlot(null); }} className="book-sheet">
          <div className="book-grid">
            {CARD_IDS.map((id) => {
              const c = g.cards[id];
              const d = CARD_DEF[id];
              const nx = cardNextNeed(id, g);
              const inSquad = g.squad.includes(id);
              return (
                <button key={id} className={'bcard r-' + d.r + (c ? '' : ' locked') + (inSquad ? ' in' : '')} style={{ ['--rc' as string]: RARITY_COLOR[d.r] }} disabled={!c || slot === null}
                  onClick={() => {
                    if (slot === null || !c) return;
                    act((s) => { release(s, 'squad', id, 'stream'); const j = s.squad.indexOf(id); if (j >= 0) s.squad[j] = s.squad[slot]; s.squad[slot] = id; });
                    setSlot(null);
                  }}>
                  <img src={asset('fan_' + id)} alt="" />
                  <em>{d.r}</em>
                  <b>{c ? FAN_BY_ID[id]?.name : '???'}</b>
                  {c && <small>Lv.{c.lv}{c.lv < GACHA.cardMax && nx ? ` (${nx.have}/${nx.need})` : ''} · 💜{fanLv(g, id)} · {BONUS_LABEL[d.kind]}+{Math.round(memberBonus(g, id) * 100)}%</small>}
                  {inSquad && <i className="tag-in">출전</i>}
                </button>
              );
            })}
          </div>
          {slot !== null && g.squad[slot] && <button className="btn" onClick={() => { act((s) => { s.squad[slot] = null; }); setSlot(null); }}>자리 비우기</button>}
        </Sheet>
      )}
      </>}
    </div>
  );
}

// ===================================================================
// 동료
// ===================================================================
export function CrewPage({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [pop, setPop] = useState<string | null>(null);
  return (
    <div className="page crew-page">
      <div className="page-head" style={{ backgroundImage: `url(${asset('bg_studio')})` }}><b>동료</b><small>함께하면 더 멀리!</small></div>
      <div className="crew-grid">
        {CREW.map((c) => {
          const lv = clv(g, c.id);
          const cost = crewCost(g, c.id);
          const can = canCrewUp(g, c.id);
          return (
            <div key={c.id} className={'crew-card' + (lv ? '' : ' locked') + (pop === c.id ? ' bump' : '')} data-skin="tile">
              <img src={asset(c.icon)} alt="" />
              <div className="cc-info">
                <small>{c.role}</small>
                <b>{lv ? c.name : '???'} {lv > 0 && (() => { const gr = getGrowth(g, 'crew', c.id); return <em>{gr ? `${gr.grade} ★${gr.star} Lv.${gr.lv}` : `Lv.${lv}`}</em>; })()}</b>
                <p>{lv ? c.eff : `🔒 ${c.join}`}</p>
              </div>
              {lv > 0 && (cost.hearts === 0 || !canLevelNow(g, c.id) ? <button className="btn tiny" onClick={() => toast('⭐ 별 · 등급은 뽑기 탭 → ⭐ 성장에서 올려요 (별조각은 🤝 동료 뽑기)')}>★ 성장</button> : (
                <button className={'btn tiny' + (can ? ' primary pulse' : '')} onClick={() => {
                  let r = false; act((s) => { r = crewUp(s, c.id); });
                  if (r) { cue('bonus'); setPop(c.id); window.setTimeout(() => setPop(null), 600); } else { cue('miss'); toast(`💖 하트 ${cost.hearts.toLocaleString()} 필요`); }
                }}>
                  ▲ 💖 {short(cost.hearts)}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===================================================================
// 메뉴
// ===================================================================
export type MenuKey = 'town' | 'mylv' | 'setup' | 'channel' | 'book' | 'endings' | 'settings' | 'install' | 'title' | 'drawer' | 'cafe' | 'closet' | 'stage' | 'lesson' | 'gemshop' | 'rank' | 'agency';
export function MenuPage({ onOpen, badge = {} }: { onOpen: (k: MenuKey) => void; badge?: Partial<Record<MenuKey, number>> }) {
  const items: [MenuKey, string, string, string][] = [
    ['town', '🏙️ 동네', 'bg_room0', '내 방 · 공방 · 병원 · 상점'],
    ['mylv', '👑 내 레벨', 'ic_star', '성장의 중심 · 레벨업'],
    ['rank', '🏆 랭킹', 'ic_star', '일간 · 주간 · 월간 · 💎 보상'],
    ['agency', '🏢 소속사', 'ic_chest', '함께 키우는 소속사'],
    ['gemshop', '💎 보석 상점', 'prop_gift', '스타트팩 · 보석 · 패스'],
    ['setup', '방송 세팅', 'eq_mic', '방송 · 합방 · 팬미팅 · 콘서트'],
    ['lesson', '레슨 맵', 'ic_mission', '진행 · 게임 · 보컬 · 기본기'],
    ['stage', '무대', 'bg_stage', '랭킹 · 콘서트 · 팬미팅 · 굿즈'],
    ['channel', '내 채널', 'ic_star', '레벨 · 실력'],
    ['book', '추억 도감', 'prop_letter', '팬 사연 · 클립 · 일지'],
    ['endings', '기록', 'ic_chest', '위기 · 데뷔 편 기록'],
    ['settings', '설정', 'ic_mission', '소리 · 모션'],
    ['drawer', '보물창고', 'ic_chest', '팬카드 · 세트 · 꾸미기 · 칭호'],
    ['cafe', '팬카페·SNS', 'ic_heart', '회원수 · 평판'],
    ['closet', '꾸미기 뽑기', 'prop_gacha', '마이크·배경·헤어·옷'],
    ['install', '앱 설치', 'prop_gift', '홈 화면에 추가'],
    ['title', '타이틀', 'ic_heart', '처음 화면'],
  ];
  return (
    <div className="page menu-page">
      <div className="page-head" style={{ backgroundImage: `url(${asset('bg_title')})` }}><b>메뉴</b></div>
      <div className="menu-grid">
        {items.map(([k, l, ic, sub]) => (
          <button key={k} className="mtile" data-skin="tile" onClick={() => { onOpen(k); }}>
            <img src={asset(ic)} alt="" />
            <b>{l}</b>
            <small>{sub}</small>
            {(badge[k] ?? 0) > 0 && <em className="dot-badge">{badge[k]}</em>}
          </button>
        ))}
      </div>
    </div>
  );
}
