import { peerVoice } from '../game/peerChat';
import { songsOpen } from '../game/level';
import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../game/cards';
import { CHAR_BY_ID } from '../data/characters';
import { CHALLENGE } from '../data/rules';
import { COS_BY_ID } from '../data/cosmetics';
import { advanceLive, cardView, ccvAt, LIVE_LEN, optionLocked, resolveCard } from '../game/engine';
import { MOOD_INFO, MOODS, REACT_WINDOW, SKILL_CD, SKILL_NAME, applyMiniResult, miniComboBonus, miniMax, gradeOf, miniPlays, reactChat, useSkill } from '../game/realtime';
import { BALANCE } from '../data/balance';
import type { BonusKind, ChatLine, Expr, GameState, Meta, Mood, Pose, Topic } from '../game/types';
import { BONUS_LABEL } from '../data/fans';
import { bonusMul, squadBonus } from '../game/progress';
import { cosBonus, hasWornArt } from '../game/closet';
import { Avatar, Chips, Confetti, CountUp, Sparkles, asset, num, short } from './common';
import { Guide, type Act } from './Sheets';
import { MiniGame, type MiniResult } from './Mini';
import { cue, voice } from './cue';
import './live-landscape.css';
import { OnAirTransition } from './Transition';
import { bcast, broadcastVars } from './broadcast';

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
  // 미니게임: 지금 하는 종목(없으면 안 하는 중). 콤보로 뜬 버튼을 누르면 리듬 · 굿즈 맞추기 · 글자 퍼즐 중 고른 것
  const [miniTopic, setMiniTopic] = useState<Topic | null>(null);
  const mini = miniTopic !== null;
  const [miniOffer, setMiniOffer] = useState<{ id: number; until: number } | null>(null);
  const offeredAt = useRef(0); // 버튼을 띄운 콤보 (같은 콤보에서 두 번 띄우지 않게)
  const [cutin, setCutin] = useState<{ who: string; amt: number; tier: number } | null>(null);
  const speedRef = useRef(st.speed);
  speedRef.current = st.speed;
  // 방송 켜기 전환: 막 시작한 방송(0초)에서만. 새로고침으로 돌아온 방송에는 다시 틀지 않는다
  const [intro, setIntro] = useState(() => L.t === 0 && !L.finished && !reduce);
  const pausedRef = useRef(paused);
  pausedRef.current = paused || mini || intro;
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
    if (card) { cue('card'); setAiming(false); }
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
  useEffect(() => { voice(ch.id, 'live', 0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
      if (c.kind === 'follow') { cue('follow'); pushAlert('follow', `💜 ${c.who} 님이 팔로우!`); doRx('wink', null, 'm-bounce', 900); }
      else if (c.kind === 'tip') {
        const amt = c.tip ?? 0;
        const tier = amt >= 50000 ? 3 : amt >= 20000 ? 2 : amt >= 10000 ? 1 : 0;
        cue('tip'); // ₩1만 미만은 채팅 줄 강조, 그 이상은 컷인 (따로 알림은 띄우지 않는다)
        doRx(tier >= 2 ? 'happy' : 'shy', tier >= 2 ? 'cheer' : null, tier >= 2 ? 'm-spin' : 'm-jump', 1300 + tier * 500);
        heartBurst(8 + tier * 8, '💰'); voice(ch.id, 'thanks', 2500);
        if (tier >= 1) { setCutin({ who: c.who, amt, tier }); setFlash('perfect'); window.setTimeout(() => setCutin(null), 1800 + tier * 600); }
        if (tier >= 2) pushFly(`${c.who}님 ₩${amt.toLocaleString()} 후원!!!`, '#FFD166', true);
      }
      else if (c.kind === 'raid') { cue('raid'); pushAlert('raid', '🚀 RAID 도착!!'); doRx(null, 'cheer', 'm-jump', 1600); heartBurst(12, '⭐'); }
      else if (!c.sys && !c.mood) { pushFly(c.text, c.color ?? '#fff'); if (!pinged) { cue('chat'); pinged = true; } }
      else if (!c.sys && !pinged) { cue('chat'); pinged = true; }
    }
  }, [L.shownChats]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastFx = L.fx[L.fx.length - 1];
  useEffect(() => {
    if (!lastFx || lastFx.id <= seenFx.current) return;
    const news = L.fx.filter((f) => f.id > seenFx.current);
    seenFx.current = lastFx.id;
    for (const f of news) {
      if (f.kind === 'skill') {
        if (f.text.startsWith('PERFECT')) { cue('perfect'); voice(ch.id, 'skill', 3000); doRx('happy', 'cheer', 'm-spin', 1700); setFlash('perfect'); heartBurst(14, '🌟'); pushFly('PERFECT!!!', '#FFD166', true); }
        else if (f.good) { cue('good'); doRx('laugh', null, 'm-jump', 1000); heartBurst(5); }
        else { cue('miss'); doRx('panic', null, 'm-shake', 900); }
      } else if (f.good) {
        if (f.kind === 'troll') { cue('block'); doRx('pout', null, 'm-shake', 900); }
        else {
          cue('hit', L.combo);
          if (f.kind === 'love') { doRx('heart', 'aegyo', 'm-pop', 1300); heartBurst(6); }
          else if (f.kind === 'lol') doRx('laugh', null, 'm-bounce', 900);
          else if (f.kind === 'wow') doRx('wink', null, 'm-jump', 900);
          else doRx('happy', null, 'm-bounce', 700);
        }
        if (L.combo > 0 && L.combo % 5 === 0) { cue('combo', L.combo); setFlash('combo'); doRx('happy', 'cheer', 'm-jump', 1300); pushFly(`${L.combo} COMBO!!`, '#FF6FA8', true); }
        if (tut) onTut();
      } else { cue('miss'); doRx('panic', null, 'm-shake', 700); }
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
    const id = window.setInterval(() => { if (n++ < 18) cue('blip', ch.voice); }, 95);
    return () => clearInterval(id);
  }, [sub?.t, subOn]); // eslint-disable-line react-hooks/exhaustive-deps

  const pendingMoods = new Set(L.chats.slice(0, L.shownChats).filter((c) => c.mood && !c.reacted && L.t - c.t < REACT_WINDOW).map((c) => c.mood!));

  const mm = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const skip = () => act((s) => {
    if (!s.live) return;
    s.live.auto = true;
    for (let i = 0; i < 40 && s.live && !s.live.pendingCard && !s.live.finished; i++) advanceLive(s, 2);
  });
  const setSetting = (patch: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...meta.settings, ...patch } });
  const react = (m: Mood) => { act((s) => { reactChat(s, m); }, { save: false }); if (tut) onTut(); };
  // 라이브 안내는 첫 리액션 또는 14초 후 자동으로 닫힘
  useEffect(() => { if (!tut) return; const t = window.setTimeout(onTut, 14000); return () => clearTimeout(t); }, [tut]); // eslint-disable-line react-hooks/exhaustive-deps
  // 콤보가 BALANCE.minigame.comboTrigger 의 배수에 닿으면 가운데에 미니게임 버튼 (방송 한 번에 maxPerStream 번까지)
  const MG = BALANCE.minigame;
  const playsLeft = miniMax(g) - miniPlays(L);
  useEffect(() => {
    if (miniOffer || mini || playsLeft <= 0 || card || L.finished || paused) return;
    if (L.t < MG.from || L.t > MG.until) return;
    if (L.combo < MG.comboTrigger || L.combo % MG.comboTrigger !== 0 || offeredAt.current === L.combo) return;
    offeredAt.current = L.combo;
    cue('ssr');
    setMiniOffer({ id: L.combo, until: performance.now() + MG.offerSeconds * 1000 });
  }, [L.combo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!miniOffer) return;
    const id = window.setTimeout(() => setMiniOffer(null), Math.max(0, miniOffer.until - performance.now()));
    return () => clearTimeout(id);
  }, [miniOffer]);
  useEffect(() => { if (card || L.finished) setMiniOffer(null); }, [card, L.finished]);
  const startMini = (topic: Topic) => { setMiniOffer(null); setMiniTopic(topic); };
  const skillLv = g.skills[miniTopic ?? L.topic]?.lv ?? 1;
  const finishMini = (r: MiniResult) => {
    setMiniTopic(null);
    const k = r.grade === 'S' ? 3 : r.grade === 'A' ? 2 : r.grade === 'B' ? 1 : 0;
    act((s) => applyMiniResult(s, k, r.maxCombo));
    if (k >= 2) { cue('perfect'); doRx('happy', 'cheer', 'm-spin', 1500); heartBurst(14, '🌟'); } else { cue('good'); doRx(k ? 'happy' : 'panic', null, 'm-jump', 1000); }
    const b = miniComboBonus(r.maxCombo);
    pushAlert('follow', `🎮 도전 ${r.grade}! 텐션 +${10 + k * 10 + b.hype}${b.score ? ` · ${r.maxCombo}콤보 점수 +${b.score}` : ''}`);
  };
  const skillReady = L.t >= L.skillAt;
  const skillPct = skillReady ? 100 : Math.max(0, 100 - ((L.skillAt - L.t) / SKILL_CD) * 100);
  const fireSkill = () => {
    if (!skillReady || card || L.finished) return;
    if (!aiming) { setAiming(true); return; }
    const acc = 1 - Math.abs(aimPos - 0.5) * 2;
    setAiming(false);
    act((s) => { useSkill(s, acc); });
  };
  const fxShow = L.fx.filter((f) => L.t - f.t < 1.3 && L.t >= f.t).slice(-2);
  const avgHype = L.t > 1 ? L.hypeSum / L.t : L.hype;
  const liveGrade = gradeOf(avgHype, L.hits, L.misses);
  const eqBg = COS_BY_ID[g.equip?.bg ?? '']?.art;

  // ===== 가로 방송 구도 (design/landscape preview) =====
  // A = 소통 방송(캐릭터가 화면을 채움), B = 게임 송출(게임 화면 + 오른쪽 아래 작은 아바타). 보기만 바뀌고 방송 규칙은 같다
  const [mode, setMode] = useState<'a' | 'b'>(L.topic === 'game' ? 'b' : 'a');
  // 시작 2.4초: 응원단 · 착용 꾸미기 보너스를 따로 보여 준다 (서로 합치지 않음)
  const [buffs, setBuffs] = useState(() => liveBuffs(g));
  useEffect(() => { if (intro) return; const id = window.setTimeout(() => setBuffs([]), 2400); return () => clearTimeout(id); }, [intro]);
  const idol = ch.id === 'luna' && L.topic === 'song' && !hasWornArt(g, 'luna'); // 루나 대표 공연 착장 (한 포즈 원화)
  const firstStream = g.logs.every((l) => l.topic === null); // 첫 방송은 작은 방
  const bgArt = eqBg ? asset(eqBg) : mode === 'b' ? asset('life_day') : firstStream ? asset('bg_room0') : land('stage.webp');
  const tier = cutin?.tier ?? 0;
  // 점수 증가량: 직전 점수와의 차이 (점수 계산은 엔진 그대로)
  const lastScore = useRef(L.score);
  const [gain, setGain] = useState(0);
  useEffect(() => { const d = L.score - lastScore.current; lastScore.current = L.score; if (d > 0) setGain(d); }, [L.score]);
  const badge = (c: ChatLine) => chatBadge(g, c);
  const lines = L.chats.slice(0, L.shownChats);
  const avatar = (cls: string) => idol
    ? <div className={cls + ' ls-idol'}><div className={'avatar-motion ' + (reduce ? '' : rxOn ? rx.motion : '')}><img className="on" src={land('luna-idol.webp')} alt={`방송 중인 ${ch.name}`} /></div></div>
    : <Avatar outfit={g.outfit} expr={expr} pose={pose} talking={talking} reduce={reduce} className={cls} model2={g.flags.includes('model2')} motion={rxOn ? rx.motion : pose === 'sing' ? 'm-sing' : ''} />;

  // 세로 앱 틀(.app) 밖, 화면 전체에 그린다
  return createPortal(
    <div className={'screen live-screen ls ls-' + mode + ' topic-' + L.topic + (flash && !reduce ? ' flash-' + flash : '') + (L.hype >= 70 ? ' hot' : '') + (tier === 3 ? ' gold' : tier === 2 ? ' special' : '') + (mini ? ' mini-on' : '')} style={broadcastVars}>
      {/* 1. 배경 · 2. 캐릭터(또는 게임 화면) */}
      <div className="ls-bg" style={{ backgroundImage: `url(${bgArt})` }} />
      {mode === 'a' && avatar('ls-avatar')}
      {mode === 'b' && (
        <div className="ls-gamefeed">
          <article>
            <b>{ch.name} · 생방송 실황</b>
            <p>{sub ? sub.text : '방송을 시작했어요'}</p>
          </article>
        </div>
      )}
      {mode === 'b' && avatar('ls-avatar mini')}
      {/* 3. 빛 */}
      {!reduce && L.hype >= 70 && <Sparkles n={12} />}
      {tier === 3 && <div className="ls-spark jackpot" aria-hidden>{Array.from({ length: reduce ? 0 : 32 }, (_, i) => <i key={i} style={{ ['--x' as string]: `${(i * 37) % 92}%`, ['--y' as string]: `${(i * 23) % 95}%`, ['--s' as string]: `${8 + (i % 6) * 3}px`, ['--d' as string]: `-${(i % 10) / 10}s` }} />)}</div>}
      <div className="nico" aria-hidden>
        {flies.filter((f) => f.big).map((f) => (
          <span key={f.id} className="fly big" style={{ top: `${f.lane * 9 + 14}%`, animationDuration: `${f.dur}s`, color: f.color }}>{f.text}</span>
        ))}
      </div>
      <div className="heart-fountain" aria-hidden>{hearts.map((h) => <span key={h.id} style={{ right: `${h.x + 30}%` }}>{h.e}</span>)}</div>

      {/* 4. 창: 상단 · 점수 · 채팅 */}
      <div className="ls-top">
        <span className="ls-tag" data-skin="live_badge">● LIVE</span>
        <b>{ch.name}</b>
        <b className="num">{mm(L.t)}</b>
        <b><span aria-label="시청 중">👁</span> <CountUp value={watching} dur={400} /></b>
        {L.challenge && <b>🔥 도전</b>}
      </div>
      <div className="ls-prog" aria-hidden><i style={{ width: `${(L.t / LIVE_LEN) * 100}%` }} />
        {L.fixedCardId && <em style={{ left: '40%' }} />}
        {L.auxCardId && <em style={{ left: '80%' }} />}
      </div>
      <div className="ls-score">
        <small>방송 점수</small>
        <b><CountUp value={L.score} dur={300} /></b>
        <span className="grade">{liveGrade}</span>
        {L.combo >= 2 && <em key={L.combo}>{L.combo} COMBO{gain ? `　+${gain}` : ''}</em>}
        <small className="ls-visits">🚶 {short(visits)} · 💜 {short(g.followers)}</small>
      </div>
      <ChatLog lines={lines} t={L.t} badge={badge} />

      {/* 알림 · 판정 · 자막 · 후원 컷인 (채팅 창은 가리지 않는다) */}
      <div className="ls-pop-area">
        {buffs.length > 0 && !intro && (
          <div className="ls-buffs" aria-label="방송 시작 효과">
            {buffs.map((x) => <div key={x.who + x.label}><img src={bcast(`buff-${x.who}`)} alt="" /><small>{x.who === 'squad' ? '응원단' : '착용 꾸미기'}</small><b>{x.label} +{x.pct}%</b></div>)}
          </div>
        )}
        {cutin && (
          <div className={'ls-pop tip t' + cutin.tier} data-effect={TIP_FRAME[cutin.tier]} key={cutin.who + cutin.amt}>
            <small>{cutin.tier >= 2 ? 'SPECIAL' : 'SUPER CHAT'}</small>
            <strong>₩{cutin.amt.toLocaleString()}</strong>
            <span>{cutin.who} 님{cutin.tier >= 2 ? '의 스페셜 응원 ✦' : '이 후원했어요'}</span>
            {!reduce && cutin.tier >= 2 && <Confetti />}
          </div>
        )}
        {alerts.map((a) => <div key={a.id} className={'ls-alert a-' + a.kind} data-skin={'alert_' + a.kind}>{a.text}</div>)}
        {fxShow.map((f) => <div key={f.id} className={'ls-fx' + (f.good ? ' good' : ' bad') + (f.kind === 'skill' ? ' big' : '')} data-skin={f.kind === 'skill' && f.text.startsWith('PERFECT') ? 'fx_perfect' : undefined}>{f.text}</div>)}
        {mode === 'a' && subOn && sub && !card && <div className={'ls-say' + (st.bigSubtitle ? ' big' : '')} key={sub.t}><b>{ch.name}</b>{sub.text}</div>}
      </div>
      {L.raid && L.t >= 30 && L.t < 34 && !reduce && <div className="raid-fx" data-skin="fx_raid">RAID!</div>}

      {aiming && (
        <div className="aim" onClick={fireSkill}>
          <b>{SKILL_NAME[L.topic]}</b>
          <div className="aim-bar"><span className="zone" /><span className="needle" style={{ left: `${aimPos * 100}%` }} /></div>
          <small>가운데에서 탭!</small>
        </div>
      )}

      {/* 5. 조작: 반응 버튼 · 트레이 · 송출 전환 */}
      {L.finished ? (
        <LiveEnd g={g} onFinish={onFinish} reduce={reduce} />
      ) : (
        <>
          <div className="ls-react" data-tut="react">
            {MOODS.map((m) => (
              <button key={m} className={'ls-rx r-' + m + (pendingMoods.has(m) ? ' want' : '')} data-skin={'react_' + m} onClick={() => react(m)} disabled={!!card} aria-label={MOOD_INFO[m].label}>
                <img src={land(`buttons/react-${REACT_FILE[m]}.svg`)} alt="" draggable={false} />
              </button>
            ))}
            <button className={'ls-rx skill' + (skillReady ? ' ready' : '') + (aiming ? ' aiming' : '')} data-skin="react_skill" onClick={fireSkill} disabled={!!card}
              aria-label={aiming ? '지금!' : skillReady ? '필살기' : '필살기 충전 중'} style={{ ['--p' as string]: `${skillPct}%` }}>
              <img src={land('icons/bolt.svg')} alt="" /><span>{aiming ? '지금!' : skillReady ? '필살기' : `충전 ${Math.floor(skillPct)}%`}</span>
            </button>
          </div>
          <div className="ls-tray">
            <span>텐션</span><i className={'ls-meter' + (L.hype >= 70 ? ' hot' : '')} style={{ ['--h' as string]: `${L.hype}%` }} aria-label={`텐션 ${Math.round(L.hype)}`} />
            <button onClick={() => setSetting({ speed: st.speed === 2 ? 1 : 2 })} aria-label="배속">{st.speed}×</button>
            <button className={st.autoPlay ? 'on' : ''} data-skin="ctrl_auto" onClick={() => setSetting({ autoPlay: !st.autoPlay })}>{st.autoPlay ? 'AUTO' : '수동'}</button>
            <button data-skin="ctrl_skip" onClick={skip} aria-label="빨리 감기">⏭</button>
          </div>
          <div className="ls-foot">
            <button onClick={() => setMode(mode === 'a' ? 'b' : 'a')}>{mode === 'a' ? '화면 구도 B' : '화면 구도 A'}</button>
            <button data-skin={paused ? 'ctrl_play' : 'ctrl_pause'} onClick={() => setPaused(!paused)}>{paused ? '▶　재개' : 'Ⅱ　일시정지'}</button>
          </div>
        </>
      )}

      {miniOffer && !mini && (
        <div className="mini-offer" key={miniOffer.id} role="dialog" aria-label={`미니게임 도전! 고르세요 · 남은 기회 ${playsLeft}번`} style={{ ['--t' as string]: `${MG.offerSeconds}s` }}>
          <span className="mo-rays" aria-hidden />
          <div className="mo-body">
            <small>{L.combo} COMBO 보너스! · 남은 기회 {playsLeft}번</small>
            <b>미니게임 도전!</b>
            <div className="mo-choices">
              {MINI_CHOICES.map(([tp, icon, name]) => (
                <button key={tp} className={'mo-pick mo-' + tp} data-sfx="perfect" onClick={() => startMini(tp)}>
                  <span aria-hidden>{icon}</span><b>{name}</b>
                </button>
              ))}
            </div>
          </div>
          <span className="mo-ring" aria-hidden><i /></span>
          {!reduce && Array.from({ length: 10 }, (_, i) => <i key={i} className="mo-spark" style={{ ['--i' as string]: i }} aria-hidden>✦</i>)}
        </div>
      )}
      {mini && <div className="mini-wrap"><MiniGame topic={miniTopic!} skillLv={skillLv} char={ch.id as 'luna'} songs={songsOpen(g)} onDone={finishMini} onCancel={() => setMiniTopic(null)} /></div>}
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
                  <button key={i} className={'opt' + (lock ? ' locked' : '')} data-skin="tile" disabled={!!lock} onClick={() => { act((s) => resolveCard(s, i)); }}>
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
      {intro && <OnAirTransition outfit={g.outfit} fromBg={asset('life_day')} toBg={bgArt} idol={idol && mode === 'a'} reduce={reduce} model2={g.flags.includes('model2')} onDone={() => setIntro(false)} />}
      {tut && !intro && !card && !L.finished && <Guide target="react" text="채팅 옆 아이콘과 같은 리액션 버튼을 빨리 눌러요! 맞히면 콤보, 하트 채팅엔 애교가 나와요 💕" onSkip={onTut} />}
    </div>,
    document.body,
  );
}

// 미니게임 고르기: 방송 주제와 상관없이 셋 중 하나
const MINI_CHOICES: [Topic, string, string][] = [['song', '♫', '리듬'], ['game', '✦', '굿즈 퍼즐'], ['talk', '♡', '글자 퍼즐']];
const land = (n: string) => `${import.meta.env.BASE_URL}landscape/${n}`;
// design/landscape/assets/buttons 의 반응 버튼 (연결 순서 laugh, thank, wow, answer, block)
const REACT_FILE: Record<Mood, string> = { lol: 'laugh', love: 'thank', wow: 'wow', ask: 'answer', troll: 'block' };

/** 방송 시작 효과: 응원단과 착용 꾸미기를 종류별로 따로 (실제 편성 · 착용 값) */
function liveBuffs(g: GameState): { who: 'squad' | 'equipped'; label: string; pct: number }[] {
  const out: { who: 'squad' | 'equipped'; label: string; pct: number }[] = [];
  for (const k of Object.keys(BONUS_LABEL) as BonusKind[]) {
    const sq = Math.round(squadBonus(g, k) * bonusMul(k) * 100);
    const cs = Math.round(cosBonus(g, k) * bonusMul(k) * 100);
    if (sq > 0) out.push({ who: 'squad', label: BONUS_LABEL[k], pct: sq });
    if (cs > 0) out.push({ who: 'equipped', label: BONUS_LABEL[k], pct: cs });
  }
  return out;
}
// 후원 단계별 컷인 틀 (₩1만 / ₩2만 / ₩5만 이상)
const TIP_FRAME = ['', 'tip-cut-in', 'tip-special-frame', 'tip-jackpot-frame'];
/** 채팅 배지: 응원단에 편성한 팬카드의 시청자 = 팬클럽, 3번 이상 온 시청자 = 애청자 (모더레이터 채팅은 아직 없음) */
type Badge = 'fanclub' | 'regular' | null;
function chatBadge(g: GameState, c: ChatLine): Badge {
  if (c.sys || !c.fanId) return null;
  if ((g.squad ?? []).includes(c.fanId)) return 'fanclub';
  if ((g.fans[c.fanId]?.visits.length ?? 0) >= 3) return 'regular';
  return null;
}
const BADGE_NAME = { fanclub: '팬클럽', regular: '애청자' } as const;

/** 채팅 기록: 지난 줄은 그대로 두고, 맨 아래를 보고 있을 때만 새 줄을 따라간다 */
function ChatLog({ lines, t, badge }: { lines: ChatLine[]; t: number; badge: (c: ChatLine) => Badge }) {
  const box = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useLayoutEffect(() => { const b = box.current; if (b && follow.current) b.scrollTop = b.scrollHeight; }, [lines.length]);
  return (
    <div className="ls-log" role="log" aria-label="시청자 채팅" ref={box}
      onScroll={(e) => { const b = e.currentTarget; follow.current = b.scrollTop + b.clientHeight >= b.scrollHeight - 8; }}>
      {lines.length === 0 && <div className="ls-line sys">… 조용하다. 첫 채팅을 기다리는 중</div>}
      {lines.map((c, i) => <ChatRow key={i} c={c} t={t} badge={badge(c)} />)}
    </div>
  );
}

function ChatRow({ c, t, badge }: { c: ChatLine; t: number; badge: Badge }) {
  if (c.sys) return <div className={'ls-line sys' + (c.kind ? ' k-' + c.kind : '')}>{c.text}</div>;
  const pending = c.mood && !c.reacted && t - c.t < REACT_WINDOW;
  const left = pending ? Math.max(0, 1 - (t - c.t) / REACT_WINDOW) : 0;
  return (
    <div className={'ls-line' + (c.mood ? ' m-' + c.mood : '') + (pending ? ' pending' : '') + (c.reacted === 1 ? ' ok' : c.reacted === -1 ? ' ng' : '') + (c.kind === 'tip' ? ' tip' + ((c.tip ?? 0) < 10000 ? ' small' : '') : '')}>
      {c.mood && (
        <span className="mood" style={{ ['--l' as string]: `${left * 360}deg` }}>
          <em>{c.reacted === 1 ? '✔' : c.reacted === -1 ? '✕' : MOOD_INFO[c.mood].icon}</em>
        </span>
      )}
      {badge && <img className="ls-badge" src={bcast(`chat-${badge}`)} alt={BADGE_NAME[badge]} />}
      {!c.sys && peerVoice(c.fanId) && <small className="peer-label">동료 스트리머 </small>}
      <b className={badge ? 'has-badge' : ''} style={{ color: c.color }}>{c.who}</b>
      <span>{c.text}</span>
    </div>
  );
}

function LiveEnd({ g, onFinish, reduce }: { g: GameState; onFinish: () => void; reduce: boolean }) {
  const L = g.live!;
  const grade = gradeOf(L.hypeSum / LIVE_LEN, L.hits, L.misses);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => { setShow(true); cue('grade', grade); }, 350);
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
      {L.challenge && <div className={'challenge-res' + (chOk ? ' ok' : ' ng')}>{chOk ? `🔥 도전 성공! 팔로워 ×${CHALLENGE.winFollowMul}` : `💧 도전 실패… 💜−${CHALLENGE.loseMental}`}</div>}
      <button className="btn primary big pulse" data-skin="btn_primary" onClick={() => { onFinish(); }}>방종 👋</button>
    </div>
  );
}
