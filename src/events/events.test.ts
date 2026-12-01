import { afterEach, describe, expect, it } from 'vitest';
import { activeEvents, clearRemoteEvents, eventBonus, rateUpPick, runEventDaily, setRemoteEvents } from './runtime';
import { EVENTS } from './registry';
import type { GameState, Reward } from '../game/types';

const SAT = Date.parse('2026-12-05T12:00:00+09:00'), MON = Date.parse('2026-12-07T12:00:00+09:00');
const row = (id: string, config: Record<string, unknown> = {}, starts: string | null = null, ends: string | null = null, enabled = true) => ({ id, enabled, starts_at: starts, ends_at: ends, config });
afterEach(() => clearRemoteEvents());

describe('이벤트 모듈', () => {
  it('id 가 겹치지 않고 서버 id 규칙(영소문자 · 숫자 · _ -)을 지킨다', () => {
    const ids = EVENTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_-]{2,40}$/);
  });
  it('서버가 켜지 않으면 아무 이벤트도 돌지 않는다 (테스트 · 밸런스 봇에 영향 없음)', () => {
    expect(activeEvents(SAT)).toEqual([]);
    expect(eventBonus('xp', SAT)).toBe(0);
  });
  it('주말 부스트: 켜면 토 · 일에만, 서버 수치로', () => {
    setRemoteEvents([row('weekend_xp', { xp: 0.3 })]);
    expect(eventBonus('xp', SAT)).toBeCloseTo(0.3);
    expect(eventBonus('xp', MON)).toBe(0);
  });
  it('기간 밖이면 꺼지고, 종류가 다른 서버 수치는 무시한다', () => {
    setRemoteEvents([row('weekend_xp', { xp: 'lots' }, '2026-12-06T00:00:00+09:00', '2026-12-07T00:00:00+09:00')]);
    expect(eventBonus('xp', SAT)).toBe(0);
    expect(eventBonus('xp', Date.parse('2026-12-06T12:00:00+09:00'))).toBeCloseTo(0.5);
  });
  it('픽업: 같은 등급 후보 중 지정한 팬이 share 확률로', () => {
    setRemoteEvents([row('pickup_fan', { ids: ['b'], share: 1 })]);
    let i = 0; const rnd = () => [0.1, 0.9][i++ % 2];
    expect(rateUpPick('fan', ['a', 'b', 'c'], rnd, SAT)).toBe('b');
    expect(rateUpPick('cos', ['a', 'b', 'c'], () => 0, SAT)).toBe('a'); // 다른 뽑기는 그대로
  });
  it('출석: 하루 한 번만 우편, 정한 날수가 지나면 끝', () => {
    setRemoteEvents([row('launch_attend', { days: 2 })]);
    const s = { } as GameState;
    const got: string[] = [];
    const mail = (_s: GameState, id: string, _t: string, _f: string, _r: Reward) => { got.push(id); };
    runEventDaily(s, mail, SAT); runEventDaily(s, mail, SAT + 3600_000);
    runEventDaily(s, mail, SAT + 86_400_000);
    runEventDaily(s, mail, SAT + 2 * 86_400_000);
    expect(got).toHaveLength(2);
  });
});
