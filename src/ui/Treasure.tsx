// 보물창고: 모은 것들을 종류별로 (팬카드 · 세트 · 꾸미기 · 칭호 · 재화 · 아이템)
// 추억 도감(팬 사연 · 클립 · 일지)과는 따로: 도감은 '있었던 일', 보물창고는 '가진 것'
import { GEAR } from '../data/gear';
import { GRADES } from '../data/gearItems';
import { gearName } from '../game/gear';
import { useState } from 'react';
import { ALBUM_MILESTONES, CARD_SETS } from '../data/collection';
import { COS, SLOT_ICON, SLOT_LABEL, type Slot } from '../data/cosmetics';
import { BONUS_LABEL, CARD_DEF, CARD_IDS, FAN_BY_ID, RARITY_COLOR } from '../data/fans';
import { drawerItems } from '../game/closet';
import { albumClaimable, albumPct, claimAlbum, claimSet, owned, setProgress, storyOpen, titleList } from '../game/collection';
import { bonusMul, cardBonus, cardNextNeed, fanLv, fanMul, memberBonus } from '../game/progress';
import type { GameState, Rarity, Reward } from '../game/types';
import { Modal, RewardRow, asset, short } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';
import { SP, giftBlock, giftCost, giftFan } from '../game/spend';
import { BALANCE } from '../data/balance';

const FAN_NEED = BALANCE.fanGrowth.fanNeed;

type Tab = 'card' | 'set' | 'gear' | 'cos' | 'title' | 'item';
export function TreasureScreen({ g, act, got }: { g: GameState; act: Act; got: (r: Reward | null | undefined, title?: string) => void }) {
  const [tab, setTab] = useState<Tab>('card');
  const claimable = CARD_SETS.filter((x) => { const p = setProgress(g, x.id); return p.done && !p.claimed; }).length + albumClaimable(g).filter((m) => m.ok && !m.claimed).length;
  const cards = CARD_IDS.filter((id) => owned(g, id)).length;
  const cos = COS.filter((c) => g.wardrobe?.[c.id]).length;
  const titles = titleList(g);
  const tabs: [Tab, string, string, number][] = [
    ['card', '🎴 팬카드', `${cards}/${CARD_IDS.length}`, 0],
    ['set', '🃏 세트', `${CARD_SETS.filter((x) => setProgress(g, x.id).claimed).length}/${CARD_SETS.length}`, claimable],
    ['gear', '🎙️ 장비', `${Object.keys(g.gearBest ?? {}).length}/${GEAR.length * GRADES.length}`, 0],
    ['cos', '👗 꾸미기', `${cos}/${COS.length}`, 0],
    ['title', '🏅 칭호', `${titles.filter((t) => t.got).length}/${titles.length}`, 0],
    ['item', '🎒 재화', '', 0],
  ];
  return (
    <div className="treasure">
      <div className="seg">
        {tabs.map(([k, l, n, dot]) => (
          <button key={k} className={tab === k ? 'on' : ''} data-skin="tab_chip" onClick={() => { setTab(k); }}>{l}{n && <small className="seg-n">{n}</small>}{dot > 0 && <em className="seg-dot">{dot}</em>}</button>
        ))}
      </div>
      {tab === 'card' && <CardTab g={g} act={act} />}
      {tab === 'set' && <SetTab g={g} act={act} got={got} />}
      {tab === 'gear' && <GearBook g={g} />}
      {tab === 'cos' && <CosTab g={g} />}
      {tab === 'title' && <TitleTab g={g} act={act} />}
      {tab === 'item' && <ItemTab g={g} />}
    </div>
  );
}

/** 팬카드: 등급별로 걸러 보기, 가진 카드는 레벨 · 중복 · 응원단 보너스 */
function CardTab({ g, act }: { g: GameState; act: Act }) {
  const [r, setR] = useState<Rarity | 'all'>('all');
  const [sel, setSel] = useState<string | null>(null);
  const ids = CARD_IDS.filter((id) => r === 'all' || CARD_DEF[id].r === r).sort((a, b) => Number(owned(g, b)) - Number(owned(g, a)));
  return (
    <>
      <div className="rar-filter">
        {(['all', 'SSR', 'SR', 'R', 'N'] as const).map((k) => (
          <button key={k} className={r === k ? 'on' : ''} style={k !== 'all' ? { ['--rc' as string]: RARITY_COLOR[k] } : undefined} onClick={() => setR(k)}>
            {k === 'all' ? '전체' : k} <small>{CARD_IDS.filter((id) => (k === 'all' || CARD_DEF[id].r === k) && owned(g, id)).length}/{CARD_IDS.filter((id) => k === 'all' || CARD_DEF[id].r === k).length}</small>
          </button>
        ))}
      </div>
      <div className="book-grid">
        {ids.map((id) => {
          const c = g.cards[id];
          const d = CARD_DEF[id];
          return (
            <button key={id} className={'bcard r-' + d.r + (c ? '' : ' locked')} style={{ ['--rc' as string]: RARITY_COLOR[d.r] }} disabled={!c} onClick={() => { cue('card'); setSel(id); }}>
              <img src={asset('fan_' + id)} alt="" />
              <b>{c ? FAN_BY_ID[id].name : '???'}</b>
              <small>{c ? `${d.r} · Lv.${c.lv}` : d.r}{g.squad.includes(id) ? ' · 응원단' : ''}</small>
            </button>
          );
        })}
      </div>
      {sel && <CardModal g={g} act={act} id={sel} onClose={() => setSel(null)} />}
    </>
  );
}
function CardModal({ g, act, id, onClose }: { g: GameState; act: Act; id: string; onClose: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const fx = g.fanExp?.[id] ?? { lv: 1, xp: 0 };
  const d = CARD_DEF[id];
  const c = g.cards[id];
  const next = cardNextNeed(id, g);
  const set = CARD_SETS.find((x) => x.cards.includes(id));
  return (
    <Modal onClose={onClose} className="story-modal">
      <div className="story-head">
        <img src={asset('fan_' + id)} alt="" style={{ ['--rc' as string]: RARITY_COLOR[d.r] }} />
        <div>
          <small style={{ color: RARITY_COLOR[d.r] }}>{d.r} · {d.title}</small>
          <b>{FAN_BY_ID[id].name}</b>
          <span>응원단 보너스 · {BONUS_LABEL[d.kind]} +{Math.round(memberBonus(g, id) * bonusMul(d.kind) * 1000) / 10}% <small className="muted">(카드 {Math.round(cardBonus(id, c.lv) * bonusMul(d.kind) * 1000) / 10}% × 💜애청 Lv.{fanLv(g, id)} ×{fanMul(g, id).toFixed(2)})</small></span>
          <small className="muted">카드 Lv.{c.lv}{next ? ` · 다음 레벨까지 중복 ${next.need - next.have}장` : ' · 최대 레벨'}{set ? ` · ${set.icon} ${set.name}` : ''} · 사연 {storyOpen(g, id)}/3화 (추억 도감)</small>
        </div>
      </div>
      {c && <div className="fan-gift">
        <div><b>💜 애청 Lv.{fx.lv}</b><small>경험치 {fx.xp}/{fx.lv * FAN_NEED} · 응원단에 넣으면 애청 레벨만큼 보너스 ↑</small>
          <div className="pl-bar"><i style={{ width: `${Math.min(100, (fx.xp / (fx.lv * FAN_NEED)) * 100)}%` }} /></div></div>
        <button className="btn small" onClick={() => {
          const why = giftBlock(g, id); if (why) { cue('miss'); setMsg(why); return; }
          let r: ReturnType<typeof giftFan> = null; act((s) => { r = giftFan(s, id); });
          const res = r as ReturnType<typeof giftFan>;
          if (res) { cue(res.up ? 'levelup' : 'collect'); setMsg(res.up ? `💜 ${FAN_BY_ID[id].name}의 애청 레벨이 ${res.lv}로 올랐어요!` : `💖 ${FAN_BY_ID[id].name}에게 선물했어요 (+${SP.fanGift.xp})`); }
        }}>💖 선물 <small>💖 {giftCost(g, id).toLocaleString()}</small></button>
      </div>}
      {msg && <p className="muted center">{msg}</p>}
      <button className="btn primary" data-skin="btn_primary" onClick={onClose}>닫기</button>
    </Modal>
  );
}

/** 꾸미기: 칸(마이크 · 배경 · 의상)별로, 가진 것 · 장착 중 표시 */
function CosTab({ g }: { g: GameState }) {
  const slots = [...new Set(COS.map((c) => c.slot))] as Slot[];
  return (
    <div className="cos-tab">
      {slots.map((sl) => (
        <div key={sl} className="cos-group">
          <b className="cos-head">{SLOT_ICON[sl]} {SLOT_LABEL[sl]} <small>{COS.filter((c) => c.slot === sl && g.wardrobe?.[c.id]).length}/{COS.filter((c) => c.slot === sl).length}</small></b>
          <div className="cos-grid">
            {COS.filter((c) => c.slot === sl).map((c) => {
              const have = !!g.wardrobe?.[c.id];
              const on = Object.values(g.equip ?? {}).includes(c.id);
              return (
                <div key={c.id} className={'cos-item' + (have ? '' : ' locked') + (on ? ' on' : '')} style={{ ['--rc' as string]: RARITY_COLOR[c.r] }}>
                  <span className="ci">{have ? c.icon : '❔'}</span>
                  <b>{have ? c.name : '???'}</b>
                  <small>{c.r}{have ? ` · ${BONUS_LABEL[c.kind]} +${c.val}%` : ''}{c.char ? ` · ${c.char}` : ''}</small>
                  {on && <em>착용 중</em>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="muted center">꾸미기는 메뉴 → 꾸미기 뽑기에서 얻고 갈아입어요</p>
    </div>
  );
}

/** 재화 · 아이템 (예전 내 서랍. 꾸미기는 꾸미기 칸에) */
function ItemTab({ g }: { g: GameState }) {
  const items = drawerItems(g).filter((i) => !COS.some((c) => c.id === i.id));
  const [sel, setSel] = useState(items[0]?.id);
  const cur = items.find((i) => i.id === sel) ?? items[0];
  return (
    <div className="drawer">
      <div className="drawer-grid">
        {items.map((i) => (
          <button key={i.id} className={'dslot' + (i.id === cur.id ? ' on' : '')} onClick={() => { setSel(i.id); }}>
            <span className="di">{i.icon}</span><small>{i.name}</small><em>{short(i.n)}</em>
          </button>
        ))}
      </div>
      <div className="dinfo"><b>{cur.icon} {cur.name}</b> <i>x {cur.n.toLocaleString()}</i><p>{cur.desc}</p></div>
    </div>
  );
}

function SetTab({ g, act, got }: { g: GameState; act: Act; got: (r: Reward | null | undefined, title?: string) => void }) {
  const pct = albumPct(g);
  const ms = albumClaimable(g);
  return (
    <div className="set-tab">
      <div className="album">
        <div className="album-head"><b>팬카드 도감</b><span>{CARD_IDS.filter((id) => owned(g, id)).length}/{CARD_IDS.length} · {pct}%</span></div>
        <div className="album-bar"><i style={{ width: `${pct}%` }} />{ALBUM_MILESTONES.map((m) => <span key={m.pct} style={{ left: `${m.pct}%` }} />)}</div>
        <div className="album-ms">
          {ms.map((m) => (
            <button key={m.i} className={'btn small' + (m.ok && !m.claimed ? ' primary' : '')} disabled={!m.ok || m.claimed}
              onClick={() => { let r: Reward | null = null; act((s) => { r = claimAlbum(s, m.i); }); got(r, `도감 ${m.pct}% 달성!`); }}>
              {m.claimed ? '✓' : ''} {m.pct}%
            </button>
          ))}
        </div>
      </div>
      {CARD_SETS.map((x) => {
        const p = setProgress(g, x.id);
        return (
          <div key={x.id} className={'cset' + (p.claimed ? ' done' : p.done ? ' ready' : '')}>
            <div className="cset-head">
              <b>{x.icon} {x.name}</b>
              <small>{p.have}/{p.need} · 완성하면 {BONUS_LABEL[x.kind]} +{Math.round(x.pct * 100 * (x.kind === 'quality' ? 0.5 : 1))}% 영구 · 칭호</small>
            </div>
            <div className="cset-cards">
              {x.cards.map((id) => (
                <span key={id} className={owned(g, id) ? 'on' : ''} style={{ ['--rc' as string]: RARITY_COLOR[CARD_DEF[id].r] }} title={owned(g, id) ? FAN_BY_ID[id].name : '???'}>
                  <img src={asset('fan_' + id)} alt="" />
                </span>
              ))}
            </div>
            <div className="cset-foot">
              <RewardRow r={x.reward} />
              {p.claimed ? <em>✓ 완성</em> : (
                <button className="btn small primary" data-skin="btn_primary" disabled={!p.done}
                  onClick={() => { let r: Reward | null = null; act((s) => { r = claimSet(s, x.id); }); got(r, `${x.name} 완성!`); }}>받기</button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TitleTab({ g, act }: { g: GameState; act: Act }) {
  const list = titleList(g);
  const have = list.filter((t) => t.got).length;
  return (
    <div className="title-tab">
      <p className="count">칭호 {have}/{list.length} · 단 칭호는 이름 옆과 합방 대기실에 보여요</p>
      <div className="title-list">
        {list.map((t) => (
          <button key={t.id} className={'ttl' + (t.got ? '' : ' lock') + (g.title === t.id ? ' on' : '')} disabled={!t.got}
            onClick={() => { cue('tap'); act((s) => { s.title = s.title === t.id ? null : t.id; }); }}>
            <span>{t.got ? t.icon : '🔒'}</span>
            <div><b>{t.got ? t.name : '???'}</b><small>{t.how}</small></div>
            {g.title === t.id && <em>달고 있음</em>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 장비 도감: 칸 × 등급 최고 업글 기록 (좋은 줄 · 좋은 줄 · 나쁜 줄) */
function GearBook({ g }: { g: GameState }) {
  const best = g.gearBest ?? {};
  return (
    <div className="gear-book">
      <p className="count">업글 기록 {Object.keys(best).length}/{GEAR.length * GRADES.length} · 칸 × 등급마다 가장 잘 깎은 결과</p>
      <table>
        <thead><tr><th />{GRADES.map((G) => <th key={G.id} style={{ color: G.color }}>{G.name}</th>)}</tr></thead>
        <tbody>{GEAR.map((d) => (
          <tr key={d.id}>
            <th><img src={asset(d.icon)} alt="" />{d.name}</th>
            {GRADES.map((G, i) => { const r = best[`${d.id}:${i}`]; return <td key={G.id} className={r ? 'on' : ''} style={{ ['--gc' as string]: G.color }} title={gearName(d.id, i)}>{r ? r.join(' · ') : '—'}</td>; })}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
