// 레슨 맵: 진행 · 게임 · 보컬 · 기본기 네 갈래 × 입문 ~ 마스터 10단계. 실제 시간이 걸리는 레슨을 골라 시작한다.
// 규칙: src/game/lesson.ts · 데이터: src/data/research.ts
import { useEffect, useState } from 'react';
import { LESSONS, TRACKS, type LessonNode } from '../data/research';
import { fmtDur, fmtLeft, now } from '../game/clock';
import {
  canStart, lessonMins, lessonMoney, lessonSlots, lessonState, lockReason, rushCost, rushLesson, slotFree, startLesson,
} from '../game/lesson';
import type { GameState } from '../game/types';
import { short, won } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

const fxText = (n: LessonNode) => {
  const f = n.fx, out: string[] = [];
  if (f.quality) out.push(`${TRACKS.find((t) => t.id === n.track)?.name} 방송 품질 +${Math.round(f.quality * 100)}%`);
  if (f.power) out.push(`필살기 +${f.power}`);
  if (f.bonus) out.push(`${{ follow: '팔로워', xp: 'EXP', money: '후원', hearts: '하트', quality: '품질', hype: '텐션', mental: '멘탈' }[f.bonus.kind]} +${f.bonus.val}%`);
  if (f.energyMax) out.push(`⚡ 최대 에너지 +${f.energyMax}`);
  if (f.regen) out.push(`⚡ 회복 속도 +${Math.round(f.regen * 100)}%`);
  if (f.speed) out.push(`레슨 시간 −${Math.round(f.speed * 100)}%`);
  if (f.slots) out.push(`동시 레슨 +${f.slots}`);
  return out.join(' · ');
};
export function LessonMap({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [sel, setSel] = useState<string>(() => LESSONS.find((n) => lessonState(g, n) === 'ready')?.id ?? 'talk1');
  const [, tick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(id); }, []);
  const t = now();
  const active = g.research?.active ?? [];
  const n = LESSONS.find((x) => x.id === sel)!;
  const st = lessonState(g, n);
  const a = active.find((x) => x.id === n.id);
  const start = () => {
    if (!canStart(g, n)) { cue('miss'); toast(st === 'locked' ? `🔒 ${lockReason(g, n)}` : !slotFree(g) ? '레슨실이 꽉 찼어요' : '💰 용돈이 부족해요'); return; }
    let ok = false; act((s) => { ok = startLesson(s, n.id, now()); });
    if (ok) { cue('coin'); toast(`🎓 ${n.name} 시작! ${fmtDur(lessonMins(g, n))} 뒤에 끝나요`); }
  };
  const rush = () => {
    let ok = false; act((s) => { ok = rushLesson(s, n.id, now()); });
    if (ok) { cue('levelup'); toast(`🎓 ${n.name} 완료!`); } else { cue('miss'); toast('💎 스타가 부족해요'); }
  };
  return (
    <div className="lesson-map">
      <div className="lm-slots">
        <b>레슨실 {active.length}/{lessonSlots(g)}</b>
        {active.map((x) => { const m = LESSONS.find((y) => y.id === x.id)!; const k = Math.min(1, (t - x.start) / (x.end - x.start)); return (
          <button key={x.id} className="lm-run" onClick={() => setSel(x.id)}>
            {m.icon} {m.name} <small>{fmtLeft(x.end - t)}</small><i style={{ width: `${k * 100}%` }} />
          </button>); })}
        {active.length < lessonSlots(g) && <small className="muted">비어 있어요 · 레슨을 골라 시작하세요</small>}
      </div>
      <div className="lm-grid" style={{ ['--cols' as string]: 10 }}>
        {TRACKS.map((tr) => (
          <div key={tr.id} className="lm-row" style={{ ['--tc' as string]: tr.color }}>
            <span className="lm-track">{tr.icon}<b>{tr.name}</b></span>
            {LESSONS.filter((x) => x.track === tr.id).map((x) => {
              const s2 = lessonState(g, x);
              return <button key={x.id} className={`lm-node ${s2}${x.id === sel ? ' sel' : ''}`} onClick={() => setSel(x.id)} aria-label={`${tr.name} ${x.tier}단계 ${x.name}`}>
                <span>{s2 === 'locked' ? '🔒' : x.icon}</span><small>{x.tier}. {x.name}</small>
              </button>;
            })}
          </div>
        ))}
      </div>
      <div className="lm-detail" data-skin="panel">
        <div>
          <b>{n.icon} {n.name} <small>{TRACKS.find((x) => x.id === n.track)?.name} {n.tier}단계</small></b>
          <span>{fxText(n)}</span>
          <small className="muted">⏱ {fmtDur(lessonMins(g, n))} · 💰 {won(lessonMoney(n))}{st === 'locked' ? ` · 🔒 ${lockReason(g, n)}` : ''}</small>
        </div>
        {st === 'done' ? <span className="lm-done">✅ 수료</span>
          : a ? <div className="lm-act"><b>{fmtLeft(a.end - t)}</b><button className="btn small" onClick={rush}>💎 {short(rushCost(g, n.id, t))} 즉시 완료</button></div>
          : <button className={'btn primary' + (canStart(g, n) ? ' pulse' : '')} disabled={st === 'locked'} onClick={start}>🎓 레슨 시작</button>}
      </div>
    </div>
  );
}
