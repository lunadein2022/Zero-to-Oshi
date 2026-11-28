import { useEffect, useRef, useState, type ReactNode } from 'react';
import { chapterInfo, dayOfWeek } from '../game/engine';
import { SKILL_LABEL } from '../game/data';
import { broadcastPower } from '../game/realtime';
import type { Expr, GameState, Outfit, StatDelta } from '../game/types';

export const asset = (n: string) => `${import.meta.env.BASE_URL}assets/${n}.webp`;
export const won = (n: number) => `₩${Math.round(n).toLocaleString('ko-KR')}`;
export const num = (n: number) => Math.round(n).toLocaleString('ko-KR');

// ===== 효과 칩 (아이콘 + 숫자만) =====
export function deltaChips(d?: StatDelta): { text: string; good: boolean }[] {
  if (!d) return [];
  const out: { text: string; good: boolean }[] = [];
  const sign = (v: number) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
  if (d.stamina) out.push({ text: `⚡${sign(d.stamina)}`, good: d.stamina > 0 });
  if (d.mental) out.push({ text: `💜${sign(d.mental)}`, good: d.mental > 0 });
  if (d.life) out.push({ text: `🏠${sign(d.life)}`, good: d.life > 0 });
  if (d.money) out.push({ text: `💰${d.money > 0 ? '+' : '−'}${Math.round(Math.abs(d.money) / 1000)}k`, good: d.money > 0 });
  if (d.p) out.push({ text: `🎟️${sign(d.p)}`, good: d.p > 0 });
  if (d.followers) out.push({ text: `👥${sign(d.followers)}`, good: d.followers > 0 });
  if (d.controversy) out.push({ text: `🔥${sign(d.controversy)}`, good: d.controversy < 0 });
  if (d.exp) for (const [k, v] of Object.entries(d.exp)) if (v) out.push({ text: `${SKILL_LABEL[k as 'talk']}${sign(v)}`, good: v > 0 });
  return out;
}
export function Chips({ d }: { d?: StatDelta }) {
  const c = deltaChips(d);
  if (!c.length) return null;
  return (
    <div className="chips">
      {c.map((x, i) => (
        <span key={i} className={'chip ' + (x.good ? 'good' : 'bad')}>{x.text}</span>
      ))}
    </div>
  );
}

// ===== 숫자 카운트업 =====
export function CountUp({ value, dur = 700, fmt = num }: { value: number; dur?: number; fmt?: (n: number) => string }) {
  const [v, setV] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current;
    if (a === value) return;
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setV(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, dur]);
  return <>{fmt(v)}</>;
}

// ===== 게이지 =====
export function Gauge({ icon, value, kind }: { icon: string; value: number; kind: string }) {
  const danger = value <= 20;
  return (
    <div className={'gauge ' + kind + (danger ? ' danger' : '')} aria-label={`${kind} ${value}`}>
      <span className="g-ic">{icon}</span>
      <div className="gauge-bar">
        <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      <b>{Math.round(value)}</b>
    </div>
  );
}

// ===== 상단 HUD =====
export function Hud({ g }: { g: GameState }) {
  const ch = chapterInfo(g);
  const dueIn = 7 - ((g.day - 1) % 7) - 1;
  const pw = broadcastPower(g);
  return (
    <header className="hud">
      <div className="hud-row1">
        <div className="hud-day">
          <b>D{g.day}</b>
          <span>{dayOfWeek(g.day)}</span>
        </div>
        <div className="hud-power">
          <span>방송력</span>
          <b><CountUp value={pw} /></b>
        </div>
        <div className="hud-f">
          <span>👥</span>
          <b><CountUp value={g.followers} /></b>
        </div>
      </div>
      <div className="hud-gauges">
        <Gauge icon="⚡" value={g.stamina} kind="g-sta" />
        <Gauge icon="💜" value={g.mental} kind="g-men" />
        <Gauge icon="🏠" value={g.life} kind="g-life" />
      </div>
      <div className="hud-row3">
        <span className="ch-pill">{Math.min(g.chapter, 5)}장 {ch.title}</span>
        <span className={'money' + (g.money < 0 ? ' neg' : '')}>💰<CountUp value={g.money} fmt={won} /></span>
        <span className="pp">🎟️<CountUp value={g.p} /></span>
        {g.controversy > 0 && <span className={'contro' + (g.controversy >= 60 ? ' hot' : '')}>🔥{g.controversy}</span>}
        <span className={'due' + (dueIn === 0 ? ' hot' : '')}>{dueIn === 0 ? '오늘 월세' : `월세 D-${dueIn}`}</span>
      </div>
    </header>
  );
}

// ===== 아바타 (눈 깜빡임 · 말하기 · 표정 · 모션) =====
const EXPRS: (Expr | 'blink' | 'talk')[] = ['neutral', 'happy', 'panic', 'sad', 'blink', 'talk'];
export function Avatar({ outfit, expr, talking, reduce, className, model2, motion }: {
  outfit: Outfit; expr: Expr; talking?: boolean; reduce?: boolean; className?: string; model2?: boolean; motion?: string;
}) {
  const [blink, setBlink] = useState(false);
  const [mouth, setMouth] = useState(false);
  useEffect(() => {
    if (reduce) return;
    let t: number;
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 130);
        loop();
      }, 2400 + Math.random() * 2600);
    };
    loop();
    return () => clearTimeout(t);
  }, [reduce]);
  useEffect(() => {
    if (!talking || reduce) { setMouth(false); return; }
    const id = window.setInterval(() => setMouth((m) => !m), 170);
    return () => clearInterval(id);
  }, [talking, reduce]);
  const base: Expr = expr === 'heart' ? 'happy' : expr;
  let show: string = base;
  if (base === 'neutral' && talking) show = mouth ? 'talk' : 'neutral';
  else if (base === 'neutral' && blink) show = 'blink';
  return (
    <div className={'avatar ' + (className ?? '') + (reduce ? '' : ' breathe') + (model2 ? ' model2' : '')}>
      <div className={'avatar-motion ' + (reduce ? '' : motion ?? '')}>
        {EXPRS.map((e) => (
          <img key={e} src={asset(`avatar_${outfit}_${e}`)} alt="" draggable={false} className={e === show ? 'on' : ''} />
        ))}
      </div>
      {!reduce && expr === 'heart' && <span className="emote e-heart">💖</span>}
      {!reduce && expr === 'happy' && <span className="emote e-spark">✨</span>}
      {!reduce && expr === 'panic' && <span className="emote e-sweat">💦</span>}
      {!reduce && expr === 'sad' && <span className="emote e-sad">💧</span>}
    </div>
  );
}

// ===== 모달 =====
export function Modal({ children, onClose, className }: { children: ReactNode; onClose?: () => void; className?: string }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={'modal ' + (className ?? '')} onClick={(e) => e.stopPropagation()} role="dialog">
        {children}
      </div>
    </div>
  );
}

// ===== 토스트 (여러 개 쌓임) =====
export function useToast() {
  const [list, setList] = useState<{ id: number; msg: string }[]>([]);
  const idRef = useRef(1);
  const show = (m: string) => {
    const id = idRef.current++;
    setList((l) => [...l.slice(-2), { id, msg: m }]);
    window.setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 2600);
  };
  const node = list.length ? (
    <div className="toasts">{list.map((t) => <div key={t.id} className="toast">{t.msg}</div>)}</div>
  ) : null;
  return { show, node };
}

export function Art({ name, className, children }: { name: string; className?: string; children?: ReactNode }) {
  return (
    <div className={'art ' + (className ?? '')} style={{ backgroundImage: `url(${asset(name)})` }}>
      {children}
    </div>
  );
}

// ===== 컨페티 =====
export function Confetti({ n = 36 }: { n?: number }) {
  const cols = ['#FF6FA8', '#9B7FE0', '#2EC4A6', '#FFD166', '#7CC6FF'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ left: `${(i * 97) % 100}%`, background: cols[i % cols.length], animationDelay: `${(i % 12) * 0.07}s`, ['--r' as string]: `${(i * 37) % 360}deg` }} />
      ))}
    </div>
  );
}
