// 실시간 합방 규칙: 메모리 통로(브로커 흉내)로 두 기기를 붙여 본다
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Json, Transport } from '../net/transport';
import { Lobby, PVP, Room, cleanProfile, type Match, type PvpProfile } from './pvp';

/** 같은 주제를 구독한 모두에게 (자기 자신 포함, MQTT 브로커처럼). drop 이면 그 종류 메시지를 한 번 버린다 */
function hub() {
  const subs: { topic: string; fn: (m: Json) => void }[] = [];
  const dropOnce = new Set<string>();
  const make = (): Transport => ({
    name: 'mem',
    publish: (topic, msg) => {
      const m = JSON.parse(JSON.stringify(msg)) as Json;
      if (dropOnce.has(String(m.t))) { dropOnce.delete(String(m.t)); return; }
      for (const s of [...subs]) if (s.topic === topic) s.fn(m);
    },
    subscribe: (topic, fn) => { const s = { topic, fn }; subs.push(s); return () => { subs.splice(subs.indexOf(s), 1); }; },
    close: () => {},
  });
  return { make, dropOnce };
}
const prof = (id: string, name: string): PvpProfile => ({ id, name, char: 'luna', lv: 3, followers: 100 });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('대기실', () => {
  it('서로 보이고, 빠른 매칭을 누른 둘이 같은 방 · 같은 문제로 묶인다 (방장은 한 명)', () => {
    const h = hub();
    const a = new Lobby(h.make(), prof('aaa', '루나'), () => Date.now());
    const b = new Lobby(h.make(), prof('bbb', '모모'), () => Date.now());
    const got: Match[] = [];
    a.onMatch = (m) => got.push(m); b.onMatch = (m) => got.push(m);
    a.start(); b.start();
    vi.advanceTimersByTime(PVP.helloEvery + 10);
    expect(a.online().map((x) => x.p.name)).toEqual(['모모']);
    expect(b.online().map((x) => x.p.name)).toEqual(['루나']);
    a.setQueue(true); b.setQueue(true);
    vi.advanceTimersByTime(PVP.helloEvery + 10);
    expect(got).toHaveLength(2);
    expect(got[0].room).toBe(got[1].room);
    expect(got[0].seed).toBe(got[1].seed);
    expect(got.filter((m) => m.host)).toHaveLength(1);
    expect(a.queue || b.queue).toBe(false);
  });
  it('도전 신청: 수락하면 방으로, 거절하면 알림', () => {
    const h = hub();
    const a = new Lobby(h.make(), prof('aaa', '루나'));
    const b = new Lobby(h.make(), prof('bbb', '모모'));
    let inv: string | null = null; let declined = '';
    b.onInvite = (_p, i) => { inv = i; };
    a.onDecline = (from) => { declined = from; };
    a.start(); b.start();
    a.invite('bbb');
    expect(inv).not.toBeNull();
    b.decline('aaa', inv!);
    expect(declined).toBe('bbb');
    const got: Match[] = [];
    a.onMatch = (m) => got.push(m); b.onMatch = (m) => got.push(m);
    a.invite('bbb');
    b.accept(prof('aaa', '루나'), inv!);
    expect(got).toHaveLength(2);
  });
  it('12초 넘게 소식 없는 사람은 목록에서 빠지고, 이상한 프로필은 무시한다', () => {
    const h = hub();
    const a = new Lobby(h.make(), prof('aaa', '루나'));
    const b = new Lobby(h.make(), prof('bbb', '모모'));
    a.start(); b.start();
    expect(a.online()).toHaveLength(1);
    b.stop();
    expect(a.online()).toHaveLength(0);
    expect(cleanProfile({ id: 'x', name: 1 })).toBeNull();
    expect(cleanProfile({ id: 'x'.repeat(50), name: '가'.repeat(40), char: 'luna', lv: 2.7, followers: -3 })).toEqual({ id: 'x'.repeat(24), name: '가'.repeat(16), char: 'luna', lv: 2, followers: 0 });
  });
});

describe('방 (3라운드)', () => {
  const pair = () => {
    const h = hub();
    const m: Match = { room: 'r1', seed: 42, opp: prof('bbb', '모모'), host: true };
    const a = new Room(h.make(), 'aaa', m);
    const b = new Room(h.make(), 'bbb', { ...m, opp: prof('aaa', '루나'), host: false });
    const goes: string[] = [];
    a.onGo = (r) => goes.push(`a${r}`); b.onGo = (r) => goes.push(`b${r}`);
    a.start(); b.start();
    return { h, a, b, goes };
  };
  it('둘 다 준비하면 같이 시작하고, 둘 다 끝나야 다음 라운드. 2판 먼저 이기면 끝', () => {
    const { a, b, goes } = pair();
    expect(a.seedFor(1)).toBe(b.seedFor(1));
    a.setReady(); expect(goes).toEqual([]);
    b.setReady(); expect(goes.sort()).toEqual(['a0', 'b0']);
    a.progress(50, 7); expect(b.opp.score).toBe(50); expect(b.opp.combo).toBe(7);
    a.finishRound(80, 12);
    expect(a.round).toBe(0); // 상대가 아직
    b.finishRound(60, 3);
    expect(a.round).toBe(1); expect(b.round).toBe(1);
    expect(a.wins()).toEqual([1, 0]); expect(b.wins()).toEqual([0, 1]);
    a.setReady(); b.setReady(); a.finishRound(70, 0); b.finishRound(65, 0);
    expect(a.over()).toBe(true); expect(b.over()).toBe(true);
    expect(a.topic).toBe('talk'); // 3라운드는 안 한다
  });
  it('준비 · 점수 메시지를 놓쳐도 다음 ping 에서 맞춘다', () => {
    const { h, a, b, goes } = pair();
    h.dropOnce.add('ready');
    b.setReady(); a.setReady();
    vi.advanceTimersByTime(PVP.pingEvery + 10);
    expect(goes.sort()).toEqual(['a0', 'b0']);
    h.dropOnce.add('done');
    a.finishRound(90, 0); b.finishRound(10, 0);
    vi.advanceTimersByTime(PVP.pingEvery + 10);
    expect(b.them).toEqual([90]); expect(b.round).toBe(1);
  });
  it('상대가 나가거나 15초 동안 소식이 없으면 끊긴 것으로 본다', () => {
    const { a, b } = pair();
    b.stop();
    expect(a.gone).toBe(true);
    const p2 = pair();
    p2.b.stop(false); // 말없이 사라짐
    vi.advanceTimersByTime(PVP.dropAfter + PVP.pingEvery * 2);
    expect(p2.a.gone).toBe(true);
    expect(p2.a.over()).toBe(true);
  });
});
