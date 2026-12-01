// 장비 세대 · 성향 · 재료 레벨업 · 계승 · 합성 · 재조율 · 🔧 공방 · 예전 세이브
import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import {
  WS, GT, addPiece, affMul, equipPiece, feedExpOf, feedPiece, gearBonus, inheritBlock, inheritPiece, migrateGearV2, newPiece, pieceGrowth, pieceStar, retuneBlock, retunePiece,
  segNeed, synthBlock, synthPieces, tierMul, tierOf, wsLv, wsSkip, wsSkipCost, wsTick, wsUpBlock, wsUpStart,
} from './gear';
import { GOOD } from '../data/gearItems';
import { advanceClock, now, resetClock } from './clock';
import type { GameState } from './types';

const fresh = (): GameState => { const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' }); s.gearBag = []; s.gearEquip = {}; s.coupons = 1e6; s.money = 1e12; s.shards = 1e4; s.gems = 1e6; s.myLv = { lv: 25 }; return s; };

describe('장비 세대 · 성향', () => {
  it('세대는 방송인 레벨 구간으로, 같은 등급이어도 높은 세대가 좋은 줄 효과가 크다', () => {
    const s = fresh();
    s.lv = 1; s.xp = 0;
    expect(tierOf(s)).toBe(1);
    s.lv = 6000;
    expect(tierOf(s)).toBe(GT.tiers.length);
    expect(tierMul(3)).toBeGreaterThan(tierMul(1));
    const mk = (tier: number) => { const p = newPiece(s, 'mic', 2, 'stream', tier); p.aff = 'all'; p.good = [0, 1]; p.marks = [[1, 1, 1], [], []]; return p; };
    const a = mk(1), b = mk(4);
    addPiece(s, a); equipPiece(s, a.id);
    const ga = gearBonus(s, GOOD[0].kind);
    addPiece(s, b); equipPiece(s, b.id);
    expect(gearBonus(s, GOOD[0].kind)).toBeCloseTo(ga * tierMul(4) / tierMul(1));
  });
  it('전문형은 맞는 콘텐츠 ↑ 나머지 ↓, 만능은 어디서나 조금 낮게, 생활 장비는 성향이 없다', () => {
    const s = fresh();
    const p = newPiece(s, 'mic', 1); p.aff = 'concert';
    expect(affMul(p, 'concert')).toBeGreaterThan(1);
    expect(affMul(p, 'stream')).toBeLessThan(1);
    p.aff = 'all';
    expect(affMul(p, 'collab')).toBe(affMul(p, 'concert'));
    const bed = newPiece(s, 'bed', 1); bed.aff = 'concert';
    expect(affMul(bed, 'stream')).toBe(1);
  });
});

describe('재료 레벨업 · 별 · 승급', () => {
  it('남는 장비를 먹이면 경험치가 쌓여 칸이 차고(💰), 칸이 다 차면 💠로 별 · 5성이면 승급(줄 칸 ↑)', () => {
    const s = fresh();
    const t = addPiece(s, newPiece(s, 'mic', 0, 'stream', 1));
    const fod = Array.from({ length: 30 }, () => addPiece(s, newPiece(s, 'cam', 1, 'stream', 1)).id).filter((id) => s.gearEquip?.cam !== id);
    const need = segNeed(s, t).exp;
    expect(feedExpOf(s, s.gearBag!.find((x) => x.id === fod[0])!)).toBeGreaterThan(0);
    const r = feedPiece(s, t.id, fod)!;
    expect(r.segs).toBeGreaterThan(0);
    expect(fod.every((id) => !s.gearBag!.some((x) => x.id === id))).toBe(true);
    const g = pieceGrowth(s, t);
    expect(g.lv).toBe(5); // 별 앞에서 멈춘다
    expect(g.xp).toBeGreaterThanOrEqual(0);
    expect(need).toBeGreaterThan(0);
    const mails = s.mail.length;
    expect(pieceStar(s, t.id, 'star')).toBe(true);
    expect(s.mail.length).toBe(mails + 1); // 🛠️ 쿠폰 우편
    Object.assign(g, { star: 5, lv: 0 });
    expect(pieceStar(s, t.id, 'grade')).toBe(true);
    expect(t.grade).toBe(1);
    expect(g.grade).toBe('R');
  });
  it('장착 중인 장비는 재료로 쓸 수 없다', () => {
    const s = fresh();
    const a = addPiece(s, newPiece(s, 'mic', 0)), b = addPiece(s, newPiece(s, 'cam', 0));
    expect(s.gearEquip?.cam).toBe(b.id);
    expect(feedPiece(s, a.id, [b.id])).toBeNull();
  });
});

describe('계승 · 합성 · 재조율', () => {
  it('계승: 같은 칸 · 더 높은 세대로만, 키운 별의 일부와 좋은 줄 하나를 넘기고 옛 장비는 사라진다', () => {
    const s = fresh();
    s.workshop = { lv: WS.open.inherit };
    const old = addPiece(s, newPiece(s, 'mic', 0, 'stream', 1));
    old.marks[0] = [1, 1, 1, 1, 1, 1];
    Object.assign(pieceGrowth(s, old), { grade: 'R', star: 4 }); // 키운 별 9개
    const nw = addPiece(s, newPiece(s, 'mic', 0, 'stream', 3));
    const low = addPiece(s, newPiece(s, 'mic', 0, 'stream', 1));
    const cam = addPiece(s, newPiece(s, 'cam', 0, 'stream', 3));
    expect(inheritBlock(s, old.id, low.id)).toMatch(/높은 세대/);
    expect(inheritBlock(s, old.id, cam.id)).toMatch(/같은 칸/);
    const r = inheritPiece(s, old.id, nw.id, 0)!;
    expect(r.stars).toBe(Math.floor(9 * WS.inherit[WS.open.inherit - 1]));
    expect(s.gearBag!.some((x) => x.id === old.id)).toBe(false);
    expect(nw.marks[0]).toEqual([1, 1, 1, 1, 1, 1]);
    expect(s.gearEquip?.mic).toBe(nw.id); // 장착 중이던 옛 장비 자리에
  });
  it('합성: 같은 세대 · 같은 등급 3개 → 한 등급 위 1개, 공방 레벨이 낮으면 못 한다', () => {
    const s = fresh();
    s.workshop = { lv: 1 };
    const ps = Array.from({ length: 4 }, () => addPiece(s, newPiece(s, 'light', 1, 'stream', 2)));
    const ids = ps.slice(1).map((p) => p.id);
    expect(synthBlock(s, ids)).toMatch(/공방/);
    s.workshop = { lv: WS.open.synth };
    const np = synthPieces(s, ids)!;
    expect(np.grade).toBe(2);
    expect(np.tier).toBe(2);
    expect(ids.every((id) => !s.gearBag!.some((x) => x.id === id))).toBe(true);
  });
  it('재조율: 성향을 바꾼다 (공방 Lv · 쿠폰 · 💰)', () => {
    const s = fresh();
    const p = addPiece(s, newPiece(s, 'pc', 1)); p.aff = 'stream';
    s.workshop = { lv: 1 };
    expect(retuneBlock(s, p.id, 'concert')).toMatch(/공방/);
    s.workshop = { lv: WS.open.retune };
    expect(retunePiece(s, p.id, 'concert')).toBe(true);
    expect(p.aff).toBe('concert');
  });
});

describe('🔧 장비 공방', () => {
  it('레벨업은 방송인 레벨 · 💰 가 필요하고 시간이 걸리며, 💎로 바로 끝낼 수 있다', () => {
    resetClock();
    const s = fresh();
    s.workshop = { lv: 1 };
    s.lv = 1; s.xp = 0;
    expect(wsUpBlock(s)).toMatch(/방송인 Lv/);
    s.lv = 6000;
    const m0 = s.money;
    expect(wsUpStart(s, now())).toBe(true);
    expect(s.money).toBe(m0 - WS.levels[1].money);
    expect(wsLv(s)).toBe(1);
    expect(wsSkipCost(s, now())).toBeGreaterThanOrEqual(WS.skipMin);
    advanceClock(WS.levels[1].min * 60_000 + 1);
    expect(wsTick(s, now())).toBe(true);
    expect(wsLv(s)).toBe(2);
    expect(wsUpStart(s, now())).toBe(true);
    const g0 = s.gems!;
    expect(wsSkip(s, now())).toBe(true);
    expect(wsLv(s)).toBe(3);
    expect(s.gems).toBeLessThan(g0);
    resetClock();
  });
});

describe('예전 세이브 (3.47 이전 장비)', () => {
  it('세대 · 성향을 붙이고, 칸 성장은 장착 장비로 옮기고, 공방 · 쿠폰 선물', () => {
    const s = fresh();
    const p = addPiece(s, newPiece(s, 'mic', 1)); delete p.tier; delete p.aff;
    p.marks[0] = [1];
    delete s.growth!['gear:' + p.id];
    s.growth!['gear:mic'] = { grade: 'R', star: 3, lv: 2 } as never;
    s.flags = s.flags.filter((f) => f !== 'gear_v2'); delete s.workshop;
    s.mail = []; s.claimed = [];
    migrateGearV2(s);
    expect(p.tier).toBeGreaterThanOrEqual(1);
    expect(p.aff).toBe('online');
    expect(s.growth!['gear:mic']).toBeUndefined();
    expect(pieceGrowth(s, p).star).toBe(2);
    expect(wsLv(s)).toBeGreaterThanOrEqual(1);
    expect(s.mail.some((m) => m.id === 'coupon_gift')).toBe(true);
  });
});

describe('새 게임 튜토리얼', () => {
  it('우편(공방 오픈 선물 🛠️)을 받으면 공방 Lv1에서 바로 돌깎기를 해 볼 수 있다', async () => {
    const { claimMail } = await import('./progress');
    const { tapBlock, addPiece: add, newPiece: mk } = await import('./gear');
    const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });
    claimMail(s);
    expect(s.coupons).toBeGreaterThan(0);
    const p = s.gearBag?.[0] ?? add(s, mk(s, 'mic', 0));
    expect(tapBlock(s, p.id, 0)).toBeNull();
  });
});
