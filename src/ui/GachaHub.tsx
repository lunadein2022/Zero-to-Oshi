// 뽑기 메뉴: 종류 탭(버튜버 신의상 · 버생현생 장비 · 동료 · 응원단)과 배너. 배너는 src/data/gacha.ts 에 한 줄씩 (시즌 뽑기도 같은 방식)
// 응원단 탭은 예전 팬카드 뽑기 화면(응원단 칸 · 도감 · 연출)을 그대로 쓴다 (Pages.tsx GachaPage)
import { useState } from 'react';
import type { GameState, Rarity } from '../game/types';
import { GACHA_KINDS, type Banner, type GachaKind } from '../data/gacha';
import { COS } from '../data/cosmetics';
import { CHAR_BY_ID } from '../data/characters';
import { CREW } from '../data/crew';
import { RARITY_COLOR } from '../data/fans';
import { GROWTH } from '../data/growth';
import { GRADES } from '../data/gearItems';
import { bannersOf, costOf, pityLeft, pullBanner, pullBlock, type GachaResult } from '../game/gacha';
import { dupNeed, getGrowth } from '../game/growth';
import { clv } from '../game/progress';
import { activeEvents } from '../events/runtime';
import { ReactionPortrait, asset, short } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

const RAR: Rarity[] = ['SSR', 'SR', 'R', 'N'];
const payText = (c: { tickets: number; gems: number; hearts?: number }) => [c.hearts ? `💖 ${c.hearts.toLocaleString()}` : '', c.tickets ? `🎫 ${c.tickets}` : '', c.gems ? `💎 ${c.gems.toLocaleString()}` : ''].filter(Boolean).join(' + ');
const pct = (p: number) => `${Math.round(p * 1000) / 10}%`;
/** 등급 이름: 장비는 일반 · 고급 · 희귀 · 영웅 */
const rarName = (kind: GachaKind, r: Rarity) => (kind === 'gear' ? GRADES[{ N: 0, R: 1, SR: 2, SSR: 3 }[r]].name : r);
const WHAT: Record<GachaKind, Record<Rarity, string>> = {
  outfit: { SSR: '클로즈베타 기념 신의상', SR: '전신 신의상', R: '마이크 · 배경', N: '하트 꾸러미' }, // 중복은 개수를 센다
  gear: { SSR: '영웅 장비 (지금 세대)', SR: '희귀 장비', R: '고급 장비', N: '일반 장비' },
  crew: { SSR: `동료 중복 +${GROWTH.crewDup.SSR}`, SR: `동료 중복 +${GROWTH.crewDup.SR}`, R: `동료 중복 +${GROWTH.crewDup.R}`, N: `동료 중복 +${GROWTH.crewDup.N}` },
  squad: { SSR: 'SSR 팬카드', SR: 'SR 팬카드', R: 'R 팬카드', N: 'N 팬카드' },
};

export type GachaTab = GachaKind | 'grow';
export function GachaTabs({ tab, onTab }: { tab: GachaTab; onTab: (k: GachaTab) => void }) {
  return <nav className="gs-tabs" aria-label="뽑기 종류">
    {GACHA_KINDS.map((k) => <button key={k.id} type="button" className={tab === k.id ? 'on' : ''} onClick={() => { cue('tap'); onTab(k.id); }}>
      <span>{k.icon}</span><b>{k.name}</b><small>뽑기</small>
    </button>)}
    <button type="button" className={'grow' + (tab === 'grow' ? ' on' : '')} onClick={() => { cue('tap'); onTab('grow'); }}><span>⭐</span><b>성장</b><small>레벨 · 별 · 등급</small></button>
  </nav>;
}

function Featured({ g, b }: { g: GameState; b: Banner }) {
  if (b.kind === 'outfit') {
    const list = COS.filter((c) => c.banner === b.id);
    return <div className="gs-feat outfit">{list.map((c) => {
      const own = !!g.wardrobe?.[c.id];
      return <figure key={c.id} className={own ? 'own' : ''} title={c.name}>
        <ReactionPortrait char={c.char!} sheet={c.sheet} thumb />
        <figcaption><b>{CHAR_BY_ID[c.char!]?.name}</b><small>{c.name}</small>{own && <em>보유</em>}</figcaption>
      </figure>;
    })}</div>;
  }
  if (b.kind === 'crew') return <div className="gs-feat crew">{CREW.map((d) => {
    const lv = clv(g, d.id), gr = getGrowth(g, 'crew', d.id);
    return <figure key={d.id} className={lv ? 'own' : 'off'}>
      <img src={asset(d.icon)} alt="" />
      <figcaption><b>{d.role} {d.name}</b><small>{!gr ? d.join : `${gr.grade} ★${gr.star} · 칸 ${gr.lv}/5 · 중복 ${gr.dup}/${dupNeed(gr)}`}</small></figcaption>
    </figure>;
  })}</div>;
  if (b.kind === 'gear') return <div className="gs-feat gear">{GRADES.map((G) => <figure key={G.id} style={{ ['--gc' as string]: G.color }}><b>{G.name}</b><small>줄 {G.cells}칸</small></figure>).reverse()}</div>;
  return null;
}

function BannerPanel({ g, b, act, toast }: { g: GameState; b: Banner; act: Act; toast: (m: string) => void }) {
  const [res, setRes] = useState<GachaResult[] | null>(null);
  const left = pityLeft(g, b);
  const pick = activeEvents().find((e) => e.def.hooks.rateUp?.(e.cfg)?.pool === (b.kind === 'outfit' ? 'cos' : b.kind === 'squad' ? 'fan' : '-'));
  const run = (n: 1 | 10) => {
    const why = pullBlock(g, b.id, n);
    if (why) { cue('miss'); toast(why); return; }
    let r: GachaResult[] | null = null;
    act((s) => { r = pullBanner(s, b.id, n); });
    const got = r as GachaResult[] | null;
    if (!got) return;
    cue(got.some((x) => x.r === 'SSR') ? 'slam' : got.some((x) => x.r !== 'N' && x.r !== 'R') ? 'fanfare' : 'collect');
    if (got.some((x) => x.r === 'SSR')) cue('fanfare');
    if (got.some((x) => x.r === 'SSR')) cue('shower', 1);
    setRes(got);
  };
  const c1 = costOf(g, b, 1), c10 = costOf(g, b, 10);
  return <section className={'gs-banner k-' + b.kind}>
    <header>{b.tag && <small className="gs-tag">{b.tag}</small>}<h3>{b.name}</h3><p>{b.desc}</p>{pick && <small className="gh-pick">{pick.def.icon} {pick.def.desc(pick.cfg)}</small>}</header>
    <Featured g={g} b={b} />
    <div className="gs-info">
      <table className="gh-rates"><tbody>{RAR.map((r) => <tr key={r}><th style={{ color: RARITY_COLOR[r] }}>{rarName(b.kind, r)}</th><td>{pct(b.rates.find(([x]) => x === r)?.[1] ?? 0)}</td><td><small>{WHAT[b.kind][r]}</small></td></tr>)}</tbody></table>
      <div className="gh-pity"><span>{rarName(b.kind, 'SSR')} 확정까지</span><i><em style={{ width: `${((b.pity - left) / b.pity) * 100}%` }} /></i><b>{left}회</b></div>
      {b.tenSR && <small className="gh-note">10회 뽑기는 {rarName(b.kind, 'SR')} 이상 1개 확정</small>}
    </div>
    <div className="gs-pull">
      <span className="gs-wallet">{b.kind === 'gear' ? <>💖 하트 {short(g.hearts)} · 💎 보석 {short(g.gems ?? 0)} <small>(하트부터 써요)</small></> : <>🎫 뽑기권 {g.tickets} · 💎 보석 {short(g.gems ?? 0)} <small>(뽑기권부터 써요)</small></>}</span>
      <button className="btn" onClick={() => run(1)}>1회<small>{payText(c1)}</small></button>
      <button className="btn primary" onClick={() => run(10)}>10회<small>{payText(c10)}</small></button>
    </div>
    {res && <div className="gs-res" onClick={() => setRes(null)}>
      {res.map((x, i) => <span key={i} className={'gs-item r-' + x.r} style={{ ['--rc' as string]: RARITY_COLOR[x.r], animationDelay: `${i * 60}ms` }}>
        {x.sheet || (x.char && x.r === 'SR') ? <ReactionPortrait char={x.char!} sheet={x.sheet} thumb /> : x.img ? <img src={asset(x.img)} alt="" /> : <i>{x.icon}</i>}
        <b>{x.name}</b><small>{rarName(b.kind, x.r)}{x.note ? ` · ${x.note}` : ''}</small>{x.isNew && <em>NEW</em>}
      </span>)}
      <small className="gs-close">눌러서 닫기</small>
    </div>}
  </section>;
}

/** 탭 하나의 배너들 (응원단 제외) */
export function GachaShop({ g, kind, act, toast }: { g: GameState; kind: GachaKind; act: Act; toast: (m: string) => void }) {
  const list = bannersOf(kind);
  return <div className="gacha-shop">
    {list.length ? list.map((b) => <BannerPanel key={b.id} g={g} b={b} act={act} toast={toast} />) : <p className="note">지금 열린 뽑기가 없어요. 다음 시즌을 기다려 주세요!</p>}
  </div>;
}
