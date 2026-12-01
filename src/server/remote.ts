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
