import { useEffect, useRef, useState } from 'react';
import { ROOM_ART, SKILL_LABEL, TOPIC_LABEL } from '../game/data';
import { availableDayActions, baseQuality, chapterGoal, eveningAllowed, weeklyCost, dayOfWeek, regulars, roomFor, streamCount, todayScenes, topicsAvailable } from '../game/engine';
import { EVENING_ACTIONS } from '../game/life';
import { careerInfo, careerStage, platforms } from '../game/career';
import { canCollab } from '../game/collab';
import { PLATFORM_IDS, UPLOADS, type PlatformId } from '../data/career';
import { CRISIS, CRISIS_RULES } from '../data/rules';
import {
  buyLifeAction, canFreeRecover, crisisBlocks, crisisLeftMs, freeRecover, lifeActionCost, repayWithStars, shortenCost, shortenCrisis,
} from '../game/crisis';
import { canDice, claimQuest, claimableCount, idleHearts, questList, questPos, tapChar, tierName, xpNeed } from '../game/progress';
import type { Expr, GameState, Pose, Reward, Skill, Topic } from '../game/types';
import { Avatar, Chips, Confetti, CountUp, Gauge, Ico, RewardRow, asset, short, useParticles, won } from './common';
import type { Act, Got } from './Sheets';
import { say as speak, sfx } from './sound';

const TOPIC_ICON: Record<Topic, string> = { talk: '🗯️', game: '🎮', song: '🎤' };

// ===================================================================
// 상단 HUD
// ===================================================================
export function Hud({ g, onProfile }: { g: GameState; onProfile: () => void }) {
  const need = xpNeed(g.lv);
  const dueIn = 7 - ((g.day - 1) % 7) - 1;
  return (
    <header className="hud">
      <div className="hud-top">
        <button className="hud-prof" onClick={onProfile} data-skin="hud_profile_frame">
          <span className="hp-face" style={{ backgroundImage: `url(${asset(`avatar_${g.outfit}_happy`)})` }} />
          <em className="hp-lv" data-skin="hud_level_badge">{g.lv}</em>
        </button>
        <div className="hud-name" data-skin="hud_nameplate">
          <b>{g.name}</b>
          <span>{tierName(g.lv)}{g.buff.xp2 === g.day ? ' · EXP×2' : ''}</span>
          <div className="xpbar" title={`${g.xp}/${need}`}><i style={{ width: `${(g.xp / need) * 100}%` }} /></div>
        </div>
        <div className="hud-day"><b>D{g.day}</b><span>{dayOfWeek(g.day)}</span></div>
      </div>
      <div className="hud-cur">
        <span className="pill" data-skin="hud_pill"><img src={asset('ic_heart')} alt="" /><b><CountUp value={g.hearts} fmt={short} /></b></span>
        <span className="pill" data-skin="hud_pill"><img src={asset('ic_star')} alt="" /><b><CountUp value={g.stars} fmt={short} /></b></span>
        <span className="pill" data-skin="hud_pill"><img src={asset('ic_ticket')} alt="" /><b>{g.tickets}</b></span>
        <span className="pill" data-skin="hud_pill"><i>🎟️</i><b><CountUp value={g.p} fmt={short} /></b></span>
        <span className={'pill money' + (g.money < 0 ? ' neg' : '')} data-skin="hud_pill"><i>💰</i><b>{short(g.money)}</b></span>
      </div>
      <div className="hud-gauges">
        <Gauge icon="⚡" value={g.stamina} kind="g-sta" />
        <Gauge icon="💜" value={g.mental} kind="g-men" />
        <Gauge icon="🏠" value={g.life} kind="g-life" />
        <span className={'due' + (dueIn === 0 ? ' hot' : '')}>{dueIn === 0 ? '월세날' : `월세 D-${dueIn}`}</span>
        {g.controversy > 0 && <span className={'contro' + (g.controversy >= 60 ? ' hot' : '')}>🔥{g.controversy}</span>}
      </div>
    </header>
  );
}

// ===================================================================
// 메인 퀘스트 스테이지 바
// ===================================================================
export function QuestBar({ g, act, got }: { g: GameState; act: Act; got: Got }) {
  const list = questList(g);
  const pos = Math.min(questPos(g), list.length);
  const q = list[pos];
  const regs = regulars(g);
  const ok = q ? q.ok(g, regs) : false;
  const chNo = Math.min(5, g.chapter);
  const career = careerStage(g);
  return (
    <div className="questbar" data-skin="quest_bar">
      <span className="qb-ch">{career ? `${careerInfo(g)?.icon} 커리어${career}` : `${chNo}장`}</span>
      <div className="qb-nodes">
        {list.map((_, i) => (
          <span key={i} className={'qn' + (i < pos ? ' done' : i === pos ? ' now' : '')} data-skin={i < pos ? 'quest_node_done' : i === pos ? 'quest_node_now' : 'quest_node_lock'}>
            <span className="ico"><i>{i < pos ? '✔' : i === list.length - 1 ? '★' : i + 1}</i></span>
          </span>
        ))}
        <span className={'qn chest' + (pos >= list.length ? ' done' : '')} data-skin="quest_chest"><span className="ico"><img src={asset('ic_chest')} alt="" /></span></span>
      </div>
      <button className={'qb-text' + (ok ? ' ready' : '')} disabled={!ok}
        onClick={() => { let r: Reward | null = null; act((s) => { r = claimQuest(s, regulars(s)); }); got(r, '퀘스트 클리어!'); }}>
        {q ? <><b>{q.text}</b>{ok ? <em>받기!</em> : <RewardRow r={q.reward} />}</> : <b>🎯 {career ? '다음 커리어 단계는 준비 중이에요' : chapterGoal(chNo)}</b>}
      </button>
    </div>
  );
}

// ===================================================================
// 오른쪽 아이콘 줄
// ===================================================================
export type SideKey = 'attend' | 'mission' | 'dice' | 'mail' | 'idle';
export function SideIcons({ g, onOpen }: { g: GameState; onOpen: (k: SideKey) => void }) {
  const [, tick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tick((v) => v + 1), 15000); return () => clearInterval(id); }, []);
  const idle = idleHearts(g);
  const items: { k: SideKey; ic: string; label: string; badge: number | string | null; skin: string }[] = [
    { k: 'attend', ic: 'ic_calendar', label: '출석', badge: g.loginClaimed ? null : '!', skin: 'side_attend' },
    { k: 'mission', ic: 'ic_mission', label: '미션', badge: claimableCount(g) || null, skin: 'side_mission' },
    { k: 'dice', ic: 'ic_dice', label: '주사위', badge: canDice(g) ? '!' : null, skin: 'side_dice' },
    { k: 'mail', ic: 'prop_letter', label: '우편', badge: g.mail.length || null, skin: 'side_letter' },
    { k: 'idle', ic: 'prop_gift', label: idle > 0 ? short(idle) : '선물', badge: idle >= 30 ? '!' : null, skin: 'side_gift' },
  ];
  return (
    <div className="side-icons">
      {items.map((x) => (
        <button key={x.k} className={'side' + (x.badge ? ' has' : '')} data-skin={x.skin} data-tut={'side-' + x.k} onClick={() => { sfx.tap(); onOpen(x.k); }}>
          <span className="ico"><img src={asset(x.ic)} alt="" /></span>
          <small>{x.label}</small>
          {x.badge && <em className="dot-badge" data-skin="side_badge">{x.badge}</em>}
        </button>
      ))}
    </div>
  );
}

// ===================================================================
// 톡톡 캐릭터 (클리커)
// ===================================================================
const TAP_FACES: Expr[] = ['happy', 'wink', 'laugh', 'shy', 'happy', 'pout', 'heart'];
export function TapCharacter({ g, act, reduce, onTap, onChest, idleExpr }: {
  g: GameState; act: Act; reduce: boolean; onTap: () => void; onChest: (r: Reward) => void; idleExpr?: Expr;
}) {
  const [face, setFace] = useState<{ expr: Expr; pose: Pose | null; motion: string } | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const taps = useRef(0);
  const timer = useRef(0);
  const sayTimer = useRef(0);
  const pt = useParticles(30);
  const host = useRef<HTMLDivElement>(null);
  const lines = ['헤헤', '간지러워요~', '오늘도 힘내요!', '방송 보러 와줄 거죠?', '💕', '더 눌러도 돼요!', '애교 충전 중…'];
  const tap = (e: React.PointerEvent) => {
    const rect = host.current?.getBoundingClientRect();
    const x = e.clientX - (rect?.left ?? 0);
    const y = e.clientY - (rect?.top ?? 0);
    let res = { gain: 0, chest: false };
    const before = { h: g.hearts, s: g.stars, t: g.tickets };
    act((s) => { res = tapChar(s); }, { save: taps.current % 10 === 0 });
    taps.current++;
    sfx.blip(700 + (taps.current % 5) * 60);
    pt.emit(x, y, `+${res.gain}`, 'num', 800);
    pt.emit(x + 10, y - 6, '💖', 'heart', 1000);
    onTap();
    if (taps.current % 5 === 1) speak(g.outfit, 'tap', 2500);
    const n = taps.current;
    const expr = TAP_FACES[n % TAP_FACES.length];
    const pose: Pose | null = n % 12 === 0 ? 'aegyo' : n % 25 === 0 ? 'cheer' : null;
    setFace({ expr, pose, motion: pose ? 'm-jump' : n % 2 ? 'm-squish' : 'm-squish2' });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFace(null), pose ? 1300 : 700);
    if (n % 6 === 0) {
      setSay(lines[(n / 6) % lines.length]);
      clearTimeout(sayTimer.current);
      sayTimer.current = window.setTimeout(() => setSay(null), 1600);
    }
    if (res.chest) {
      sfx.levelup();
      for (let i = 0; i < 8; i++) pt.emit(x + (i - 4) * 14, y - 20, i % 2 ? '💖' : '✨', 'burst', 1200);
      const after = { h: g.hearts, s: g.stars, t: g.tickets };
      onChest({ hearts: after.h - before.h - res.gain, stars: after.s - before.s, tickets: after.t - before.t || undefined });
    }
  };
  const m2 = g.flags.includes('model2');
  return (
    <div className="tap-host" ref={host} data-tut="char">
      <Avatar outfit={g.outfit} expr={face?.expr ?? idleExpr ?? 'neutral'} pose={face?.pose ?? null} reduce={reduce} className="hub-avatar" model2={m2}
        motion={face?.motion ?? ''} onTap={tap} />
      {say && <div className="bubble tap-say" key={say}>{say}</div>}
      {pt.node}
      <div className="aegyo" data-skin="gauge_frame">
        <div className="ag-fill" style={{ height: `${g.aegyo}%` }} />
        <span>💝</span>
        <small>{g.aegyo}%</small>
      </div>
    </div>
  );
}

// ===================================================================
// 위기 카드 (엔딩 대신): 무엇이 막혔고 어떻게 풀리는지, 회복 버튼
// ===================================================================
const hm = (ms: number) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };
const BLOCK_LABEL: Record<string, string> = { stream: '방송', evening: '저녁 활동(휴식 제외)', work: '알바', friend: '친구 만나기', sns: 'SNS 홍보', cosPull: '꾸미기 뽑기' };
export function CrisisCard({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const c = g.crisis;
  if (!c) return null;
  const d = CRISIS[c.id];
  const left = crisisLeftMs(g);
  const run = (fn: (s: GameState) => boolean, fail: string) => { let ok = false; act((s) => { ok = fn(s); }); if (ok) sfx.good(); else { sfx.miss(); toast(fail); } };
  const how = left !== null ? `⏳ ${hm(left)} 뒤 자동 회복`
    : c.actionsLeft !== undefined ? `🏠 낮 현생 행동 ${c.actionsLeft}번 더 하면 회복`
    : `💸 빚 ${won(Math.max(0, -g.money))} 갚으면 회복 (알바 · 방송 수익)`;
  return (
    <div className="crisis-card" data-skin="panel">
      <div className="cc-head"><span>{d.icon}</span><b>위기 · {d.name}</b>{c.mul > 1 && <em>재발 ×{c.mul}</em>}</div>
      <p className="cc-how">{how}</p>
      <p className="cc-block">막힘: {d.blocks.map((b) => BLOCK_LABEL[b]).join(' · ')}</p>
      <div className="cc-btns">
        {canFreeRecover(g) && <button className="btn primary small" onClick={() => run(freeRecover, '')}>🎁 처음이니까 무료 회복</button>}
        {left !== null && <button className="btn small" onClick={() => run(shortenCrisis, '💖 하트가 부족해요')}>💖{shortenCost(g)} 시간 절반</button>}
        {c.actionsLeft !== undefined && <button className="btn small" onClick={() => run(buyLifeAction, '💖 하트가 부족해요')}>💖{lifeActionCost(g)} 행동 1번 대신</button>}
        {c.id === 'broke' && <button className="btn small" onClick={() => run(repayWithStars, '⭐ 스타가 부족해요')}>⭐{CRISIS_RULES.debtStars} → {won(CRISIS_RULES.debtWon)} 상환</button>}
        <button className="btn small" disabled>💎 즉시 회복 · 결제 준비 중</button>
      </div>
    </div>
  );
}

// ===================================================================
// 페이즈 패널 (낮 · 방송 준비 · 저녁 · 밤)
// ===================================================================
export function PhasePanel({ g, onDay, onLive, onSkip, onFinale, onChallenge, onCollab, onEvening, onSleep, msg }: {
  g: GameState; onDay: (id: string) => void; onLive: (t: Topic) => void; onSkip: () => void; onFinale: () => void; onChallenge: (v: boolean) => void; onCollab: () => void;
  onEvening: (id: string, arg: EveningPick) => void; onSleep: () => void; msg: string | null;
}) {
  if (g.phase === 'day') return <DayPanel g={g} onDay={onDay} />;
  if (g.phase === 'studio') return <StudioPanel key={g.day} g={g} onLive={onLive} onSkip={onSkip} onFinale={onFinale} onChallenge={onChallenge} onCollab={onCollab} />;
  if (g.phase === 'evening') return <EveningPanel key={g.day} g={g} onDo={onEvening} />;
  if (g.phase === 'night') return <NightPanel g={g} msg={msg} onSleep={onSleep} />;
  return null;
}
function PanelHead({ icon, title, sub }: { icon: string; title: string; sub?: string }) {
  return <div className="pp-head"><span>{icon}</span><b>{title}</b>{sub && <small>{sub}</small>}</div>;
}
function DayPanel({ g, onDay }: { g: GameState; onDay: (id: string) => void }) {
  const acts = availableDayActions(g);
  return (
    <div className="phase-panel day" data-skin="panel" data-tut="phase">
      <PanelHead icon="☀️" title="낮 · 현생" sub={g.fullTime ? '전업 스트리머' : '알바생 · 하나 골라요'} />
      <div className="pp-tiles" style={{ gridTemplateColumns: `repeat(${acts.length >= 7 ? 4 : acts.length <= 4 ? acts.length : 3}, minmax(0, 1fr))` }}>
        {acts.map((a) => (
          <button key={a.id} className="ptile" data-skin="tile" onClick={() => { sfx.tap(); onDay(a.id); }}>
            <span className="pt-ic">{a.icon}</span>
            <b>{a.name}</b>
            <Chips d={a.effects} max={3} />
          </button>
        ))}
      </div>
    </div>
  );
}
function StudioPanel({ g, onLive, onSkip, onFinale, onChallenge, onCollab }: { g: GameState; onLive: (t: Topic) => void; onSkip: () => void; onFinale: () => void; onChallenge: (v: boolean) => void; onCollab: () => void }) {
  const topics = topicsAvailable(g);
  const [topic, setTopic] = useState<Topic>(g.promise?.topic && topics.includes(g.promise.topic) ? g.promise.topic : topics.includes(g.favorite) ? g.favorite : topics[0]);
  const q = baseQuality(g, topic);
  const stars = Math.max(1, Math.min(5, Math.round(q * 3.2)));
  const no = streamCount(g) + 1;
  const ready = g.milestones.includes('finale_ready');
  const stamped = g.stampDay === g.day;
  return (
    <div className="phase-panel studio" data-skin="panel">
      <PanelHead icon="🎙️" title={`#${no} 방송 준비`} sub={stamped ? '출석 완료' : `📺 오늘 방송 출석! 연속 ${g.stampDay === g.day - 1 ? g.streak : 0}일`} />
      {ready && !g.finaleDone && <button className="btn finale" data-skin="btn_finale" onClick={onFinale}>✦ 대형 기념 라이브 ✦</button>}
      {careerStage(g) >= 1 && <button className="btn collab-go" disabled={!canCollab(g)} onClick={() => { sfx.tap(); onCollab(); }}>🤝 NPC 합방 <small>리듬 · 슈팅 · 타자 3판 2선승</small></button>}
      <div className="topic-pick">
        {(['talk', 'game', 'song'] as Topic[]).map((t) => (
          <button key={t} className={'topic' + (topic === t ? ' on' : '')} data-skin="tile" disabled={!topics.includes(t)} onClick={() => { sfx.tap(); setTopic(t); }}>
            <span>{TOPIC_ICON[t]}</span>
            <b>{TOPIC_LABEL[t]}</b>
            <small>Lv.{g.skills[t].lv}</small>
          </button>
        ))}
      </div>
      <div className="studio-row">
        <span className="stars">{'★'.repeat(stars)}<i>{'★'.repeat(5 - stars)}</i></span>
        {g.promise && <span className={'promise' + (g.promise.topic === topic ? ' ok' : '')}>🤙 {TOPIC_ICON[g.promise.topic]}</span>}
        {no >= 3 && (
          <button className={'challenge' + (g.challengeNext ? ' on' : '')} onClick={() => { sfx.tap(); onChallenge(!g.challengeNext); }}>🔥 도전 {g.challengeNext ? 'ON' : 'OFF'}</button>
        )}
      </div>
      <div className="studio-btns">
        <button className="btn ghost small" onClick={onSkip}>😴 휴방</button>
        <button className="btn live big pulse" data-skin="btn_live" data-tut="onair" onClick={() => { sfx.live(); onLive(topic); }} disabled={g.forcedRest || crisisBlocks(g, 'stream')}>
          {crisisBlocks(g, 'stream') ? `${CRISIS[g.crisis!.id].icon} ${CRISIS[g.crisis!.id].name} 중` : '● ON AIR'} <small>⚡−{{ talk: 12, game: 15, song: 17 }[topic]}</small>
        </button>
      </div>
    </div>
  );
}
export type EveningPick = { skill?: Skill; sceneIdx?: number; platform?: PlatformId };
function EveningPanel({ g, onDo }: { g: GameState; onDo: (id: string, arg: EveningPick) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [skill, setSkill] = useState<Skill>((g.live?.topic as Skill) ?? g.favorite);
  const scenes = todayScenes(g);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [platform, setPlatform] = useState<PlatformId>('yt');
  const list = EVENING_ACTIONS.filter((x) => !x.available || x.available(g));
  const a = list.find((x) => x.id === sel);
  return (
    <div className="phase-panel evening" data-skin="panel">
      <PanelHead icon="🌙" title="저녁 한 시간" sub="하나만!" />
      <div className="pp-grid">
        {list.map((x) => (
          <button key={x.id} className={'etile' + (sel === x.id ? ' on' : '')} data-skin="tile" disabled={!eveningAllowed(g, x.id)} onClick={() => { sfx.tap(); setSel(x.id); }}>
            <span>{x.icon}</span><b>{x.name}</b>
          </button>
        ))}
      </div>
      {a ? (
        <div className="ev-detail">
          <Chips d={a.effects} />
          {(sel === 'practice' || sel === 'allnight') && (
            <div className="mini-pick">{(['talk', 'game', 'song'] as Skill[]).map((k) => <button key={k} className={skill === k ? 'on' : ''} onClick={() => setSkill(k)}>{TOPIC_ICON[k]}{SKILL_LABEL[k]}</button>)}</div>
          )}
          {sel === 'upload' && (
            <div className="mini-pick">{PLATFORM_IDS.map((id) => <button key={id} className={platform === id ? 'on' : ''} onClick={() => setPlatform(id)}>{UPLOADS[id].icon}{UPLOADS[id].content}<small> ⚡−{UPLOADS[id].stamina} · 구독 {short(platforms(g)[id].subs)}</small></button>)}</div>
          )}
          {(sel === 'clip' || sel === 'allnight') && scenes.length > 1 && (
            <div className="mini-pick">{scenes.slice(0, 3).map((_sc, i) => <button key={i} className={sceneIdx === i ? 'on' : ''} onClick={() => setSceneIdx(i)}>🎬{i + 1}</button>)}</div>
          )}
          <button className="btn primary" data-skin="btn_primary" onClick={() => { sfx.tap(); onDo(sel!, { skill, sceneIdx, platform }); }}>{a.icon} 하기</button>
        </div>
      ) : <p className="pp-hint">활동을 골라요 · 🎁 굿즈 부업은 🎟️·💖 획득!</p>}
    </div>
  );
}
function NightPanel({ g, msg, onSleep }: { g: GameState; msg: string | null; onSleep: () => void }) {
  const warns: string[] = [];
  if (g.day % 7 === 0) warns.push(`💸 월세 ${won(weeklyCost(g))}`);
  if (g.stamina < 25) warns.push('⚡ 체력 위험');
  if (g.mental < 25) warns.push('💜 멘탈 위험');
  if (g.life < 25) warns.push('🏠 현생 위험');
  if (g.controversy >= 60) warns.push('🔥 논란 주의');
  return (
    <div className="phase-panel night" data-skin="panel">
      <PanelHead icon="🌙" title={`D${g.day} 밤`} />
      {msg && <p className="pp-msg">{msg}</p>}
      {warns.length > 0 && <div className="warns">{warns.map((w) => <span key={w} className="warn">{w}</span>)}</div>}
      <button className="btn primary big" data-skin="btn_primary" onClick={() => { sfx.tap(); onSleep(); }}>💤 잠자기</button>
    </div>
  );
}

// ===================================================================
// 방종 결과
// ===================================================================
export function RecapOverlay({ g, onNext, reduce }: { g: GameState; onNext: () => void; reduce: boolean }) {
  const log = g.logs[g.logs.length - 1];
  if (!log) return null;
  const grade = log.grade ?? 'B';
  const room = ROOM_ART[roomFor(g)];
  return (
    <div className="recap">
      <div className="recap-bg" style={{ backgroundImage: `url(${asset(room)})` }} />
      {!reduce && (grade === 'S' || grade === 'A') && <Confetti n={30} />}
      <Avatar outfit={log.outfit} expr={grade === 'C' ? 'sad' : grade === 'S' ? 'laugh' : 'happy'} pose={grade === 'S' ? 'cheer' : null} className="recap-avatar" reduce={reduce} motion="m-jump" />
      <div className={'recap-grade g-' + grade}>{grade}</div>
      <div className="recap-card" data-skin="panel">
        <div className="rc-title"><b>D{log.day} 방종</b><span>{log.sceneTitle}</span></div>
        <div className="stat-grid">
          <div><span>👁 최고</span><b><CountUp value={log.peak} /></b></div>
          <div><span>💜 팔로워</span><b className={log.newFollowers < 0 ? 'neg' : 'pos'}>{log.newFollowers >= 0 ? '+' : ''}<CountUp value={log.newFollowers} /></b></div>
          <div><span>🔥 콤보</span><b>{log.maxCombo ?? 0}</b></div>
          <div><span>EXP</span><b className="pos">+<CountUp value={log.xp ?? 0} /></b></div>
          <div><span><Ico n="ic_heart" /> 하트</span><b className="pos">+<CountUp value={log.hearts ?? 0} /></b></div>
          <div><span>🎟️ P</span><b>+<CountUp value={log.p} /></b></div>
        </div>
        {log.won > 0 && <div className="stamp-line">💰 오늘 수익 <b>{won(log.won)}</b>{log.tipsWon ? ` (후원 ${won(log.tipsWon)} 포함)` : ''}</div>}
        {log.streak ? <div className="stamp-line">📺 방송 출석 도장 쾅! <b>연속 {log.streak}일</b></div> : null}
        <div className="scene-card">“{log.scene}”</div>
        <button className="btn primary big" data-skin="btn_primary" onClick={() => { sfx.tap(); onNext(); }}>🌙 저녁으로</button>
      </div>
    </div>
  );
}

// ===================================================================
// 하단 탭
// ===================================================================
export type TabKey = 'gear' | 'cards' | 'home' | 'crew' | 'menu';
export function TabBar({ tab, onTab, badges }: { tab: TabKey; onTab: (t: TabKey) => void; badges: Partial<Record<TabKey, boolean>> }) {
  const items: [TabKey, string, string, string][] = [
    ['gear', '강화', 'tab_upgrade', 'tab_upgrade'],
    ['cards', '뽑기', 'tab_cards', 'tab_cards'],
    ['home', '홈', 'tab_home', 'tab_home'],
    ['crew', '동료', 'tab_crew', 'tab_crew'],
    ['menu', '메뉴', 'tab_menu', 'tab_menu'],
  ];
  return (
    <nav className="tabbar" data-skin="tabbar_bg">
      {items.map(([k, l, ic, sk]) => (
        <button key={k} className={'tab' + (tab === k ? ' on' : '') + (k === 'home' ? ' home' : '')} data-skin={sk} data-tut={'tab-' + k} onClick={() => { sfx.tap(); onTab(k); }}>
          <span className="ico"><img src={asset(ic)} alt="" /></span>
          <small>{l}</small>
          {badges[k] && <em className="dot-badge">!</em>}
        </button>
      ))}
    </nav>
  );
}
export { short };
