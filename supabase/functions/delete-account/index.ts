// 계정 삭제 (앱 스토어 · 개인정보 규정상 앱 안에서 탈퇴할 수 있어야 한다).
// auth.users 를 지우려면 service_role 키가 필요해서, 웹 앱이 아니라 이 서버 함수에서만 한다.
// 순서: ① 요청한 사람의 로그인 토큰(JWT)을 Supabase 에 확인 ② 확인된 그 사람 id 만 지운다 (요청 본문의 id 는 믿지 않는다)
// 지우면 profiles · saves · save_history · mail_claims · weekly_scores 가 on delete cascade 로 같이 지워진다.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { cors, json } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'method' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json(req, { ok: false, reason: 'not_signed_in' }, 401);

  // ① 토큰 확인: 그 토큰으로 만든 클라이언트에게 '나는 누구?'를 묻는다
  const asUser = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: me, error } = await asUser.auth.getUser();
  if (error || !me?.user) return json(req, { ok: false, reason: 'not_signed_in' }, 401);

  // 실수로 누르지 않게: 본문에 confirm: "DELETE" 가 있어야 한다
  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== 'DELETE') return json(req, { ok: false, reason: 'confirm_required' }, 400);

  // ② 서버 권한으로 그 사람만 지운다
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { error: delErr } = await admin.auth.admin.deleteUser(me.user.id);
  if (delErr) return json(req, { ok: false, reason: 'delete_failed' }, 500);
  return json(req, { ok: true });
});
