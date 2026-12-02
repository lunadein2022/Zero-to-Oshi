// 1단계 정리: 단순 알림 한 장에 묶기 · DM 모두 읽음
import { describe, expect, it } from 'vitest';
import { newGame, plainRun, resolvePlainNotices } from './engine';
import { readAllDms, unreadDms } from './fanmail';
import type { GameState } from './types';

const fresh = (): GameState => newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });

describe('📰 오늘의 소식', () => {
  it('그림 · 선택지 없는 알림만 앞에서부터 묶고, 이야기(그림) · 선택지 알림은 따로 남긴다', () => {
    const s = fresh();
    s.noticeQueue = [
      { id: 'a', title: 'A', body: 'a' },
      { id: 'b', title: 'B', body: 'b' },
      { id: 'c', title: 'C', body: 'c', art: 'bg_stage' },
      { id: 'd', title: 'D', body: 'd' },
    ];
    expect(plainRun(s)).toBe(2);
    resolvePlainNotices(s, plainRun(s));
    expect(s.noticeQueue.map((n) => n.id)).toEqual(['c', 'd']);
    expect(plainRun(s)).toBe(0);
    s.noticeQueue = [{ id: 'q', title: 'Q', body: 'q', choices: [{ label: '1' }] }];
    expect(plainRun(s)).toBe(0);
  });
});

describe('💌 DM 모두 읽음', () => {
  it('안 읽은 DM이 0이 되고, 답장 기록은 그대로', () => {
    const s = fresh();
    s.dms = [
      { id: '1', day: 1, from: 'a', text: 'x', cat: 'general', read: false },
      { id: '2', day: 1, from: 'b', text: 'y', cat: 'general', read: false, reply: 0 },
    ] as GameState['dms'];
    expect(unreadDms(s)).toBe(2);
    readAllDms(s);
    expect(unreadDms(s)).toBe(0);
    expect(s.dms![1].reply).toBe(0);
  });
});
