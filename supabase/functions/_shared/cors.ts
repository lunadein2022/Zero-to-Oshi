// 웹 앱(GitHub Pages 등)에서 부를 수 있게 허용할 주소. 비밀이 아니다. 배포 주소가 바뀌면 ALLOWED_ORIGINS 환경 변수로 바꾼다
const allowed = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://lunadein2022.github.io,http://localhost:5173')
  .split(',').map((s) => s.trim()).filter(Boolean);

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
