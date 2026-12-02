import { useEffect, useRef, useState } from 'react';
import { activeEvents } from '../events/runtime';
import { showLevel } from '../game/level';
import { titleName } from '../game/collection';
import { SKILL_LABEL } from '../game/data';
import { availableDayActions, baseQuality, canDayAction, canEvening, canStream, chapterGoal, coolLeft, energyCost, fatigue, streamCost, streamsToday, regulars, streamCount, todayScenes, autoTopic } from '../game/engine';
import { fmtLeft, now } from '../game/clock';
import { ENERGY, energyFullIn, energyIn } from '../game/timeflow';
import { EVENING_ACTIONS } from '../game/life';
import { careerInfo, careerStage, platforms } from '../game/career';
import { canCollab, npcCollabOpen } from '../game/collab';
import { ML, energyBuys, energyGemCost, ovBuilding, ovLv, ovUpBlock } from '../game/mylevel';
import { calOf, calLabel } from '../game/month';
import { roomMood, tidy, trashCount } from '../game/places';
import { dueNow, evDef, upcoming } from '../game/life2';
import { phoneBadge } from './Phone';
import { PLATFORM_IDS, UPLOADS, type PlatformId } from '../data/career';
import { CRISIS, CRISIS_RULES } from '../data/rules';
import {
  buyLifeAction, canFreeRecover, crisisBlocks, crisisLeftMs, freeRecover, lifeActionCost, repayWithStars, shortenCost, shortenCrisis,
} from '../game/crisis';
import { claimQuest, claimableCount, idleHearts, questList, questPos, tapChar, tierName } from '../game/progress';
import type { Expr, GameState, Pose, Reward, Skill, Topic } from '../game/types';
import { Portrait, Avatar, Chips, CountUp, Gauge, RewardRow, asset, short, useParticles, won } from './common';
import type { Act, Got } from './Sheets';
import { StreamRecap } from './Recap';
import { cue, voice } from './cue';

const TOPIC_ICON: Record<Topic, string> = { talk: '🗯️', game: '🎮', song: '🎤' };

// ===================================================================
// 상단 HUD
// ===================================================================
export function Hud({ g, onProfile, onMyLevel, onGems }: { g: GameState; onProfile: () => void; onMyLevel?: () => void; onGems?: () => void }) {
  const sl = showLevel(g.lv, g.xp); // 방송인 레벨 (화면용)
  return (
    <header className="hud">
      <div className="hud-top">
        <button className="hud-prof" onClick={onProfile} data-skin="hud_profile_frame">
          <span className="hp-face"><Portrait char={g.outfit} frame="face" /></span>
          <em className="hp-lv" data-skin="hud_level_badge" title="방송인 레벨 (방송할수록 오름)">{sl.lv}</em>
        </button>
        <div className="hud-name" data-skin="hud_nameplate">
          <b>{g.name}</b>
          <span>{titleName(g, g.title) ? `🏅 ${titleName(g, g.title)}` : tierName(g.lv)}{g.buff.xp2 === g.day ? ' · EXP×2' : ''}</span>
          <div className="xpbar" title={`Lv.${sl.lv} → ${sl.lv + 1}: ${Math.floor(sl.frac * 100)}%`}><i style={{ width: `${sl.frac * 100}%` }} /></div>
        </div>
        <button type="button" data-tut="mylv" className={'hud-mylv' + (ovBuilding(g) ? ' busy' : ovUpBlock(g) ? '' : ' ready')} onClick={onMyLevel} title="👑 내 레벨: 성장의 중심 (조건을 채워 직접 올림)"><img src={asset('cur_crown')} alt="" /><span className="ml-cap">내 레벨</span><b>{ovLv(g)}</b></button>
        <div className="hud-day" title={calLabel(g.day)}><b>{calOf(g.day).month}월</b><span>{calOf(g.day).year}년차</span></div>
      </div>
      <div className="hud-cur">
        <span className="pill" data-skin="hud_pill"><img src={asset('ic_heart')} alt="" /><b><CountUp value={g.hearts} fmt={short} /></b></span>
        <span className="pill" data-skin="hud_pill"><img src={asset('ic_star')} alt="" /><b><CountUp value={g.stars} fmt={short} /></b></span>
        <button type="button" className="pill gem" data-skin="hud_pill" title="보석 상점" onClick={onGems}><img src={asset('cur_gem')} alt="" /><b><CountUp value={g.gems ?? 0} fmt={short} /></b><i className="pill-plus">+</i></button>
        <span className="pill" data-skin="hud_pill"><img src={asset('ic_ticket')} alt="" /><b>{g.tickets}</b></span>
        <span className="pill" data-skin="hud_pill"><i>🎟️</i><b><CountUp value={g.p} fmt={short} /></b></span>
        <span className={'pill money' + (g.money < 0 ? ' neg' : '')} data-skin="hud_pill"><i>💰</i><b>{short(g.money)}</b></span>
      </div>
      <div className="hud-gauges">
        <Gauge icon="⚡" value={g.stamina} kind="g-sta" />
        <Gauge icon="💜" value={g.mental} kind="g-men" />
        <Gauge icon="🏠" value={g.life} kind="g-life" />
        {(() => { const nx = dueNow(g)[0] ?? upcoming(g, 7)[0]; return nx ? <span className={'due' + (nx.due <= g.day ? ' hot' : '')}>{evDef(nx).icon} {nx.due <= g.day ? '오늘' : `${nx.due - g.day}달 뒤`}</span> : null; })()}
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
// ===================================================================
// 🏠 내 방 청결: 바닥 쓰레기를 톡톡 (src/game/places.ts)
// ===================================================================
/** 쓰레기 그림 12종 (public/assets/trash_0~11) */
const TRASH_N = 12;
function RoomTrash({ g, act, onSay }: { g: GameState; act: Act; onSay: (t: string) => void }) {
  const n = trashCount(g);
  if (!n) return roomMood(g) === 'shiny' ? <div className="room-shine" aria-hidden>{[0, 3, 5].map((k, i) => <img key={k} src={asset(`sparkle_${k}`)} alt="" className={'sp sp' + i} />)}</div> : null;
  return <div className={'room-trash m-' + roomMood(g)}>
    {Array.from({ length: Math.min(n, 13) }, (_, i) => {
      const x = (i * 37 + 11) % 86, y = 62 + ((i * 53) % 30);
      return <button key={i} type="button" className="trash" style={{ left: `${x + 4}%`, top: `${y}%`, animationDelay: `${i * 0.12}s` }} aria-label="치우기"
        onPointerDown={(e) => { e.stopPropagation(); let r: { done: boolean; hearts: number } | null = null; act((s) => { r = tidy(s); }); const res = r as { done: boolean; hearts: number } | null; cue('pop'); if (res?.done) { cue('bonus'); onSay(`반짝반짝! 💖+${res.hearts}`); } }}><img src={asset(`trash_${(i * 5) % TRASH_N}`)} alt="" draggable={false} /></button>;
    })}
    {(roomMood(g) === 'filthy' || roomMood(g) === 'messy') && <img className={'room-dust m-' + roomMood(g)} src={asset('room_dust')} alt="" aria-hidden />}
  </div>;
}
export type SideKey = 'phone' | 'attend' | 'mission' | 'dice' | 'mail' | 'idle' | 'out';
export function SideIcons({ g, onOpen }: { g: GameState; onOpen: (k: SideKey) => void }) {
  const [, tick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tick((v) => v + 1), 15000); return () => clearInterval(id); }, []);
  const idle = idleHearts(g);
  const tutDone = (g.tut ?? 99) >= 99; // 튜토리얼이 끝나면 출석 · 미션은 📱 폰 안으로
  const items: { k: SideKey; ic: string; label: string; badge: number | string | null; skin: string }[] = [
    ...(tutDone ? [{ k: 'phone' as SideKey, ic: 'ic_calendar', label: '폰', badge: phoneBadge(g) || null, skin: 'side_attend' }] : [
      { k: 'attend' as SideKey, ic: 'ic_calendar', label: '출석', badge: g.loginClaimed ? null : '!', skin: 'side_attend' },
      { k: 'mission' as SideKey, ic: 'ic_mission', label: '미션', badge: claimableCount(g) || null, skin: 'side_mission' }]),
    ...(tutDone ? [{ k: 'out' as SideKey, ic: 'eq_shoes', label: '외출', badge: null, skin: 'side_out' }] : []),
    { k: 'mail', ic: 'prop_letter', label: '우편', badge: g.mail.length || null, skin: 'side_letter' },
    { k: 'idle', ic: 'prop_gift', label: idle > 0 ? short(idle) : '선물', badge: idle >= 30 ? '!' : null, skin: 'side_gift' },
  ];
  return (
    <div className="side-icons">
      {items.map((x) => (
        <button key={x.k} className={'side' + (x.badge ? ' has' : '')} data-skin={x.skin} data-tut={'side-' + x.k} onClick={() => { onOpen(x.k); }}>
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
    cue('pop');
    pt.emit(x, y, `+${res.gain}`, 'num', 800);
    pt.emit(x + 10, y - 6, '💖', 'heart', 1000);
    onTap();
    if (taps.current % 5 === 1) voice(g.outfit, 'tap', 2500);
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
      cue('collect');
      for (let i = 0; i < 8; i++) pt.emit(x + (i - 4) * 14, y - 20, i % 2 ? '💖' : '✨', 'burst', 1200);
      const after = { h: g.hearts, s: g.stars, t: g.tickets };
      onChest({ hearts: after.h - before.h - res.gain, stars: after.s - before.s, tickets: after.t - before.t || undefined });
    }
  };
  const m2 = g.flags.includes('model2');
  return (
    <div className="tap-host" ref={host} data-tut="char">
      <Avatar frame="bust" outfit={g.outfit} expr={face?.expr ?? (roomMood(g) === 'filthy' ? 'neutral' : roomMood(g) === 'messy' ? 'sad' : idleExpr) ?? 'neutral'} pose={face?.pose ?? null} reduce={reduce} className="hub-avatar" sheet={roomMood(g) === 'filthy' ? `tired/${g.outfit}.webp` : undefined} model2={m2}
        motion={face?.motion ?? ''} onTap={tap} />
      {say && <div className="bubble tap-say" key={say}>{say}</div>}
      <RoomTrash g={g} act={act} onSay={(t) => { setSay(t); clearTimeout(sayTimer.current); sayTimer.current = window.setTimeout(() => setSay(null), 1800); }} />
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
const BLOCK_LABEL: Record<string, string> = { stream: '방송', evening: '저녁 활동(휴식 제외)', work: '알바', friend: '친구 만나기', sns: 'SNS 홍보', cosPull: '신의상 뽑기' };
export function CrisisCard({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const c = g.crisis;
  if (!c) return null;
  const d = CRISIS[c.id];
  const left = crisisLeftMs(g);
  const run = (fn: (s: GameState) => boolean, fail: string) => { let ok = false; act((s) => { ok = fn(s); }); if (ok) cue('good'); else { cue('miss'); toast(fail); } };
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
export function PhasePanel({ g, onDay, onLive, onFinale, onChallenge, onCollab, onEvening, onEnergy, onSetup, msg }: {
  g: GameState; onDay: (id: string) => void; onLive: (t: Topic) => void; onSkip?: () => void; onFinale: () => void; onChallenge: (v: boolean) => void; onCollab: () => void; onEnergy?: () => void; onSetup?: () => void;
  onEvening: (id: string, arg: EveningPick) => void; onSleep?: () => void; msg: string | null;
}) {
  // 실제 시간: 홈은 늘 같은 판. 위엔 ⚡ 에너지 · 방송, 아래엔 현생 · 활동 (활동마다 쿨타임)
  const [, tick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(id); }, []);
  if (g.phase !== 'day' && g.phase !== 'studio') return null;
  return (
    <div className="phase-panel hub-panel" data-skin="panel">
      <EventStrip />
      <StudioRow g={g} onLive={onLive} onFinale={onFinale} onChallenge={onChallenge} onCollab={onCollab} onEnergy={onEnergy} onSetup={onSetup} />
      <ActivityTabs g={g} onDay={onDay} onEvening={onEvening} msg={msg} />
    </div>
  );
}
/** 지금 열린 이벤트 (src/events). 없으면 아무것도 안 보인다 */
function EventStrip() {
  const list = activeEvents();
  if (!list.length) return null;
  const t = now();
  return <div className="event-strip" aria-label="진행 중인 이벤트">
    {list.map((e) => <span key={e.def.id} className="event-chip"><b>{e.def.icon} {e.def.name}</b><small>{e.def.desc(e.cfg)}{e.ends ? ` · ${fmtLeft(e.ends - t)} 남음` : ''}</small></span>)}
  </div>;
}
/** ⚡ 보석 충전 (하루 3번) */
function EnergyBuy({ g, onBuy }: { g: GameState; onBuy?: () => void }) {
  const left = ML.energy.perDay - energyBuys(g);
  if (left <= 0 || !onBuy) return null;
  return <button type="button" className="btn small energy-buy" onClick={onBuy}>💎{energyGemCost(g)} 가득 충전 <small>오늘 {left}번</small></button>;
}
function StudioRow({ g, onLive, onFinale, onChallenge, onCollab, onEnergy, onSetup }: { g: GameState; onLive: (t: Topic) => void; onFinale: () => void; onChallenge: (v: boolean) => void; onCollab: () => void; onEnergy?: () => void; onSetup?: () => void }) {
  const topic = autoTopic(g); // 방송 종류는 고르지 않는다 (채팅 분위기만 정함)
  const q = baseQuality(g, topic);
  const stars = Math.max(1, Math.min(5, Math.round(q * 3.2)));
  const no = streamCount(g) + 1;
  const ready = g.milestones.includes('finale_ready');
  const cost = streamCost(g, topic);
  const t = now();
  const wait = energyIn(g, cost, t);
  const full = energyFullIn(g, t);
  const blocked = crisisBlocks(g, 'stream');
  return (
    <div className="hub-studio">
      <div className="hub-energy">
        <b>⚡ {g.stamina}<small>/{ENERGY.max}</small></b>
        <span>{full ? `가득까지 ${fmtLeft(full)}` : '가득!'}</span>
        {full > 0 && <EnergyBuy g={g} onBuy={onEnergy} />}
        <small>누적 방송 {fmtStream(g.streamSec ?? 0)}</small>
      </div>
      {streamsToday(g) > 0 && <small className="hub-fatigue">오늘 {streamsToday(g) + 1}번째 방송 · 시청자 피로로 새 시청자 · 수익 ×{fatigue(g)}</small>}
      <div className="studio-row">
        <span className="stars" title="오늘 컨디션으로 예상하는 방송 품질 (멘탈 · 체력 · 현생 · 장비 · 응원단)"><span className="stars-row">{'★'.repeat(stars)}<i>{'★'.repeat(5 - stars)}</i></span><em className="stars-cap">예상 품질</em></span>
        {onSetup && (g.tut ?? 99) >= 99 && <button className="btn small setup-go" data-tut="setup-go" onClick={onSetup}>📺 세팅</button>}
        {g.promise && <span className="promise ok">🤙 약속한 방송</span>}
        {no >= 3 && <button className={'challenge' + (g.challengeNext ? ' on' : '')} onClick={() => { onChallenge(!g.challengeNext); }}>🔥 도전 {g.challengeNext ? 'ON' : 'OFF'}</button>}
        {npcCollabOpen(g) && <button className="btn small collab-go" data-tut="collab-go" disabled={!canCollab(g)} onClick={() => { onCollab(); }}>⚔️ 합방</button>}
      </div>
      {ready && !g.finaleDone && <button className="btn finale" data-skin="btn_finale" onClick={onFinale}>✦ 대형 기념 라이브 ✦</button>}
      <button className={'btn live big' + (canStream(g, topic) ? ' pulse' : '')} data-skin="btn_live" data-tut="onair" data-sfx="live" onClick={() => { onLive(topic); }} disabled={!canStream(g, topic)}>
        {blocked ? `${CRISIS[g.crisis!.id].icon} ${CRISIS[g.crisis!.id].name} 중` : g.forcedRest ? '😴 오늘은 강제 휴식' : wait ? `⚡ ${fmtLeft(wait)} 뒤 방송 가능` : `● ON AIR #${no}`} <small>⚡−{cost}</small>
      </button>
    </div>
  );
}
const fmtStream = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h}시간 ${m}분` : `${m}분`; };
export type EveningPick = { skill?: Skill; sceneIdx?: number; platform?: PlatformId };
function ActivityTabs({ g, onDay, onEvening, msg }: { g: GameState; onDay: (id: string) => void; onEvening: (id: string, arg: EveningPick) => void; msg: string | null }) {
  const [tab, setTab] = useState<'life' | 'eve'>('life');
  const [sel, setSel] = useState<string | null>(null);
  const [skill, setSkill] = useState<Skill>((g.live?.topic as Skill) ?? g.favorite);
  const scenes = todayScenes(g);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [platform, setPlatform] = useState<PlatformId>('yt');
  const t = now();
  const dayActs = availableDayActions(g);
  const eveActs = EVENING_ACTIONS.filter((x) => !x.available || x.available(g));
  const tileState = (id: string, cost: number, ok: boolean) => { const left = coolLeft(g, id, t); return left ? `⏳ ${fmtLeft(left)}` : !ok ? (g.stamina < cost ? `⚡ ${cost} 필요` : '지금은 못 해요') : ''; };
  const a = eveActs.find((x) => x.id === sel);
  return (
    <div className="hub-acts" data-tut="phase">
      <div className="seg">
        <button className={tab === 'life' ? 'on' : ''} onClick={() => { setTab('life'); setSel(null); }}>🏠 현생</button>
        <button className={tab === 'eve' ? 'on' : ''} onClick={() => { setTab('eve'); setSel(null); }}>🌙 활동</button>
      </div>
      {msg && <p className="pp-msg">{msg}</p>}
      {tab === 'life' && <div className="pp-tiles">
        {dayActs.map((x) => { const ok = canDayAction(g, x.id, t); const st = tileState(x.id, energyCost(x), ok); return (
          <button key={x.id} className={'ptile' + (ok ? '' : ' cool')} data-skin="tile" disabled={!ok} onClick={() => { onDay(x.id); }}>
            <span className="pt-ic">{x.icon}</span><b>{x.name}</b>
            {st ? <small className="pt-cool">{st}</small> : <Chips d={x.effects} max={3} />}
          </button>); })}
      </div>}
      {tab === 'eve' && <>
        <div className="pp-grid">
          {eveActs.map((x) => { const ok = canEvening(g, x.id, t); const st = tileState(x.id, energyCost(x), ok); return (
            <button key={x.id} className={'etile' + (sel === x.id ? ' on' : '') + (ok ? '' : ' cool')} data-skin="tile" disabled={!ok} onClick={() => { setSel(x.id); }}>
              <span>{x.icon}</span><b>{x.name}</b>{st && <small className="pt-cool">{st}</small>}
            </button>); })}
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
            <button className="btn primary" data-skin="btn_primary" disabled={!canEvening(g, a.id, t)} onClick={() => { onEvening(sel!, { skill, sceneIdx, platform }); setSel(null); }}>{a.icon} 하기 <small>⏳ {a.cool ?? 0}분</small></button>
          </div>
        ) : <p className="pp-hint">활동을 골라요 · 활동마다 다시 할 수 있을 때까지 기다려야 해요</p>}
      </>}
    </div>
  );
}

// ===================================================================
// 방종 결과
// ===================================================================
/** 방종 결산: 마지막 방송 기록 하나를 전면 결산 화면으로 보여 준다 (onNext = 기존 저녁 전이) */
export function RecapOverlay({ g, onNext, reduce }: { g: GameState; onNext: () => void; reduce: boolean }) {
  const log = g.logs[g.logs.length - 1];
  if (!log) return null;
  return <StreamRecap g={g} log={log} onNext={onNext} reduce={reduce} />;
}

// ===================================================================
// 하단 탭
// ===================================================================
export type TabKey = 'gear' | 'cards' | 'home' | 'crew' | 'menu';
export function TabBar({ tab, onTab, badges }: { tab: TabKey; onTab: (t: TabKey) => void; badges: Partial<Record<TabKey, boolean>> }) {
  const items: [TabKey, string, string, string][] = [
    ['gear', '장비', 'tab_upgrade', 'tab_upgrade'],
    ['cards', '뽑기', 'tab_cards', 'tab_cards'],
    ['home', '홈', 'tab_home', 'tab_home'],
    ['crew', '동료', 'tab_crew', 'tab_crew'],
    ['menu', '메뉴', 'tab_menu', 'tab_menu'],
  ];
  return (
    <nav className="tabbar" data-skin="tabbar_bg">
      {items.map(([k, l, ic, sk]) => (
        <button key={k} className={'tab' + (tab === k ? ' on' : '') + (k === 'home' ? ' home' : '')} data-skin={sk} data-tut={'tab-' + k} onClick={() => { onTab(k); }}>
          <span className="ico"><img src={asset(ic)} alt="" /></span>
          <small>{l}</small>
          {badges[k] && <em className="dot-badge">!</em>}
        </button>
      ))}
    </nav>
  );
}
export { short };
