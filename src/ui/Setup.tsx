// 📺 방송 세팅: 일반 방송 · 합방 · 팬미팅 · 콘서트마다 응원단 · 동료 · 방송 장비 · 의상 (중복 금지 · 자동 장착)
// 규칙: src/game/loadout.ts
import { useState } from 'react';
import { CARD_DEF, RARITY_COLOR } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { CREW, CREW_BY_ID } from '../data/crew';
import { GEAR_BY_ID } from '../data/gear';
import { CONTENTS, type Content } from '../data/gearItems';
import { STAGE_UNLOCK } from '../data/stage';
import { gradeOf, pieceById, pieceName } from '../game/gear';
import { clv, memberBonus } from '../game/progress';
import {
  CREW_MAX, LIVE_SLOTS, assign, autoEquip, autoEquipAll, basePower, cardFit, contentOpen, crewFit, ensureLoadouts, fitText, getLoadout, powerParts, usedBy, type LKind,
} from '../game/loadout';
import { affMul } from '../game/gear';
import type { GameState } from '../game/types';
import { Modal, ReactionPortrait, asset } from './common';
import { tierChip, affText } from './Workshop';
import { cue } from './cue';
import type { Act } from './Sheets';

/** 세팅이 열리는 때 */
const STAGE_UNLOCK_TEXT: Record<Content, string> = { stream: '', collab: '커리어 1단계(데뷔 편 완주)부터', fanmeet: `방송인 Lv.${STAGE_UNLOCK.fanmeet}부터`, concert: `방송인 Lv.${STAGE_UNLOCK.concert}부터` };
const CNAME = Object.fromEntries(CONTENTS.map((c) => [c.id, `${c.icon} ${c.name}`])) as Record<Content, string>;
type Pick = { kind: LKind; key: number | string } | null;

export function SetupScreen({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [c, setC] = useState<Content>('stream');
  const [pick, setPick] = useState<Pick>(null);
  const [preview, setPreview] = useState<Record<Content, number> | null>(null);
  const open = contentOpen(g, c);
  const L = getLoadout(g, c);
  const pw = powerParts(g, c);
  const put = (kind: LKind, key: number | string, id: string | null) => {
    const was = id ? usedBy(g, kind, id) : null;
    act((s) => { ensureLoadouts(s); assign(s, c, kind, key, id); });
    cue(id ? 'card' : 'tap');
    if (id && was && was !== c) toast(`${CNAME[was]} 세팅에서 빼서 옮겼어요`);
    setPick(null);
  };
  const tag = (kind: LKind, id: string) => { const u = usedBy(g, kind, id); return u && u !== c ? <em className="su-used">{CNAME[u]}</em> : u === c ? <em className="su-here">장착</em> : null; };
  return <div className="setup">
    <nav className="su-tabs">{CONTENTS.map((x) => {
      const on = contentOpen(g, x.id);
      return <button key={x.id} type="button" className={(c === x.id ? 'on' : '') + (on ? '' : ' locked')} onClick={() => { setC(x.id); setPick(null); }}>
        <span>{x.icon}</span><b>{x.name}</b><small>{on ? `⚖️ ${basePower(g, x.id).toLocaleString()}` : `🔒 ${STAGE_UNLOCK_TEXT[x.id]}`}</small>
      </button>;
    })}</nav>
    {!open ? <p className="note">🔒 {CNAME[c]} 세팅은 {STAGE_UNLOCK_TEXT[c]} 열려요.</p> : <>
      <div className="su-head">
        <div className="su-pow"><b>⚖️ 기본 능력치 {pw.total.toLocaleString()}</b>
          <small>레벨 {pw.level} · 레슨 {pw.lesson} · 응원단 {pw.squad} · 동료 {pw.crew} · 장비 {pw.gear} · 의상 {pw.look}</small>
          <small className="su-fit">★ {fitText(c)} (×1.2)</small>
        </div>
        <div className="su-auto">
          <button className="btn small primary" onClick={() => { act((s) => autoEquip(s, c)); cue('bonus'); toast(`${CNAME[c]} 세팅을 남는 것 중 가장 센 조합으로 채웠어요`); }}>이 세팅 자동</button>
          <button className="btn small" onClick={() => {
            const before = Object.fromEntries(CONTENTS.map((x) => [x.id, basePower(g, x.id)])) as Record<Content, number>;
            setPreview(before);
          }}>전체 자동</button>
        </div>
      </div>
      {c === 'collab' && <p className="muted su-note">합방 세팅의 기본 능력치가 상대보다 높으면 라운드마다 추가 점수를 받아요 (2배 = +8, 최대 +15).</p>}
      {c === 'stream' && <p className="muted su-note">일반 방송 세팅은 방송 보너스(응원단 · 동료 · 장비 · 의상)에 그대로 쓰여요. 생활 장비(침대 · 밥솥 …)는 세팅과 따로예요.</p>}

      <h4>🎴 응원단 <small>{L.squad.filter(Boolean).length}/{L.squad.length}</small></h4>
      <div className="su-row">{L.squad.map((id, i) => <button key={i} type="button" className={'su-slot' + (pick?.kind === 'squad' && pick.key === i ? ' on' : '')} onClick={() => setPick({ kind: 'squad', key: i })}>
        {id && CARD_DEF[id] ? <><img src={asset('fan_' + id)} alt="" /><small style={{ color: RARITY_COLOR[CARD_DEF[id].r] }}>{CARD_DEF[id].r}{cardFit(id, c) > 1 ? ' ★' : ''}</small></> : <span>＋</span>}
      </button>)}</div>
      <h4>🤝 동료 <small>{L.crew.length}/{CREW_MAX}</small></h4>
      <div className="su-row">{Array.from({ length: CREW_MAX }, (_, i) => { const id = L.crew[i]; const d = id ? CREW_BY_ID[id] : undefined; return <button key={i} type="button" className={'su-slot' + (pick?.kind === 'crew' && pick.key === i ? ' on' : '')} onClick={() => setPick({ kind: 'crew', key: i })}>
        {d ? <><img src={asset(d.icon)} alt="" /><small>{d.role}{crewFit(d.id, c) > 1 ? ' ★' : ''}</small></> : <span>＋</span>}
      </button>; })}</div>
      <h4>🎙️ 방송 장비</h4>
      <div className="su-row">{LIVE_SLOTS.map((slot) => { const p = L.gear[slot] ? pieceById(g, L.gear[slot]) : undefined; return <button key={slot} type="button" className={'su-slot' + (pick?.kind === 'gear' && pick.key === slot ? ' on' : '')} style={p ? { ['--gc' as string]: gradeOf(p.grade).color } : undefined} onClick={() => setPick({ kind: 'gear', key: slot })}>
        <img src={asset(GEAR_BY_ID[slot].icon)} alt="" className={p ? '' : 'dim'} /><small>{p ? <>{tierChip(p)} {gradeOf(p.grade).id}{affMul(p, c) > 1 ? ' ★' : ''}</> : GEAR_BY_ID[slot].name}</small>
      </button>; })}</div>
      <h4>👗 의상</h4>
      <div className="su-row"><button type="button" className={'su-slot wide' + (pick?.kind === 'look' ? ' on' : '')} onClick={() => setPick({ kind: 'look', key: 0 })}>
        {L.look && COS_BY_ID[L.look] ? <><ReactionPortrait char={COS_BY_ID[L.look].char!} sheet={COS_BY_ID[L.look].sheet} thumb frame="face" /><small>{COS_BY_ID[L.look].name}</small></> : <span>기본 의상 · ＋</span>}
      </button></div>

      {pick && <div className="su-pick" data-skin="panel">
        <div className="su-pick-head"><b>{{ squad: '응원단 카드', crew: '동료', gear: `${GEAR_BY_ID[String(pick.key)]?.name ?? ''} 장비`, look: '의상' }[pick.kind]} 고르기</b>
          <button className="btn small" onClick={() => put(pick.kind, pick.key, null)}>비우기</button><button className="btn small ghost" onClick={() => setPick(null)}>닫기</button></div>
        <div className="su-list">
          {pick.kind === 'squad' && Object.keys(g.cards ?? {}).filter((id) => CARD_DEF[id]).sort((a, b) => memberBonus(g, b) * cardFit(b, c) - memberBonus(g, a) * cardFit(a, c)).map((id) =>
            <button key={id} type="button" className="su-item" onClick={() => put('squad', pick.key, id)}><img src={asset('fan_' + id)} alt="" /><b style={{ color: RARITY_COLOR[CARD_DEF[id].r] }}>{CARD_DEF[id].title}</b><small>{(memberBonus(g, id) * 100).toFixed(1)}%{cardFit(id, c) > 1 ? ' · ★어울림' : ''}</small>{tag('squad', id)}</button>)}
          {pick.kind === 'crew' && CREW.filter((d) => (g.crew?.[d.id] ?? 0) > 0).map((d) =>
            <button key={d.id} type="button" className="su-item" onClick={() => put('crew', pick.key, d.id)}><img src={asset(d.icon)} alt="" /><b>{d.role} {d.name}</b><small>세기 {clv(g, d.id).toFixed(1)}{crewFit(d.id, c) > 1 ? ' · ★어울림' : ''}</small>{tag('crew', d.id)}</button>)}
          {pick.kind === 'gear' && (g.gearBag ?? []).filter((p) => p.slot === pick.key).sort((a, b) => affMul(b, c) * (b.tier ?? 1) * (b.grade + 1) - affMul(a, c) * (a.tier ?? 1) * (a.grade + 1)).map((p) =>
            <button key={p.id} type="button" className="su-item" style={{ ['--gc' as string]: gradeOf(p.grade).color }} onClick={() => put('gear', pick.key, p.id)}>{tierChip(p)}<b>{gradeOf(p.grade).name} {pieceName(p)}</b><small>{affText(p)}{affMul(p, c) > 1 ? ' · ★어울림' : affMul(p, c) < 0.9 ? ' · 안 맞음' : ''}</small>{tag('gear', p.id)}</button>)}
          {pick.kind === 'look' && Object.keys(g.wardrobe ?? {}).filter((id) => COS_BY_ID[id]?.slot === 'look' && COS_BY_ID[id]?.char === g.outfit).map((id) =>
            <button key={id} type="button" className="su-item" onClick={() => put('look', 0, id)}><ReactionPortrait char={COS_BY_ID[id].char!} sheet={COS_BY_ID[id].sheet} thumb frame="face" /><b>{COS_BY_ID[id].name}</b><small>{COS_BY_ID[id].r}</small>{tag('look', id)}</button>)}
        </div>
      </div>}
    </>}
    {preview && <AutoAllModal g={g} before={preview} onCancel={() => setPreview(null)} onOk={() => { act((s) => autoEquipAll(s)); cue('ssr'); setPreview(null); toast('열린 세팅을 모두 자동으로 맞췄어요'); }} />}
  </div>;
}

/** 전체 자동 확인: 지금 능력치 → 바뀐 뒤 능력치 (미리 계산) */
function AutoAllModal({ g, before, onOk, onCancel }: { g: GameState; before: Record<Content, number>; onOk: () => void; onCancel: () => void }) {
  const copy: GameState = JSON.parse(JSON.stringify(g));
  autoEquipAll(copy);
  return <Modal onClose={onCancel} className="su-modal">
    <h3>전체 자동 장착</h3>
    <p className="muted">전문형 장비 · 어울리는 카드가 맞는 세팅으로 먼저 가요. 한 아이템은 세팅 하나에만 들어가요.</p>
    <table className="su-cmp"><tbody>{CONTENTS.filter((x) => contentOpen(g, x.id)).map((x) => { const a = before[x.id], b = basePower(copy, x.id); return <tr key={x.id}><th>{x.icon} {x.name}</th><td>{a.toLocaleString()}</td><td>→</td><td className={b > a ? 'up' : b < a ? 'down' : ''}>{b.toLocaleString()}</td></tr>; })}</tbody></table>
    <div className="row"><button className="btn" onClick={onCancel}>취소</button><button className="btn primary" onClick={onOk}>적용</button></div>
  </Modal>;
}
