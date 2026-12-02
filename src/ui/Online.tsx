// 온라인 화면: 💎 보석 상점(시험용 바로 지급) · 🏆 일간 · 주간 · 월간 랭킹 · 🏢 소속사
import { useEffect, useState } from 'react';
import { PRODUCTS, bought, canBuyProduct, grantProduct } from '../game/billing';
import { AGENCY, agencyLvOf, agencyNextExp, agencyOpen, periodKey } from '../game/agency';
import { ovLv } from '../game/mylevel';
import type { GameState } from '../game/types';
import { pay, paymentProvider } from '../server/billing';
import { serverEnabled } from '../server/config';
import { agencyNotice, createAgency, fetchRankTop, joinAgency, leaveAgency, listAgencies, type Agency, type AgencyMember, type RankRow } from '../server/remote';
import { refreshAgency, useAccount } from './Account';
import { crewName } from '../game/path';
import { Portrait, asset } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

type Toast = (m: string) => void;
const REWARD_LABEL: Record<string, string> = { gems: '💎', tickets: '🎫', hearts: '💖', coupons: '🛠️', money: '💰', shards: '💠' };
const rewardText = (r: object) => Object.entries(r as Record<string, number | undefined>).filter(([, v]) => v).map(([k, v]) => `${REWARD_LABEL[k] ?? k} ${v!.toLocaleString()}`).join(' · ');

// ===== 💎 보석 상점 =====
export function GemShop({ g, act, toast }: { g: GameState; act: Act; toast: Toast }) {
  const [busy, setBusy] = useState<string | null>(null);
  const test = paymentProvider().test;
  const buy = async (id: string) => {
    if (busy || !canBuyProduct(g, id)) return;
    setBusy(id);
    const r = await pay(id);
    setBusy(null);
    if (!r.ok || !r.receipt) { cue('miss'); toast(r.reason ?? '결제가 취소됐어요'); return; }
    let ok = false;
    act((s) => { ok = grantProduct(s, id, r.receipt!); });
    if (ok) { cue('ssr'); toast('🎁 우편함으로 보냈어요!'); }
  };
  return <div className="gemshop">
    {test && <p className="note">🧪 시험용 상점이에요: 누르면 결제 없이 바로 지급돼요. (실제 결제는 나중에 연결)</p>}
    <div className="gs-grid">
      {PRODUCTS.map((p) => { const sold = !canBuyProduct(g, p.id); return <button key={p.id} type="button" className={'gs-item' + (sold ? ' sold' : '') + (p.once ? ' hot' : '')} disabled={sold || !!busy} onClick={() => void buy(p.id)}>
        {p.badge && <em className="gs-badge">{p.badge}</em>}
        <img src={asset('cur_gem')} alt="" />
        <b>{p.name}</b>
        <small>{rewardText(p.reward)}</small>
        {p.desc && <small className="muted">{p.desc}</small>}
        <span className="gs-price">{sold ? '구매 완료' : busy === p.id ? '…' : `₩${p.price.toLocaleString()}`}</span>
        {p.daily && (g.passUntil ?? 0) >= g.day && <small className="gs-left">남은 날 {g.passUntil! - g.day}</small>}
        {!p.once && bought(g, p.id) > 0 && <small className="gs-left">{bought(g, p.id)}번 샀어요</small>}
      </button>; })}
    </div>
    <p className="muted">구매한 보상은 📮 우편함으로 와요. 보석 패스는 실제 하루(= 게임 한 달)에 한 번 우편으로 💎 이 와요.</p>
  </div>;
}

// ===== 🏆 기간 랭킹 =====
type Period = 'day' | 'week' | 'month';
const PERIODS: [Period, string][] = [['day', '일간'], ['week', '주간'], ['month', '월간']];
/** 서버(rank_gems)와 같은 보상 구간 */
export const RANK_GEMS: Record<Period, number[]> = { day: [100, 70, 50, 30, 20, 10, 5], week: [500, 350, 250, 150, 100, 50, 20], month: [2000, 1400, 1000, 600, 400, 200, 80] };
const BRACKETS = ['1위', '2~3위', '4~10위', '상위 10%', '상위 30%', '상위 50%', '참여'];

export function RankScreen({ g }: { g: GameState }) {
  const a = useAccount();
  const [period, setPeriod] = useState<Period>('day');
  const [rows, setRows] = useState<RankRow[] | null>(null);
  useEffect(() => {
    if (a.status !== 'signedIn') return;
    let stop = false;
    setRows(null);
    void fetchRankTop(period, periodKey(period)).then((r) => { if (!stop) setRows(r); });
    return () => { stop = true; };
  }, [period, a.status]);
  return <div className="rankpage">
    <div className="seg">{PERIODS.map(([k, l]) => <button key={k} type="button" className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}>{l}</button>)}</div>
    <p className="muted">{{ day: '오늘', week: '이번 주', month: '이번 달' }[period]} <b>늘어난 팔로워</b> 순위예요. 방송이 끝날 때마다 점수가 올라가요. 기간이 끝나면 다음 접속 때 💎 보상이 우편으로 와요.</p>
    {!serverEnabled() ? <p className="note">이 빌드는 서버가 없어서 랭킹을 볼 수 없어요.</p>
      : a.status !== 'signedIn' ? <p className="note">설정 → 계정에서 로그인하면 랭킹에 올라가요.</p>
      : rows === null ? <p className="muted">불러오는 중…</p>
      : rows.length === 0 ? <p className="muted">아직 아무도 없어요. 방송을 한 번 하면 1등!</p>
      : <ol className="rank-list">{rows.map((r, i) => <li key={i} className={r.user_id === a.userId ? 'me' : ''}><em>{i + 1}</em><span className="rk-face"><Portrait char={r.character} frame="face" /></span><b>{r.nickname || '이름 없음'}</b><span>+{(r.score - r.base).toLocaleString()}</span></li>)}</ol>}
    <details className="ml-table"><summary>순위 보상 💎</summary>
      <table><thead><tr><th>순위</th>{PERIODS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody>{BRACKETS.map((b, i) => <tr key={b}><td>{b}</td>{PERIODS.map(([k]) => <td key={k}>{RANK_GEMS[k][i]}</td>)}</tr>)}</tbody></table>
    </details>
    <p className="muted">지금 내 팔로워 {g.followers.toLocaleString()}명</p>
  </div>;
}

// ===== 🏢 소속사 =====
export function AgencyScreen({ g, act, toast }: { g: GameState; act: Act; toast: Toast }) {
  const a = useAccount();
  const C = crewName(g);
  const [mine, setMine] = useState<{ agency: Agency; members: AgencyMember[] } | null | undefined>(undefined);
  const [list, setList] = useState<(Agency & { members: number })[]>([]);
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const m = await refreshAgency(act);
    setMine(m);
    setNotice(m?.agency.notice ?? '');
    if (!m) setList(await listAgencies());
  };
  useEffect(() => { if (a.status === 'signedIn' && agencyOpen(g)) void load(); }, [a.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn: () => Promise<{ ok: boolean; reason?: string }>, okMsg: string, after?: () => void) => {
    if (busy) return;
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (!r.ok) { cue('miss'); toast(REASON[r.reason ?? ''] ?? r.reason ?? '실패했어요'); return; }
    after?.();
    cue('redeem'); toast(okMsg);
    await load();
  };
  const perks = <ul className="pl-list"><li>{C} 레벨마다 모든 멤버 팔로워 유입 +{AGENCY.followPerLv * 100}% (최대 Lv.{AGENCY.maxLv})</li><li>방송이 끝나면 기여 +10 (새 팔로워 50명마다 +1, 한 번에 200까지) · 합방에서 이기면 +20</li><li>내가 보낸 기여 {AGENCY.personalEvery}점마다 개인 보상 💎 {AGENCY.personalReward.gems} · 🎫 {AGENCY.personalReward.tickets} (우편){g.agencyGiven ? ` · 지금 ${g.agencyGiven.toLocaleString()}점` : ''}</li><li>최대 {AGENCY.maxMembers}명 · 한 사람은 소속사 하나</li></ul>;
  // 아직 못 들어갈 때도 모임이 무엇인지 · 무엇이 좋은지는 보여 준다
  const why = !agencyOpen(g) ? `🔒 👑 내 레벨 ${AGENCY.unlockLv} 부터 들어갈 수 있어요. (지금 Lv.${ovLv(g)})` : !serverEnabled() ? '이 빌드는 서버가 없어서 소속사를 쓸 수 없어요.' : a.status !== 'signedIn' ? '설정 → 계정에서 로그인하면 소속사에 들어갈 수 있어요.' : null;
  if (why) return <div className="agency">
    <div className="pl-panel"><h4>🏢 {C}란?</h4><p>다른 버튜버들과 함께 키우는 모임이에요. 같이 방송할수록 {C}가 커지고, 모두의 팔로워 유입이 늘어나요.</p>{perks}</div>
    <p className="note">{why}</p>
  </div>;
  if (mine === undefined) return <p className="muted">불러오는 중…</p>;
  if (!mine) return <div className="agency">
    {perks}
    <div className="pl-panel"><h4>🏢 {C} 만들기 <small>💎 {AGENCY.createGems}</small></h4>
      <div className="pl-row"><input className="input" maxLength={16} placeholder={`${C} 이름 (2~16자)`} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn small primary" disabled={busy} onClick={() => {
          const n = name.trim();
          if (n.length < 2) { cue('miss'); toast('이름을 2자 이상 적어 주세요'); return; }
          if ((g.gems ?? 0) < AGENCY.createGems) { cue('miss'); toast(`💎 ${AGENCY.createGems} 필요`); return; }
          void run(() => createAgency(n, g.outfit), `🏢 ${n} 설립!`, () => act((s) => { s.gems = (s.gems ?? 0) - AGENCY.createGems; }));
        }}>만들기</button></div></div>
    <h4>들어갈 수 있는 {C}</h4>
    {list.length === 0 ? <p className="muted">아직 없어요. 첫 {C}를 만들어 보세요!</p>
      : <ul className="ag-list">{list.map((x) => <li key={x.id}><div><b>{x.name}</b> <em>Lv.{agencyLvOf(x.exp)}</em><small>{x.members}/{AGENCY.maxMembers}명{x.notice ? ` · ${x.notice}` : ''}</small></div>
        <button className="btn small" disabled={busy || x.members >= AGENCY.maxMembers} onClick={() => void run(() => joinAgency(x.id, g.outfit), `🏢 ${x.name} 에 들어갔어요!`)}>{x.members >= AGENCY.maxMembers ? '가득' : '들어가기'}</button></li>)}</ul>}
  </div>;
  const { agency: ag, members } = mine;
  const lv = agencyLvOf(ag.exp), next = agencyNextExp(ag.exp);
  const owner = ag.owner === a.userId;
  const wk = periodKey('week');
  const sorted = [...members].sort((x, y) => (y.week === wk ? y.week_contrib : 0) - (x.week === wk ? x.week_contrib : 0) || y.total_contrib - x.total_contrib);
  return <div className="agency">
    <div className="ml-hero"><div><small>{C}</small><b>{ag.name}</b><small>Lv.{lv}</small></div>
      <p className="muted">팔로워 유입 +{Math.min(AGENCY.maxLv, lv) * AGENCY.followPerLv * 100}% · 경험치 {ag.exp.toLocaleString()}{next ? ` / ${next.toLocaleString()}` : ' (최고)'}{(g.agencyPts ?? 0) > 0 ? ` · 보낼 기여 ${g.agencyPts}` : ''}</p></div>
    {next && <div className="pl-bar"><i style={{ width: `${Math.min(100, ((ag.exp - (AGENCY.exp[lv - 1] ?? 0)) / (next - (AGENCY.exp[lv - 1] ?? 0))) * 100)}%` }} /></div>}
    <div className="pl-panel"><h4>📢 공지</h4>
      {owner ? <div className="pl-row"><input className="input" maxLength={80} value={notice} onChange={(e) => setNotice(e.target.value)} placeholder="멤버에게 한마디" />
        <button className="btn small" disabled={busy} onClick={() => void run(() => agencyNotice(notice), '공지를 바꿨어요')}>저장</button></div>
        : <p>{ag.notice || '공지가 없어요'}</p>}</div>
    <h4>멤버 {members.length}/{AGENCY.maxMembers} <small className="muted">이번 주 기여 순</small></h4>
    <ol className="rank-list">{sorted.map((m) => <li key={m.user_id} className={m.user_id === a.userId ? 'me' : ''}><em>{m.role === 'owner' ? '👑' : '·'}</em><span className="rk-face"><Portrait char={m.character} frame="face" /></span><b>{m.nickname || '이름 없음'}</b><span>{m.week === wk ? m.week_contrib : 0} <small>/ 누적 {m.total_contrib}</small></span></li>)}</ol>
    {perks}
    <button className="btn small" disabled={busy} onClick={() => { if (window.confirm(owner ? '나가면 다음 멤버가 대표가 돼요 (혼자면 소속사가 없어져요). 나갈까요?' : '소속사에서 나갈까요?')) void run(() => leaveAgency(), '소속사에서 나왔어요'); }}>소속사 나가기</button>
  </div>;
}
const REASON: Record<string, string> = { already_member: '이미 소속사가 있어요', full: '자리가 없어요', name_taken: '같은 이름이 있어요', bad_name: '이름을 확인해 주세요', not_found: '없는 소속사예요', offline: '서버에 연결할 수 없어요', too_fast: '잠시 뒤에 다시 해 주세요' };
