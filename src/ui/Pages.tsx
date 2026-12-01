import { useState } from 'react';
import { CREW } from '../data/crew';
import { BONUS_LABEL, CARD_DEF, CARD_IDS, FAN_BY_ID, GACHA, RARITY_COLOR } from '../data/fans';
import { GEAR, GEAR_BY_ID } from '../data/gear';
import { GEAR_GACHA, GEAR_ITEM, GRADES, LIMITED, LIMITED_RULES, seasonLimited, seasonName, type LimitedGear } from '../data/gearItems';
import { LTD_BY_ID, breakGear, buyLtd, canBreak, canGearPull, equipGear, equipped, gearName, gearPull, gearPullCost, gradeOf, ltdPower, ltdUpCost, slotPower, upLtd, type GearGain } from '../game/gear';
import { MODEL_COST, buyModel } from '../game/engine';
import {
  bonus, canCrewUp, canPull,
  cardNextNeed, clv, fanLv, memberBonus, crewCost, crewUp, gearEffectText, pull, type PullResult,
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
  const [tab, setTab] = useState<'mine' | 'pull' | 'ltd'>(() => (Object.keys(g.gearInv ?? {}).length ? 'mine' : 'pull'));
  return (
    <div className="page gear-page">
      <div className="page-head" style={{ backgroundImage: `url(${asset('bg_studio')})` }}>
        <b>장비</b>
        <div className="seg">
          <button className={tab === 'mine' ? 'on' : ''} data-skin="tab_chip" onClick={() => setTab('mine')}>🎒 내 장비</button>
          <button className={tab === 'pull' ? 'on' : ''} data-skin="tab_chip" onClick={() => setTab('pull')}>🎰 장비 뽑기</button>
          <button className={tab === 'ltd' ? 'on' : ''} data-skin="tab_chip" onClick={() => setTab('ltd')}>💎 시즌 한정</button>
        </div>
      </div>
      {tab === 'mine' && <MyGear g={g} act={act} toast={toast} />}
      {tab === 'pull' && <GearPullTab g={g} act={act} toast={toast} />}
      {tab === 'ltd' && <LimitedTab g={g} act={act} toast={toast} />}
    </div>
  );
}
const Stars = ({ n }: { n: number }) => <span className="g-stars">{Array.from({ length: GEAR_ITEM.maxStars }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>★</i>)}</span>;
function MyGear({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [kind, setKind] = useState<'live' | 'life'>('live');
  const [sel, setSel] = useState<string>('mic');
  const list = GEAR.filter((x) => x.kind === kind);
  const d = GEAR.find((x) => x.id === sel && x.kind === kind) ?? list[0];
  const it = g.gearInv?.[d.id];
  const eq = equipped(g, d.id);
  const ltdOwned = LIMITED.filter((x) => x.slot === d.id && g.gearLtd?.[x.id]);
  const locked = d.ch > g.chapter;
  const G = it ? gradeOf(it.grade) : null;
  const power = slotPower(g, d.id);
  const brk = (pay: 'money' | 'tickets') => {
    let r = false; act((s) => { r = breakGear(s, d.id, pay); });
    if (r) { cue('levelup'); toast(`💥 한계돌파! ${gearName(d.id, it!.grade + 1)}`); } else { cue('miss'); toast(pay === 'money' ? '💰 용돈이 부족해요' : '🎫 뽑기권이 부족해요'); }
  };
  const modelOk = g.chapter >= 4;
  const modelOwned = g.items.includes('model2');
  return (
    <>
      <div className="seg gear-kind">
        <button className={kind === 'live' ? 'on' : ''} onClick={() => { setKind('live'); setSel('mic'); }}>🎙️ 방송</button>
        <button className={kind === 'life' ? 'on' : ''} onClick={() => { setKind('life'); setSel('bed'); }}>🏠 현생</button>
      </div>
      <div className="gear-grid">
        {list.map((x) => {
          const t = g.gearInv?.[x.id];
          const lock = x.ch > g.chapter;
          const e = equipped(g, x.id);
          const col = e !== 'main' ? '#ff6fd8' : t ? gradeOf(t.grade).color : '#ddd';
          return (
            <button key={x.id} className={'gtile' + (x.id === d.id ? ' on' : '') + (lock ? ' locked' : '') + (e !== 'main' ? ' ltd' : '')} style={{ ['--gc' as string]: col }} data-skin="tile" onClick={() => setSel(x.id)}>
              <img src={asset(x.icon)} alt="" />
              <b>{x.name}</b>
              <span className="glv">{lock ? `🔒 ${x.ch}장` : e !== 'main' ? `💎 Lv.${g.gearLtd![e].lv}` : t ? `${gradeOf(t.grade).name} Lv.${t.lv}` : '없음'}</span>
              {t && e === 'main' && t.stars > 0 && <Stars n={t.stars} />}
              {t && e === 'main' && canBreak(g, x.id, 'money') && <em className="up-arrow">▲</em>}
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
          {locked ? <b>{d.name} <small>🔒 {d.ch}장에서 열려요</small></b> : !it ? <b>{d.name} <small>아직 없음 · 방송이 끝나면 드랍되거나 장비 뽑기로</small></b> : <>
            <b style={{ color: eq === 'main' ? G!.color : '#ff4fc0' }}>{eq === 'main' ? gearName(d.id, it.grade) : LTD_BY_ID[eq].name} <small>{eq === 'main' ? `${G!.name} · Lv.${it.lv}/${GEAR_ITEM.maxLv}` : '💎 시즌 한정'}</small></b>
            <span className="gd-eff">{d.eff} · {gearEffectText(d.id, power)}</span>
            {eq === 'main' && <span className="gd-prog"><Stars n={it.stars} /> {it.lv < GEAR_ITEM.maxLv ? `같은 장비가 또 나오면 Lv.${it.lv + 1}` : it.stars < GEAR_ITEM.maxStars ? `별 조각 ${it.frags}/${G!.frags}` : it.grade < GRADES.length - 1 ? '별 5개! 한계돌파 가능' : '최고 등급 · 최고 별'}</span>}
          </>}
          {ltdOwned.length > 0 && <div className="gd-equip">
            <button className={eq === 'main' ? 'on' : ''} onClick={() => act((s) => equipGear(s, d.id, 'main'))}>본 장비</button>
            {ltdOwned.map((x) => <button key={x.id} className={eq === x.id ? 'on' : ''} onClick={() => act((s) => equipGear(s, d.id, x.id))}>{x.icon} {x.name}</button>)}
          </div>}
        </div>
        {it && eq === 'main' && it.grade < GRADES.length - 1 && (
          <div className="gd-break">
            <button className={'btn primary' + (canBreak(g, d.id, 'money') ? ' pulse' : '')} disabled={it.stars < GEAR_ITEM.maxStars} onClick={() => brk('money')}>한계돌파 💰{short(G!.breakMoney)}</button>
            <button className="btn" disabled={it.stars < GEAR_ITEM.maxStars} onClick={() => brk('tickets')}>🎫 {G!.breakTickets}장으로</button>
            <small>→ {gradeOf(it.grade + 1).name} {gearName(d.id, it.grade + 1)}</small>
          </div>
        )}
      </div>
    </>
  );
}
const GAIN_TEXT: Record<GearGain['kind'], string> = { new: 'NEW!', gradeUp: '등급 UP!', lvUp: '레벨 +1', frag: '별 조각 +1', star: '★ 별 완성!', hearts: '💖 하트로' };
export function GearGains({ list }: { list: GearGain[] }) {
  return <div className="gear-gains">{list.map((x, i) => { const G = gradeOf(x.grade); return (
    <span key={i} className={'gg gg-' + x.kind} style={{ ['--gc' as string]: G.color }}>
      <img src={asset(GEAR_BY_ID[x.slot].icon)} alt="" />
      <em>{G.id}</em>
      <small>{gearName(x.slot, x.grade)}</small>
      <b>{GAIN_TEXT[x.kind]}{x.kind === 'lvUp' ? ` (Lv.${x.lv})` : ''}</b>
    </span>); })}</div>;
}
function GearPullTab({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [res, setRes] = useState<GearGain[] | null>(null);
  const go = (n: 1 | 10) => {
    if (!canGearPull(g, n)) { cue('miss'); toast(`🎟️ P ${gearPullCost(n, g)} 필요`); return; }
    let r: GearGain[] | null = null; act((s) => { r = gearPull(s, n); });
    if (r) { cue('gachaSpin', 1); setRes(r); }
  };
  return (
    <div className="gear-pull" data-skin="panel">
      <p>🎟️ P로 장비를 뽑아요. 같은 장비가 겹치면 레벨이 오르고, 레벨이 다 차면 별 조각이 돼요. <b>보유 🎟️ {g.p.toLocaleString()}</b></p>
      <p className="muted">확률 {GRADES.map((G, i) => `${G.name} ${Math.round(GEAR_GACHA.rates[i] * 1000) / 10}%`).join(' · ')} · 10연은 희귀 이상 1개 확정 · 방송이 끝나면 일반~희귀 장비가 드랍돼요</p>
      <div className="pull-row">
        <button className="btn gacha" data-tut="gear-up" onClick={() => go(1)}><b>1회</b><small>{gearPullCost(1, g) ? `🎟️${gearPullCost(1, g)}` : '첫 뽑기 무료!'}</small></button>
        <button className="btn gacha ten" onClick={() => go(10)}><b>10회</b><small>🎟️{gearPullCost(10)}</small></button>
      </div>
      {res && <GearGains list={res} />}
    </div>
  );
}
function LimitedTab({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const now = new Date();
  const shop = seasonLimited(now);
  const owned = LIMITED.filter((x) => g.gearLtd?.[x.id] && !shop.includes(x));
  const card = (d: LimitedGear, inShop: boolean) => {
    const o = g.gearLtd?.[d.id];
    const c = o ? ltdUpCost(o.lv) : null;
    return <div key={d.id} className="ltd-card">
      <div className="ltd-art"><img src={asset(GEAR_BY_ID[d.slot].icon)} alt="" /><span>{d.icon}</span></div>
      <b>{d.name}</b>
      <small>{GEAR_BY_ID[d.slot].name} · 장비 Lv.{ltdPower(o?.lv ?? 1)} · {BONUS_LABEL[d.bonus.kind]} +{d.bonus.val}%</small>
      <p>{d.desc}</p>
      {!o ? <button className="btn primary" disabled={!inShop} onClick={() => {
        let r = false; act((s) => { r = buyLtd(s, d.id); });
        if (r) { cue('ssr'); toast(`💎 ${d.name} 획득! 바로 장착했어요`); } else { cue('miss'); toast(`💎 스타 ${d.price.toLocaleString()} 필요`); }
      }}>💎 {d.price.toLocaleString()}</button> : <>
        <small>강화 Lv.{o.lv}/{LIMITED_RULES.maxLv}{equipped(g, d.slot) === d.id ? ' · 장착 중' : ''}</small>
        {o.lv < LIMITED_RULES.maxLv && <button className="btn small" onClick={() => {
          let r = false; act((s) => { r = upLtd(s, d.id); });
          if (r) cue('levelup'); else { cue('miss'); toast('💠 한계돌파석 · 💰 용돈이 부족해요'); }
        }}>강화 💠{c!.shards} · 💰{short(c!.money)}</button>}
        {equipped(g, d.slot) !== d.id && <button className="btn small" onClick={() => act((s) => equipGear(s, d.slot, d.id))}>장착</button>}
      </>}
    </div>;
  };
  return (
    <div className="ltd-tab">
      <p><b>✨ {seasonName(now)}</b> 운영진이 이번 달에만 내놓는 한정 장비예요. 다음 달이 되면 다른 장비로 바뀌어요. <span className="muted">보유 💎 {g.stars.toLocaleString()} · 💠 {g.shards ?? 0}</span></p>
      <div className="ltd-grid">{shop.map((d) => card(d, true))}</div>
      {owned.length > 0 && <><p className="muted">지난 시즌에 모은 한정 장비</p><div className="ltd-grid">{owned.map((d) => card(d, false))}</div></>}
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
export type MenuKey = 'channel' | 'book' | 'endings' | 'settings' | 'install' | 'title' | 'drawer' | 'cafe' | 'closet' | 'stage' | 'lesson';
export function MenuPage({ onOpen, badge = {} }: { onOpen: (k: MenuKey) => void; badge?: Partial<Record<MenuKey, number>> }) {
  const items: [MenuKey, string, string, string][] = [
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
