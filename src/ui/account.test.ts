import { describe, expect, it } from 'vitest';
import { cleanReward } from './Account';

describe('서버 우편 보상 거르기', () => {
  it('아는 재화만, 0 이상 정수, 너무 큰 값은 자른다', () => {
    expect(cleanReward({ stars: 100.7, tickets: -3, hacked: 999, money: 1e12, hearts: 'x' })).toEqual({ stars: 100, money: 100_000_000 });
    expect(cleanReward({ shards: 5e9 })).toEqual({ shards: 100_000 });
  });
});
