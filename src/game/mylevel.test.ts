// 👑 내 레벨 · 별 상한 · 공방 상한 · ⚡ 보석 충전 · 레벨업 선물 · NPC 합방 Lv15
import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { advanceClock, now, resetClock } from './clock';
import { ML, buyEnergy, energyBlock, migrateMyLevel, ovLv, ovSkip, ovTick, ovUpBlock, ovUpStart } from './mylevel';
import { capBlock, ensureGrowth } from './growth';
import { grow } from './grow';
import { wsUpBlock } from './gear';
import { npcCollabOpen } from './collab';
import { CARD_IDS, CARD_DEF } from '../data/fans';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.money = 1e12; s.hearts = 1e9; s.stars = 1e9; s.gems = 1e6; s.shards = 1e4; return s; };

describe('👑 내 레벨', () => {
  it('조건(방송인 레벨 · 레슨 · 💰 · 💖 · ⭐)을 맞추면 레벨업, 시간이 지나야 오르고 💎로 바로 끝낼 수 있다', () => {
    resetClock();
    const s = fresh();
    expect(ovLv(s)).toBe(1);
    s.lv = 1; s.xp = 0;
    expect(ovUpBlock(s)).toMatch(/방송인/);
    s.lv = 6000; s.research = { done: Array.from({ length: 40 }, (_, i) => 'x' + i), active: [] };
    expect(ovUpStart(s, now())).toBe(true); // Lv2: 1분
    expect(ovLv(s)).toBe(1);
    advanceClock(ML.levels[1].min * 60_000 + 1);
    expect(ovTick(s, now())).toBe(true);
    expect(ovLv(s)).toBe(2);
    expect(s.mail.some((m) => m.id === 'mylv_2' && (m.reward.gems ?? 0) > 0)).toBe(true);
    expect(ovUpStart(s, now())).toBe(true);
    expect(ovSkip(s, now())).toBe(true);
    expect(ovLv(s)).toBe(3);
    resetClock();
  });
  it('예전 세이브는 지금 방송인 레벨 · 레슨으로 이미 맞춘 레벨까지', () => {
    const s = fresh(); delete s.myLv;
    s.lv = 6000; s.research = { done: ['a', 'b', 'c', 'd', 'e', 'f'], active: [] };
    migrateMyLevel(s);
    expect(ovLv(s)).toBe(10); // 레슨 6개면 Lv10 까지
  });
  it('뽑은 뒤 올린 별은 내 레벨까지, 공방도 내 레벨까지', () => {
    const s = fresh(); s.myLv = { lv: 1 };
    const id = CARD_IDS.find((x) => CARD_DEF[x].r === 'N')!;
    s.cards[id] = { lv: 1, n: 0 };
    const g = ensureGrowth(s, 'card', id, 'N');
    for (let k = 0; k < 5; k++) grow(s, 'card', id, 'lv');
    expect(grow(s, 'card', id, 'star')).toBe(true); // 1개는 OK
    for (let k = 0; k < 5; k++) grow(s, 'card', id, 'lv');
    expect(capBlock(s, g)).toMatch(/내 레벨/);
    expect(grow(s, 'card', id, 'star')).toBe(false);
    s.myLv = { lv: 2 };
    expect(grow(s, 'card', id, 'star')).toBe(true);
    s.myLv = { lv: 1 }; s.workshop = { lv: 1 }; s.lv = 6000;
    expect(wsUpBlock(s)).toMatch(/내 레벨/);
  });
});

describe('⚡ 보석 충전 · NPC 합방', () => {
  it('하루 3번, 💎 50 → 100 → 150, 가득이면 못 한다', () => {
    const s = fresh(); s.stamina = 0;
    const g0 = s.gems!;
    expect(buyEnergy(s, 1000)).toBe(true);
    expect(s.gems).toBe(g0 - ML.energy.gems[0]);
    expect(energyBlock(s, 1000)).toMatch(/가득/);
    s.stamina = 0; buyEnergy(s, 1000); s.stamina = 0; buyEnergy(s, 1000); s.stamina = 0;
    expect(energyBlock(s, 1000)).toMatch(/오늘은/);
    expect(g0 - s.gems!).toBe(ML.energy.gems.reduce((a, b) => a + b, 0));
  });
  it('NPC 합방은 방송인 Lv.15 부터 (데뷔 편 완주 전에도)', () => {
    const s = fresh();
    s.lv = 1; s.xp = 0;
    expect(npcCollabOpen(s)).toBe(false);
    s.lv = 6000;
    expect(npcCollabOpen(s)).toBe(true);
  });
});
