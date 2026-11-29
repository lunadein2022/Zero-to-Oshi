import { useEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../game/cards';
import { CHAR_BY_ID } from '../data/characters';
import { COS_BY_ID } from '../data/cosmetics';
import { TOPIC_LABEL } from '../game/data';
import { advanceLive, cardView, ccvAt, LIVE_LEN, optionLocked, resolveCard } from '../game/engine';
import { MOOD_INFO, MOODS, REACT_WINDOW, SKILL_CD, SKILL_NAME, gradeOf, reactChat, useSkill } from '../game/realtime';
import type { ChatLine, Expr, GameState, Meta, Mood, Pose } from '../game/types';
import { Avatar, Chips, Confetti, CountUp, Sparkles, StageFX, asset, num, short } from './common';
import { Guide, type Act } from './Sheets';
import { MiniGame, type MiniResult } from './Mini';
import { sfx, say } from './sound';

const TOPIC_ICON = { talk: '🗯️', game: '🎮', song: '🎤' } as const;
interface Fly { id: number; text: string; lane: number; color: string; dur: number; big?: boolean }
interface Reaction { expr: Expr | null; pose: Pose | null; motion: string; until: number }

export function LiveScreen({ g, meta, act, onFinish, setMeta, tut, onTut }: {
  g: GameState; meta: Meta; act: Act; onFinish: () => void; setMeta: (m: Meta) => void; tut: boolean; onTut: () => void;
}) {
  const L = g.live!;
  const st = meta.settings;
  const reduce = st.reduceMotion;
  const ch = CHAR_BY_ID[g.outfit] ?? CHAR_BY_ID.luna;
  const [paused, setPaused] = useState(false);
  const [mini, setMini] = useState(false);
  const [miniDone, setMiniDone] = useState<MiniResult | null>(null);
  const [cutin, setCutin] = useState<{ who: string; amt: number; tier: number } | null>(null);
  const speedRef = useRef(st.speed);
  speedRef.current = st.speed;
  const pausedRef = useRef(paused);
  pausedRef.current = paused || mini;
  const [aiming, setAiming] = useState(false);
  const aimT0 = useRef(0);
  const [aimPos, setAimPos] = useState(0);
  const aimRef = useRef(false);
  aimRef.current = aiming;

  useEffect(() => { act((s) => { if (s.live) s.live.auto = st.autoPlay; }, { save: false }); }, [st.autoPlay]); // eslint-disable-line react-hooks/exhaustive-deps

  // 진행 루프 (조준 중 슬로모션)
  useEffect(() => {
    let last = performance.now();
    let acc = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (pausedRef.current) return;
      acc += 1;
      const k = aimRef.current ? 0.25 : 1;
      act((s) => advanceLive(s, dt * speedRef.current * k), { save: acc % 20 === 0 });
    }, 100);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 필살기 조준
  useEffect(() => {
    if (!aiming) return;
    let raf = 0;
    aimT0.current = performance.now();
    const step = () => {
      const t = (performance.now() - aimT0.current) / 1000;
      setAimPos((Math.sin(t * 4.2 - Math.PI / 2) + 1) / 2);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const to = window.setTimeout(() => { setAiming(false); act((s) => { useSkill(s, 0.2); }); }, 3500);
    return () => { cancelAnimationFrame(raf); clearTimeout(to); };
  }, [aiming]); // eslint-disable-line react-hooks/exhaustive-deps

  const cardId = L.pendingCard === 'fixed' ? L.fixedCardId : L.pendingCard === 'aux' ? L.auxCardId : null;
  const card = cardId ? cardView(g, CARDS[cardId]) : null;
  const [autoLeft, setAutoLeft] = useState<number | null>(null);
  useEffect(() => {
    if (card) { sfx.card(); setAiming(false); }
    if (!card || !st.autoPlay || card.big) { setAutoLeft(null); return; }
    setAutoLeft(3);
    const id = window.setInterval(() => {
      setAutoLeft((v) => {
        if (v === null) return null;
        if (v <= 1) { clearInterval(id); act((s) => resolveCard(s, card.defaultIndex)); return null; }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [cardId, st.autoPlay]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 리액션(표정·포즈) =====
  const [rx, setRx] = useState<Reaction>({ expr: null, pose: null, motion: '', until: 0 });
  const doRx = (expr: Expr | null, pose: Pose | null, motion: string, ms: number) => {
    setRx({ expr, pose, motion: '', until: 0 });
    requestAnimationFrame(() => setRx({ expr, pose, motion, until: performance.now() + ms }));
  };
  useEffect(() => { say(ch.id, 'live', 0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [, force] = useState(0);
  useEffect(() => {
    if (!rx.until) return;
    const t = window.setTimeout(() => force((v) => v + 1), Math.max(0, rx.until - performance.now()) + 20);
    return () => clearTimeout(t);
  }, [rx]);
  const rxOn = rx.until > performance.now();

  // ===== 하트 분수 =====
  const [hearts, setHearts] = useState<{ id: number; x: number; e: string }[]>([]);
  const hid = useRef(1);
  const heartBurst = (n: number, e = '💖') => {
    if (reduce) return;
    const add = Array.from({ length: n }, (_, i) => ({ id: hid.current++, x: 8 + ((hid.current * 37 + i * 23) % 30), e: i % 3 === 2 ? '✨' : e }));
    setHearts((h) => [...h.slice(-30), ...add]);
    const ids = add.map((a) => a.id);
    window.setTimeout(() => setHearts((h) => h.filter((x) => !ids.includes(x.id))), 2200);
  };

  // ===== 흐르는 채팅 (니코니코) =====
  const [flies, setFlies] = useState<Fly[]>([]);
  const lane = useRef(0);
  const flyId = useRef(1);
  const pushFly = (text: string, color: string, big = false) => {
    if (reduce) return;
    const f: Fly = { id: flyId.current++, text, lane: lane.current++ % 7, color, dur: 5.2 + ((flyId.current * 7) % 20) / 10, big };
    setFlies((l) => [...l.slice(-14), f]);
    window.setTimeout(() => setFlies((l) => l.filter((x) => x.id !== f.id)), f.dur * 1000 + 200);
  };

  // ===== 새 채팅 · 알림 · FX 감지 =====
  const [alerts, setAlerts] = useState<{ id: number; kind: string; text: string }[]>([]);
  const [flash, setFlash] = useState('');
  const seenChats = useRef(L.shownChats);
  const seenFx = useRef(L.fx.length ? L.fx[L.fx.length - 1].id : 0);
  const alertId = useRef(1);
  function pushAlert(kind: string, text: string) {
    const id = alertId.current++;
    setAlerts((a) => [...a.slice(-1), { id, kind, text }]);
    window.setTimeout(() => setAlerts((a) => a.filter((x) => x.id !== id)), 2600);
  }
  useEffect(() => {
    const from = seenChats.current;
    seenChats.current = L.shownChats;
    let pinged = false;
    for (let i = from; i < L.shownChats; i++) {
      const c = L.chats[i];
      if (!c) continue;
      if (c.kind === 'follow') { sfx.follow(); pushAlert('follow', `💜 ${c.who} 님이 팔로우!`); doRx('wink', null, 'm-bounce', 900); }
      else if (c.kind === 'tip') {
        const amt = c.tip ?? 0;
        const tier = amt >= 50000 ? 3 : amt >= 20000 ? 2 : amt >= 10000 ? 1 : 0;
        sfx.tip(); pushAlert('tip', `💰 ${c.who} ₩${amt.toLocaleString()}`);
        doRx(tier >= 2 ? 'happy' : 'shy', tier >= 2 ? 'cheer' : null, tier >= 2 ? 'm-spin' : 'm-jump', 1300 + tier * 500);
        heartBurst(8 + tier * 8, '💰'); say(ch.id, 'thanks', 2500);
        if (tier >= 1) { setCutin({ who: c.who, amt, tier }); setFlash('perfect'); window.setTimeout(() => setCutin(null), 1800 + tier * 600); }
        if (tier >= 2) pushFly(`${c.who}님 ₩${amt.toLocaleString()} 후원!!!`, '#FFD166', true);
      }
      else if (c.kind === 'raid') { sfx.raid(); pushAlert('raid', '🚀 RAID 도착!!'); doRx(null, 'cheer', 'm-jump', 1600); heartBurst(12, '⭐'); }
      else if (!c.sys && !c.mood) { pushFly(c.text, c.color ?? '#fff'); if (!pinged) { sfx.chat(); pinged = true; } }
      else if (!c.sys && !pinged) { sfx.chat(); pinged = true; }
    }
  }, [L.shownChats]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastFx = L.fx[L.fx.length - 1];
  useEffect(() => {
    if (!lastFx || lastFx.id <= seenFx.current) return;
    const news = L.fx.filter((f) => f.id > seenFx.current);
    seenFx.current = lastFx.id;
    for (const f of news) {
      if (f.kind === 'skill') {
        if (f.text.startsWith('PERFECT')) { sfx.perfect(); say(ch.id, 'skill', 3000); doRx('happy', 'cheer', 'm-spin', 1700); setFlash('perfect'); heartBurst(14, '🌟'); pushFly('PERFECT!!!', '#FFD166', true); }
        else if (f.good) { sfx.good(); doRx('laugh', null, 'm-jump', 1000); heartBurst(5); }
        else { sfx.miss(); doRx('panic', null, 'm-shake', 900); }
      } else if (f.good) {
        if (f.kind === 'troll') { sfx.block(); doRx('pout', null, 'm-shake', 900); }
        else {
          sfx.hit(L.combo);
          if (f.kind === 'love') { doRx('heart', 'aegyo', 'm-pop', 1300); heartBurst(6); }
          else if (f.kind === 'lol') doRx('laugh', null, 'm-bounce', 900);
          else if (f.kind === 'wow') doRx('wink', null, 'm-jump', 900);
          else doRx('happy', null, 'm-bounce', 700);
        }
        if (L.combo > 0 && L.combo % 5 === 0) { sfx.combo(L.combo); setFlash('combo'); doRx('happy', 'cheer', 'm-jump', 1300); pushFly(`${L.combo} COMBO!!`, '#FF6FA8', true); }
        if (tut) onTut();
      } else { sfx.miss(); doRx('panic', null, 'm-shake', 700); }
    }
    const t = window.setTimeout(() => setFlash(''), 700);
    return () => clearTimeout(t);
  }, [lastFx?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 통계 =====
  const watching = ccvAt(L, L.t);
  const visits = useMemo(() => {
    const named = L.viewers.filter((v) => v.enter <= L.t).length;
    const maxCrowd = Math.max(0, ...L.crowdCurve.slice(0, Math.floor(L.t / 15) + 1));
    return named + Math.round(maxCrowd * (1 + 0.45 * (L.t / LIVE_LEN)));
  }, [Math.floor(L.t), L.viewers.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 자막 · 표정 · 포즈 =====
  const sub = [...L.subtitles].filter((x) => x.t <= L.t).sort((a, b) => a.t - b.t).pop();
  const subOn = !!sub && L.t - sub.t < 3.5;
  let expr: Expr = L.hype >= 70 ? 'happy' : 'neutral';
  let pose: Pose | null = null;
  if (L.topic === 'song' && !card && Math.floor(L.t) % 12 < 8) pose = 'sing';
  if (card) { expr = cardId === 'd1_mic' || cardId === 'aux_G' ? 'panic' : 'neutral'; pose = null; }
  else if (rxOn) { if (rx.expr) expr = rx.expr; pose = rx.pose ?? (rx.expr ? null : pose); if (rx.expr && !rx.pose) pose = null; }
  else if (subOn && sub?.expr) expr = sub.expr;
  else if (L.hype < 25 && !pose) expr = Math.floor(L.t / 4) % 2 ? 'pout' : 'neutral';
  const talking = subOn && !card && !L.finished && expr === 'neutral' && !pose;
  useEffect(() => {
    if (!subOn || card || !st.sound) return;
    let n = 0;
    const id = window.setInterval(() => { if (n++ < 18) sfx.blip(ch.voice); }, 95);
    return () => clearInterval(id);
  }, [sub?.t, subOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 글래스 채팅 (최근 5줄) =====
  const glass = L.chats.slice(0, L.shownChats).filter((c) => c.mood || c.sys || c.kind).slice(-5);
  const pendingMoods = new Set(L.chats.slice(0, L.shownChats).filter((c) => c.mood && !c.reacted && L.t - c.t < REACT_WINDOW).map((c) => c.mood!));

  const mm = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const skip = () => act((s) => {
    if (!s.live) return;
    s.live.auto = true;
    for (let i = 0; i < 40 && s.live && !s.live.pendingCard && !s.live.finished; i++) advanceLive(s, 2);
  });
  const setSetting = (patch: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...meta.settings, ...patch } });
  const react = (m: Mood) => { sfx.tap(); act((s) => { reactChat(s, m); }, { save: false }); if (tut) onTut(); };
  // 라이브 안내는 첫 리액션 또는 14초 후 자동으로 닫힘
  useEffect(() => { if (!tut) return; const t = window.setTimeout(onTut, 14000); return () => clearTimeout(t); }, [tut]); // eslint-disable-line react-hooks/exhaustive-deps
  const miniReady = !miniDone && L.t >= 12 && L.t < 55 && !card && !L.finished;
  const skillLv = g.skills[L.topic]?.lv ?? 1;
  const finishMini = (r: MiniResult) => {
    setMini(false); setMiniDone(r);
    const k = r.grade === 'S' ? 3 : r.grade === 'A' ? 2 : r.grade === 'B' ? 1 : 0;
    act((s) => { if (!s.live) return; s.live.hype = Math.min(100, s.live.hype + 10 + k * 10); s.live.score += 150 + k * 250; s.live.hits += k * 2; s.live.combo += k; s.live.maxCombo = Math.max(s.live.maxCombo, s.live.combo); s.live.quality += k; });
    if (k >= 2) { sfx.perfect(); doRx('happy', 'cheer', 'm-spin', 1500); heartBurst(14, '🌟'); } else { sfx.good(); doRx(k ? 'happy' : 'panic', null, 'm-jump', 1000); }
    pushAlert('follow', `🎮 도전 ${r.grade}! 텐션 +${10 + k * 10}`);
  };
  const skillReady = L.t >= L.skillAt;
  const skillPct = skillReady ? 100 : Math.max(0, 100 - ((L.skillAt - L.t) / SKILL_CD) * 100);
  const fireSkill = () => {
    if (!skillReady || card || L.finished) return;
    if (!aiming) { sfx.tap(); setAiming(true); return; }
    const acc = 1 - Math.abs(aimPos - 0.5) * 2;
    setAiming(false);
    act((s) => { useSkill(s, acc); });
  };
  const fxShow = L.fx.filter((f) => L.t - f.t < 1.3 && L.t >= f.t).slice(-2);
  const avgHype = L.t > 1 ? L.hypeSum / L.t : L.hype;
  const liveGrade = gradeOf(avgHype, L.hits, L.misses);
  const eqBg = COS_BY_ID[g.equip?.bg ?? '']?.art;
  const room = eqBg ? eqBg : 'stage_live';

  return (
    <div className={'screen live-screen topic-' + L.topic + (flash && !reduce ? ' flash-' + flash : '') + (L.hype >= 70 ? ' hot' : '')}>
      <div className="live-bg" style={{ backgroundImage: `url(${asset(room)})` }} />
      <div className="live-light" />
      <StageFX color={ch.color} hot={L.hype >= 70} />
      <div className="rec-corners" /><div className="onair-neon">ON AIR</div>
      {!reduce && L.hype >= 70 && <Sparkles n={12} />}
      <div className="live-char">
        <Avatar outfit={g.outfit} expr={expr} pose={pose} talking={talking} reduce={reduce} className="live-avatar" model2={g.flags.includes('model2')} motion={rxOn ? rx.motion : pose === 'sing' ? 'm-sing' : ''} />
      </div>

      {/* 흐르는 채팅 */}
      <div className="nico" aria-hidden>
        {flies.map((f) => (
          <span key={f.id} className={'fly' + (f.big ? ' big' : '')} style={{ top: `${f.lane * 13 + 2}%`, animationDuration: `${f.dur}s`, color: f.big ? f.color : undefined }}>{f.text}</span>
        ))}
      </div>

      {/* 상단 바 */}
      <div className="live-top">
        <span className="live-badge" data-skin="live_badge">● LIVE</span>
        <span className="lt-time">{mm(L.t)}</span>
        <span className="lt-topic">{TOPIC_ICON[L.topic]} {TOPIC_LABEL[L.topic]}{L.challenge ? ' 🔥' : ''}</span>
        <span className="lt-view">👁 <b><CountUp value={watching} dur={400} /></b></span>
        <span className="lt-score"><b><CountUp value={L.score} dur={300} /></b><em className={'g-' + liveGrade}>{liveGrade}</em></span>
      </div>
      <div className="live-prog"><i style={{ width: `${(L.t / LIVE_LEN) * 100}%` }} />
        {L.fixedCardId && <em style={{ left: '40%' }}>◆</em>}
        {L.auxCardId && <em style={{ left: '80%' }}>◇</em>}
      </div>
      <div className="live-sub2">🚶 {short(visits)} · 💜 {short(g.followers)}</div>

      <div className="hype" aria-label="텐션">
        <div className="hype-bar"><i style={{ height: `${L.hype}%` }} className={L.hype >= 70 ? 'hot' : ''} /></div>
        <span>{L.hype >= 70 ? '🔥' : L.hype < 25 ? '🥶' : '🙂'}</span>
      </div>
      {L.combo >= 2 && <div className={'combo' + (L.combo >= 10 ? ' mega' : '')} key={L.combo}>{L.combo}<small>COMBO</small></div>}

      <div className="alerts">{alerts.map((a) => <div key={a.id} className={'alert a-' + a.kind} data-skin={'alert_' + a.kind}>{a.text}</div>)}</div>
      <div className="fxs">{fxShow.map((f) => <div key={f.id} className={'fx' + (f.good ? ' good' : ' bad') + (f.kind === 'skill' ? ' big' : '')} data-skin={f.kind === 'skill' && f.text.startsWith('PERFECT') ? 'fx_perfect' : undefined}>{f.text}</div>)}</div>
      {subOn && sub && !card && <div className={'bubble live-say' + (st.bigSubtitle ? ' big' : '')} key={sub.t}>{sub.text}</div>}
      {L.raid && L.t >= 30 && L.t < 34 && !reduce && <div className="raid-fx" data-skin="fx_raid">RAID!</div>}
      <div className="heart-fountain" aria-hidden>{hearts.map((h) => <span key={h.id} style={{ right: `${h.x}%` }}>{h.e}</span>)}</div>

      {/* 글래스 채팅 */}
      <div className="glass-chat">
        {glass.length === 0 && <div className="gc-line sys">… 조용하다. 첫 채팅을 기다리는 중</div>}
        {glass.map((c, i) => <GlassRow key={L.shownChats + '-' + i + c.t} c={c} t={L.t} />)}
      </div>

      {aiming && (
        <div className="aim" onClick={fireSkill}>
          <b>{SKILL_NAME[L.topic]}</b>
          <div className="aim-bar"><span className="zone" /><span className="needle" style={{ left: `${aimPos * 100}%` }} /></div>
          <small>가운데에서 탭!</small>
        </div>
      )}

      {L.finished ? (
        <LiveEnd g={g} onFinish={onFinish} reduce={reduce} />
      ) : (
        <div className="live-bottom">
          <div className="react-row" data-tut="react">
            {MOODS.map((m) => (
              <button key={m} className={'react r-' + m + (pendingMoods.has(m) ? ' want' : '')} data-skin={'react_' + m} onClick={() => react(m)} disabled={!!card}>
                <span className="ico"><i>{MOOD_INFO[m].icon}</i></span>
                <small>{MOOD_INFO[m].label}</small>
              </button>
            ))}
            <button className={'react skill' + (skillReady ? ' ready' : '') + (aiming ? ' aiming' : '')} data-skin="react_skill" onClick={fireSkill} disabled={!!card}
              style={{ ['--p' as string]: `${skillPct}%` }}>
              <span className="ico"><i>{TOPIC_ICON[L.topic]}</i></span>
              <small>{aiming ? '지금!' : skillReady ? '필살기' : '충전'}</small>
            </button>
          </div>
          {miniReady && <button className="mini-go" onClick={() => { sfx.tap(); setMini(true); }}>{TOPIC_ICON[L.topic]} 도전! {L.topic === 'song' ? '리듬' : L.topic === 'game' ? '슈팅' : '타자'} 미니게임</button>}
          <div className="live-ctrl">
            {([1, 2] as const).map((v) => (
              <button key={v} className={'chipbtn' + (st.speed === v ? ' on' : '')} onClick={() => setSetting({ speed: v })}>{v}x</button>
            ))}
            <button className={'chipbtn' + (st.autoPlay ? ' on' : '')} data-skin="ctrl_auto" onClick={() => setSetting({ autoPlay: !st.autoPlay })}>AUTO</button>
            <button className="chipbtn" data-skin={paused ? 'ctrl_play' : 'ctrl_pause'} onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>
            <button className="chipbtn" data-skin="ctrl_skip" onClick={skip}>⏭</button>
          </div>
        </div>
      )}

      {mini && <div className="mini-wrap"><MiniGame topic={L.topic} skillLv={skillLv} char={ch.id as 'luna'} onDone={finishMini} onCancel={() => setMini(false)} /></div>}
      {cutin && (
        <div className={'donate-cut t' + cutin.tier} key={cutin.who + cutin.amt}>
          <div className="dc-band"><small>SUPER CHAT</small><b>₩{cutin.amt.toLocaleString()}</b><span>{cutin.who} 님 후원!</span></div>
          {!reduce && <Confetti />}
        </div>
      )}
      {paused && !card && <div className="paused" onClick={() => setPaused(false)}>❚❚ 탭해서 계속</div>}

      {card && (
        <div className="card-sheet" role="dialog" aria-label={card.title}>
          <div className={'event-card' + (card.big ? ' big' : '')} data-skin="panel">
            <div className="ec-head">
              <span className="ec-kind">{L.pendingCard === 'fixed' ? '⚡ 사건' : '✦ 돌발'}</span>
              <span className="ec-title">{card.title}</span>
            </div>
            {card.speaker && <div className="ec-speaker">{card.speaker}</div>}
            <p className="ec-text">{card.text}</p>
            <div className="ec-opts">
              {card.options.map((o, i) => {
                const lock = optionLocked(g, o);
                return (
                  <button key={i} className={'opt' + (lock ? ' locked' : '')} data-skin="tile" disabled={!!lock} onClick={() => { sfx.tap(); act((s) => resolveCard(s, i)); }}>
                    <span className="opt-label">{o.label}</span>
                    {lock ? <span className="opt-hint">🔒 {lock}</span> : <Chips d={o.effects} />}
                  </button>
                );
              })}
            </div>
            {autoLeft !== null && <div className="auto-left">AUTO {autoLeft}</div>}
          </div>
        </div>
      )}
      {tut && !card && !L.finished && <Guide target="react" text="채팅 옆 아이콘과 같은 리액션 버튼을 빨리 눌러요! 맞히면 콤보, 하트 채팅엔 애교가 나와요 💕" onSkip={onTut} />}
    </div>
  );
}

function GlassRow({ c, t }: { c: ChatLine; t: number }) {
  if (c.sys) return <div className={'gc-line sys' + (c.kind ? ' k-' + c.kind : '')}>{c.text}</div>;
  const pending = c.mood && !c.reacted && t - c.t < REACT_WINDOW;
  const left = pending ? Math.max(0, 1 - (t - c.t) / REACT_WINDOW) : 0;
  return (
    <div className={'gc-line' + (c.mood ? ' m-' + c.mood : '') + (pending ? ' pending' : '') + (c.reacted === 1 ? ' ok' : c.reacted === -1 ? ' ng' : '') + (c.kind === 'tip' ? ' tip' : '')}>
      {c.mood && (
        <span className="mood" style={{ ['--l' as string]: `${left * 360}deg` }}>
          <em>{c.reacted === 1 ? '✔' : c.reacted === -1 ? '✕' : MOOD_INFO[c.mood].icon}</em>
        </span>
      )}
      <span className="nick" style={{ color: c.color }}>{c.who}</span>
      <span className="msg">{c.text}</span>
    </div>
  );
}

function LiveEnd({ g, onFinish, reduce }: { g: GameState; onFinish: () => void; reduce: boolean }) {
  const L = g.live!;
  const grade = gradeOf(L.hypeSum / LIVE_LEN, L.hits, L.misses);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => { setShow(true); sfx.grade(grade); }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const chOk = grade === 'S' || grade === 'A';
  return (
    <div className="live-end">
      <div className="le-rays" />
      {show && !reduce && chOk && <Confetti />}
      <div className={'grade-big g-' + grade + (show ? ' on' : '')}>{grade}</div>
      <div className="end-stats">
        <span>⭐ {num(L.score)}</span>
        <span>🔥 MAX {L.maxCombo}</span>
        <span>🎯 {L.hits}/{L.hits + L.misses}</span>
        {L.perfects > 0 && <span>✨ ×{L.perfects}</span>}
      </div>
      {L.challenge && <div className={'challenge-res' + (chOk ? ' ok' : ' ng')}>{chOk ? '🔥 도전 성공! 보상 ×1.5' : '💧 도전 실패… 💜−8'}</div>}
      <button className="btn primary big pulse" data-skin="btn_primary" onClick={() => { sfx.tap(); onFinish(); }}>방종 👋</button>
    </div>
  );
}
