// 뽑기 한눈에: 팬카드 · 꾸미기 · 장비를 한 줄에 나란히. 확률 · 비용 · 천장 · 등급별 모은 수 · 진행 중 픽업을 숨김 없이 보여 준다
import { useState } from 'react';
import type { GameState, Rarity } from '../game/types';
import { CARD_DEF, CARD_IDS, FAN_CARD_RATES, GACHA, RARITY_COLOR } from '../data/fans';
import { COS, COS_BY_ID, COS_RATES } from '../data/cosmetics';
import { GEAR_DROP, GEAR_SHOP, GRADES } from '../data/gearItems';
import { cosPull } from '../game/closet';
import { crisisBlocks } from '../game/crisis';
import { shopOpen } from '../game/gear';
import { activeEvents } from '../events/runtime';
import { short } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

const RARITIES: Rarity[] = ['SSR', 'SR', 'R', 'N'];
const pct = (p: number) => `${Math.round(p * 1000) / 10}%`;
const rateOf = (rates: [Rarity, number][], r: Rarity) => rates.find(([x]) => x === r)?.[1] ?? 0;

function RateTable({ rates, owned, total }: { rates: [Rarity, number][]; owned: (r: Rarity) => number; total: (r: Rarity) => number }) {
  return <table className="gh-rates"><tbody>
    {RARITIES.map((r) => <tr key={r}>
      <th style={{ color: RARITY_COLOR[r] }}>{r}</th>
      <td>{pct(rateOf(rates, r))}</td>
      <td className="gh-own"><i style={{ width: `${(owned(r) / Math.max(1, total(r))) * 100}%`, background: RARITY_COLOR[r] }} /><small>{owned(r)}/{total(r)}</small></td>
    </tr>)}
  </tbody></table>;
}

/** 뽑기 탭 맨 위: 세 가지 뽑기를 한눈에 */
export function GachaHub({ g, act, onGear, toast }: { g: GameState; act: Act; onGear: () => void; toast: (m: string) => void }) {
  const [cosGot, setCosGot] = useState<{ id: string; isNew: boolean }[] | null>(null);
  const pickups = activeEvents().filter((e) => e.def.hooks.rateUp?.(e.cfg));
  const fanPick = pickups.find((e) => e.def.hooks.rateUp?.(e.cfg)?.pool === 'fan');
  const cosPick = pickups.find((e) => e.def.hooks.rateUp?.(e.cfg)?.pool === 'cos');
  const pity = 50 - ((g.pulls ?? 0) % 50);
  const cosLocked = crisisBlocks(g, 'cosPull');
  const runCos = (n: 1 | 10) => {
    let r: { id: string; isNew: boolean }[] | null = null;
    act((s) => { r = cosPull(s, n); });
    if (r) { cue('reveal'); setCosGot(r); } else { cue('miss'); toast(cosLocked ? '💸 생활비 연체 중에는 꾸미기 뽑기를 할 수 없어요' : `💖 하트 ${GACHA.cosCost * (n === 10 ? 9 : 1)} 필요`); }
  };
  const bag = g.gearBag ?? [];
  const drop = GEAR_DROP.rates[Math.min(6, Math.max(1, g.chapter))];
  return (
    <div className="gacha-hub" aria-label="뽑기 한눈에">
      <section className="gh-card">
        <header><b>🎴 팬카드</b><small>응원단 · 콘서트 팀</small></header>
        <p className="gh-cost">🎫 뽑기권 1장 또는 💎 {GACHA.pullStar} · 10회 💎 {GACHA.pullStar * 9}<span>보유 🎫 {g.tickets} · 💎 {short(g.stars)}</span></p>
        <RateTable rates={FAN_CARD_RATES} owned={(r) => CARD_IDS.filter((id) => CARD_DEF[id].r === r && g.cards[id]).length} total={(r) => CARD_IDS.filter((id) => CARD_DEF[id].r === r).length} />
        <div className="gh-pity"><span>SSR 확정까지</span><i><em style={{ width: `${((50 - pity) / 50) * 100}%` }} /></i><b>{pity}회</b></div>
        <small className="gh-note">10회는 SR 이상 1장 확정 · 중복은 카드 Lv 업</small>
        {fanPick && <small className="gh-pick">{fanPick.def.icon} {fanPick.def.desc(fanPick.cfg)}</small>}
      </section>
      <section className="gh-card">
        <header><b>👗 꾸미기</b><small>의상 · 헤어 · 마이크 · 배경</small></header>
        <p className="gh-cost">💖 하트 {GACHA.cosCost} · 10회 {GACHA.cosCost * 9}<span>보유 💖 {short(g.hearts)}</span></p>
        <RateTable rates={COS_RATES} owned={(r) => COS.filter((c) => c.r === r && g.wardrobe?.[c.id]).length} total={(r) => COS.filter((c) => c.r === r).length} />
        {cosPick && <small className="gh-pick">{cosPick.def.icon} {cosPick.def.desc(cosPick.cfg)}</small>}
        <div className="gh-btns">
          <button className="btn small" disabled={cosLocked} onClick={() => runCos(1)}>1회</button>
          <button className="btn small primary" disabled={cosLocked} onClick={() => runCos(10)}>10회</button>
        </div>
        {cosGot && <div className="gh-got">{cosGot.map((x, i) => { const d = COS_BY_ID[x.id]; return <span key={i} style={{ borderColor: RARITY_COLOR[d.r] }} title={d.name}>{d.icon}<i>{d.r}</i>{x.isNew && <em>NEW</em>}</span>; })}</div>}
      </section>
      <section className="gh-card">
        <header><b>🎙️ 장비</b><small>뽑기 없음 · 방송 드랍 + 상점</small></header>
        <p className="gh-cost">방송이 끝나면 업글 전 장비 {GEAR_DROP.base}개 (S · A 방송 +{GEAR_DROP.goodGrade})<span>가방 {bag.length}개</span></p>
        <table className="gh-rates"><tbody>
          {GRADES.map((G, i) => <tr key={G.id}>
            <th style={{ color: G.color }}>{G.name}</th>
            <td>{i < 3 ? pct(drop[i] ?? 0) : '콘서트'}</td>
            <td><small>{shopOpen(g, i) ? `상점 ${short(GEAR_SHOP.money[i])}원` : `상점 Lv.${GEAR_SHOP.shopSsrLv}`}</small></td>
          </tr>)}
        </tbody></table>
        <button className="btn small" onClick={onGear}>장비 업글로</button>
      </section>
    </div>
  );
}
