// ⭐ 성장: 뽑기로 얻은 것(팬카드 · 신의상 · 동료 · 장비 칸)을 레벨(하트) → 별(별조각) → 등급(한계돌파석)으로 키운다
import { useState } from 'react';
import type { GameState } from '../game/types';
import { GROWTH } from '../data/growth';
import { RARITY_COLOR } from '../data/fans';
import { canGrade, canLevel, canStar, lvCost, nextAction, power, shardNeed, starNeed, stepOf, gradeNext, type Domain } from '../game/growth';
import { DOMAIN_LABEL, grow, growables, type Growable } from '../game/grow';
import { ReactionPortrait, asset, short } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

const DOMAINS: Domain[] = ['card', 'look', 'crew', 'gear'];
const DOMAIN_ICON: Record<Domain, string> = { card: '🎴', look: '👗', crew: '🤝', gear: '🎙️' };
/** 힘 표시: 영역마다 눈금이 달라 '지금 / 처음' 배율로 보여 준다 */
const powerText = (it: Growable) => {
  const now = power(it.domain, it.g), base = power(it.domain, { grade: it.base, star: 1, lv: 1 });
  return it.domain === 'card' ? `응원단 보너스 ${now.toFixed(1)}%` : it.domain === 'crew' ? `동료 세기 ${now.toFixed(1)}` : `효과 ×${(now / base).toFixed(2)}`;
};

function Stars({ n }: { n: number }) {
  return <span className="gr-stars" aria-label={`${n}성`}>{Array.from({ length: GROWTH.maxStar }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>★</i>)}</span>;
}
function Row({ g, it, act, toast }: { g: GameState; it: Growable; act: Act; toast: (m: string) => void }) {
  const [pop, setPop] = useState(0);
  const x = it.g, next = nextAction(x);
  const run = (what: 'lv' | 'star' | 'grade', why: string) => {
    let ok = false;
    act((s) => { ok = grow(s, it.domain, it.id, what); });
    if (ok) { cue(what === 'lv' ? 'pop' : what === 'star' ? 'bonus' : 'slam'); setPop((p) => p + 1); } else { cue('miss'); toast(why); }
  };
  return <div className={'gr-row r-' + x.grade} style={{ ['--rc' as string]: RARITY_COLOR[x.grade] }}>
    <div className="gr-pic">{it.sheet || (it.char && it.domain === 'look') ? <ReactionPortrait char={it.char!} sheet={it.sheet} thumb /> : it.img ? <img src={asset(it.img)} alt="" /> : <i>{it.icon}</i>}</div>
    <div className="gr-main">
      <b>{it.name} <em className="gr-grade">{x.grade}</em></b>
      <span key={pop} className="gr-level"><Stars n={x.star} /> Lv.{x.lv}<small>{stepOf(x)}/25단계</small></span>
      <small className="gr-pow">{powerText(it)}</small>
      <span className="gr-frag"><i style={{ width: `${Math.min(100, (x.frag / (x.star < GROWTH.maxStar ? starNeed(x) : 1)) * 100)}%` }} /><small>✨ 별조각 {x.frag}{x.star < GROWTH.maxStar ? ` / ${starNeed(x)}` : ''}</small></span>
    </div>
    <div className="gr-act">
      {next === 'lv' && <button className={'btn small' + (canLevel(g, x) ? ' primary' : '')} onClick={() => run('lv', `💖 하트 ${lvCost(x).toLocaleString()} 필요`)}>레벨 업<small>💖 {short(lvCost(x))}</small></button>}
      {next === 'star' && <button className={'btn small' + (canStar(x) ? ' primary' : '')} onClick={() => run('star', `✨ 별조각 ${starNeed(x)}개 필요 (중복 · 뽑기로 모아요)`)}>★ 올리기<small>✨ {x.frag}/{starNeed(x)}</small></button>}
      {next === 'grade' && <button className={'btn small' + (canGrade(g, x) ? ' primary' : '')} onClick={() => run('grade', `💠 한계돌파석 ${shardNeed(x)}개 필요`)}>{x.grade} → {gradeNext(x)}<small>💠 {g.shards ?? 0}/{shardNeed(x)}</small></button>}
      {next === 'max' && <button className="btn small" disabled>최고 단계</button>}
    </div>
  </div>;
}

export function GrowthCenter({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [dom, setDom] = useState<Domain>('card');
  const list = growables(g, dom).sort((a, b) => (nextAction(b.g) === 'max' ? -1 : 0) - (nextAction(a.g) === 'max' ? -1 : 0) || stepOf(b.g) - stepOf(a.g));
  return <div className="growth">
    <div className="gr-head">
      <p>뽑기로 얻은 것은 <b>레벨(💖 하트) → 별(✨ 별조각)</b>로 5성 5레벨(25단계)까지, 그 뒤엔 <b>💠 한계돌파석</b>으로 등급을 R → SR → SSR 올려요.</p>
      <span className="gr-wallet">💖 {short(g.hearts)} · 💠 {g.shards ?? 0}</span>
    </div>
    <nav className="gr-tabs">{DOMAINS.map((d) => <button key={d} type="button" className={d === dom ? 'on' : ''} onClick={() => setDom(d)}>{DOMAIN_ICON[d]} {DOMAIN_LABEL[d]}</button>)}</nav>
    <div className="gr-list">{list.length ? list.map((it) => <Row key={it.id} g={g} it={it} act={act} toast={toast} />) : <p className="note">아직 키울 것이 없어요. 뽑기에서 만나요!</p>}</div>
  </div>;
}
