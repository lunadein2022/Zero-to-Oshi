import { useEffect, useMemo, useState } from 'react';
import { FINALE_CORNERS } from '../game/cards';
import { CHARACTERS, CHAR_BY_ID } from '../game/chars';
import { BAD_ENDINGS, CHAPTERS, FAN_BY_ID, ITEMS, SKILL_LABEL, TOPIC_LABEL } from '../game/data';
import {
  availableDayActions, baseQuality, chapterInfo, finaleScript, nextLvNeed, regulars, streamCount, todayScenes, topicsAvailable,
} from '../game/engine';
import { EVENING_ACTIONS } from '../game/life';
import { MISSION_ICON, broadcastPower, fanRarity } from '../game/realtime';
import type { BadEndId, GameState, Meta, Outfit, Skill, Snapshot, Topic } from '../game/types';
import { Art, Avatar, Chips, Confetti, CountUp, Modal, asset, num, won } from './common';
import { ITEM_DECO, Stage } from './Live';
import { sfx } from './sound';

const TOPIC_ICON: Record<Topic, string> = { talk: '🗯️', game: '🎮', song: '🎤' };

// ===================================================================
// 타이틀
// ===================================================================
export function Title({ save, onContinue, onNew, onEndings, onSettings, onInstall, installed }: {
  save: GameState | null; onContinue: () => void; onNew: () => void; onEndings: () => void; onSettings: () => void; onInstall: () => void; installed: boolean;
}) {
  return (
    <div className="screen title-screen">
      <div className="title-bg" style={{ backgroundImage: `url(${asset('key_title')})` }} />
      <div className="title-chars">
        {CHARACTERS.map((c, i) => (
          <img key={c.id} src={asset(`avatar_${c.id}_happy`)} alt="" className={'tc tc' + i} draggable={false} />
        ))}
      </div>
      <div className="title-logo">
        <div className="logo-en">Zero <i>to</i> Oshi</div>
        <div className="logo-ko">하꼬에서 최애까지</div>
      </div>
      <nav className="title-menu">
        {save && (
          <button className="btn primary big" onClick={onContinue}>
            ▶ 이어하기 <small>{save.name} · D{save.day}</small>
          </button>
        )}
        <button className={'btn big' + (save ? '' : ' primary')} onClick={onNew}>✨ 새로 시작</button>
        <div className="title-row">
          <button className="btn" onClick={onEndings}>🏆 엔딩</button>
          <button className="btn" onClick={onSettings}>⚙ 설정</button>
          {!installed && <button className="btn" onClick={onInstall}>📲 앱 설치</button>}
        </div>
      </nav>
    </div>
  );
}

// ===================================================================
// 홈 화면 추가 안내
// ===================================================================
export function InstallGuide({ onClose }: { onClose: () => void }) {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const bip = (window as unknown as { __bip?: { prompt: () => void; userChoice: Promise<unknown> } }).__bip;
  return (
    <Modal onClose={onClose}>
      <h2>📲 홈 화면에 추가</h2>
      {bip && (
        <button className="btn primary big" onClick={async () => { bip.prompt(); await bip.userChoice; onClose(); }}>지금 설치</button>
      )}
      <div className={'guide' + (ios ? ' hi' : '')}>
        <h3>iPhone (Safari)</h3>
        <p>공유 □↑ → 홈 화면에 추가</p>
      </div>
      <div className={'guide' + (!ios ? ' hi' : '')}>
        <h3>Android (Chrome)</h3>
        <p>⋮ 메뉴 → 앱 설치</p>
      </div>
      <button className="btn" onClick={onClose}>닫기</button>
    </Modal>
  );
}

// ===================================================================
// 데뷔: 캐릭터 선택
// ===================================================================
export function Debut({ onStart, onBack }: { onStart: (o: { name: string; outfit: Outfit; favorite: Skill; reason: string }) => void; onBack: () => void }) {
  const [idx, setIdx] = useState(0);
  const c = CHARACTERS[idx];
  const [name, setName] = useState('');
  const n = (name.trim() || c.name).slice(0, 12);
  const go = (d: number) => { sfx.tap(); setIdx((idx + d + CHARACTERS.length) % CHARACTERS.length); };
  return (
    <div className="screen debut-screen" style={{ ['--cc' as string]: c.color }}>
      <div className="debut-bg" />
      <div className="debut-top">
        <button className="btn small ghost" onClick={onBack}>←</button>
        <b>캐릭터 선택</b>
        <span />
      </div>
      <div className="debut-stage">
        <button className="nav-arrow l" onClick={() => go(-1)} aria-label="이전">‹</button>
        <Avatar key={c.id} outfit={c.id} expr="happy" className="debut-avatar pop" />
        <button className="nav-arrow r" onClick={() => go(1)} aria-label="다음">›</button>
        <div className="debut-bubble" key={'b' + c.id}>{c.line}</div>
      </div>
      <div className="debut-card">
        <div className="dots">{CHARACTERS.map((x, i) => <i key={x.id} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} />)}</div>
        <div className="debut-name">
          <b>{c.name}</b>
          <span className="badge">{c.title}</span>
          <span className="badge alt">{TOPIC_ICON[c.skill]} {SKILL_LABEL[c.skill]} Lv.1</span>
        </div>
        <input value={name} maxLength={12} placeholder={`활동명 (기본: ${c.name})`} onChange={(e) => setName(e.target.value)} />
        <button className="btn primary big" onClick={() => { sfx.levelup(); onStart({ name: n, outfit: c.id, favorite: c.skill, reason: c.line }); }}>
          ✨ {n}(으)로 데뷔!
        </button>
      </div>
    </div>
  );
}

// ===================================================================
// 일일 미션 띠
// ===================================================================
export function MissionStrip({ g }: { g: GameState }) {
  if (!g.missions?.length) return null;
  const done = g.missions.filter((m) => m.done).length;
  return (
    <div className="missions">
      <div className="ms-head"><b>오늘의 미션</b><span>{done}/{g.missions.length}</span></div>
      <div className="ms-list">
        {g.missions.map((m, i) => (
          <div key={i} className={'ms' + (m.done ? ' done' : '')}>
            <span className="ms-ic">{m.done ? '✅' : MISSION_ICON[m.key]}</span>
            <span className="ms-t">{m.text}</span>
            <span className="ms-r">🎟️{m.reward}</span>
            {!m.done && m.goal > 1 && <i style={{ width: `${(m.prog / m.goal) * 100}%` }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ===================================================================
// 낮(현생)
// ===================================================================
export function DayScreen({ g, onAction }: { g: GameState; onAction: (id: string) => void }) {
  const acts = availableDayActions(g);
  return (
    <div className="phase">
      <Art name="life_day" className="phase-art short">
        <div className="phase-cap"><b>☀️ 낮</b><span>{g.fullTime ? '전업 스트리머' : '알바생'}</span></div>
      </Art>
      <MissionStrip g={g} />
      <div className="actions grid2">
        {acts.map((a) => (
          <button key={a.id} className="action tile" onClick={() => { sfx.tap(); onAction(a.id); }}>
            <span className="a-icon">{a.icon}</span>
            <b>{a.name}</b>
            <Chips d={a.effects} />
          </button>
        ))}
      </div>
    </div>
  );
}

// ===================================================================
// 방송 준비
// ===================================================================
export function StudioScreen({ g, onLive, onSkip, onFinale, reduce, onChallenge }: {
  g: GameState; onLive: (t: Topic) => void; onSkip: () => void; onFinale: () => void; reduce: boolean; onChallenge: (v: boolean) => void;
}) {
  const topics = topicsAvailable(g);
  const [topic, setTopic] = useState<Topic>(g.promise?.topic && topics.includes(g.promise.topic) ? g.promise.topic : topics.includes(g.favorite) ? g.favorite : topics[0]);
  const q = baseQuality(g, topic);
  const stars = Math.max(1, Math.min(5, Math.round(q * 3.2)));
  const no = streamCount(g) + 1;
  const ready = g.milestones.includes('finale_ready');
  const canChallenge = no >= 3;
  return (
    <div className="phase">
      <Stage g={g} expr="happy" reduce={reduce} topic={topic}>
        <div className="stage-cap">
          <b>#{no} 방송</b>
          <span className="stars">{'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</span>
        </div>
      </Stage>
      <MissionStrip g={g} />
      <div className="panel">
        {ready && <button className="btn finale big" onClick={onFinale}>✦ 대형 기념 라이브 ✦</button>}
        <div className="topic-pick">
          {(['talk', 'game', 'song'] as Topic[]).map((t) => (
            <button key={t} className={'topic' + (topic === t ? ' on' : '')} disabled={!topics.includes(t)} onClick={() => { sfx.tap(); setTopic(t); }}>
              <span>{TOPIC_ICON[t]}</span>
              <b>{TOPIC_LABEL[t]}</b>
              <small>Lv.{g.skills[t].lv}</small>
            </button>
          ))}
        </div>
        {g.promise && (
          <div className={'promise' + (g.promise.topic === topic ? ' ok' : '')}>🤙 {g.promise.text} <small>({TOPIC_ICON[g.promise.topic]})</small></div>
        )}
        {canChallenge && (
          <button className={'challenge' + (g.challengeNext ? ' on' : '')} onClick={() => { sfx.tap(); onChallenge(!g.challengeNext); }}>
            <span>🔥 도전 방송</span>
            <small>A등급↑ 보상 ×1.5 · 실패 💜−8</small>
            <i />
          </button>
        )}
        <button className="btn live big" onClick={() => { sfx.live(); onLive(topic); }} disabled={g.forcedRest}>
          ● ON AIR <small>⚡−{{ talk: 12, game: 15, song: 17 }[topic]}</small>
        </button>
        <button className="btn ghost" onClick={onSkip}>😴 휴방 <small>⚡+10 💜+6</small></button>
      </div>
    </div>
  );
}

// ===================================================================
// 방종 결과
// ===================================================================
export function RecapScreen({ g, onNext, reduce }: { g: GameState; onNext: () => void; reduce: boolean }) {
  const log = g.logs[g.logs.length - 1];
  if (!log) return null;
  const grade = log.grade ?? 'B';
  return (
    <div className="phase">
      <Art name={ROOM(g)} className="phase-art recap-art">
        {!reduce && (grade === 'S' || grade === 'A') && <Confetti n={24} />}
        <Avatar outfit={log.outfit} expr={grade === 'C' ? 'sad' : 'happy'} className="recap-avatar" reduce={reduce} />
        <div className={'recap-grade g-' + grade}>{grade}</div>
        <div className="phase-cap"><b>D{log.day} 방종</b><span>{log.sceneTitle}</span></div>
      </Art>
      <div className="panel">
        <div className="stat-grid">
          <div><span>👁 최고</span><b><CountUp value={log.peak} /></b></div>
          <div><span>🚶 방문</span><b><CountUp value={log.unique} /></b></div>
          <div><span>💜 팔로워</span><b className={log.newFollowers < 0 ? 'neg' : 'pos'}>{log.newFollowers >= 0 ? '+' : ''}<CountUp value={log.newFollowers} /></b></div>
          <div><span>🎟️ 포인트</span><b>+<CountUp value={log.p} /></b></div>
          <div><span>🔥 콤보</span><b>{log.maxCombo ?? 0}</b></div>
          <div><span>💰 후원</span><b>{log.won ? won(log.won) : '-'}</b></div>
        </div>
        <div className="scene-card">“{log.scene}”</div>
        <button className="btn primary big" onClick={() => { sfx.tap(); onNext(); }}>🌙 저녁으로</button>
      </div>
    </div>
  );
}
const ROOM = (g: GameState) => (g.chapter >= 5 ? 'bg_studio' : `bg_${chapterInfo(g).room}`);

// ===================================================================
// 저녁 한 시간
// ===================================================================
export function EveningScreen({ g, onDo }: { g: GameState; onDo: (id: string, arg: { skill?: Skill; item?: string; clipTitle?: string; sceneIdx?: number }) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [skill, setSkill] = useState<Skill>((g.live?.topic as Skill) ?? g.favorite);
  const [item, setItem] = useState<string | null>(null);
  const scenes = todayScenes(g);
  const [sceneIdx, setSceneIdx] = useState(0);
  const streamed = g.logs[g.logs.length - 1]?.day === g.day && g.logs[g.logs.length - 1]?.topic !== null;
  const shop = Object.entries(ITEMS).filter(([, it]) => it.chapter <= g.chapter);
  const a = EVENING_ACTIONS.find((x) => x.id === sel);
  const canGo = !!a && (sel !== 'setup' || (!!item && !g.items.includes(item) && g.p >= ITEMS[item].cost));
  return (
    <div className="phase">
      <Art name="life_night" className="phase-art short">
        <div className="phase-cap"><b>🌙 저녁</b><span>하나만 고르기</span></div>
      </Art>
      <div className="actions grid3">
        {EVENING_ACTIONS.map((x) => (
          <button key={x.id} className={'action tile' + (sel === x.id ? ' on' : '')} onClick={() => { sfx.tap(); setSel(x.id); }}>
            <span className="a-icon">{x.icon}</span>
            <b>{x.name}</b>
            <Chips d={x.effects} />
          </button>
        ))}
      </div>
      {a && (
        <div className="panel">
          {(sel === 'practice' || sel === 'allnight') && (
            <div className="topic-pick">
              {(['talk', 'game', 'song'] as Skill[]).map((k) => (
                <button key={k} className={'topic' + (skill === k ? ' on' : '')} onClick={() => setSkill(k)}>
                  <span>{TOPIC_ICON[k]}</span><b>{SKILL_LABEL[k]}</b><small>Lv.{g.skills[k].lv}</small>
                </button>
              ))}
            </div>
          )}
          {(sel === 'clip' || sel === 'allnight') && streamed && scenes.length > 0 && (
            <div className="reasons">
              {scenes.map((sc, i) => (
                <button key={i} className={'reason' + (sceneIdx === i ? ' on' : '')} onClick={() => setSceneIdx(i)}>🎬 {sc.title}</button>
              ))}
            </div>
          )}
          {sel === 'setup' && (
            <div className="shop">
              {shop.map(([id, it]) => {
                const owned = g.items.includes(id);
                const lack = g.p < it.cost;
                return (
                  <button key={id} className={'shop-item' + (item === id ? ' on' : '') + (owned ? ' owned' : '')} disabled={owned || lack} onClick={() => setItem(id)}>
                    <span className="si-ic">{ITEM_DECO[id] ?? '⭐'}</span>
                    <b>{it.name}</b>
                    <span className="cost">{owned ? '보유' : `🎟️${it.cost}`}</span>
                  </button>
                );
              })}
            </div>
          )}
          <button className="btn primary big" disabled={!canGo} onClick={() => { sfx.tap(); onDo(sel!, { skill, item: item ?? undefined, sceneIdx }); }}>
            {a.icon} {a.name}
          </button>
        </div>
      )}
    </div>
  );
}

// ===================================================================
// 밤
// ===================================================================
export function NightScreen({ g, msg, onSleep }: { g: GameState; msg: string | null; onSleep: () => void }) {
  const warns: string[] = [];
  if (g.day % 7 === 0) warns.push(`💸 오늘 월세 ${won(150000)}`);
  if (g.stamina < 25) warns.push('⚡ 체력 위험');
  if (g.mental < 25) warns.push('💜 멘탈 위험');
  if (g.life < 25) warns.push('🏠 현생 위험');
  if (g.controversy >= 60) warns.push('🔥 논란 주의');
  return (
    <div className="phase">
      <Art name="life_night" className="phase-art">
        <div className="phase-cap"><b>🌙 D{g.day} 밤</b>{msg && <span>{msg}</span>}</div>
      </Art>
      <MissionStrip g={g} />
      <div className="panel">
        {warns.length > 0 && <div className="warns">{warns.map((w) => <span key={w} className="warn">{w}</span>)}</div>}
        <button className="btn primary big" onClick={() => { sfx.tap(); onSleep(); }}>💤 잠자기</button>
      </div>
    </div>
  );
}

export function ReportModal({ report, chapterUp, week, onClose }: { report: string[]; chapterUp: boolean; week?: { streams: number; gained: number; peak: number } | null; onClose: () => void }) {
  return (
    <Modal onClose={onClose}>
      <h2>{week ? '📅 주간 정산' : '☀️ 좋은 아침'}</h2>
      {week && (
        <div className="stat-grid">
          <div><span>📺 방송</span><b>{week.streams}</b></div>
          <div><span>💜 팔로워</span><b className="pos">+<CountUp value={week.gained} /></b></div>
          <div><span>👁 최고</span><b>{num(week.peak)}</b></div>
        </div>
      )}
      <ul className="report">{report.map((r, i) => <li key={i}>{r}</li>)}</ul>
      {chapterUp && <p className="hl">🎉 새 장 오픈!</p>}
      <button className="btn primary big" onClick={onClose}>좋아!</button>
    </Modal>
  );
}

// ===================================================================
// 장 승급 컷인
// ===================================================================
export function CutIn({ title, sub, onDone, reduce }: { title: string; sub?: string; onDone: () => void; reduce: boolean }) {
  useEffect(() => {
    sfx.levelup();
    const t = window.setTimeout(onDone, 2200);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="cutin" onClick={onDone}>
      {!reduce && <Confetti />}
      <div className="cutin-band">
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}

// ===================================================================
// 팬덤 이름
// ===================================================================
export function FandomModal({ g, onPick }: { g: GameState; onPick: (name: string | null) => void }) {
  const [custom, setCustom] = useState('');
  const cands = [...new Set([...g.tags.map((t) => t.replace(/\s/g, '') + '단'), `${g.name}네`, '반짝이들'])].slice(0, 5);
  return (
    <Modal>
      <h2>💜 팬덤 이름 정하기</h2>
      <div className="reasons">
        {cands.map((c) => <button key={c} className="reason" onClick={() => onPick(c)}>{c}</button>)}
      </div>
      <div className="row">
        <input value={custom} maxLength={10} placeholder="직접 입력" onChange={(e) => setCustom(e.target.value)} />
        <button className="btn" disabled={custom.trim().length < 1} onClick={() => onPick(custom.trim())}>결정</button>
      </div>
      <button className="btn ghost" onClick={() => onPick(null)}>나중에</button>
    </Modal>
  );
}

// ===================================================================
// 채널 (방송력·성장)
// ===================================================================
export function ChannelScreen({ g, onFandom }: { g: GameState; onFandom: () => void }) {
  const ch = chapterInfo(g);
  const regs = regulars(g);
  const pw = broadcastPower(g);
  return (
    <div className="phase scroll-pad">
      <div className="panel power-card">
        <Avatar outfit={g.outfit} expr="happy" className="mini-avatar" model2={g.flags.includes('model2')} />
        <div>
          <b className="pc-name">{g.name}</b>
          <div className="pc-power">방송력 <b><CountUp value={pw} /></b></div>
          <div className="pc-sub">👥 {num(g.followers)} · 단골 {regs} · 👁 최고 {num(g.bestPeak.value)}{g.bestGrade ? ` · 최고 ${g.bestGrade}` : ''}</div>
        </div>
      </div>
      <div className="panel">
        <div className="chapters">
          {CHAPTERS.map((c) => (
            <div key={c.no} className={'chap' + (g.chapter > c.no ? ' done' : g.chapter === c.no ? ' cur' : '')}>
              <span>{c.no}</span>
              <small>{c.title}</small>
            </div>
          ))}
        </div>
        <p className="goal">🎯 {ch.goal}</p>
      </div>
      <div className="panel">
        {(['talk', 'game', 'song'] as Skill[]).map((k) => {
          const sk = g.skills[k];
          const need = nextLvNeed(sk.exp);
          return (
            <div key={k} className="skill">
              <span>{TOPIC_ICON[k]} {SKILL_LABEL[k]}</span>
              <b>Lv.{sk.lv}</b>
              <div className="gauge-bar"><i style={{ width: need ? `${(sk.exp / need) * 100}%` : '100%' }} /></div>
              <small>{need ? `${sk.exp}/${need}` : 'MAX'}</small>
            </div>
          );
        })}
      </div>
      <div className="panel">
        <p>💜 팬덤 <b>{g.fandomName ?? '미정'}</b> {!g.fandomName && g.chapter >= 2 && <button className="btn small" onClick={onFandom}>정하기</button>}</p>
        <div className="tags">{g.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>
        {g.promise && <p className="promise ok">🤙 {g.promise.text}</p>}
      </div>
    </div>
  );
}

// ===================================================================
// 도감 (수집)
// ===================================================================
const RARITY_COL: Record<string, string> = { N: '#9AA0B5', R: '#4FA3FF', SR: '#B66BFF', SSR: '#FFB020', S: '#FFB020', A: '#B66BFF', B: '#4FA3FF', C: '#9AA0B5' };
export function CollectionScreen({ g, meta }: { g: GameState; meta: Meta }) {
  const [tab, setTab] = useState<'fan' | 'clip' | 'goods' | 'log' | 'end'>('fan');
  const fans = Object.values(g.fans).filter((f) => FAN_BY_ID[f.id]).sort((a, b) => b.visits.length - a.visits.length);
  const allFans = Object.keys(FAN_BY_ID).filter((id) => !id.startsWith('raid'));
  return (
    <div className="phase scroll-pad">
      <div className="tabs">
        {([['fan', '💌 팬카드'], ['clip', '🎬 클립'], ['goods', '🎁 굿즈'], ['log', '📖 일지'], ['end', '🏆 엔딩']] as const).map(([k, l]) => (
          <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => { sfx.tap(); setTab(k); }}>{l}</button>
        ))}
      </div>
      {tab === 'fan' && (
        <>
          <p className="count">{fans.length}/{allFans.length}</p>
          <div className="cards-grid">
            {allFans.map((id) => {
              const nf = FAN_BY_ID[id];
              const f = g.fans[id];
              if (!f) return <div key={id} className="fcard locked"><span>?</span></div>;
              const r = fanRarity(f.visits.length, f.rel);
              return (
                <div key={id} className={'fcard r-' + r} style={{ ['--rc' as string]: RARITY_COL[r], ['--fc' as string]: nf.color }}>
                  <em>{r}</em>
                  <span className="fc-shape">{nf.shape}</span>
                  <b>{nf.name}</b>
                  <small>📅{f.visits.length} {'♥'.repeat(Math.min(5, f.rel))}</small>
                </div>
              );
            })}
          </div>
        </>
      )}
      {tab === 'clip' && (
        <div className="clips">
          {g.clips.length === 0 && <p className="muted center">🎬 아직 없음</p>}
          {[...g.clips].reverse().map((c) => (
            <div key={c.id} className="clip">
              <div className="clip-thumb" style={{ backgroundImage: `url(${asset('bg_room' + Math.min(3, Math.max(0, g.chapter - 1)))})` }}>
                <img src={asset(`avatar_${c.outfit}_${c.expr === 'heart' ? 'happy' : c.expr}`)} alt="" />
                <span>▶ {num(c.views)}</span>
                {c.grade && <em style={{ background: RARITY_COL[c.grade] }}>{c.grade}</em>}
              </div>
              <b>{c.title}</b>
            </div>
          ))}
        </div>
      )}
      {tab === 'goods' && (
        <div className="cards-grid">
          {CHARACTERS.map((c) => (
            <div key={c.id} className={'fcard char' + (g.outfit === c.id ? ' r-SSR' : ' locked2')} style={{ ['--rc' as string]: c.color }}>
              <img src={asset(`avatar_${c.id}_happy`)} alt="" />
              <b>{c.name}</b>
            </div>
          ))}
          {g.flags.includes('model2') && <div className="fcard r-SSR" style={{ ['--rc' as string]: '#FFB020' }}><span className="fc-shape">👗</span><b>신의상</b></div>}
          {Object.entries(ITEMS).map(([id, it]) => (
            <div key={id} className={'fcard' + (g.items.includes(id) ? ' r-R' : ' locked')} style={{ ['--rc' as string]: '#4FA3FF' }}>
              <span className="fc-shape">{g.items.includes(id) ? ITEM_DECO[id] : '?'}</span>
              <b>{g.items.includes(id) ? it.name : '???'}</b>
            </div>
          ))}
        </div>
      )}
      {tab === 'log' && (
        <div className="list">
          {[...g.logs].reverse().map((l, i) => (
            <div key={i} className={'log' + (l.topic ? '' : ' rest')}>
              <div className="log-h">
                <b>D{l.day}</b> <span>{l.topic ? TOPIC_ICON[l.topic] : '😴'}</span>
                {l.grade && <em className={'g-' + l.grade}>{l.grade}</em>}
                <span className="log-t">{l.sceneTitle}</span>
              </div>
              {l.topic && <small>👁{num(l.peak)} · 💜{l.newFollowers >= 0 ? '+' : ''}{num(l.newFollowers)}{l.raid ? ' · 🚀' : ''}</small>}
            </div>
          ))}
        </div>
      )}
      {tab === 'end' && <EndingList meta={meta} />}
    </div>
  );
}

export function EndingList({ meta }: { meta: Meta }) {
  const all: { id: string; title: string; cause: string }[] = [
    ...Object.entries(BAD_ENDINGS).map(([id, e]) => ({ id, title: e.title, cause: e.cause })),
    { id: 'true', title: 'TRUE END · 하꼬에서 최애까지', cause: '대형 기념 라이브 성공' },
  ];
  return (
    <div className="list">
      <p className="count">{all.filter((e) => meta.endingsSeen.includes(e.id)).length}/{all.length} · ⏪{meta.rewinds}</p>
      {all.map((e) => {
        const seen = meta.endingsSeen.includes(e.id);
        return (
          <div key={e.id} className={'ending-row' + (seen ? '' : ' locked') + (e.id === 'true' ? ' true' : '')}>
            <b>{seen ? e.title : '???'}</b>
            {seen && <small>{e.cause}</small>}
            {seen && e.id !== 'true' && meta.immune.includes(e.id as BadEndId) && <em>면역</em>}
          </div>
        );
      })}
    </div>
  );
}

// ===================================================================
// 설정
// ===================================================================
export function SettingsScreen({ meta, setMeta, snaps, inGame, onTitle, onWipe, onInstall }: {
  meta: Meta; setMeta: (m: Meta) => void; snaps: Snapshot[]; inGame: boolean; onTitle: () => void; onWipe: () => void; onInstall: () => void;
}) {
  const s = meta.settings;
  const set = (p: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...s, ...p } });
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="phase scroll-pad">
      <div className="panel">
        <Toggle label="🔊 사운드" on={s.sound} onChange={(v) => set({ sound: v })} />
        <Toggle label="🤖 자동 방송" on={s.autoPlay} onChange={(v) => set({ autoPlay: v })} />
        <Toggle label="🌀 모션 줄이기" on={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
        <Toggle label="🔠 큰 자막" on={s.bigSubtitle} onChange={(v) => set({ bigSubtitle: v })} />
      </div>
      <div className="panel">
        <h3>⏪ 분기점</h3>
        <ul className="snaps">{snaps.length ? [...snaps].reverse().slice(0, 6).map((x) => <li key={x.id}>{x.label} <small>D{x.day}</small></li>) : <li className="muted">없음</li>}</ul>
      </div>
      <div className="panel">
        <button className="btn" onClick={onInstall}>📲 홈 화면에 추가</button>
        {inGame && <button className="btn" onClick={onTitle}>🏠 타이틀로</button>}
        {!confirm ? (
          <button className="btn danger" onClick={() => setConfirm(true)}>🗑 데이터 지우기</button>
        ) : (
          <div className="row">
            <button className="btn danger" onClick={() => { setConfirm(false); onWipe(); }}>정말 지우기</button>
            <button className="btn" onClick={() => setConfirm(false)}>취소</button>
          </div>
        )}
      </div>
    </div>
  );
}
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={'toggle' + (on ? ' on' : '')} onClick={() => { sfx.tap(); onChange(!on); }} role="switch" aria-checked={on}>
      <span>{label}</span>
      <i />
    </button>
  );
}

// ===================================================================
// 배드엔딩
// ===================================================================
export function BadEnding({ g, id, snaps, onRewind, onTitle }: { g: GameState; id: BadEndId; snaps: Snapshot[]; onRewind: (s: Snapshot) => void; onTitle: () => void }) {
  const e = BAD_ENDINGS[id];
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), 900); return () => clearTimeout(t); }, []);
  const list = [...snaps].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <div className="screen ending bad scroll">
      <div className="end-art" style={{ backgroundImage: `url(${asset('end_bad')})` }}>
        <Avatar outfit={g.outfit} expr="sad" className="end-avatar" />
      </div>
      <div className="end-body">
        <h1>{e.title}</h1>
        <p className="end-cause">{g.name} · D{g.day} · {e.cause}</p>
        <p className="end-lesson">💡 {e.lesson}</p>
        {show && (
          <div className="panel rewind">
            <h3>⏪ 분기점으로 <small>이 엔딩 면역</small></h3>
            {list.map((s) => (
              <button key={s.id} className="btn snap" onClick={() => onRewind(s)}>
                <b>{s.label}</b>
                <small>D{s.day}</small>
              </button>
            ))}
            <button className="btn ghost" onClick={onTitle}>타이틀로</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 피날레 · 트루엔딩
// ===================================================================
export function Finale({ g, reduce, onDone, onBack }: { g: GameState; reduce: boolean; onDone: () => void; onBack: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [step, setStep] = useState(-1);
  const script = useMemo(() => (step >= 0 ? finaleScript(g, picked) : null), [step >= 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (step < 0) {
    return (
      <div className="phase">
        <div className="stage finale-stage">
          <div className="stage-bg" style={{ backgroundImage: `url(${asset('bg_cathedral')})` }} />
          <Avatar outfit={g.outfit} expr="happy" reduce={reduce} className="stage-avatar" model2={g.flags.includes('model2')} />
          <div className="stage-cap"><b>✦ 대형 기념 라이브</b><span>코너 3개</span></div>
        </div>
        <div className="panel">
          {FINALE_CORNERS.map((c) => {
            const on = picked.includes(c.id);
            return (
              <button key={c.id} className={'reason' + (on ? ' on' : '')} disabled={!on && picked.length >= 3} onClick={() => { sfx.tap(); setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id]); }}>
                <b>{c.name}</b>
              </button>
            );
          })}
          <button className="btn finale big" disabled={picked.length !== 3} onClick={() => { sfx.live(); setStep(0); }}>무대로! ({picked.length}/3)</button>
          <button className="btn ghost" onClick={onBack}>나중에</button>
        </div>
      </div>
    );
  }
  const line = script!.lines[step];
  return (
    <div className="phase finale-run" onClick={() => { sfx.tap(); if (step < script!.lines.length - 1) setStep(step + 1); else onDone(); }}>
      <div className="stage finale-stage tall">
        <div className="stage-bg" style={{ backgroundImage: `url(${asset('bg_cathedral')})` }} />
        <div className="stage-light song" />
        <Avatar outfit={g.outfit} expr={line.expr} talking reduce={reduce} className="stage-avatar" model2={g.flags.includes('model2')} />
        {!reduce && <div className="sparkles" />}
      </div>
      <div className="panel finale-text">
        <span className="ec-kind">{step + 1}/{script!.lines.length}</span>
        <h3>{line.title}</h3>
        <p>{line.text}</p>
        <small className="muted">탭 ▶</small>
      </div>
    </div>
  );
}

export function TrueEnding({ g, meta, onTitle }: { g: GameState; meta: Meta; onTitle: () => void }) {
  const title = finaleScript(g, []).title;
  const ch = CHAR_BY_ID[g.outfit];
  return (
    <div className="screen ending true scroll">
      <Confetti />
      <div className="end-art" style={{ backgroundImage: `url(${asset('end_true')})` }}>
        <Avatar outfit={g.outfit} expr="heart" className="end-avatar" model2 />
      </div>
      <div className="end-body">
        <h1>TRUE END · {title}</h1>
        <p className="end-cause">{g.name}{ch ? ` (${ch.title})` : ''} · D{g.day}</p>
        <p className="end-text">"고마워요. 저, 누군가의 최애가 됐네요."</p>
        <div className="stat-grid">
          <div><span>👥 팔로워</span><b><CountUp value={g.followers} dur={1500} /></b></div>
          <div><span>👁 최고</span><b>{num(g.bestPeak.value)}</b></div>
          <div><span>📺 방송</span><b>{streamCount(g)}</b></div>
          <div><span>💌 단골</span><b>{regulars(g)}</b></div>
          <div><span>🎬 클립</span><b>{g.clips.length}</b></div>
          <div><span>⏪ 복귀</span><b>{meta.rewinds}</b></div>
        </div>
        <button className="btn primary big" onClick={onTitle}>타이틀로</button>
      </div>
    </div>
  );
}
