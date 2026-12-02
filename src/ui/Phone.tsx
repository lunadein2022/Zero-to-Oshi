// 📱 내 폰: 시계(게임 날짜) · 📅 캘린더 · 💰 가계부 · 💌 DM(팬레터) · 출석 · 미션 · 우편 바로가기
// + 지난달 결산 창 · 현생 이벤트 고르기 창
import { useEffect, useState } from 'react';
import { CHOICES } from '../data/lifeEvents';
import { now, fmtLeft } from '../game/clock';
import { calLabel, fixedCosts, phoneClock, type MonthReport } from '../game/month';
import { choiceCost, dueNow, evBody, evCost, evDef, evTitle, life, rentStudio, resolve, studioCost, studioOn, upcoming, type Pending } from '../game/life2';
import { buyPromo, promoActive, promoBlock, promoCost, SP } from '../game/spend';
import { readAllDms, readDm, replyDm, replyOptions, unreadDms, type Dm } from '../game/fanmail';
import { ovBuilding, ovLeft, ovLv } from '../game/mylevel';
import { wsBuilding, wsLeft, wsLv } from '../game/gear';
import { LESSONS } from '../data/research';
import { claimableCount } from '../game/progress';
import type { GameState } from '../game/types';
import { Modal, Sheet, won } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

export type PhoneApp = 'home' | 'cal' | 'money' | 'dm' | 'promo';
/** 폰 아이콘 알림 수: 출석 · 미션 · 읽지 않은 DM · 오늘 처리할 일 */
/** 폰 배지: 출석 · 할 일 · 이벤트 + 이름 있는 단골이 보낸 안 읽은 DM 만 (일반 팬레터는 DM 탭 숫자로) */
export const phoneBadge = (g: GameState) => (g.loginClaimed ? 0 : 1) + claimableCount(g) + (g.dms ?? []).filter((d) => !d.read && d.fan).length + dueNow(g).length;

function useClock() { const [, t] = useState(0); useEffect(() => { const id = window.setInterval(() => t((n) => n + 1), 1000); return () => clearInterval(id); }, []); }

export function PhoneSheet({ g, act, toast, onOpen, onClose }: { g: GameState; act: Act; toast: (m: string) => void; onOpen: (k: 'attend' | 'mission' | 'mail') => void; onClose: () => void }) {
  useClock();
  const [app, setApp] = useState<PhoneApp>('home');
  const clk = phoneClock(g.day, now());
  return <Sheet title="내 폰" icon="📱" onClose={onClose} className="phone-sheet">
    <div className="phone">
      <div className="ph-status"><b>{clk.text}</b><small>실제 하루 = 게임 한 달</small></div>
      <nav className="ph-tabs">{([['home', '🏠 홈'], ['cal', '📅 캘린더'], ['money', '💰 가계부'], ['dm', `💌 DM${unreadDms(g) ? ` (${unreadDms(g)})` : ''}`]] as [PhoneApp, string][]).map(([k, l]) =>
        <button key={k} type="button" className={app === k ? 'on' : ''} onClick={() => { cue('tap'); setApp(k); }}>{l}</button>)}</nav>
      {app === 'home' && <PhoneHome g={g} onOpen={onOpen} onApp={setApp} />}
      {app === 'cal' && <Calendar g={g} act={act} toast={toast} />}
      {app === 'money' && <Ledger g={g} />}
      {app === 'dm' && <Dms g={g} act={act} />}
      {app === 'promo' && <Promo g={g} act={act} toast={toast} />}
    </div>
  </Sheet>;
}

function PhoneHome({ g, onOpen, onApp }: { g: GameState; onOpen: (k: 'attend' | 'mission' | 'mail') => void; onApp: (a: PhoneApp) => void }) {
  const next = upcoming(g, 14)[0];
  const apps: [string, string, number | string | null, () => void][] = [
    ['📆', '출석', g.loginClaimed ? null : '!', () => onOpen('attend')],
    ['✅', '할 일', claimableCount(g) || null, () => onOpen('mission')],
    ['📮', '우편', g.mail.length || null, () => onOpen('mail')],
    ['💌', 'DM', unreadDms(g) || null, () => onApp('dm')],
    ['📅', '캘린더', dueNow(g).length || null, () => onApp('cal')],
    ['💰', '가계부', null, () => onApp('money')],
    ['📣', '광고', promoActive(g) ? `${g.promo!.n}` : null, () => onApp('promo')],
  ];
  return <div className="ph-home">
    <div className="ph-apps">{apps.map(([ic, l, b, f]) => <button key={l} type="button" className="ph-app" onClick={() => { cue('tap'); f(); }}><span>{ic}</span><small>{l}</small>{b && <em className="dot-badge">{b}</em>}</button>)}</div>
    <div className="ph-today">
      <b>오늘 ({calLabel(g.day)})</b>
      {dueNow(g).map((p) => <span key={p.key} className="hot">{evDef(p).icon} {evTitle(p)} — 처리할 일이 있어요</span>)}
      {next ? <span>{evDef(next).icon} {evTitle(next)} · {next.due - g.day}달 뒤</span> : <span className="muted">다가오는 일정이 없어요</span>}
      <span>👑 내 레벨 Lv.{ovLv(g)}{ovBuilding(g) ? ` · 레벨업 ${fmtLeft(ovLeft(g))} 남음` : ''}</span>
    </div>
  </div>;
}

/** 📅 캘린더: 오늘 처리할 일 · 다가오는 일(돈 나갈 날) · 대기 끝나는 시각 · 지난 달 기록 */
function Calendar({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const L = life(g);
  const waits: [string, number][] = [];
  if (ovBuilding(g)) waits.push([`👑 내 레벨 Lv.${ovLv(g) + 1}`, ovLeft(g)]);
  if (wsBuilding(g)) waits.push([`🔧 공방 Lv.${wsLv(g) + 1}`, wsLeft(g)]);
  for (const a of g.research?.active ?? []) { const n = LESSONS.find((x) => x.id === a.id); if (n) waits.push([`🎓 ${n.name}`, Math.max(0, a.end - now())]); }
  const est = (p: Pending) => { const d = evDef(p); return d.kind === 'anniv' ? `${won(choiceCost(g, CHOICES[2]))} ~ ${won(choiceCost(g, CHOICES[0]))}` : won(evCost(g, d)); };
  return <div className="ph-cal">
    <section><h4>이번 달 · {calLabel(g.day)}</h4>
      {dueNow(g).length ? dueNow(g).map((p) => <p key={p.key} className="hot">{evDef(p).icon} {evTitle(p)} — 홈에서 골라 주세요</p>) : <p className="muted">오늘 처리할 일 없음</p>}
      <p>💸 다음 달 고정 지출 예상 <b>{won(fixedCosts(g, g.monthIncome ?? 0).reduce((a, x) => a + x.won, 0))}</b>{L.inst.length ? ` + 할부 ${L.inst.map((x) => `${won(x.per)}×${x.left}`).join(', ')}` : ''}</p>
      <div className="ph-studio">{studioOn(g) ? <span>🏢 이번 달 작업실 대여 중 · 방송 품질 +5%</span> :
        <button className="btn small" onClick={() => { let ok = false; act((s) => { ok = rentStudio(s); }); if (ok) { cue('redeem'); toast('🏢 이번 달 작업실을 빌렸어요! 방송 품질 +5%'); } else { cue('miss'); toast(`💰 ${won(studioCost(g))} 필요`); } }}>🏢 이번 달 작업실 빌리기 · {won(studioCost(g))}</button>}</div>
    </section>
    <section><h4>다가오는 일정</h4>
      {upcoming(g, 14).length ? upcoming(g, 14).map((p) => <p key={p.key}><b>{calLabel(p.due)}</b> {evDef(p).icon} {evTitle(p)} <small>· {p.due - g.day}달 뒤 · 예상 {est(p)}</small></p>) : <p className="muted">아직 없어요</p>}
    </section>
    {waits.length > 0 && <section><h4>⏳ 끝나는 시각</h4>{waits.map(([n, ms]) => <p key={n}>{n} <small>· {fmtLeft(ms)} 뒤</small></p>)}</section>}
    <section><h4>지난 기록</h4>
      <div className="ph-months">{(g.ledger ?? []).slice(-12).reverse().map((r) => <span key={r.day} className={r.streams ? 'on' : ''} title={`${calLabel(r.day)} 방송 ${r.streams}번 · 수입 ${won(r.income)}`}><b>{calLabel(r.day).replace('년차 ', '/')}</b><small>{r.streams ? `🔥 방송 ${r.streams}` : '쉼'}</small></span>)}</div>
      {L.album.length > 0 && <p className="muted">📖 현생 앨범 {L.album.length}장 · 💌 효도 {L.filial} (단계 {L.filialStage})</p>}
    </section>
  </div>;
}

/** 💰 가계부: 달마다 번 돈 · 쓴 돈 막대 */
function Ledger({ g }: { g: GameState }) {
  const rows = (g.ledger ?? []).slice(-12);
  const max = Math.max(1, ...rows.map((r) => Math.max(r.income, r.fixed + r.events)));
  return <div className="ph-ledger">
    <p>이번 달 지금까지: 방송 수입 <b>{won(g.monthIncome ?? 0)}</b> · 방송 {g.monthStreams ?? 0}번 · 현생 지출 {won(g.monthSpend ?? 0)}</p>
    {rows.length ? <div className="lg-bars">{rows.map((r) => <div key={r.day} className="lg-col" title={`${calLabel(r.day)}\n수입 ${won(r.income)}\n고정 ${won(r.fixed)} · 현생 ${won(r.events)}`}>
      <i className="in" style={{ height: `${(r.income / max) * 100}%` }} /><i className="out" style={{ height: `${((r.fixed + r.events) / max) * 100}%` }} />
      <small>{(r.day - 1) % 12 + 1}월</small>
    </div>)}</div> : <p className="muted">달이 바뀌면 기록이 쌓여요</p>}
    <p className="muted"><i className="lg-key in" /> 방송 수입 <i className="lg-key out" /> 고정 지출 + 현생 지출</p>
  </div>;
}

/** 💌 DM: 팬레터 읽기 · 답장 */
function Dms({ g, act }: { g: GameState; act: Act }) {
  const [open, setOpen] = useState<Dm | null>(null);
  const list = g.dms ?? [];
  if (open) {
    const d = list.find((x) => x.id === open.id) ?? open;
    return <div className="ph-dm-open">
      <button className="btn small ghost" onClick={() => setOpen(null)}>← 목록</button>
      <p className="dm-from">💌 {d.from} <small>{calLabel(d.day)}</small></p>
      <p className="dm-text">{d.text}</p>
      <div className="dm-replies">{replyOptions(d).map((r, i) => <button key={i} type="button" className={'btn small' + (d.reply === i ? ' primary' : '')} disabled={d.reply !== undefined} onClick={() => { act((s) => { replyDm(s, d.id, i); }); cue('collect'); }}>{r}</button>)}</div>
      {d.reply !== undefined && <p className="muted">답장했어요 · 멘탈 +1{d.fan ? ' · 친밀도 +1' : ''}</p>}
    </div>;
  }
  return <div className="ph-dms">{unreadDms(g) > 0 && <div className="dm-tools"><small>안 읽은 DM {unreadDms(g)}개 · 답장하면 멘탈 +1</small><button type="button" className="btn small" onClick={() => { act((s) => readAllDms(s)); cue('collect'); }}>✓ 모두 읽음</button></div>}{list.length ? list.map((d) => <button key={d.id} type="button" className={'dm-row' + (d.read ? '' : ' new')} onClick={() => { act((s) => readDm(s, d.id)); setOpen(d); }}>
    <b>{d.from}</b><span>{d.text}</span><small>{d.reply !== undefined ? '답장함' : d.read ? '' : 'NEW'}</small>
  </button>) : <p className="muted">방송을 하면 팬들이 DM을 보내요</p>}</div>;
}

/** 지난달 결산 (달이 바뀐 뒤 처음 켤 때) */
export function MonthReportModal({ r, onClose }: { r: MonthReport; onClose: () => void }) {
  return <Modal onClose={onClose} className="month-report">
    <h3>🗓️ {calLabel(r.day)} 결산</h3>
    {r.skipped > 0 && <p className="muted">{r.skipped}달 동안 쉬어 갔어요. 쉬어 간 달은 지출이 없어요.</p>}
    <div className="mr-grid">
      <span>💰 방송 수입</span><b>{won(r.income)}</b>
      <span>📺 방송</span><b>{r.streams}번</b>
      {r.topTip && <><span>🏆 후원 1위</span><b>{r.topTip}</b></>}
      <span>🎂 현생 지출</span><b>{won(r.events)}</b>
    </div>
    <h4>이번 달 고정 지출</h4>
    <ul className="mr-lines">{r.lines.map((x) => <li key={x.name}><span>{x.name}</span><b>{won(x.won)}</b></li>)}</ul>
    <p className={r.paid ? '' : 'bad'}>{r.paid ? `✅ 고정 지출 ${won(r.fixed)} 냈어요` : `⚠️ 고정 지출을 다 내지 못했어요. 3달 연속이면 생활비 연체!`}</p>
    <button className="btn primary big" onClick={onClose}>이번 달도 화이팅!</button>
  </Modal>;
}

/** 현생 이벤트 고르기 (오늘 처리할 일) */
export function LifeEventModal({ g, p, act, onDone }: { g: GameState; p: Pending; act: Act; onDone: (text: string) => void }) {
  const d = evDef(p);
  const pickIt = (k: 'big' | 'mid' | 'small' | 'pay' | 'install') => {
    let r: { text: string } | null = null;
    act((s) => { r = resolve(s, p.key, k); });
    const res = r as { text: string } | null;
    if (!res) { cue('miss'); return; }
    cue(k === 'big' ? 'ssr' : 'bonus');
    onDone(res.text);
  };
  return <Modal className="life-ev">
    <div className="le-icon">{d.icon}</div>
    <h3>{evTitle(p)}</h3>
    <p>{evBody(p)}</p>
    {d.kind === 'anniv' ? <div className="le-opts">{CHOICES.map((c) => { const cost = choiceCost(g, c); return <button key={c.id} type="button" className={'opt' + (c.id === 'big' ? ' big' : '')} disabled={g.money < cost} onClick={() => pickIt(c.id)}>
      <b>{c.label}</b><small>{won(cost)} · 멘탈 +{c.mental}{c.buff ? ` · 다음 방송 3번 팔로워 +${Math.round(c.buff * 100)}%` : ''} · 효도 +{c.filial}</small>
    </button>; })}</div> : <div className="le-opts">
      <button type="button" className="opt" disabled={g.money < evCost(g, d)} onClick={() => pickIt('pay')}><b>한 번에 내기</b><small>{won(evCost(g, d))}</small></button>
      {d.installs && <button type="button" className="opt" onClick={() => pickIt('install')}><b>{d.installs}달 할부</b><small>한 달 {won(Math.ceil(evCost(g, d) / d.installs / 1000) * 1000)} · 월말 정산 때 (돈이 모자라면 미뤄요)</small></button>}
    </div>}
  </Modal>;
}

/** 📣 유료 광고: 💰 + ⭐ 로 다음 방송 몇 번 새 팔로워 ↑ (하루 한 번) */
function Promo({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const c = promoCost(g), why = promoBlock(g);
  return <div className="ph-promo">
    <h4>📣 유료 광고</h4>
    <p>SNS · 영상 플랫폼에 내 방송 광고를 걸어요. 다음 방송 <b>{SP.promo.streams}번</b> 동안 새 팔로워 <b>+{Math.round(SP.promo.follow * 100)}%</b>.</p>
    <p className="muted">광고비는 팔로워가 많을수록 커져요 (팔로워 {g.followers.toLocaleString()}명 기준) · 실제 하루에 한 번</p>
    {promoActive(g) ? <p className="note">📣 광고 중! 남은 방송 {g.promo!.n}번</p>
      : <button className={'btn big' + (why ? '' : ' primary')} onClick={() => { let ok = false; act((s) => { ok = buyPromo(s); }); if (ok) { cue('redeem'); toast(`📣 광고 시작! 다음 방송 ${SP.promo.streams}번 새 팔로워 +${Math.round(SP.promo.follow * 100)}%`); } else { cue('miss'); toast(why ?? ''); } }}>
        광고 걸기 <small>💰 {c.money.toLocaleString()} · ⭐ {c.stars.toLocaleString()}</small>
      </button>}
  </div>;
}
