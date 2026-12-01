import { useState } from 'react';
import { CREW } from '../data/crew';
import { BONUS_LABEL, CARD_DEF, CARD_IDS, FAN_BY_ID, GACHA, RARITY_COLOR } from '../data/fans';
import { GEAR, GEAR_RULES } from '../data/gear';
import { STAGE_UNLOCK } from '../data/stage';
import { MODEL_COST, buyModel } from '../game/engine';
import {
  bonus, canCrewUp, canPull, canUpgrade,
  cardNextNeed, clv, fanLv, gearMax, memberBonus, crewCost, crewUp, gearCost, gearEffectText, glv, pull, upgradeGear, type PullResult,
} from '../game/progress';
import type { BonusKind, GameState } from '../game/types';
import { Ico, Sheet, asset, short } from './common';
import type { Act } from './Sheets';
import { cue } from './cue';

function Cost({ p, h, g }: { p: number; h: number; g: GameState }) {
  return (
    <span className="cost">
      <span className={g.p < p ? 'lack' : ''}>🎟️{short(p)}</span>
      <span className={g.hearts < h ? 'lack' : ''}><img src={asset('ic_heart')} alt="" />{short(h)}</span>
    </span>
  );
}

// ===================================================================
// 강화 (방송 장비 · 현생 장비 · 신의상)
// ===================================================================
export function GearPage({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [kind, setKind] = useState<'live' | 'life'>('live');
  const [sel, setSel] = useState<string>('mic');
  const [pop, setPop] = useState<string | null>(null);
  const list = GEAR.filter((x) => x.kind === kind);
  const d = GEAR.find((x) => x.id === sel && x.kind === kind) ?? list[0];
  const lv = glv(g, d.id);
  const c = gearCost(g, d.id);
  const locked = d.ch > g.chapter;
  const cap = gearMax(g);
  const max = lv >= cap;
  const lb = lv >= GEAR_RULES.max; // 한계돌파 단계
  const ok = canUpgrade(g, d.id);
  const up = () => {
    let r = false;
    act((s) => { r = upgradeGear(s, d.id); });
    if (r) { cue('levelup'); setPop(d.id + lv); }
    else { cue('miss'); toast(g.p < c.p ? '🎟️ 포인트가 부족해요' : g.hearts < c.hearts ? '💖 하트가 부족해요 · 캐릭터를 톡톡!' : g.money < c.money ? '💰 용돈이 부족해요' : '💠 한계돌파석이 부족해요 · 콘서트 · 굿즈 · 랭킹 보상'); }
  };
  const modelOk = g.chapter >= 4;
  const modelOwned = g.items.includes('model2');
  return (
    <div className="page gear-page">
      <div className="page-head" style={{ backgroundImage: `url(${asset(kind === 'live' ? 'bg_studio' : 'life_day')})` }}>
        <b>장비 강화</b>
        <div className="seg">
          <button className={kind === 'live' ? 'on' : ''} data-skin="tab_chip" onClick={() => { setKind('live'); setSel('mic'); }}>🎙️ 방송</button>
          <button className={kind === 'life' ? 'on' : ''} data-skin="tab_chip" onClick={() => { setKind('life'); setSel('bed'); }}>🏠 현생</button>
        </div>
      </div>
      <div className="gear-grid">
        {list.map((x) => {
          const l = glv(g, x.id);
          const lock = x.ch > g.chapter;
          return (
            <button key={x.id} className={'gtile' + (x.id === d.id ? ' on' : '') + (lock ? ' locked' : '') + (canUpgrade(g, x.id) ? ' can' : '')} data-skin="tile"
              onClick={() => { setSel(x.id); }} data-tut={x.id === 'mic' ? 'gear-mic' : undefined}>
              <img src={asset(x.icon)} alt="" className={pop === x.id + (l - 1) ? 'bump' : ''} />
              <b>{x.name}</b>
              <span className={'glv' + (l > GEAR_RULES.max ? ' lb' : '')}>{lock ? `🔒 ${x.ch}장` : l >= gearMax(g) ? 'MAX' : l >= GEAR_RULES.max ? `💠Lv.${l}` : `Lv.${l}`}</span>
              {canUpgrade(g, x.id) && <em className="up-arrow">▲</em>}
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
            <img src={asset(`avatar_${g.outfit}_cheer`)} alt="" />
            <b>신의상</b>
            <span className="glv">{modelOwned ? '보유' : modelOk ? `🎟️${MODEL_COST}` : '🔒 4장'}</span>
          </button>
        )}
      </div>
      <div className="gear-detail" data-skin="panel">
        <img src={asset(d.icon)} alt="" />
        <div className="gd-mid">
          <b>{d.name} <small>Lv.{lv}/{cap}{lb && !max ? ' · 💠 한계돌파' : ''}{lv >= GEAR_RULES.max && cap === GEAR_RULES.max ? ` · 방송인 Lv.${STAGE_UNLOCK.limit}에 한계돌파` : ''}</small></b>
          <span>{d.eff}</span>
          <span className="gd-eff">{lv ? gearEffectText(d.id, lv) : '미보유'}{!max && <> → <em>{gearEffectText(d.id, lv + 1)}</em></>}</span>
        </div>
        {locked ? <button className="btn" disabled>🔒 {d.ch}장</button> : max ? <button className="btn" disabled>MAX</button> : (
          <button className={'btn primary up-btn' + (ok ? ' pulse' : '')} data-skin="btn_primary" onClick={up} data-tut="gear-up">
            {lb ? '한계돌파' : '강화'} <Cost p={c.p} h={c.hearts} g={g} />{lb && <small className="lb-cost">💰{short(c.money)} · 💠{c.shards}<i>/{g.shards ?? 0}</i></small>}
          </button>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 팬카드 (가챠 · 응원단 · 도감)
// ===================================================================
export function GachaPage({ g, act, onPull, toast }: { g: GameState; act: Act; onPull: (r: PullResult[], n: 1 | 10) => void; toast: (m: string) => void }) {
  const [book, setBook] = useState(false);
  const [slot, setSlot] = useState<number | null>(null);
  const doPull = (n: 1 | 10) => {
    if (!canPull(g, n)) { cue('miss'); toast('🎫 뽑기권 / 💎 스타가 부족해요'); return; }
    let res: PullResult[] | null = null;
    act((s) => { res = pull(s, n); });
    if (res) onPull(res, n);
  };
  const pity = 50 - ((g.pulls ?? 0) % 50);
  const kinds = [...new Set((g.squad ?? []).filter(Boolean).map((id) => CARD_DEF[id!].kind))] as BonusKind[];
  const owned = Object.keys(g.cards).length;
  return (
    <div className="page gacha-page">
      <div className="banner">
        <div className="banner-bg" style={{ backgroundImage: `url(${asset('bg_stage')})` }} />
        <div className="banner-fans">
          {['raid3', 'clipper', 'piano'].map((id, i) => <img key={id} src={asset('fan_' + id)} alt="" className={'bf bf' + i} />)}
        </div>
        <img className="banner-machine" src={asset('prop_gacha')} alt="" />
        <div className="banner-title"><b>팬카드 뽑기</b><small>SSR 3.5% · 10연 SR↑ 확정</small></div>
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
                    act((s) => { const j = s.squad.indexOf(id); if (j >= 0) s.squad[j] = s.squad[slot]; s.squad[slot] = id; });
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
                <b>{lv ? c.name : '???'} {lv > 0 && <em>Lv.{lv}</em>}</b>
                <p>{lv ? c.eff : `🔒 ${c.join}`}</p>
              </div>
              {lv > 0 && (lv >= 10 ? <button className="btn tiny" disabled>MAX</button> : (
                <button className={'btn tiny' + (can ? ' primary pulse' : '')} onClick={() => {
                  let r = false; act((s) => { r = crewUp(s, c.id); });
                  if (r) { cue('levelup'); setPop(c.id); window.setTimeout(() => setPop(null), 600); } else { cue('miss'); toast('재화가 부족해요'); }
                }}>
                  ▲ <Cost p={cost.p} h={cost.hearts} g={g} />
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
export type MenuKey = 'channel' | 'book' | 'endings' | 'settings' | 'install' | 'title' | 'drawer' | 'cafe' | 'closet' | 'stage';
export function MenuPage({ onOpen, badge = {} }: { onOpen: (k: MenuKey) => void; badge?: Partial<Record<MenuKey, number>> }) {
  const items: [MenuKey, string, string, string][] = [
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
