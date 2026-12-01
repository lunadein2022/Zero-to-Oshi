// 서버에서 받는 것들: 운영 이벤트 설정 · 서버 우편 · 주간 랭킹
import { account } from './account';
import { getClient } from './client';

export interface RemoteEvent { id: string; enabled: boolean; starts_at: string | null; ends_at: string | null; config: Record<string, unknown> }
/** 켜진 이벤트 설정 (로그인 안 해도 읽힌다). 못 받으면 null (기기에 남은 설정을 그대로 쓴다) */
export async function fetchEvents(): Promise<RemoteEvent[] | null> {
  const sb = await getClient();
  if (!sb) return null;
  const { data, error } = await sb.from('events').select('id, enabled, starts_at, ends_at, config');
  return error || !data ? null : (data as RemoteEvent[]);
}

export interface ServerMail { id: string; title: string; from_name: string; reward: Record<string, number> }
/** 아직 안 받은 서버 우편 */
export async function fetchServerMail(): Promise<ServerMail[]> {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return [];
  const [m, c] = await Promise.all([
    sb.from('mail').select('id, title, from_name, reward').order('created_at', { ascending: true }).limit(50),
    sb.from('mail_claims').select('mail_id'),
  ]);
  if (m.error || !m.data) return [];
  const got = new Set((c.data ?? []).map((x) => x.mail_id as string));
  return (m.data as ServerMail[]).filter((x) => !got.has(x.id));
}
/** 서버에서 '받음'으로 표시하고(한 계정 한 번) 보상을 돌려받는다 */
export async function claimServerMail(id: string): Promise<Record<string, number> | null> {
  const sb = await getClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('claim_mail', { p_mail_id: id });
  const r = data as { ok: boolean; reward?: Record<string, number> } | null;
  return error || !r?.ok ? null : r.reward ?? {};
}

/** 주간 랭킹에 점수 올리기 (서버가 이번 주 · 올라가기만 · 1분에 한 번을 검사) */
export async function submitWeeklyScore(score: number, character: string) {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return;
  await sb.rpc('submit_score', { p_score: Math.max(0, Math.floor(score)), p_character: character });
}
export interface ScoreRow { nickname: string; character: string; score: number }
export async function fetchWeeklyTop(week: string, limit = 50): Promise<ScoreRow[]> {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return [];
  const { data } = await sb.from('weekly_scores').select('nickname, character, score').eq('week', week).order('score', { ascending: false }).limit(limit);
  return (data ?? []) as ScoreRow[];
}

// ===== 5단계: 기간 랭킹 · 순위 보상 · 🏢 소속사 =====
/** 일간 · 주간 · 월간 랭킹(성장량)과 주간 랭킹에 점수 올리기. pow = 합방 세팅 기본 능력치 */
export async function submitScores(score: number, character: string, pow: number) {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return;
  await sb.rpc('submit_scores', { p_score: Math.max(0, Math.floor(score)), p_character: character, p_pow: Math.max(0, Math.floor(pow)) });
}
export interface RankReward { period: 'day' | 'week' | 'month'; key: string; rank: number; total: number; reward: Record<string, number> }
/** 지난 기간(어제 · 지난주 · 지난달) 순위 보상 받기 (서버가 계정 · 기간마다 한 번) */
export async function claimRankRewards(): Promise<RankReward[]> {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return [];
  const { data, error } = await sb.rpc('claim_rank_rewards');
  const r = data as { ok: boolean; rewards?: RankReward[] } | null;
  return error || !r?.ok ? [] : r.rewards ?? [];
}
export interface RankRow { nickname: string; character: string; score: number; base: number; user_id?: string }
/** 기간 랭킹 위 순위 (성장량 순) */
export async function fetchRankTop(period: 'day' | 'week' | 'month', key: string, limit = 30): Promise<RankRow[]> {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return [];
  const { data } = await sb.from('rank_scores').select('nickname, character, score, base, user_id').eq('period', period).eq('key', key).limit(500);
  return ((data ?? []) as RankRow[]).filter((r) => r.score > r.base).sort((a, b) => b.score - b.base - (a.score - a.base)).slice(0, limit);
}
export interface Agency { id: string; name: string; owner: string; notice: string; exp: number }
export interface AgencyMember { user_id: string; agency_id: string; role: 'owner' | 'member'; nickname: string; character: string; week: string; week_contrib: number; total_contrib: number }
export async function myAgency(): Promise<{ agency: Agency; members: AgencyMember[] } | null> {
  const sb = await getClient();
  const me = account();
  if (!sb || me.status !== 'signedIn' || !me.userId) return null;
  const { data: m } = await sb.from('agency_members').select('agency_id').eq('user_id', me.userId).maybeSingle();
  if (!m) return null;
  const [a, ms] = await Promise.all([
    sb.from('agencies').select('id, name, owner, notice, exp').eq('id', (m as { agency_id: string }).agency_id).single(),
    sb.from('agency_members').select('user_id, agency_id, role, nickname, character, week, week_contrib, total_contrib').eq('agency_id', (m as { agency_id: string }).agency_id),
  ]);
  return a.data ? { agency: a.data as Agency, members: (ms.data ?? []) as AgencyMember[] } : null;
}
export async function listAgencies(limit = 30): Promise<(Agency & { members: number })[]> {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return [];
  const { data } = await sb.from('agencies').select('id, name, owner, notice, exp').order('exp', { ascending: false }).limit(limit);
  const list = (data ?? []) as Agency[];
  const { data: ms } = await sb.from('agency_members').select('agency_id').in('agency_id', list.map((x) => x.id));
  const n = new Map<string, number>();
  for (const x of (ms ?? []) as { agency_id: string }[]) n.set(x.agency_id, (n.get(x.agency_id) ?? 0) + 1);
  return list.map((x) => ({ ...x, members: n.get(x.id) ?? 0 }));
}
type Ok = { ok: boolean; reason?: string };
const rpc = async (name: string, args: Record<string, unknown> = {}): Promise<Ok> => {
  const sb = await getClient();
  if (!sb || account().status !== 'signedIn') return { ok: false, reason: 'offline' };
  const { data, error } = await sb.rpc(name, args);
  return error ? { ok: false, reason: error.message } : (data as Ok);
};
export const createAgency = (name: string, character: string) => rpc('create_agency', { p_name: name, p_character: character });
export const joinAgency = (id: string, character: string) => rpc('join_agency', { p_id: id, p_character: character });
export const leaveAgency = () => rpc('leave_agency');
export const agencyContribute = (points: number) => rpc('agency_contribute', { p_points: Math.max(0, Math.min(200, Math.floor(points))) });
export const agencyNotice = (text: string) => rpc('agency_notice', { p_text: text.slice(0, 80) });
