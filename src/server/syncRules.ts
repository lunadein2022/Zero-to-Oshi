// 클라우드 저장 규칙 (서버 없이 시험할 수 있게 순수 함수로)
export interface SaveSummary { lv: number; day: number; followers: number; chapter: number; outfit: string; name: string; savedAt: number }
export interface SyncMemo { uid: string; rev: number | null; dirty: boolean; syncedAt: number }
export type SyncDecision = 'none' | 'push' | 'pull' | 'ask';

/**
 * 로그인했을 때(또는 앱을 열었을 때) 무엇을 할지.
 * - 클라우드에 없으면 올린다 / 이 기기에 없으면 받는다
 * - 이 기기가 마지막으로 맞춘 뒤 클라우드가 그대로면: 이 기기에서 바뀐 게 있으면 올리고, 없으면 할 일 없음
 * - 클라우드가 다른 기기에서 바뀌었으면: 이 기기에 안 올린 변경이 없으면 받고, 있으면 물어본다 (둘 다 바뀜)
 * - 다른 계정으로 맞추던 기기면(uid 다름) 둘 다 있을 때 물어본다
 */
export function decideSync(o: { hasLocal: boolean; cloudRev: number | null; memo: SyncMemo | null; uid: string }): SyncDecision {
  const { hasLocal, cloudRev, memo, uid } = o;
  if (cloudRev === null) return hasLocal ? 'push' : 'none';
  if (!hasLocal) return 'pull';
  if (!memo || memo.uid !== uid || memo.rev === null) return 'ask';
  if (memo.rev === cloudRev) return memo.dirty ? 'push' : 'none';
  return memo.dirty ? 'ask' : 'pull';
}
