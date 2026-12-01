import { describe, expect, it } from 'vitest';
import { decideSync } from './syncRules';

const memo = (rev: number | null, dirty: boolean, uid = 'u1') => ({ uid, rev, dirty, syncedAt: 0 });
describe('클라우드 저장 맞추기 규칙', () => {
  it('한쪽에만 있으면 그쪽으로', () => {
    expect(decideSync({ hasLocal: true, cloudRev: null, memo: null, uid: 'u1' })).toBe('push');
    expect(decideSync({ hasLocal: false, cloudRev: 3, memo: null, uid: 'u1' })).toBe('pull');
    expect(decideSync({ hasLocal: false, cloudRev: null, memo: null, uid: 'u1' })).toBe('none');
  });
  it('이 기기가 마지막으로 맞춘 그대로면: 바뀐 게 있으면 올리고, 없으면 그대로', () => {
    expect(decideSync({ hasLocal: true, cloudRev: 5, memo: memo(5, true), uid: 'u1' })).toBe('push');
    expect(decideSync({ hasLocal: true, cloudRev: 5, memo: memo(5, false), uid: 'u1' })).toBe('none');
  });
  it('다른 기기에서 바뀌었으면: 이 기기 변경이 없으면 받고, 둘 다 바뀌었으면 물어본다', () => {
    expect(decideSync({ hasLocal: true, cloudRev: 7, memo: memo(5, false), uid: 'u1' })).toBe('pull');
    expect(decideSync({ hasLocal: true, cloudRev: 7, memo: memo(5, true), uid: 'u1' })).toBe('ask');
  });
  it('처음 로그인하거나 다른 계정으로 맞추던 기기면 둘 다 있을 때 덮어쓰지 않고 물어본다', () => {
    expect(decideSync({ hasLocal: true, cloudRev: 2, memo: null, uid: 'u1' })).toBe('ask');
    expect(decideSync({ hasLocal: true, cloudRev: 2, memo: memo(2, false, 'u2'), uid: 'u1' })).toBe('ask');
  });
});
