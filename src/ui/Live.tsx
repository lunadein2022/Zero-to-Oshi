import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../game/cards';
import { CHAR_BY_ID } from '../game/chars';
import { ROOM_ART, TOPIC_LABEL } from '../game/data';
import { advanceLive, cardView, ccvAt, LIVE_LEN, optionLocked, resolveCard, roomFor } from '../game/engine';
import { MOOD_INFO, MOODS, REACT_WINDOW, SKILL_CD, SKILL_NAME, gradeOf, reactChat, useSkill } from '../game/realtime';
import type { ChatLine, Expr, GameState, Meta, Mood } from '../game/types';
import { Avatar, Chips, Confetti, CountUp, asset, num } from './common';
import { sfx } from './sound';

type Act = (fn: (s: GameState) => void, opts?: { save?: boolean }) => void;

export const ITEM_DECO: Record<string, string> = { mic: '🎙️', facekey: '⌨️', light: '💡', overlay: '🖼️', pad: '🎮', interface: '🎛️', model2: '👗' };

export function Stage({ g, expr, talking, reduce, topic, motion, children }: {
  g: GameState; expr: Expr; talking?: boolean; reduce?: boolean; topic?: string; motion?: string; children?: React.ReactNode;
}) {
  const room = ROOM_ART[roomFor(g)];
  return (
    <div className={'stage mode-' + (topic ?? 'talk')}>
      <div className="stage-bg" style={{ backgroundImage: `url(${asset(room)})` }} />
      <div className="stage-light" />
      <div className="deco">
        {g.items.map((i) => <span key={i}>{ITEM_DECO[i] ?? '⭐'}</span>)}
      </div>
      <Avatar outfit={g.outfit} expr={expr} talking={talking} reduce={reduce} className="stage-avatar" model2={g.flags.includes('model2')} motion={motion} />
      <div className="stage-desk" style={{ backgroundImage: `url(${asset('prop_desk')})` }} />
      {children}
    </div>
  );
}

export function LiveScreen({ g, meta, act, onFinish, setMeta }: { g: GameState; meta: Meta; act: Act; onFinish: () => void; setMeta: (m: Meta) => void }) {
  const L = g.live!;
  const st = meta.settings;
  const reduce = st.reduceMotion;
  const ch = CHAR_BY_ID[g.outfit] ?? CHAR_BY_ID.luna;
  const [paused, setPaused] = useState(false);
  const speedRef = useRef(st.speed);
  speedRef.current = st.speed;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [aiming, setAiming] = useState(false);
  const aimT0 = useRef(0);
  const [aimPos, setAimPos] = useState(0);
  const aimRef = useRef(false);
  aimRef.current = aiming;

  // 자동 모드 반영
  useEffect(() => { act((s) => { if (s.live) s.live.auto = st.autoPlay; }, { save: false }); }, [st.autoPlay]); // eslint-disable-line react-hooks/exhaustive-deps

  // 진행 루프 (조준 중엔 슬로모션)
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

  // 필살기 조준 바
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
  // 자동: 작은 카드 3초 뒤 기본 선택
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

  // ===== 새 채팅/알림/FX 감지 → 소리·배너·모션 =====
  const [alerts, setAlerts] = useState<{ id: number; kind: string; text: string }[]>([]);
  const [motion, setMotion] = useState('');
  const [flash, setFlash] = useState('');
  const seenChats = useRef(L.shownChats);
  const seenFx = useRef(L.fx.length ? L.fx[L.fx.length - 1].id : 0);
  const alertId = useRef(1);
  const motionTimer = useRef(0);
  const doMotion = (m: string, ms = 600) => {
    setMotion('');
    requestAnimationFrame(() => setMotion(m));
    clearTimeout(motionTimer.current);
    motionTimer.current = window.setTimeout(() => setMotion(''), ms);
  };
  function pushAlert(kind: string, text: string) {
    const id = alertId.current++;
    setAlerts((a) => [...a.slice(-2), { id, kind, text }]);
    window.setTimeout(() => setAlerts((a) => a.filter((x) => x.id !== id)), 2600);
  }
  useEffect(() => {
    const from = seenChats.current;
    seenChats.current = L.shownChats;
    let pinged = false;
    for (let i = from; i < L.shownChats; i++) {
      const c = L.chats[i];
      if (!c) continue;
      if (c.kind === 'follow') { sfx.follow(); pushAlert('follow', `💜 ${c.who} 팔로우!`); }
      else if (c.kind === 'tip') { sfx.tip(); pushAlert('tip', `💰 ${c.who} ₩${(c.tip ?? 0).toLocaleString()}`); }
      else if (c.kind === 'raid') { sfx.raid(); pushAlert('raid', '🚀 RAID!!'); doMotion('m-jump', 900); }
      else if (!pinged && !c.sys) { sfx.chat(); pinged = true; }
    }
  }, [L.shownChats]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastFx = L.fx[L.fx.length - 1];
  useEffect(() => {
    if (!lastFx || lastFx.id <= seenFx.current) return;
    const news = L.fx.filter((f) => f.id > seenFx.current);
    seenFx.current = lastFx.id;
    for (const f of news) {
      if (f.kind === 'skill') {
        if (f.text.startsWith('PERFECT')) { sfx.perfect(); doMotion('m-spin', 900); setFlash('perfect'); }
        else if (f.good) { sfx.good(); doMotion('m-jump'); }
        else { sfx.miss(); doMotion('m-shake'); }
      } else if (f.good) {
        if (f.kind === 'troll') sfx.block(); else sfx.hit(L.combo);
        if (L.combo > 0 && L.combo % 5 === 0) { sfx.combo(L.combo); setFlash('combo'); }
        doMotion(f.kind === 'troll' ? 'm-shake' : 'm-bounce', 450);
      } else { sfx.miss(); doMotion('m-shake', 450); }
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

  // ===== 자막·표정 =====
  const sub = [...L.subtitles].filter((x) => x.t <= L.t).sort((a, b) => a.t - b.t).pop();
  const subOn = !!sub && L.t - sub.t < 3.5;
  const lastRes = L.resolved[L.resolved.length - 1];
  const recentFx = lastFx && L.t - lastFx.t < 1.2 ? lastFx : null;
  let expr: Expr = L.hype >= 70 ? 'happy' : 'neutral';
  if (card) expr = cardId === 'd1_mic' || cardId === 'aux_G' ? 'panic' : 'neutral';
  else if (subOn && sub?.expr) expr = sub.expr;
  else if (lastRes && subOn) expr = lastRes.expr ?? 'neutral';
  else if (recentFx) expr = recentFx.good ? (recentFx.kind === 'love' ? 'heart' : 'happy') : 'panic';
  const talking = subOn && !card && !L.finished && expr === 'neutral';
  // 목소리 블립
  useEffect(() => {
    if (!subOn || card || !st.sound) return;
    let n = 0;
    const id = window.setInterval(() => { if (n++ < 18) sfx.blip(ch.voice); }, 95);
    return () => clearInterval(id);
  }, [sub?.t, subOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ===== 채팅 스크롤 =====
  const chatRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [L.shownChats]);
  const chats = L.chats.slice(Math.max(0, L.shownChats - 40), L.shownChats);
  const pendingMoods = new Set(L.chats.slice(0, L.shownChats).filter((c) => c.mood && !c.reacted).map((c) => c.mood!));

  const mm = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const skip = () => act((s) => {
    if (!s.live) return;
    s.live.auto = true;
    for (let i = 0; i < 40 && s.live && !s.live.pendingCard && !s.live.finished; i++) advanceLive(s, 2);
  });
  const setSetting = (patch: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...meta.settings, ...patch } });
  const react = (m: Mood) => {
    sfx.tap();
    act((s) => { reactChat(s, m); }, { save: false });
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
  const fxShow = L.fx.filter((f) => L.t - f.t < 1.3 && L.t >= f.t);
  const avgHype = L.t > 1 ? L.hypeSum / L.t : L.hype;
  const liveGrade = gradeOf(avgHype, L.hits, L.misses);

  return (
    <div className={'screen live-screen' + (flash && !reduce ? ' flash-' + flash : '')}>
      <Stage g={g} expr={expr} talking={talking} reduce={reduce} topic={L.topic} motion={motion}>
        <div className="livebar">
          <span className="live-dot">● LIVE</span>
          <span className="lv-time">{mm(L.t)}</span>
          <span className="lv-topic">{TOPIC_LABEL[L.topic]}{L.challenge ? ' 🔥도전' : ''}</span>
          <span className="lv-stat">👁 <b><CountUp value={watching} dur={400} /></b></span>
          <span className="lv-stat">🚶 <b>{num(visits)}</b></span>
        </div>
        <div className="progress"><i style={{ width: `${(L.t / LIVE_LEN) * 100}%` }} />
          {L.fixedCardId && <em style={{ left: '40%' }}>◆</em>}
          {L.auxCardId && <em style={{ left: '80%' }}>◇</em>}
        </div>
        <div className="hype" aria-label="텐션">
          <div className="hype-bar"><i style={{ height: `${L.hype}%` }} className={L.hype >= 70 ? 'hot' : ''} /></div>
          <span>🔥</span>
        </div>
        <div className="scorebox">
          <b><CountUp value={L.score} dur={300} /></b>
          <span className={'grade-mini g-' + liveGrade}>{liveGrade}</span>
          {L.combo >= 2 && <div className={'combo' + (L.combo >= 10 ? ' mega' : '')} key={L.combo}>{L.combo}<small>COMBO</small></div>}
        </div>
        <div className="alerts">
          {alerts.map((a) => <div key={a.id} className={'alert a-' + a.kind}>{a.text}</div>)}
        </div>
        <div className="fxs">
          {fxShow.map((f) => <div key={f.id} className={'fx' + (f.good ? ' good' : ' bad') + (f.kind === 'skill' ? ' big' : '')}>{f.text}</div>)}
        </div>
        {subOn && sub && <div className={'subtitle' + (st.bigSubtitle ? ' big' : '')}>{sub.text}</div>}
        {L.raid && L.t >= 30 && L.t < 34 && !reduce && <div className="raid-fx">RAID!</div>}
        {aiming && (
          <div className="aim" onClick={fireSkill}>
            <b>{SKILL_NAME[L.topic]}</b>
            <div className="aim-bar"><span className="zone" /><span className="needle" style={{ left: `${aimPos * 100}%` }} /></div>
            <small>가운데에서 탭!</small>
          </div>
        )}
      </Stage>

      <div className="chat" ref={chatRef}>
        {chats.length === 0 && <div className="chat-empty">… 조용하다</div>}
        {chats.map((c, i) => <ChatRow key={L.shownChats - chats.length + i} c={c} t={L.t} />)}
      </div>

      {L.finished ? (
        <LiveEnd g={g} onFinish={onFinish} reduce={reduce} />
      ) : (
        <div className="live-bottom">
          <div className="react-row">
            {MOODS.map((m) => (
              <button key={m} className={'react r-' + m + (pendingMoods.has(m) ? ' want' : '')} onClick={() => react(m)} disabled={!!card}>
                <span>{MOOD_INFO[m].icon}</span>
                <small>{MOOD_INFO[m].label}</small>
              </button>
            ))}
            <button className={'react skill' + (skillReady ? ' ready' : '') + (aiming ? ' aiming' : '')} onClick={fireSkill} disabled={!!card}
              style={{ ['--p' as string]: `${skillPct}%` }}>
              <span>{L.topic === 'song' ? '🎤' : L.topic === 'game' ? '🎮' : '🗯️'}</span>
              <small>{aiming ? '지금!' : skillReady ? '필살기' : '충전'}</small>
            </button>
          </div>
          <div className="live-ctrl">
            {([1, 2] as const).map((v) => (
              <button key={v} className={'chipbtn' + (st.speed === v ? ' on' : '')} onClick={() => setSetting({ speed: v })}>{v}x</button>
            ))}
            <button className={'chipbtn' + (st.autoPlay ? ' on' : '')} onClick={() => setSetting({ autoPlay: !st.autoPlay })}>AUTO</button>
            <button className="chipbtn" onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>
            <button className="chipbtn" onClick={skip}>⏭</button>
          </div>
        </div>
      )}

      {paused && !card && <div className="paused" onClick={() => setPaused(false)}>❚❚ 탭해서 계속</div>}

      {card && (
        <div className="card-sheet" role="dialog" aria-label={card.title}>
          <div className={'event-card' + (card.big ? ' big' : '')}>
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
                  <button key={i} className={'opt' + (lock ? ' locked' : '')} disabled={!!lock} onClick={() => { sfx.tap(); act((s) => resolveCard(s, i)); }}>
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
    </div>
  );
}

function ChatRow({ c, t }: { c: ChatLine; t: number }) {
  if (c.sys) {
    return <div className={'chat-line sys' + (c.kind ? ' k-' + c.kind : '')}>{c.text}</div>;
  }
  const pending = c.mood && !c.reacted;
  const left = pending ? Math.max(0, 1 - (t - c.t) / REACT_WINDOW) : 0;
  return (
    <div className={'chat-line' + (c.mood ? ' m-' + c.mood : '') + (pending ? ' pending' : '') + (c.reacted === 1 ? ' ok' : c.reacted === -1 ? ' ng' : '') + (c.kind === 'tip' ? ' tip' : '')}>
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
      {show && !reduce && chOk && <Confetti />}
      <div className={'grade-big g-' + grade + (show ? ' on' : '')}>{grade}</div>
      <div className="end-stats">
        <span>⭐ {num(L.score)}</span>
        <span>🔥 MAX {L.maxCombo}</span>
        <span>🎯 {L.hits}/{L.hits + L.misses}</span>
        {L.perfects > 0 && <span>✨ ×{L.perfects}</span>}
      </div>
      {L.challenge && <div className={'challenge-res' + (chOk ? ' ok' : ' ng')}>{chOk ? '🔥 도전 성공! 보상 ×1.5' : '💧 도전 실패… 💜−8'}</div>}
      <button className="btn primary big" onClick={() => { sfx.tap(); onFinish(); }}>방종 👋</button>
    </div>
  );
}
