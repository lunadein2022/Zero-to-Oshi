// 클라우드 저장: 기기 저장(localStorage)은 그대로 두고, 로그인하면 서버(saves 표)와 맞춘다.
// - 저장할 때마다 '안 올린 변경 있음'으로 표시하고, 잠시(20초) 모았다가 올린다. 앱을 내리면(화면 숨김) 바로 올린다
// - 다른 기기에서 먼저 저장했으면(revision 이 다르면) 덮어쓰지 않고 '충돌'로 알린다 → 화면에서 고른다
import type { GameState } from '../game/types';
import { myLevel } from '../game/level';
import { loadGame, onSaved, saveGame } from '../game/store';
import { account, onAccount } from './account';
import { getClient } from './client';
import { decideSync, type SaveSummary, type SyncMemo } from './syncRules';

const K_MEMO = 'zto.cloud.v1';
const SLOT = 0;
const DEBOUNCE = 20_000;

export interface CloudState { phase: 'off' | 'idle' | 'syncing' | 'conflict' | 'error'; at?: number; msg?: string; cloud?: SaveSummary | null; local?: SaveSummary | null }
let cs: CloudState = { phase: 'off' };
const subs = new Set<(c: CloudState) => void>();
const set = (c: Partial<CloudState>) => { cs = { ...cs, ...c }; subs.forEach((f) => f(cs)); };
export const cloud = () => cs;
export function onCloud(fn: (c: CloudState) => void) { subs.add(fn); fn(cs); return () => { subs.delete(fn); }; }

const readMemo = (): SyncMemo | null => { try { return JSON.parse(localStorage.getItem(K_MEMO) ?? 'null'); } catch { return null; } };
const writeMemo = (m: SyncMemo) => { try { localStorage.setItem(K_MEMO, JSON.stringify(m)); } catch { /* 저장 공간 */ } };

export function summaryOf(s: GameState): SaveSummary {
  return { lv: myLevel(s), day: s.day, followers: s.followers, chapter: s.chapter, outfit: s.outfit, name: (s.name || '').slice(0, 20), savedAt: Date.now() };
}

let timer = 0;
let blocked = false; // 충돌 중에는 자동으로 올리지 않는다
let latest: GameState | null = null;

/** 앱 시작 때 한 번: 저장 감시 · 로그인 상태 감시 */
export function startCloudSave() {
  onSaved((s) => {
    latest = s;
    const a = account();
    if (a.status !== 'signedIn') return;
    const m = readMemo();
    writeMemo({ uid: a.userId!, rev: m && m.uid === a.userId ? m.rev : null, dirty: true, syncedAt: m?.syncedAt ?? 0 });
    if (blocked) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void pushNow(); }, DEBOUNCE);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && readMemo()?.dirty && !blocked) void pushNow(); });
  let lastUid: string | undefined;
  onAccount((a) => {
    if (a.status === 'signedIn' && a.userId !== lastUid) { lastUid = a.userId; void reconcile(); }
    if (a.status !== 'signedIn') { lastUid = undefined; set({ phase: 'off' }); }
  });
}

async function fetchCloud(): Promise<{ rev: number; data: GameState; summary: SaveSummary } | null | undefined> {
  const sb = await getClient();
  if (!sb) return undefined;
  const { data, error } = await sb.from('saves').select('revision, data, summary').eq('slot', SLOT).maybeSingle();
  if (error) return undefined;
  return data ? { rev: data.revision as number, data: data.data as GameState, summary: data.summary as SaveSummary } : null;
}

/** 로그인 직후: 기기 저장과 클라우드를 비교해 올리기 · 받기 · 물어보기 */
export async function reconcile() {
  const a = account();
  if (a.status !== 'signedIn') return;
  set({ phase: 'syncing', msg: undefined });
  const c = await fetchCloud();
  if (c === undefined) { set({ phase: 'error', msg: '클라우드에 연결하지 못했어요' }); return; }
  const local = latest ?? loadGame();
  const d = decideSync({ hasLocal: !!local, cloudRev: c?.rev ?? null, memo: readMemo(), uid: a.userId! });
  if (d === 'push') await pushNow();
  else if (d === 'pull' && c) applyCloud(c.data, c.rev);
  else if (d === 'ask' && c && local) { blocked = true; set({ phase: 'conflict', cloud: c.summary, local: summaryOf(local) }); }
  else set({ phase: 'idle', at: Date.now() });
}

/** 지금 올리기. force: 충돌이어도 이 기기 것으로 덮어쓴다 (사용자가 골랐을 때) */
export async function pushNow(force = false): Promise<boolean> {
  const a = account();
  const s = latest ?? loadGame();
  const sb = await getClient();
  if (!sb || a.status !== 'signedIn' || !s) return false;
  window.clearTimeout(timer);
  const memo = readMemo();
  set({ phase: 'syncing' });
  const sum = summaryOf(s);
  const { data, error } = await sb.rpc('push_save', {
    p_slot: SLOT, p_data: s, p_base_revision: memo?.uid === a.userId ? memo?.rev ?? null : null,
    p_summary: sum, p_client_saved_at: new Date().toISOString(), p_force: force,
  });
  if (error) { set({ phase: 'error', msg: error.message.includes('too_large') ? '저장 데이터가 너무 커요' : '클라우드에 저장하지 못했어요' }); return false; }
  const r = data as { ok: boolean; reason?: string; revision?: number; summary?: SaveSummary };
  if (r.ok) {
    blocked = false;
    writeMemo({ uid: a.userId!, rev: r.revision!, dirty: false, syncedAt: Date.now() });
    set({ phase: 'idle', at: Date.now(), msg: undefined });
    return true;
  }
  if (r.reason === 'too_fast') { timer = window.setTimeout(() => { void pushNow(force); }, 3000); set({ phase: 'idle' }); return false; }
  if (r.reason === 'conflict') { blocked = true; set({ phase: 'conflict', cloud: r.summary ?? null, local: sum }); return false; }
  set({ phase: 'error', msg: '클라우드에 저장하지 못했어요' });
  return false;
}

/** 클라우드 것을 받아 이 기기에 쓰고 다시 시작한다 (이 기기 것은 예전 백업 칸에 남긴다) */
function applyCloud(data: GameState, rev: number) {
  const a = account();
  try { const cur = localStorage.getItem('zto.save.v1'); if (cur) localStorage.setItem('zto.save.before_cloud', cur); } catch { /* 저장 공간 */ }
  saveGame(data, { silent: true });
  writeMemo({ uid: a.userId!, rev, dirty: false, syncedAt: Date.now() });
  location.reload();
}
/** 충돌 고르기: 'cloud' 면 받아서 다시 시작, 'local' 이면 이 기기 것으로 덮어쓰기 */
export async function resolveConflict(pick: 'cloud' | 'local') {
  if (pick === 'local') { await pushNow(true); return; }
  const c = await fetchCloud();
  if (c) applyCloud(c.data, c.rev);
}
