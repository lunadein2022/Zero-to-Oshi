// ⭐ 성장: 뽑기로 얻은 것(팬카드 · 신의상 · 동료)을 레벨업(💖 하트 · 중복) → 별 완성(💠) → 승급(💠 N → R → SR → SSR)
// 장비는 🔧 장비 공방(장비 탭)에서 재료 장비로 키운다
import { useState } from 'react';
import type { GameState } from '../game/types';
import { RARITY_COLOR } from '../data/fans';
import { capBlock, canGrade, canLevel, canLevelDup, canStar, dupNeed, gradeCost, gradeNext, lvCost, nextAction, posOf, power, starCost, stepsGrown, type Domain } from '../game/growth';
import { DOMAIN_LABEL, grow, growables, type Growable } from '../game/grow';
import { ReactionPortrait, asset, short } from './common';
import { StarSegs } from './Workshop';
import { ovLv } from '../game/mylevel';
import { cue } from './cue';
import type { Act } from './Sheets';

const DOMAINS: Domain[] = ['card', 'look', 'crew'];
const DOMAIN_ICON: Record<Domain, string> = { card: '🎴', look: '👗', crew: '🤝', gear: '🎙️' };
/** 힘 표시: 영역마다 눈금이 달라 '지금 / 처음' 배율로 보여 준다 */
const powerText = (it: Growable) => {
  const now = power(it.domain, it.g), base = power(it.domain, { grade: it.base, star: 0, lv: 0 });
  return it.domain === 'card' ? `응원단 보너스 ${now.toFixed(1)}%` : it.domain === 'crew' ? `동료 세기 ${now.toFixed(1)}` : `효과 ×${(now / base).toFixed(2)}`;
};

function Row({ g, it, act, toast }: { g: GameState; it: Growable; act: Act; toast: (m: string) => void }) {
  const [pop, setPop] = useState(0);
  const x = it.g, next = nextAction(x);
  const run = (what: 'lv' | 'dup' | 'star' | 'grade', why: string) => {
    let ok = false;
    act((s) => { ok = grow(s, it.domain, it.id, what); });
    if (ok) { cue(what === 'lv' || what === 'dup' ? 'pop' : what === 'star' ? 'bonus' : 'slam'); setPop((p) => p + 1); if (what === 'star' || what === 'grade') toast('🛠️ 업글쿠폰이 우편으로 와요'); } else { cue('miss'); toast(why); }
  };
  return <div className={'gr-row r-' + x.grade} style={{ ['--rc' as string]: RARITY_COLOR[x.grade] }}>
    <div className="gr-pic">{it.sheet || (it.char && it.domain === 'look') ? <ReactionPortrait char={it.char!} sheet={it.sheet} thumb /> : it.img ? <img src={asset(it.img)} alt="" /> : <i>{it.icon}</i>}</div>
    <div className="gr-main">
      <b>{it.name} <em className="gr-grade">{x.grade}</em></b>
      <span key={pop} className="gr-level"><StarSegs star={x.star} lv={x.lv} /><small>{posOf(x)}/20칸 · 키운 단계 {stepsGrown(x)}</small></span>
      <small className="gr-pow">{powerText(it)}</small>
      <span className="gr-frag"><i style={{ width: `${Math.min(100, (x.dup / dupNeed(x)) * 100)}%` }} /><small>중복 {x.dup}/{dupNeed(x)} → 무료 레벨업</small></span>
    </div>
    <div className="gr-act">
      {next === 'lv' && canLevelDup(x) && <button className="btn small primary" onClick={() => run('dup', '')}>무료 레벨업<small>중복 {dupNeed(x)}개</small></button>}
      {next === 'lv' && <button className={'btn small' + (canLevel(g, x) && !canLevelDup(x) ? ' primary' : '')} onClick={() => run('lv', `💖 하트 ${lvCost(x).toLocaleString()} 필요`)}>레벨업<small>💖 {short(lvCost(x))}</small></button>}
      {next === 'star' && <button className={'btn small' + (canStar(g, x) ? ' primary' : '')} onClick={() => run('star', capBlock(g, x) ?? `💠 한계돌파석 ${starCost(x)}개 필요 (합방 · 콘서트 · 팬미팅)`)}>★{x.star + 1} 완성<small>💠 {g.shards ?? 0}/{starCost(x)}</small></button>}
      {next === 'grade' && <button className={'btn small' + (canGrade(g, x) ? ' primary' : '')} onClick={() => run('grade', capBlock(g, x) ?? `💠 한계돌파석 ${gradeCost(x)}개 필요`)}>{x.grade} → {gradeNext(x)}<small>💠 {g.shards ?? 0}/{gradeCost(x)}</small></button>}
      {next === 'max' && <button className="btn small" disabled>최고 단계</button>}
    </div>
  </div>;
}

export function GrowthCenter({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [dom, setDom] = useState<Domain>('card');
  const list = growables(g, dom).sort((a, b) => Number(nextAction(a.g) === 'max') - Number(nextAction(b.g) === 'max') || posOf(b.g) - posOf(a.g) || b.g.lv - a.g.lv);
  return <div className="growth">
    <div className="gr-head">
      <p><b>레벨업(💖 하트) 1번 = 별 1/5칸</b>. 올린 별은 👑 내 레벨({ovLv(g)})까지. 다섯 칸이 차면 <b>💠 한계돌파석</b>으로 별을 완성하고, 5성이면 💠로 승급해요 (N → R → SR → SSR). 중복은 개수를 세서 모이면 무료 레벨업. 장비는 🔧 장비 공방에서 키워요.</p>
      <span className="gr-wallet">💖 {short(g.hearts)} · 💠 {g.shards ?? 0} · 🛠️ {g.coupons ?? 0}</span>
    </div>
    <nav className="gr-tabs">{DOMAINS.map((d) => <button key={d} type="button" className={d === dom ? 'on' : ''} onClick={() => setDom(d)}>{DOMAIN_ICON[d]} {DOMAIN_LABEL[d]}</button>)}</nav>
    <div className="gr-list">{list.length ? list.map((it) => <Row key={it.id} g={g} it={it} act={act} toast={toast} />) : <p className="note">아직 키울 것이 없어요. 뽑기에서 만나요!</p>}</div>
  </div>;
}
