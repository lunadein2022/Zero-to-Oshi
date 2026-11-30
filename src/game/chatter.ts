// 방송 채팅 문장 고르기: 열린 채팅 팩(src/data/chatLines.ts, 방송인 레벨로 비율 해금)에서 상황에 맞는 칸을 골라 쓴다
import type { Bucket } from '../data/chatLines';
import { ANON_NAMES } from '../data/fans';
import { chatPacksOpen } from './level';
import { pick } from './store';
import type { GameState, Topic } from './types';

/** 이 방송에서 쓸 수 있는 문장들 (주제 팩은 그 주제 방송에서만) */
export function chatPool(s: GameState, b: Bucket, topic: Topic): string[] {
  const out: string[] = [];
  for (const p of chatPacksOpen(s)) if (!p.topic || p.topic === topic) out.push(...(p.lines[b] ?? []));
  return out;
}
/** 문장 하나. {name} 방송인 이름, {viewer} 다른 시청자 이름 */
export function chatLine(s: GameState, b: Bucket, topic: Topic, viewer?: string): string {
  const pool = chatPool(s, b, topic);
  const t = pool.length ? pick(s, pool) : 'ㅋㅋㅋ';
  return t.replaceAll('{name}', s.name || '방장').replaceAll('{viewer}', viewer ?? pick(s, ANON_NAMES));
}
