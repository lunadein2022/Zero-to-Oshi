// 계정: 로그인 상태를 들고 있다가 화면에 알린다. 로그인은 이메일 링크(비밀번호 없음) · 대시보드에서 켠 소셜 로그인
import type { Session } from '@supabase/supabase-js';
import { getClient } from './client';
import { redirectUrl, serverEnabled, type Provider } from './config';

export interface Account { status: 'off' | 'loading' | 'signedOut' | 'signedIn'; userId?: string; email?: string; nickname?: string }
let state: Account = { status: serverEnabled() ? 'loading' : 'off' };
const subs = new Set<(a: Account) => void>();
const set = (a: Account) => { state = a; subs.forEach((f) => f(a)); };
export const account = () => state;
export function onAccount(fn: (a: Account) => void) { subs.add(fn); fn(state); return () => { subs.delete(fn); }; }

const fromSession = (s: Session | null): Account => s?.user ? { status: 'signedIn', userId: s.user.id, email: s.user.email ?? undefined } : { status: 'signedOut' };

let started = false;
/** 앱 시작 때 한 번 */
export async function startAccount() {
  if (started || !serverEnabled()) return;
  started = true;
  const sb = await getClient();
  if (!sb) { set({ status: 'signedOut' }); return; }
  const { data } = await sb.auth.getSession();
  set(fromSession(data.session));
  sb.auth.onAuthStateChange((_e, session) => set(fromSession(session)));
  if (state.status === 'signedIn') void loadNickname();
}
async function loadNickname() {
  const sb = await getClient();
  if (!sb || state.status !== 'signedIn') return;
  const { data } = await sb.from('profiles').select('nickname').eq('id', state.userId!).maybeSingle();
  if (data?.nickname) set({ ...state, nickname: data.nickname });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** 이메일로 로그인 링크 보내기 (가입도 같은 방법) */
export async function signInWithEmail(email: string): Promise<{ ok: boolean; msg: string }> {
  const sb = await getClient();
  if (!sb) return { ok: false, msg: '서버에 연결할 수 없어요' };
  const e = email.trim().toLowerCase();
  if (!EMAIL.test(e) || e.length > 254) return { ok: false, msg: '이메일 주소를 확인해 주세요' };
  const { error } = await sb.auth.signInWithOtp({ email: e, options: { emailRedirectTo: redirectUrl() } });
  if (error) return { ok: false, msg: error.status === 429 ? '잠시 뒤에 다시 시도해 주세요' : '메일을 보내지 못했어요' };
  return { ok: true, msg: `${e} 로 로그인 링크를 보냈어요. 메일의 링크를 이 기기에서 눌러 주세요` };
}
export async function signInWith(provider: Provider) {
  const sb = await getClient();
  if (!sb) return;
  await sb.auth.signInWithOAuth({ provider, options: { redirectTo: redirectUrl() } });
}
export async function signOut() {
  const sb = await getClient();
  await sb?.auth.signOut();
}
export async function setNickname(name: string): Promise<boolean> {
  const sb = await getClient();
  const n = name.trim().slice(0, 20);
  if (!sb || state.status !== 'signedIn' || !n) return false;
  const { error } = await sb.from('profiles').update({ nickname: n }).eq('id', state.userId!);
  if (!error) set({ ...state, nickname: n });
  return !error;
}
/** 계정 삭제 (서버 함수가 로그인 토큰을 확인하고 그 사람만 지운다) */
export async function deleteAccount(): Promise<boolean> {
  const sb = await getClient();
  if (!sb || state.status !== 'signedIn') return false;
  const { data, error } = await sb.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  if (error || !data?.ok) return false;
  await sb.auth.signOut();
  return true;
}
