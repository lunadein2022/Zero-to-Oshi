// 서버(Supabase) 설정. 값은 빌드할 때 환경 변수로 넣는다 (.env.local · GitHub 저장소 Variables).
// - VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY: 공개해도 되는 값이다(웹 앱에 그대로 들어간다). 보호는 DB 의 RLS 가 한다.
// - service_role 키는 여기에 절대 넣지 않는다 (엣지 함수에서만).
// 값이 없으면 서버 기능은 통째로 꺼지고, 게임은 예전처럼 기기에만 저장하며 그대로 돈다.
export type Provider = 'google' | 'kakao' | 'apple';
const PROVIDERS: Provider[] = ['google', 'kakao', 'apple'];
const env = import.meta.env;
export const SERVER = {
  url: (env.VITE_SUPABASE_URL as string | undefined)?.trim() || '',
  anonKey: (env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
  /** 대시보드에서 켠 소셜 로그인만 적는다 (예: "google,kakao"). 비어 있으면 이메일 링크 로그인만 */
  providers: ((env.VITE_AUTH_PROVIDERS as string | undefined) ?? '').split(',').map((s) => s.trim()).filter((s): s is Provider => PROVIDERS.includes(s as Provider)),
};
export const serverEnabled = () => !!(SERVER.url && SERVER.anonKey);
/** 로그인 뒤 돌아올 주소: 지금 게임 주소 (대시보드 Redirect URLs 에 등록돼 있어야 한다) */
export const redirectUrl = () => `${location.origin}${location.pathname}`;
