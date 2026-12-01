// Supabase 클라이언트: 서버 설정이 있을 때만, 처음 필요할 때 받아서 만든다 (안 쓰는 사람은 내려받지 않는다)
import type { SupabaseClient } from '@supabase/supabase-js';
import { SERVER, serverEnabled } from './config';

let pending: Promise<SupabaseClient | null> | null = null;
export function getClient(): Promise<SupabaseClient | null> {
  if (!serverEnabled()) return Promise.resolve(null);
  pending ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SERVER.url, SERVER.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true, // 이메일 링크 · 소셜 로그인에서 돌아오면 주소의 코드로 로그인을 끝낸다
      flowType: 'pkce', // 주소에 토큰을 그대로 싣지 않는 방식
      storageKey: 'zto.auth',
    },
  })).catch(() => { pending = null; return null; });
  return pending;
}
