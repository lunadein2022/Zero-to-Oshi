// 방종 결산 (전면): 방송 성적 · 후원 랭킹 · 팬 성장
// 이 화면은 넘겨받은 방송 기록(LogEntry) 하나만 읽는다. 정산은 engine.finishLive 에서 한 번만 일어난다.
// 이 기능 이전 기록에는 없는 값은 '—', 실제 0 은 0 으로 보여 준다.
import { GearGains } from './Pages';
import type { GearGain } from '../game/gear';
import { useEffect, useState } from 'react';
import { cue } from './cue';
import { createPortal } from 'react-dom';
import { CHAR_BY_ID } from '../data/characters';
import type { GameState, GrowthSnap, LogEntry } from '../game/types';
import { Avatar, Confetti } from './common';
import './live-landscape.css';
import { absUrl, bcast, broadcastVars } from './broadcast';

const land = (n: string) => `${import.meta.env.BASE_URL}landscape/${n}`;
const DASH = '—';
const BOOST_ICON = { gear: '🔧', squad: '🎴', cos: '👗', set: '🃏', crew: '🤝', lesson: '🎓', club: '💜' } as const;
const BOOST_WHO = { gear: '장비', squad: '응원단', cos: '꾸미기', set: '세트', crew: '동료', lesson: '레슨', club: '팬클럽' } as const;
const n0 = (v: number | undefined, unit = '') => (v === undefined ? DASH : `${v.toLocaleString()}${unit}`);
const signed = (v: number) => (v > 0 ? `+${v.toLocaleString()}명` : v < 0 ? `−${Math.abs(v).toLocaleString()}명` : '0명');

export function StreamRecap({ g, log, onNext, nextLabel = '저녁으로', reduce }: { g: GameState; log: LogEntry; onNext: () => void; nextLabel?: string; reduce: boolean }) {
  const [tab, setTab] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => cue('victory'), 250); return () => clearTimeout(t); }, []); // 방종 결산: 승리 징글 (사용자가 준 Victory)
  const ch = CHAR_BY_ID[log.outfit] ?? CHAR_BY_ID.luna;
  const room = log.topic === 'game'; // B: 방송실 기록 분위기 · A: 콘서트 포스터
  const grade = log.grade ?? DASH;
  const club = g.fandomName ? g.fandomName : `${ch.name} 응원단`;
  const tabs = ['방송 성적', '후원 랭킹', '성장'];
  return createPortal(
    <div className={'lr' + (room ? ' lr-b' : '')} style={{ ...broadcastVars, ['--bg' as string]: `url("${absUrl(land(room ? 'stage.webp' : 'concert.webp'))}")` }} role="dialog" aria-label="오늘의 방송 결산">
      {!reduce && (log.grade === 'S' || log.grade === 'A') && <Confetti n={24} />}
      {<Avatar frame="bust" outfit={log.outfit} expr={log.grade === 'C' ? 'sad' : 'happy'} pose={log.grade === 'S' ? 'cheer' : null} className="portrait" reduce={reduce} />}
      <article>
        <small className="kicker">{ch.name.toUpperCase()}　/　AFTER LIVE · D{log.day}</small>
        <h1>오늘의 방송 결산</h1>
        <nav className="lr-tabs">
          {tabs.map((t, i) => <button key={t} aria-pressed={tab === i} onClick={() => { setTab(i); }}>{t}</button>)}
        </nav>
        <div className="lr-body">
          {tab === 0 && <Results log={log} grade={grade} />}
          {tab === 1 && <Ranking log={log} />}
          {tab === 2 && <>{log.boosts && log.boosts.length > 0 && (
            <div className="lr-boosts" aria-label="내가 키운 힘">
              <small>내가 키운 힘 · 이번 방송에 보탠 %</small>
              {log.boosts.map((b) => <span key={b.who + b.label} className={'bst-' + b.who}>{BOOST_ICON[b.who]} {BOOST_WHO[b.who]} · {b.label} +{b.pct}%</span>)}
            </div>
          )}<Fans log={log} club={club} /></>}
        </div>
        <div className="actions">
          <span>{ch.name}의 방송 일지 · {log.sceneTitle}</span>
          <button className="next" data-skin="btn_primary" onClick={() => { onNext(); }}>{nextLabel}　→</button>
        </div>
      </article>
    </div>,
    document.body,
  );
}

function Results({ log, grade }: { log: LogEntry; grade: string }) {
  const stats: [string, string, string?][] = [
    ['최종 방송 품질', log.finalQuality === undefined ? DASH : `${log.finalQuality.toFixed(2)}배`],
    ['평균 텐션', log.avgHype === undefined ? DASH : `${Math.round(log.avgHype)} / 100`],
    ['팔로워 변화', signed(log.newFollowers), log.newFollowers < 0 ? 'neg' : 'accent'],
    ['최고 동시 시청', n0(log.peak, '명')],
    ['순 시청자', n0(log.unique, '명')],
    ['재방문 시청자', n0(log.revisit, '명')],
  ];
  return (
    <>
      <div className="lead">
        <div className="rank" aria-label={`방송 등급 ${grade}`}>{grade}</div>
        <div><label>최종 방송 점수</label><strong className="total">{n0(log.score)}</strong></div>
      </div>
      <dl>{stats.map(([k, v, c]) => <div key={k}><dt>{k}</dt><dd className={c}>{v}</dd></div>)}</dl>
      <p className="tail">
        <span>최대 콤보　{n0(log.maxCombo, '회')}</span>
        <span>채팅 후원　{log.tipsWon === undefined ? DASH : `₩${log.tipsWon.toLocaleString()}`}</span>
      </p>
      <p className="tail">
        <span>하트　+{n0(log.hearts)}</span><span>⭐　+{log.p.toLocaleString()}</span>
        {log.won > 0 && <span>수익　₩{log.won.toLocaleString()}</span>}
        {log.streak ? <span>방송 출석 연속 {log.streak}일</span> : null}
      </p>
      {log.drops && log.drops.length > 0 && <div className="lr-drops"><small>🎁 장비 드랍</small><GearGains list={log.drops as GearGain[]} /></div>}
      {log.self ? <Grow kind="stream" name="내 방송" x={log.self} /> : <Grow kind="stream" name="내 방송" gainOnly={log.xp} />}
      <p className="tail">“{log.scene}”</p>
    </>
  );
}

function Ranking({ log }: { log: LogEntry }) {
  if (!log.tipRank) return <p className="empty">이 기록은 후원 랭킹을 모으기 전에 한 방송이에요.</p>;
  if (!log.tipRank.length) return <p className="empty">이번 방송에는 후원이 없었어요.</p>;
  return (
    <ol className="lr-ranks">
      {log.tipRank.map((r) => (
        <li key={r.id}><small className={r.rank <= 3 ? `medal m${r.rank}` : ''}>{String(r.rank).padStart(2, '0')}</small><b>{r.name}</b><em>₩{r.won.toLocaleString()}</em></li>
      ))}
    </ol>
  );
}

function Fans({ log, club }: { log: LogEntry; club: string }) {
  if (!log.club || !log.fanGrowth) return <p className="empty">이 기록은 팬 성장을 모으기 전에 한 방송이에요.</p>;
  return (
    <>
      <Grow kind="fanclub" name={club} x={log.club} />
      {log.fanGrowth.map((f) => <Grow key={f.id} kind="regular" name={`애청자 · ${f.name}`} x={f} />)}
      {!log.fanGrowth.length && <p className="empty">이번 방송에 참석한 애청자가 없어요.</p>}
      {(log.fanGrowthMore ?? 0) > 0 && <p className="empty">외 {log.fanGrowthMore}명도 애청자 EXP를 받았어요.</p>}
    </>
  );
}

function Grow({ kind, name, x, gainOnly }: { kind: 'stream' | 'regular' | 'fanclub'; name: string; x?: GrowthSnap; gainOnly?: number }) {
  const icon = <img className="xp-kind" src={bcast(`xp-${kind}`)} alt="" />;
  if (!x) return (
    <div className="lr-grow" data-xp={kind}><div>{icon}<b>{name}</b><span>레벨 기록 없음</span><em>{gainOnly === undefined ? DASH : `+${gainOnly} EXP`}</em></div></div>
  );
  const up = x.lv > x.before;
  return (
    <div className="lr-grow" data-xp={kind}>
      <div>{icon}<b>{name}</b>　<span>Lv.{x.before.toLocaleString()}{up ? ` → ${x.lv.toLocaleString()}` : ''}</span>{up && <img className="level-cue" src={bcast('recap-level-up')} alt="레벨 상승" />}<em>+{x.gain.toLocaleString()} EXP</em></div>
      <div className="lr-track" role="progressbar" aria-label={`${name} 경험치`} aria-valuemin={0} aria-valuenow={x.xp} aria-valuemax={x.need}><i style={{ width: `${Math.min(100, (100 * x.xp) / x.need)}%` }} /></div>
      <small>{x.xp.toLocaleString()} / {x.need.toLocaleString()} EXP</small>
    </div>
  );
}
