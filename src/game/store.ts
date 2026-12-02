import type { GameState, Meta, Snapshot } from './types';
import { initV3 } from './progress';
import { migratePoints } from './spend';
import { enterCrisis } from './crisis';
import { forcePhase } from './fsm';

// ===== 저장된 난수 (mulberry32) =====
export function rand(s: { rng: number }): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(s: { rng: number }, min: number, max: number): number {
  return Math.floor(rand(s) * (max - min + 1)) + min;
}
export function pick<T>(s: { rng: number }, arr: T[]): T {
  return arr[Math.floor(rand(s) * arr.length)];
}
export function chance(s: { rng: number }, p: number): boolean {
  return rand(s) < p;
}

// ===== 같은 기기 저장 =====
const K_SAVE = 'zto.save.v1';
const K_META = 'zto.meta.v1';
const K_SNAP = 'zto.snaps.v1';
const K_BACKUP = 'zto.save.backup';

export const SAVE_VERSION = 3;

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(K_SAVE);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (s.version === 1) migrate1(s);
    if (s.version === 2) { initV3(s); s.version = 3; }
    if (s.version === 3) initV3(s);
    migratePoints(s); // 🎟️ P → ⭐ (3.56)
    noticeV310(s);
    migrateEnding(s);
    if (s.version !== SAVE_VERSION) {
      localStorage.setItem(K_BACKUP, raw); // 예전 버전은 복사본 보존
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

// v3.11 엔딩 제거: 배드엔딩에서 멈춘 세이브는 위기 상태로, 트루엔딩 세이브는 데뷔 편 완료로 이어서 한다
function migrateEnding(s: GameState) {
  const e = s.ending;
  if (!e) return;
  s.ending = null;
  if (e.kind === 'bad') enterCrisis(s, e.id);
  else s.finaleDone = true;
}

// v3.10 규칙 변경 안내: 꾸미기를 가진 기존 세이브에 한 번만 띄운다 (세이브에 표시를 남긴다)
function noticeV310(s: GameState) {
  if (s.flags.includes('notice_v310') || !Object.keys(s.wardrobe ?? {}).length) return;
  s.flags.push('notice_v310');
  s.noticeQueue.push({
    id: 'v310_cos', title: '꾸미기 효과 조정 안내', art: 'prop_gift',
    body: '꾸미기(마이크·배경·룩) 효과가 설명보다 훨씬 크게 적용되던 오류를 고쳤어요.\n이제 목록에 적힌 % 만큼만 올라가고, 룩 보너스는 그 캐릭터로 플레이할 때만 적용돼요.\n\n그 대신 방송 중 채팅에 뜬 후원 금액은 이제 그대로 수익에 들어와요.',
  });
}

function migrate1(s: GameState) {
  const m = (o: string) => (o === 'tech' ? 'mint' : o === 'gothic' ? 'luna' : o) as GameState['outfit'];
  s.outfit = m(s.outfit);
  s.outfitsOwned = [s.outfit];
  s.logs.forEach((l) => (l.outfit = m(l.outfit)));
  s.clips.forEach((c) => (c.outfit = m(c.outfit)));
  s.missions = [];
  s.missionLog = [];
  s.challengeNext = false;
  s.live = null;
  if (s.phase === 'live') forcePhase(s, 'studio', '세이브 복구: 방송 중에 꺼짐');
  s.version = 2;
}
/** 저장할 때마다 알림을 받을 곳 (클라우드 저장 등). 게임 로직은 누가 듣는지 모른다 */
const saveListeners = new Set<(s: GameState) => void>();
export function onSaved(fn: (s: GameState) => void) { saveListeners.add(fn); return () => { saveListeners.delete(fn); }; }
/** silent: 알리지 않는다 (클라우드에서 받은 것을 쓸 때 다시 올리지 않게) */
export function saveGame(s: GameState | null, opts: { silent?: boolean } = {}) {
  try {
    if (!s) localStorage.removeItem(K_SAVE);
    else localStorage.setItem(K_SAVE, JSON.stringify(s));
  } catch {
    /* 저장 공간 부족 등은 무시 */
  }
  if (s && !opts.silent) for (const fn of saveListeners) { try { fn(s); } catch { /* 듣는 쪽 오류가 저장을 막지 않게 */ } }
}

export const DEFAULT_META: Meta = {
  endingsSeen: [],
  immune: [],
  rewinds: 0,
  settings: { speed: 1, autoPlay: false, reduceMotion: false, bigSubtitle: false, sound: true },
};

export function loadMeta(): Meta {
  try {
    const raw = localStorage.getItem(K_META);
    if (!raw) return structuredClone(DEFAULT_META);
    const m = JSON.parse(raw) as Meta;
    return { ...structuredClone(DEFAULT_META), ...m, settings: { ...DEFAULT_META.settings, ...m.settings } };
  } catch {
    return structuredClone(DEFAULT_META);
  }
}
export function saveMeta(m: Meta) {
  try {
    localStorage.setItem(K_META, JSON.stringify(m));
  } catch {
    /* noop */
  }
}

export function loadSnaps(): Snapshot[] {
  try {
    return JSON.parse(localStorage.getItem(K_SNAP) || '[]') as Snapshot[];
  } catch {
    return [];
  }
}
export function saveSnaps(list: Snapshot[]) {
  try {
    localStorage.setItem(K_SNAP, JSON.stringify(list));
  } catch {
    // 용량 초과 시 오래된 주차 분기점부터 정리
    const trimmed = list.filter((x, i) => x.id.startsWith('ch') || i > list.length - 4);
    try {
      localStorage.setItem(K_SNAP, JSON.stringify(trimmed));
    } catch {
      /* noop */
    }
  }
}

export function wipeAll() {
  [K_SAVE, K_SNAP].forEach((k) => localStorage.removeItem(k));
}

// ── 백업/복원 (서버 없이 코드·파일로 데이터 이전) ──
export function exportAll(): string {
  const o: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('zto.')) o[k] = localStorage.getItem(k)!;
  }
  return 'ZTO1:' + btoa(unescape(encodeURIComponent(JSON.stringify({ t: Date.now(), d: o }))));
}
export function importAll(code: string): boolean {
  try {
    const t = code.trim();
    if (!t.startsWith('ZTO1:')) return false;
    const j = JSON.parse(decodeURIComponent(escape(atob(t.slice(5)))));
    if (!j?.d || !j.d['zto.save.v1']) return false;
    const cur = localStorage.getItem('zto.save.v1');
    if (cur) localStorage.setItem('zto.save.before_import', cur);
    Object.entries(j.d as Record<string, string>).forEach(([k, v]) => k.startsWith('zto.') && localStorage.setItem(k, v));
    return true;
  } catch { return false; }
}
export async function keepStorage() {
  try { await navigator.storage?.persist?.(); } catch { /* noop */ }
}
