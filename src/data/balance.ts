// 게임 밸런스 수치의 단일 출처: public/data/balance.json
// - 빌드할 때 이 JSON 을 기본값으로 묶는다 (테스트 · 밸런스 봇도 같은 값).
// - 게임을 켤 때 배포된 최신 balance.json 을 받아 같은 객체에 덮어쓴다 (loadBalance).
//   그래서 수치만 바꿀 때는 JSON 파일만 고쳐 올리면 되고 코드는 건드리지 않는다.
// 다른 모듈은 이 객체(또는 그 하위 객체)를 참조로 들고 있으므로, 덮어쓰기는 항상 '제자리'에서 한다.
import data from '../../public/data/balance.json';

export type Balance = typeof data;
export const BALANCE: Balance = data;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);

/** 같은 모양의 값만 제자리에서 덮어쓴다. 모르는 키 · 다른 타입은 무시하고 목록으로 돌려준다 */
export function mergeInto(target: Json, src: Json, path = ''): string[] {
  const skipped: string[] = [];
  for (const [k, v] of Object.entries(src)) {
    if (k.startsWith('_')) continue; // 설명
    const p = path ? `${path}.${k}` : k;
    const cur = target[k];
    if (cur === undefined) { skipped.push(`${p} (없는 키)`); continue; }
    if (Array.isArray(cur)) {
      if (!Array.isArray(v)) { skipped.push(`${p} (배열이어야 함)`); continue; }
      cur.splice(0, cur.length, ...v); // 참조 유지
    } else if (isObj(cur)) {
      if (!isObj(v)) { skipped.push(`${p} (객체여야 함)`); continue; }
      skipped.push(...mergeInto(cur, v, p));
    } else if (typeof cur !== typeof v) skipped.push(`${p} (${typeof cur} 이어야 함)`);
    else target[k] = v;
  }
  return skipped;
}

const listeners: (() => void)[] = [];
/** balance.json 을 새로 반영한 뒤 다시 계산해야 하는 곳 (예: 위기 정의) */
export function onBalanceChange(fn: () => void) { listeners.push(fn); }
export function applyBalance(src: unknown): string[] {
  if (!isObj(src)) return ['(객체가 아님)'];
  const skipped = mergeInto(BALANCE as unknown as Json, src);
  for (const fn of listeners) fn();
  return skipped;
}

/** 배포된 최신 balance.json 을 받아 반영한다. 실패하면 빌드 때 값 그대로 (오프라인 등) */
export async function loadBalance(timeoutMs = 2500): Promise<boolean> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    const res = await fetch(`${import.meta.env.BASE_URL}data/balance.json`, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) return false;
    const skipped = applyBalance(await res.json());
    if (skipped.length) console.warn('[balance] 무시한 값:', skipped);
    return true;
  } catch {
    return false;
  }
}
