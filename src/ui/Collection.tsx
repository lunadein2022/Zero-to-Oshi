// 추억 도감: 팬 · 사연 / 클립 / 일지 (모은 물건은 보물창고 src/ui/Treasure.tsx)
import { useState } from 'react';
import { CARD_DEF, CARD_IDS, FAN_BY_ID, RARITY_COLOR } from '../data/fans';
import { STORY_HOW, markStoryRead, storyOpen, storyText, storyUnread } from '../game/collection';
import { fanRarity } from '../game/realtime';
import type { GameState, Topic } from '../game/types';

const TOPIC_ICON: Record<Topic, string> = { talk: '🗯️', game: '🎮', song: '🎤' };
import { Modal, asset, short } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

type Tab = 'fan' | 'clip' | 'log';
export function CollectionScreen({ g, act }: { g: GameState; act: Act }) {
  const [tab, setTab] = useState<Tab>('fan');
  const [story, setStory] = useState<string | null>(null);
  const unread = CARD_IDS.filter((id) => storyUnread(g, id)).length;
  const tabs: [Tab, string, number][] = [['fan', '💌 팬 · 사연', unread], ['clip', '🎬 클립', 0], ['log', '📖 일지', 0]];
  return (
    <div className="collection">
      <div className="seg">
        {tabs.map(([k, l, n]) => (
          <button key={k} className={tab === k ? 'on' : ''} data-skin="tab_chip" onClick={() => { setTab(k); }}>{l}{n > 0 && <em className="seg-dot">{n}</em>}</button>
        ))}
      </div>
      {tab === 'fan' && <FanTab g={g} onOpen={(id) => { setStory(id); act((s) => markStoryRead(s, id)); }} />}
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

