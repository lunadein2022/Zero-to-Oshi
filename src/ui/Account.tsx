// 계정 · 클라우드 저장 화면 (설정 안) + 서버 연결 다리(서버 우편 · 주간 랭킹).
// 서버 설정이 없는 빌드에서는 아무것도 보이지 않는다.
import { useEffect, useRef, useState } from 'react';
import type { GameState, Reward } from '../game/types';
import { sendMail } from '../game/progress';
import { account, deleteAccount, onAccount, setNickname, signInWith, signInWithEmail, signOut, type Account } from '../server/account';
import { onCloud, pushNow, resolveConflict, type CloudState } from '../server/cloudSave';
import { SERVER, serverEnabled, type Provider } from '../server/config';
import { agencyContribute, claimRankRewards, claimServerMail, fetchServerMail, myAgency, submitScores } from '../server/remote';
import { basePower } from '../game/loadout';
import { agencySent } from '../game/agency';
import type { SaveSummary } from '../server/syncRules';
import { Modal } from './common';

export function useAccount(): Account {
  const [a, setA] = useState<Account>(account);
  useEffect(() => onAccount(setA), []);
  return a;
}
function useCloud(): CloudState {
  const [c, setC] = useState<CloudState>({ phase: 'off' });
  useEffect(() => onCloud(setC), []);
  return c;
}
const PROVIDER_LABEL: Record<Provider, string> = { google: 'Google', kakao: '카카오', apple: 'Apple' };
const when = (t?: number) => (t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

/** 설정 → 계정 · 클라우드 저장 */
export function AccountPanel() {
  const a = useAccount();
  const c = useCloud();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [nick, setNick] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  if (!serverEnabled() || a.status === 'off') return null;
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };
  return (
    <div className="account">
      <h4>☁️ 계정 · 클라우드 저장</h4>
      {a.status === 'loading' && <p className="muted">연결 중…</p>}
      {a.status === 'signedOut' && <>
        <p className="muted">로그인하면 진행이 클라우드에 저장돼서 폰을 바꾸거나 다른 기기에서도 이어서 할 수 있어요. 비밀번호 없이 이메일 링크로 들어와요.</p>
        <div className="row">
          <input type="email" inputMode="email" autoComplete="email" placeholder="이메일 주소" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn primary small" disabled={busy || !email} onClick={() => run(async () => { const r = await signInWithEmail(email); setMsg(r.msg); })}>링크 받기</button>
        </div>
        {SERVER.providers.length > 0 && <div className="row">{SERVER.providers.map((p) => <button key={p} className="btn small" disabled={busy} onClick={() => run(() => signInWith(p))}>{PROVIDER_LABEL[p]}로 계속하기</button>)}</div>}
      </>}
      {a.status === 'signedIn' && <>
        <p><b>{a.nickname ?? '방송인'}</b> <small className="muted">{a.email}</small></p>
        <p className="muted">클라우드: {c.phase === 'syncing' ? '저장하는 중…' : c.phase === 'conflict' ? '⚠️ 다른 기기 진행과 달라요 (아래에서 골라 주세요)' : c.phase === 'error' ? `⚠️ ${c.msg ?? '연결 오류'}` : `마지막 저장 ${when(c.at)}`}</p>
        <div className="row">
          <button className="btn small" disabled={busy || c.phase === 'conflict'} onClick={() => run(async () => { setMsg((await pushNow()) ? '✅ 클라우드에 저장했어요' : ''); })}>지금 저장</button>
          <button className="btn small" disabled={busy} onClick={() => run(signOut)}>로그아웃</button>
        </div>
        <div className="row">
          <input placeholder="랭킹에 보일 닉네임 (20자)" value={nick} maxLength={20} onChange={(e) => setNick(e.target.value)} />
          <button className="btn small" disabled={busy || !nick.trim()} onClick={() => run(async () => { setMsg((await setNickname(nick)) ? '✅ 닉네임을 바꿨어요' : '❌ 바꾸지 못했어요'); })}>바꾸기</button>
        </div>
        <button className="btn small danger" disabled={busy} onClick={() => setConfirmDel(true)}>계정 삭제</button>
      </>}
      {msg && <p className="muted">{msg}</p>}
      {confirmDel && <Modal onClose={() => setConfirmDel(false)}>
        <h3>계정을 삭제할까요?</h3>
        <p>클라우드 저장 · 랭킹 기록 · 받은 우편 기록이 모두 지워지고 되돌릴 수 없어요. 이 기기에 있는 진행은 그대로 남아요.</p>
        <div className="row">
          <button className="btn" onClick={() => setConfirmDel(false)}>취소</button>
          <button className="btn danger" disabled={busy} onClick={() => run(async () => { const ok = await deleteAccount(); setConfirmDel(false); setMsg(ok ? '계정을 삭제했어요' : '❌ 삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요'); })}>삭제</button>
        </div>
      </Modal>}
    </div>
  );
}

function SaveCard({ title, s }: { title: string; s?: SaveSummary | null }) {
  return <div className="save-card">
    <small>{title}</small>
    {s ? <><b>Lv.{s.lv} · {s.day}일째</b><span>팔로워 {s.followers.toLocaleString()} · {s.chapter}장</span><small>{when(s.savedAt)}</small></> : <span>정보 없음</span>}
  </div>;
}
/** 다른 기기와 진행이 다를 때 고르는 창 (앱 어디서든 뜬다) */
export function CloudConflict() {
  const c = useCloud();
  const [busy, setBusy] = useState(false);
  if (c.phase !== 'conflict') return null;
  const pick = async (p: 'cloud' | 'local') => { setBusy(true); await resolveConflict(p); setBusy(false); };
  return (
    <Modal className="cloud-conflict">
      <h3>☁️ 어느 진행으로 할까요?</h3>
      <p>이 기기와 클라우드(다른 기기)의 진행이 달라요. 고른 쪽으로 맞추고, 다른 쪽은 클라우드 기록에 5개까지 남아요.</p>
      <div className="row"><SaveCard title="📱 이 기기" s={c.local} /><SaveCard title="☁️ 클라우드" s={c.cloud} /></div>
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => pick('local')}>이 기기 것으로</button>
        <button className="btn primary" disabled={busy} onClick={() => pick('cloud')}>클라우드 것으로</button>
      </div>
    </Modal>
  );
}

const REWARD_KEYS: (keyof Reward)[] = ['hearts', 'stars', 'tickets', 'p', 'xp', 'money', 'shards', 'gems', 'coupons'];
/** 서버 보상(JSON)을 게임 보상으로: 아는 재화만 · 0 이상 정수 · 한 번에 너무 크지 않게 */
export function cleanReward(r: Record<string, unknown>): Reward {
  const out: Reward = {};
  for (const k of REWARD_KEYS) {
    const v = Number(r[k]);
    if (Number.isFinite(v) && v > 0) out[k] = Math.min(Math.floor(v), k === 'money' ? 100_000_000 : 100_000);
  }
  return out;
}

/** 서버와 게임을 잇는다: 로그인하면 서버 우편을 받아 게임 우편함에 넣고, 방송이 끝날 때 주간 랭킹에 팔로워 수를 올린다 */
export function useServerBridge(g: GameState | null, act: (fn: (s: GameState) => void) => void) {
  const a = useAccount();
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    if (a.status !== 'signedIn' || !g) return;
    let stop = false;
    void (async () => {
      for (const m of await fetchServerMail()) {
        if (stop) return;
        const r = await claimServerMail(m.id); // 서버에서 먼저 '받음' 표시 (다른 기기에서 또 받지 못하게)
        if (r) actRef.current((s) => sendMail(s, 'srv_' + m.id, m.title, m.from_name, cleanReward(r)));
      }
    })();
    return () => { stop = true; };
  }, [a.status, a.userId, !!g]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🏆 지난 기간 순위 보상 (어제 · 지난주 · 지난달) → 우편 · 🏢 소속사 정보
  useEffect(() => {
    if (a.status !== 'signedIn' || !g) return;
    void (async () => {
      for (const r of await claimRankRewards()) actRef.current((s) => sendMail(s, `rank_${r.period}_${r.key}`, `🏆 ${RANK_WHEN[r.period]} 랭킹 ${r.rank}위 보상`, '랭킹', cleanReward(r.reward)));
      await refreshAgency(actRef.current);
    })();
  }, [a.status, a.userId, !!g]); // eslint-disable-line react-hooks/exhaustive-deps
  const phase = g?.phase;
  useEffect(() => {
    if (a.status !== 'signedIn' || !g || phase !== 'recap') return;
    void submitScores(g.followers, g.outfit, basePower(g, 'collab'));
    const pts = g.agencyPts ?? 0;
    if (g.agency && pts > 0) void agencyContribute(pts).then((r) => { if (r.ok) actRef.current((s) => { s.agencyPts = Math.max(0, (s.agencyPts ?? 0) - Math.min(200, pts)); agencySent(s, Math.min(200, pts)); }); });
  }, [phase, a.status]); // eslint-disable-line react-hooks/exhaustive-deps
}
const RANK_WHEN = { day: '어제 일간', week: '지난주 주간', month: '지난달 월간' } as const;
/** 서버의 내 소속사를 게임에 기억 (팔로워 보너스용) */
export async function refreshAgency(act: (fn: (s: GameState) => void) => void) {
  const m = await myAgency();
  act((s) => { s.agency = m ? { id: m.agency.id, name: m.agency.name, exp: m.agency.exp } : undefined; });
  return m;
}
