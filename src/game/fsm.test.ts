// 상태 머신 · 이벤트 버스
import { afterEach, describe, expect, it } from 'vitest';
import { clearBus, emit, on } from '../core/bus';
import { autoPlayDay, newAutoState } from './autoplay';
import { newGame } from './engine';
import { PHASE_FLOW, forcePhase, goPhase, invalidLog } from './fsm';
import type { Phase } from './types';

afterEach(() => { clearBus(); invalidLog.length = 0; });
const game = () => { const s = newGame({ name: '테스트', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.rng = 4242; s.noticeQueue = []; return s; };

describe('하루 진행 상태 머신', () => {
  it('봇이 60일을 플레이해도 표에 없는 전환이 한 번도 없다', () => {
    const s = game(); const st = newAutoState();
    const seen = new Set<string>();
    on('phase:change', (e) => { if (!e.forced) seen.add(`${e.from}>${e.to}`); });
    for (let d = 0; d < 60; d++) autoPlayDay(s, { fav: 'talk' }, st);
    expect(invalidLog).toEqual([]);
    for (const t of seen) { const [a, b] = t.split('>') as Phase[]; expect(PHASE_FLOW[a], t).toContain(b); }
    expect(seen.has('day>live') && seen.has('live>recap') && seen.has('recap>day')).toBe(true);
    expect([...seen].some((t) => t.includes('evening') || t.includes('night'))).toBe(false); // 실제 시간: 저녁 · 밤 단계는 없다
  });
  it('실제 시간: 홈(낮) → 라이브 → 결산 → 홈, 에너지가 되면 하루에 여러 번', () => {
    const s = game(); const st = newAutoState();
    autoPlayDay(s, { fav: 'talk' }, st);
    const order: Phase[] = [];
    on('phase:change', (e) => order.push(e.to));
    autoPlayDay(s, { fav: 'talk' }, st);
    expect(order.slice(0, 3)).toEqual(['live', 'recap', 'day']);
    expect(order.filter((p) => p === 'live').length).toBeGreaterThanOrEqual(2);
    expect(order.at(-1)).toBe('day');
  });
  it('잘못된 전환은 막지 않되 기록하고 알린다, 강제 전환은 이유를 남긴다', () => {
    const s = game(); s.phase = 'day';
    const bad: string[] = []; const forced: string[] = [];
    on('phase:invalid', (e) => bad.push(`${e.from}>${e.to}`));
    on('phase:change', (e) => { if (e.forced) forced.push(e.forced); });
    goPhase(s, 'recap');
    expect(s.phase).toBe('recap');
    expect(bad).toEqual(['day>recap']);
    expect(invalidLog).toHaveLength(1);
    forcePhase(s, 'studio', '테스트');
    expect(forced).toEqual(['테스트']);
  });
});

describe('이벤트 버스', () => {
  it('구독 · 해제, 구독자 하나가 실패해도 나머지는 받는다', () => {
    const got: number[] = [];
    const off = on('level:up', (e) => got.push(e.to));
    on('level:up', () => { throw new Error('구독자 오류'); });
    on('level:up', (e) => got.push(e.to * 10));
    const err = console.error; console.error = () => {};
    emit('level:up', { from: 1, to: 2, tierUp: false });
    off();
    emit('level:up', { from: 2, to: 3, tierUp: false });
    console.error = err;
    expect(got).toEqual([2, 20, 30]);
  });
  it('게임 로직이 레벨업 · 방송 시작/종료를 알린다', () => {
    const s = game(); const st = newAutoState();
    const ev: string[] = [];
    on('live:start', () => ev.push('start')); on('live:finish', (e) => ev.push('finish:' + e.grade)); on('level:up', () => ev.push('lv'));
    autoPlayDay(s, { fav: 'talk' }, st);
    expect(ev[0]).toBe('start');
    expect(ev.some((x) => x.startsWith('finish:'))).toBe(true);
    expect(ev).toContain('lv');
  });
});

describe('사운드 매니저', () => {
  it('장면과 단계로 배경음악을 고른다 (예전 App 규칙과 같음)', async () => {
    const { bgmFor } = await import('../managers/soundManager');
    expect(bgmFor('title', 'live')).toBe('room');
    expect(bgmFor('finale', 'studio')).toBe('finale');
    expect(bgmFor('silent', 'day')).toBe('');
    expect(bgmFor('game', 'live')).toBe('live');
    expect(bgmFor('game', 'evening')).toBe('room');
  });
  it('외출 · 합방 · 위기 곡: 방송 · 합방이 외출 · 위기보다 먼저, 타이틀은 언제나 기본 곡', async () => {
    const { bgmFor } = await import('../managers/soundManager');
    expect(bgmFor('game', 'day', 'outing')).toBe('street');
    expect(bgmFor('game', 'collab', null)).toBe('collab');
    expect(bgmFor('game', 'day', 'crisis')).toBe('crisis');
    expect(bgmFor('game', 'live', 'crisis')).toBe('live');
    expect(bgmFor('game', 'collab', 'outing')).toBe('collab');
    expect(bgmFor('title', 'day', 'outing')).toBe('room');
  });
});

describe('소리는 사운드 매니저만', () => {
  it('화면 코드(src/ui)는 소리 모듈을 직접 부르지 않는다 (cue · voice 이벤트로만)', () => {
    const files = import.meta.glob('/src/ui/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const bad = Object.entries(files).filter(([, src]) => /managers\/audio|from '\.\/sound'|\bsfx\./.test(src)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
  it('효과음 이벤트는 매니저가 받아 낸다', async () => {
    const { CUES } = await import('../managers/soundManager');
    const names = ['tap', 'chat', 'hit', 'miss', 'block', 'follow', 'tip', 'combo', 'perfect', 'good', 'card', 'raid', 'levelup', 'grade', 'coin', 'mission', 'live', 'blip', 'gachaSpin', 'boing', 'shower', 'ssr',
      'rPerfect', 'rGreat', 'rGood', 'rMiss', 'mPop', 'mBlast', 'mFail', 'tRight', 'tWrong', 'tClear', 'burst', 'drum', 'rHit',
      'toon', 'smack', 'collect', 'redeem', 'bonus', 'pop', 'slam', 'reveal', 'swipe', 'fanfare', 'victory'];
    expect(Object.keys(CUES).sort()).toEqual(names.sort());
  });
});
