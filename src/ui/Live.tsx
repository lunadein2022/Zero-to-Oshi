import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../game/cards';
import { TOPIC_LABEL } from '../game/data';
import { advanceLive, cardView, ccvAt, LIVE_LEN, optionLocked, resolveCard, roomFor } from '../game/engine';
import { ROOM_ART } from '../game/data';
import type { Expr, GameState, Meta } from '../game/types';
import { Avatar, Chips, asset, num } from './common';

type Act = (fn: (s: GameState) => void, opts?: { save?: boolean }) => void;

export function Stage({ g, expr, talking, reduce, topic, children }: { g: GameState; expr: Expr; talking?: boolean; reduce?: boolean; topic?: string; children?: React.ReactNode }) {
  const room = ROOM_ART[roomFor(g)];
  return (
    <div className={'stage mode-' + (topic ?? 'talk')}>
      <div className="stage-bg" style={{ backgroundImage: `url(${asset(room)})` }} />
      <div className="stage-light" />
      <Avatar outfit={g.outfit} expr={expr} talking={talking} reduce={reduce} className="stage-avatar" />
      <div className="stage-desk" style={{ backgroundImage: `url(${asset('prop_desk')})` }} />
      {children}
    </div>
  );
}

export function LiveScreen({ g, meta, act, onFinish, setMeta }: { g: GameState; meta: Meta; act: Act; onFinish: () => void; setMeta: (m: Meta) => void }) {
  const L = g.live!;
  const st = meta.settings;
  const [paused, setPaused] = useState(false);
  const [autoLeft, setAutoLeft] = useState<number | null>(null);
  const speedRef = useRef(st.speed);
  speedRef.current = st.speed;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // 진행 루프
  useEffect(() => {
    let last = performance.now();
    let acc = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (pausedRef.current) return;
      acc += 1;
      act((s) => advanceLive(s, dt * speedRef.current), { save: acc % 20 === 0 });
    }, 100);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cardId = L.pendingCard === 'fixed' ? L.fixedCardId : L.pendingCard === 'aux' ? L.auxCardId : null;
  const card = cardId ? cardView(g, CARDS[cardId]) : null;

  // 자동 방송: 작은 카드는 5초 후 기본 선택
  useEffect(() => {
    if (!card || !st.autoPlay || card.big) { setAutoLeft(null); return; }
    setAutoLeft(5);
    const id = window.setInterval(() => {
      setAutoLeft((v) => {
        if (v === null) return null;
        if (v <= 1) {
          clearInterval(id);
          act((s) => resolveCard(s, card.defaultIndex));
          return null;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [cardId, st.autoPlay]); // eslint-disable-line react-hooks/exhaustive-deps

  // 통계
  const watching = ccvAt(L, L.t);
  const { peak, visits } = useMemo(() => {
    let pk = 0;
    for (let t = 0; t <= L.t; t += 1) pk = Math.max(pk, ccvAt(L, t));
    pk = Math.max(pk, watching);
    const named = L.viewers.filter((v) => v.enter <= L.t).length;
    const maxCrowd = Math.max(0, ...L.crowdCurve.slice(0, Math.floor(L.t / 15) + 1));
    return { peak: pk, visits: named + Math.round(maxCrowd * (1 + 0.45 * (L.t / LIVE_LEN))) };
  }, [Math.floor(L.t), L.viewers.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // 자막 · 표정
  const sub = [...L.subtitles].filter((x) => x.t <= L.t).sort((a, b) => a.t - b.t).pop();
  const subOn = sub && L.t - sub.t < 5;
  const lastRes = L.resolved[L.resolved.length - 1];
  let expr: Expr = 'neutral';
  if (card) expr = cardId === 'd1_mic' || cardId === 'aux_G' ? 'panic' : 'neutral';
  else if (subOn && sub?.expr) expr = sub.expr;
  else if (lastRes && subOn) expr = lastRes.expr ?? 'neutral';
  const talking = !!subOn && !card && !L.finished;

  // 채팅 스크롤 (사용자가 위로 올렸으면 유지)
  const chatRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const onScroll = () => {
    const el = chatRef.current!;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };
  useLayoutEffect(() => {
    const el = chatRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [L.shownChats]);
  const chats = L.chats.slice(Math.max(0, L.shownChats - 80), L.shownChats);

  const seg = Math.min(4, Math.floor(L.t / 15));
  const mm = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const skip = () => act((s) => { for (let i = 0; i < 10 && s.live && !s.live.pendingCard && !s.live.finished; i++) advanceLive(s, 8); });
  const setSetting = (patch: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...meta.settings, ...patch } });

  return (
    <div className="screen live-screen">
      {/* 5칸 진행판 */}
      <div className="segboard" aria-label="방송 진행">
        {[0, 1, 2, 3, 4].map((i) => {
          const done = L.t >= (i + 1) * 15;
          const cur = i === seg && !L.finished;
          const mark = i === 2 && L.fixedCardId ? '◆' : i === 4 && L.auxCardId ? '◇' : '';
          return (
            <div key={i} className={'seg' + (done ? ' done' : '') + (cur ? ' cur' : '')}>
              <i style={{ width: cur ? `${((L.t - i * 15) / 15) * 100}%` : done ? '100%' : '0%' }} />
              <span>{mark}</span>
            </div>
          );
        })}
      </div>

      <Stage g={g} expr={expr} talking={talking} reduce={st.reduceMotion} topic={L.topic}>
        <div className="livebar">
          <span className="live-dot">● LIVE</span>
          <span className="lv-topic">{TOPIC_LABEL[L.topic]}</span>
          <span className="lv-time">{mm(L.t)}</span>
          <span className="lv-stat">시청 중 <b>{num(watching)}</b></span>
          <span className="lv-stat">방문 <b>{num(visits)}</b></span>
          <span className="lv-stat">최고 <b>{num(peak)}</b></span>
        </div>
        {subOn && sub && <div className={'subtitle' + (st.bigSubtitle ? ' big' : '')}>{sub.text}</div>}
        {L.raid && L.t >= 30 && L.t < 36 && <div className="raid-fx">★ RAID ★</div>}
      </Stage>

      <div className="chat" ref={chatRef} onScroll={onScroll}>
        {chats.length === 0 && <div className="chat-empty">채팅창이 조용하다… 아직 아무도 없다.</div>}
        {chats.map((c, i) =>
          c.sys ? (
            <div key={i} className="chat-line sys">{c.text}</div>
          ) : (
            <div key={i} className="chat-line">
              <span className="nick" style={{ color: c.color }}>
                <em>{c.shape}</em>
                {c.who}
              </span>
              <span className="msg">{c.text}</span>
            </div>
          ),
        )}
      </div>

      <div className="live-bottom">
        {L.finished ? (
          <div className="live-end">
            <p>방송을 마쳤다. 오늘도 끝까지 해냈다.</p>
            <button className="btn primary big" onClick={onFinish}>방종하고 일지 보기</button>
          </div>
        ) : (
          <div className="live-ctrl">
            <div className="seg-btns" role="group" aria-label="배속">
              {([1, 2, 4] as const).map((v) => (
                <button key={v} className={'btn small' + (st.speed === v ? ' on' : '')} onClick={() => setSetting({ speed: v })}>{v}x</button>
              ))}
            </div>
            <button className={'btn small' + (st.autoPlay ? ' on' : '')} onClick={() => setSetting({ autoPlay: !st.autoPlay })}>자동 {st.autoPlay ? 'ON' : 'OFF'}</button>
            <button className="btn small" onClick={() => setPaused(!paused)}>{paused ? "▶ 재개" : "❚❚ 정지"}</button>
            <button className="btn small" onClick={skip}>⏭ 넘기기</button>
          </div>
        )}
      </div>

      {card && (
        <div className="card-sheet" role="dialog" aria-label={card.title}>
          <div className={'event-card' + (card.big ? ' big' : '')}>
            <div className="ec-head">
              <span className="ec-kind">{L.pendingCard === 'fixed' ? '고정 사건' : '보조 사건'}</span>
              <span className="ec-title">{card.title}</span>
            </div>
            {card.speaker && <div className="ec-speaker">{card.speaker}</div>}
            <p className="ec-text">{card.text}</p>
            <div className="ec-opts">
              {card.options.map((o, i) => {
                const lock = optionLocked(g, o);
                return (
                  <button key={i} className={'opt' + (lock ? ' locked' : '') + (i === card.defaultIndex ? ' def' : '')} disabled={!!lock} onClick={() => act((s) => resolveCard(s, i))}>
                    <span className="opt-label">{o.label}</span>
                    <span className="opt-hint">{lock ? `🔒 ${lock}` : o.hint}</span>
                    <Chips d={o.effects} />
                  </button>
                );
              })}
            </div>
            {autoLeft !== null && <div className="auto-left">자동 선택까지 {autoLeft}초 (기본: {card.options[card.defaultIndex].label})</div>}
            {st.autoPlay && card.big && <div className="auto-left">중요한 사건 — 직접 골라 주세요</div>}
          </div>
        </div>
      )}
    </div>
  );
}
