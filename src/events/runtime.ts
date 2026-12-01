// 이벤트 실행: 지금 켜진 이벤트를 고르고(기간 · 요일 · 서버 설정), 게임이 묻는 곳(보너스 · 뽑기 · 하루 한 번 우편)에 답한다.
// 게임 쪽에서 이벤트를 아는 곳은 이 파일의 함수 넷뿐이다: eventBonus · rateUpPick · runEventDaily · activeEvents
import type { BonusKind, GameState, Reward } from '../game/types';
import { dateKey, now } from '../game/clock';
import { EVENTS } from './registry';
import type { EventConfig, EventDef } from './types';

export interface RemoteRow { id: string; enabled: boolean; starts_at: string | null; ends_at: string | null; config: Record<string, unknown> }
const K_CACHE = 'zto.events.v1';
let remote: Map<string, RemoteRow> = loadCache();
function loadCache(): Map<string, RemoteRow> {
  try { const a = JSON.parse(localStorage.getItem(K_CACHE) ?? '[]') as RemoteRow[]; return new Map(a.map((r) => [r.id, r])); } catch { return new Map(); }
}
/** 서버에서 받은 이벤트 설정을 쓴다 (오프라인이어도 마지막으로 받은 값으로 돌게 기기에 남긴다) */
export function setRemoteEvents(rows: RemoteRow[]) {
  remote = new Map(rows.map((r) => [r.id, r]));
  try { localStorage.setItem(K_CACHE, JSON.stringify(rows)); } catch { /* 저장 공간 */ }
}
/** 시험용 */
export function clearRemoteEvents() { remote = new Map(); }

export interface ActiveEvent { def: EventDef; cfg: EventConfig; starts?: number; ends?: number }
const ms = (iso?: string | null) => (iso ? Date.parse(iso) : undefined);
function merge(def: EventDef): ActiveEvent & { enabled: boolean } {
  const r = remote.get(def.id);
  const cfg: EventConfig = { ...def.config };
  // 서버 수치는 기본값과 같은 종류(숫자 · 글자 · 목록)일 때만 받는다
  if (r) for (const [k, v] of Object.entries(r.config ?? {})) {
    const d = def.config[k];
    if (d === undefined) continue;
    if (Array.isArray(d) ? Array.isArray(v) && v.every((x) => typeof x === 'string') : typeof v === typeof d) cfg[k] = v as EventConfig[string];
  }
  return { def, cfg, enabled: r ? r.enabled : def.defaults.enabled, starts: r ? ms(r.starts_at) : ms(def.defaults.starts), ends: r ? ms(r.ends_at) : ms(def.defaults.ends) };
}
/** 지금(게임 시계) 켜져 있는 이벤트 */
export function activeEvents(at = now()): ActiveEvent[] {
  const day = new Date(at).getDay();
  return EVENTS.map(merge).filter((e) => e.enabled && (e.starts === undefined || at >= e.starts) && (e.ends === undefined || at < e.ends) && (!e.def.days?.(e.cfg) || e.def.days(e.cfg)!.includes(day)));
}

/** 보너스: 켜진 이벤트들의 합 */
export function eventBonus(kind: BonusKind, at = now()) {
  let b = 0;
  for (const e of activeEvents(at)) b += e.def.hooks.bonus?.(kind, e.cfg) ?? 0;
  return b;
}
/** 뽑기 확률업: 뽑힌 등급의 후보(ids) 중 픽업 대상이 있으면 share 확률로 그중에서 */
export function rateUpPick(pool: 'fan' | 'cos', ids: string[], rnd: () => number, at = now()): string {
  for (const e of activeEvents(at)) {
    const ru = e.def.hooks.rateUp?.(e.cfg);
    if (!ru || ru.pool !== pool) continue;
    const hit = ids.filter((id) => ru.ids.includes(id));
    if (hit.length && rnd() < ru.share) return hit[Math.floor(rnd() * hit.length)];
  }
  return ids[Math.floor(rnd() * ids.length)];
}
/** 하루 한 번(실제 날짜): 이벤트 우편. 같은 날 다시 불러도 한 번만. mail 은 게임이 넘겨준다 (이벤트는 게임 로직을 모른다) */
export function runEventDaily(s: GameState, mail: (s: GameState, id: string, title: string, from: string, reward: Reward) => void, at = now()) {
  const today = dateKey(at);
  s.eventDays ??= {};
  for (const e of activeEvents(at)) {
    const hook = e.def.hooks.dailyMail;
    if (!hook) continue;
    const key = `${e.def.id}@${e.starts ?? ''}`; // 같은 이벤트를 다음 시즌에 다시 열면 1일째부터
    const log = (s.eventDays[key] ??= { last: '', n: 0 });
    if (log.last === today) continue;
    const m = hook(e.cfg, log.n);
    log.last = today;
    if (!m) continue;
    log.n++;
    mail(s, `ev_${e.def.id}_${e.starts ?? 0}_${log.n}`, m.title, e.def.name, m.reward);
  }
}
