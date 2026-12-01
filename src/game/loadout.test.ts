// 📺 방송 세팅: 중복 금지 · 세팅별 효과 · 자동 장착 · 기본 능력치 · 합방 추가 점수
import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { CARD_IDS } from '../data/fans';
import { COLLAB } from '../data/rivals';
import { addPiece, newPiece } from './gear';
import { assign, autoEquip, autoEquipAll, basePower, contentOpen, crewFx, crewOn, getLoadout, powerBonus, rivalPower, usedBy, withLoadout, LIVE_SLOTS } from './loadout';
import { startCollab, recordRound, withBonus } from './collab';
import { clv } from './progress';
import { STAGE_UNLOCK } from '../data/stage';
import type { GameState } from './types';

const fresh = (lv = 6000): GameState => {
  const s = newGame({ name: 't', outfit: 'luna', favorite: 'talk', reason: 'x' });
  s.lv = lv; s.finaleDone = true; s.questCh = 6;
  for (const id of CARD_IDS.slice(0, 12)) s.cards[id] = { lv: 1, n: 0 };
  s.crew = { manager: 1, mod: 1, designer: 1, editor: 1 };
  s.gearBag = []; s.gearEquip = {};
  return s;
};

describe('방송 세팅 · 중복 금지', () => {
  it('한 카드 · 동료 · 장비는 세팅 하나에만: 다른 세팅에 넣으면 원래 자리에서 빠진다', () => {
    const s = fresh();
    const id = CARD_IDS[0];
    assign(s, 'stream', 'squad', 0, id);
    expect(usedBy(s, 'squad', id)).toBe('stream');
    assign(s, 'concert', 'squad', 1, id);
    expect(usedBy(s, 'squad', id)).toBe('concert');
    expect(s.squad.includes(id)).toBe(false);
    assign(s, 'collab', 'crew', 0, 'manager');
    expect(crewOn(s).includes('manager')).toBe(false);
    const p = addPiece(s, newPiece(s, 'mic', 2));
    expect(s.gearEquip?.mic).toBe(p.id);
    assign(s, 'fanmeet', 'gear', 'mic', p.id);
    expect(s.gearEquip?.mic).toBeUndefined();
    expect(getLoadout(s, 'fanmeet').gear.mic).toBe(p.id);
  });
  it('동료는 세팅마다 최대 3명, 일반 방송 효과는 일반 방송 세팅의 동료만', () => {
    const s = fresh();
    autoEquip(s, 'stream');
    expect(crewOn(s).length).toBe(3);
    const out = ['manager', 'mod', 'designer', 'editor'].find((id) => !crewOn(s).includes(id))!;
    expect(crewFx(s, out)).toBe(0);
    expect(clv(s, out)).toBeGreaterThan(0); // 생활 효과(clv)는 그대로
  });
  it('withLoadout: 그 세팅을 잠깐 끼우고 계산한 뒤 원래대로', () => {
    const s = fresh();
    autoEquipAll(s);
    const before = JSON.stringify([s.squad, s.crewOn, s.gearEquip]);
    const inside = withLoadout(s, 'concert', () => [...s.squad]);
    expect(inside).toEqual(getLoadout(s, 'concert').squad);
    expect(JSON.stringify([s.squad, s.crewOn, s.gearEquip])).toBe(before);
  });
  it('세팅은 콘텐츠가 열려야: 팬미팅 · 콘서트는 방송인 레벨, 합방은 커리어', () => {
    const s = fresh(1);
    s.finaleDone = false;
    expect(contentOpen(s, 'stream')).toBe(true);
    expect(contentOpen(s, 'fanmeet')).toBe(false);
    expect(STAGE_UNLOCK.concert).toBeGreaterThan(1);
  });
});

describe('자동 장착', () => {
  it('전체 자동: 열린 세팅마다 채우고 겹치는 것이 없다, 전문형 장비는 맞는 세팅으로', () => {
    const s = fresh();
    for (const aff of ['concert', 'collab', 'stream', 'fanmeet'] as const) { const p = newPiece(s, 'mic', 3); p.aff = aff; addPiece(s, p); }
    autoEquipAll(s);
    const seen = new Set<string>();
    for (const c of ['stream', 'collab', 'fanmeet', 'concert'] as const) {
      const L = getLoadout(s, c);
      for (const id of [...L.squad.filter(Boolean) as string[], ...L.crew, ...Object.values(L.gear)]) { expect(seen.has(id)).toBe(false); seen.add(id); }
      const mic = s.gearBag!.find((p) => p.id === L.gear.mic);
      expect(mic?.aff).toBe(c);
    }
    expect(LIVE_SLOTS.includes('bed')).toBe(false);
  });
});

describe('기본 능력치 · 합방 추가 점수', () => {
  it('능력치 비율 2배 = +8, 최대 +15, 앞선 쪽만', () => {
    expect(powerBonus(200, 100)).toEqual([COLLAB.powerK, 0]);
    expect(powerBonus(100, 200)).toEqual([0, COLLAB.powerK]);
    expect(powerBonus(100, 100)).toEqual([0, 0]);
    expect(powerBonus(100000, 1)[0]).toBe(COLLAB.powerCap);
  });
  it('세팅을 키우면 기본 능력치가 오른다', () => {
    const s = fresh();
    const p0 = basePower(s, 'collab');
    autoEquip(s, 'collab');
    expect(basePower(s, 'collab')).toBeGreaterThan(p0);
  });
  it('NPC 합방: 능력치가 앞서면 내 라운드 점수에, 밀리면 라이벌 점수에 더해진다', () => {
    const s = fresh(); s.phase = 'day'; s.stamina = 100;
    autoEquip(s, 'collab');
    expect(startCollab(s, 'mint')).toBe(true);
    const b = s.collab!.bonus!;
    expect(b.oppPow).toBe(rivalPower(b.myPow, 64));
    const [bm] = powerBonus(b.myPow, b.oppPow);
    recordRound(s, 50);
    expect(s.collab!.me[0]).toBe(50 + bm);
    expect(withBonus(s, 0)).toBe(0); // 기권엔 안 더한다
  });
});
