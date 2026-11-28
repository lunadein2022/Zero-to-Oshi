import { useEffect, useRef, useState, type ReactNode } from 'react';
import { chapterInfo, dayOfWeek, lifeLabel } from '../game/engine';
import { SKILL_LABEL } from '../game/data';
import type { Expr, GameState, Outfit, StatDelta } from '../game/types';

export const asset = (n: string) => `${import.meta.env.BASE_URL}assets/${n}.webp`;
export const won = (n: number) => `₩${Math.round(n).toLocaleString('ko-KR')}`;
export const num = (n: number) => Math.round(n).toLocaleString('ko-KR');

// ===== 효과 칩 =====
export function deltaChips(d?: StatDelta): { text: string; good: boolean }[] {
  if (!d) return [];
  const out: { text: string; good: boolean }[] = [];
  const sign = (v: number) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
  if (d.stamina) out.push({ text: `체력 ${sign(d.stamina)}`, good: d.stamina > 0 });
  if (d.mental) out.push({ text: `멘탈 ${sign(d.mental)}`, good: d.mental > 0 });
  if (d.life) out.push({ text: `현생 ${sign(d.life)}`, good: d.life > 0 });
  if (d.money) out.push({ text: `${d.money > 0 ? '+' : '−'}${won(Math.abs(d.money))}`, good: d.money > 0 });
  if (d.p) out.push({ text: `${sign(d.p)}P`, good: d.p > 0 });
  if (d.followers) out.push({ text: `팔로워 ${sign(d.followers)}`, good: d.followers > 0 });
  if (d.controversy) out.push({ text: `논란 ${sign(d.controversy)}`, good: d.controversy < 0 });
  if (d.exp) for (const [k, v] of Object.entries(d.exp)) if (v) out.push({ text: `${SKILL_LABEL[k as 'talk']} 경험 ${sign(v)}`, good: v > 0 });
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

// ===== 게이지 =====
export function Gauge({ label, value, kind }: { label: string; value: number; kind: string }) {
  const danger = value <= 20;
  return (
    <div className={'gauge ' + kind + (danger ? ' danger' : '')} aria-label={`${label} ${value}`}>
      <div className="gauge-top">
        <span>{label}</span>
        <b>{Math.round(value)}</b>
      </div>
      <div className="gauge-bar">
        <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

// ===== 상단 HUD =====
export function Hud({ g, compact }: { g: GameState; compact?: boolean }) {
  const ch = chapterInfo(g);
  const dueIn = 7 - ((g.day - 1) % 7) - 1;
  return (
    <header className={'hud' + (compact ? ' compact' : '')}>
      <div className="hud-row1">
        <div className="hud-day">
          <b>Day {g.day}</b>
          <span>{dayOfWeek(g.day)}요일</span>
        </div>
        <div className="hud-ch">
          <span className="ch-no">{Math.min(g.chapter, 5)}장</span>
          <span className="ch-title">{ch.title}</span>
        </div>
        <div className="hud-f">
          <span>팔로워</span>
          <b>{num(g.followers)}</b>
        </div>
      </div>
      <div className="hud-gauges">
        <Gauge label="체력" value={g.stamina} kind="g-sta" />
        <Gauge label="멘탈" value={g.mental} kind="g-men" />
        <Gauge label={g.fullTime ? '현생' : '현생'} value={g.life} kind="g-life" />
      </div>
      {!compact && (
        <div className="hud-row3">
          <span className={'money' + (g.money < 0 ? ' neg' : '')}>{won(g.money)}</span>
          <span className="pp">{g.p}P</span>
          {g.controversy > 0 && <span className={'contro' + (g.controversy >= 60 ? ' hot' : '')}>논란 {g.controversy}</span>}
          <span className="due" title={lifeLabel(g)}>{dueIn === 0 ? '오늘 밤 생활비 납부' : `생활비 D-${dueIn}`}</span>
        </div>
      )}
    </header>
  );
}

// ===== 아바타 (눈 깜빡임 · 말하기 · 표정) =====
const EXPRS: (Expr | 'blink' | 'talk')[] = ['neutral', 'happy', 'panic', 'sad', 'blink', 'talk'];
export function Avatar({ outfit, expr, talking, reduce, className }: { outfit: Outfit; expr: Expr; talking?: boolean; reduce?: boolean; className?: string }) {
  const [blink, setBlink] = useState(false);
  const [mouth, setMouth] = useState(false);
  useEffect(() => {
    if (reduce) return;
    let t: number;
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 140);
        loop();
      }, 2600 + Math.random() * 2800);
    };
    loop();
    return () => clearTimeout(t);
  }, [reduce]);
  useEffect(() => {
    if (!talking || reduce) { setMouth(false); return; }
    const id = window.setInterval(() => setMouth((m) => !m), 190);
    return () => clearInterval(id);
  }, [talking, reduce]);
  const base: Expr = expr === 'heart' ? 'happy' : expr;
  let show: string = base;
  if (base === 'neutral' && blink) show = 'blink';
  else if (base === 'neutral' && mouth) show = 'talk';
  return (
    <div className={'avatar ' + (className ?? '') + (reduce ? '' : ' breathe')}>
      {EXPRS.map((e) => (
        <img key={e} src={asset(`avatar_${outfit}_${e}`)} alt="" draggable={false} className={e === show ? 'on' : ''} />
      ))}
      {expr === 'heart' && <span className="heart-fx">♥</span>}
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

// ===== 토스트 =====
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<number>();
  const show = (m: string) => {
    setMsg(m);
    clearTimeout(t.current);
    t.current = window.setTimeout(() => setMsg(null), 2600);
  };
  const node = msg ? <div className="toast">{msg}</div> : null;
  return { show, node };
}

export function Art({ name, className, children }: { name: string; className?: string; children?: ReactNode }) {
  return (
    <div className={'art ' + (className ?? '')} style={{ backgroundImage: `url(${asset(name)})` }}>
      {children}
    </div>
  );
}
