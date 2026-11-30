// 추억 도감: 팬 · 사연 / 세트(도감 달성 보상) / 칭호 / 클립 / 일지
import { useState } from 'react';
import { ALBUM_MILESTONES, CARD_SETS } from '../data/collection';
import { BONUS_LABEL, CARD_DEF, CARD_IDS, FAN_BY_ID, RARITY_COLOR } from '../data/fans';
import { STORY_HOW, albumClaimable, albumPct, claimAlbum, claimSet, markStoryRead, owned, setProgress, storyOpen, storyText, storyUnread, titleList } from '../game/collection';
import { fanRarity } from '../game/realtime';
import type { GameState, Reward, Topic } from '../game/types';

const TOPIC_ICON: Record<Topic, string> = { talk: '🗯️', game: '🎮', song: '🎤' };
import { Modal, RewardRow, asset, short } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

type Tab = 'fan' | 'set' | 'title' | 'clip' | 'log';
export function CollectionScreen({ g, act, got }: { g: GameState; act: Act; got: (r: Reward | null | undefined, title?: string) => void }) {
  const [tab, setTab] = useState<Tab>('fan');
  const [story, setStory] = useState<string | null>(null);
  const claimable = CARD_SETS.filter((x) => { const p = setProgress(g, x.id); return p.done && !p.claimed; }).length + albumClaimable(g).filter((m) => m.ok && !m.claimed).length;
  const unread = CARD_IDS.filter((id) => storyUnread(g, id)).length;
  const tabs: [Tab, string, number][] = [['fan', '💌 팬 · 사연', unread], ['set', '🃏 세트', claimable], ['title', '🏅 칭호', 0], ['clip', '🎬 클립', 0], ['log', '📖 일지', 0]];
  return (
    <div className="collection">
      <div className="seg">
        {tabs.map(([k, l, n]) => (
          <button key={k} className={tab === k ? 'on' : ''} data-skin="tab_chip" onClick={() => { setTab(k); }}>{l}{n > 0 && <em className="seg-dot">{n}</em>}</button>
        ))}
      </div>
      {tab === 'fan' && <FanTab g={g} onOpen={(id) => { setStory(id); act((s) => markStoryRead(s, id)); }} />}
      {tab === 'set' && <SetTab g={g} act={act} got={got} />}
      {tab === 'title' && <TitleTab g={g} act={act} />}
      {tab === 'clip' && (
        <div className="clips">
          {g.clips.length === 0 && <p className="muted center">🎬 저녁에 클립 편집을 해 보세요</p>}
          {[...g.clips].reverse().slice(0, 30).map((c) => (
            <div key={c.id} className="clip">
              <div className="clip-thumb" style={{ backgroundImage: `url(${asset('bg_room' + Math.min(3, Math.max(0, g.chapter - 1)))})` }}>
                <img src={asset(`avatar_${c.outfit}_${c.expr === 'heart' ? 'happy' : c.expr}`)} alt="" />
                <span>▶ {short(c.views)}</span>
                {c.grade && <em className={'g-' + c.grade}>{c.grade}</em>}
              </div>
              <b>{c.title}</b>
            </div>
          ))}
        </div>
      )}
      {tab === 'log' && (
        <div className="list">
          {[...g.logs].reverse().slice(0, 40).map((l, i) => (
            <div key={i} className={'log' + (l.topic ? '' : ' rest')}>
              <b>D{l.day}</b> <span>{l.topic ? TOPIC_ICON[l.topic] : '😴'}</span>
              {l.grade && <em className={'g-' + l.grade}>{l.grade}</em>}
              <span className="log-t">{l.sceneTitle}</span>
              {l.topic && <small>👁{short(l.peak)} 💜{l.newFollowers >= 0 ? '+' : ''}{short(l.newFollowers)}</small>}
            </div>
          ))}
        </div>
      )}
      {story && <StoryModal g={g} id={story} onClose={() => setStory(null)} />}
    </div>
  );
}

/** 팬 목록: 만났거나 카드가 있으면 이름 · 사연 진행, 아니면 실루엣 */
function FanTab({ g, onOpen }: { g: GameState; onOpen: (id: string) => void }) {
  const ids = CARD_IDS;
  const known = ids.filter((id) => storyOpen(g, id) > 0).length;
  return (
    <>
      <p className="count">만난 팬 {known}/{ids.length} · 사연 {ids.reduce((a, id) => a + storyOpen(g, id), 0)}/{ids.length * 3}화</p>
      <div className="book-grid">
        {ids.map((id) => {
          const nf = FAN_BY_ID[id];
          const f = g.fans[id];
          const open = storyOpen(g, id);
          const r = g.cards[id] ? CARD_DEF[id].r : f ? fanRarity(f.visits.length, f.rel) : CARD_DEF[id].r;
          return (
            <button key={id} className={'bcard r-' + r + (open ? '' : ' locked')} style={{ ['--rc' as string]: RARITY_COLOR[r] }} disabled={!open} onClick={() => { cue('card'); onOpen(id); }}>
              <img src={asset('fan_' + id)} alt="" />
              <b>{open ? nf.name : '???'}</b>
              {open > 0 && <small>📖 {open}/3{g.cards[id] ? ` · Lv.${g.cards[id].lv}` : ''}</small>}
              {storyUnread(g, id) && <i className="new-dot">NEW</i>}
            </button>
          );
        })}
      </div>
    </>
  );
}

function StoryModal({ g, id, onClose }: { g: GameState; id: string; onClose: () => void }) {
  const nf = FAN_BY_ID[id];
  const d = CARD_DEF[id];
  const open = storyOpen(g, id);
  const f = g.fans[id];
  return (
    <Modal onClose={onClose} className="story-modal">
      <div className="story-head">
        <img src={asset('fan_' + id)} alt="" style={{ ['--rc' as string]: RARITY_COLOR[d.r] }} />
        <div>
          <small style={{ color: RARITY_COLOR[d.r] }}>{d.r} · {d.title}</small>
          <b>{nf.name}</b>
          <span>{nf.desc}</span>
          <small className="muted">{g.cards[id] ? `카드 Lv.${g.cards[id].lv}` : '카드 없음'}{f ? ` · 친밀도 ${'♥'.repeat(Math.min(5, f.rel)) || '—'}` : ''}</small>
        </div>
      </div>
      <ol className="story-list">
        {[0, 1, 2].map((i) => (
          <li key={i} className={i < open ? 'on' : 'lock'}>
            <em>{i + 1}화</em>
            {i < open ? <p>{storyText(g, id, i)}</p> : <p className="muted">🔒 {STORY_HOW[i]}에 열려요</p>}
          </li>
        ))}
      </ol>
      <button className="btn primary" data-skin="btn_primary" onClick={onClose}>닫기</button>
    </Modal>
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
