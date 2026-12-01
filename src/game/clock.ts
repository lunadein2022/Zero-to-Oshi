// 게임 시계: 실제 시간(ms). 레슨 연구 · 에너지 회복 · 하루 바뀜이 모두 이 시계를 쓴다.
// 테스트와 자동 플레이 봇은 advanceClock 으로 시간을 앞당긴다 (실제 게임에서는 늘 0)
let offset = 0;
export const now = () => Date.now() + offset;
export function advanceClock(ms: number) { offset += ms; }
export function resetClock() { offset = 0; }
/** 그 시각의 '날짜 키' (현지 시간 기준 YYYY-M-D). 하루는 실제 날짜가 바뀔 때 넘어간다 */
export function dateKey(ms = now()) { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
/** 두 시각 사이에 지난 날짜 수 (현지 자정 기준) */
export function daysBetween(a: number, b: number) {
  const da = new Date(a), db = new Date(b);
  const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate()), ub = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
  return Math.round((ub - ua) / 86_400_000);
}
/** 남은 시간 표시: 2일 3시간 / 3:12:05 / 45초 */
export function fmtLeft(ms: number) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (d) return `${d}일 ${h}시간`;
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (m) return `${m}:${String(s).padStart(2, '0')}`;
  return `${s}초`;
}
/** 걸리는 시간 표시: 5분 · 2시간 · 1일 */
export function fmtDur(min: number) {
  if (min >= 1440) return `${Math.round((min / 1440) * 10) / 10}일`;
  if (min >= 60) return `${Math.round((min / 60) * 10) / 10}시간`;
  return `${min}분`;
}
