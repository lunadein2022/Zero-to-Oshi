// 데이터 파일 점검: 확률 합, 서로 가리키는 id, 그림·음성 파일 존재
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from './characters';
import { COS, COS_RATES } from './cosmetics';
import { CREW } from './crew';
import { CARD_DEF, FAN_BY_ID, FAN_CARD_RATES } from './fans';
import { GEAR, ITEMS } from './gear';
import { PERSONA_LIST } from './personas';
import { RIVALS } from './rivals';
import { SUB_MILESTONES } from './career';

const files = (glob: Record<string, unknown>) => new Set(Object.keys(glob).map((k) => k.split('/').pop()!));
const assets = files(import.meta.glob('/public/assets/*.webp'));
const voices = files(import.meta.glob('/public/voice/*.mp3'));
const sum = (rates: [string, number][]) => rates.reduce((a, [, p]) => a + p, 0);

describe('확률 표', () => {
  it('팬카드 뽑기 확률 합 = 1', () => expect(sum(FAN_CARD_RATES)).toBeCloseTo(1));
  it('꾸미기 뽑기 확률 합 = 1', () => expect(sum(COS_RATES)).toBeCloseTo(1));
  it('등급마다 뽑힐 카드·아이템이 있다', () => {
    for (const [r] of FAN_CARD_RATES) expect(Object.values(CARD_DEF).some((c) => c.r === r), `팬카드 ${r}`).toBe(true);
    for (const [r] of COS_RATES) expect(COS.some((c) => c.r === r), `꾸미기 ${r}`).toBe(true);
  });
});

describe('캐릭터', () => {
  it.each(CHARACTERS.map((c) => [c.id]))('%s 기본 표정 그림과 음성이 있다', (id) => {
    expect(assets.has(`avatar_${id}_neutral.webp`)).toBe(true);
    for (const k of ['hello', 'tap', 'live', 'skill', 'thanks', 'lvup']) expect(voices.has(`${id}_${k}.mp3`), `${id}_${k}.mp3`).toBe(true);
  });
  it('id 가 겹치지 않는다', () => expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length));
});

describe('서로 가리키는 id', () => {
  it('팬카드는 이름 있는 시청자를 가리킨다', () => {
    for (const id of Object.keys(CARD_DEF)) expect(FAN_BY_ID[id], id).toBeDefined();
  });
  it('룩은 있는 캐릭터를 가리키고, 캐릭터마다 a/b 룩 그림이 있다', () => {
    const ids = new Set(CHARACTERS.map((c) => c.id as string));
    for (const c of COS.filter((x) => x.slot === 'look')) {
      expect(ids.has(c.char!), c.id).toBe(true);
      if (c.look === 'reaction') {
        const portraits = files(import.meta.glob('/public/assets/portraits/*.png'));
        expect(portraits.has(`${c.char}-base.png`), c.id).toBe(true);
        expect(portraits.has(`${c.char}.png`), c.id).toBe(true);
      } else expect(assets.has(`avatar_${c.char}_${c.look}_neutral.webp`), c.id).toBe(true);
    }
  });
  it('캐릭터별로 다섯 가지 의상·헤어·장신구와 기본 조합 파츠가 있다', () => {
    const parts = files(import.meta.glob('/public/assets/wear/*.webp'));
    for (const { id } of CHARACTERS) {
      for (const slot of ['body', 'hair', 'pin']) {
        const items = COS.filter(c => c.char === id && c.slot === slot);
        expect(items).toHaveLength(5);
        for (const c of items) expect(parts.has(c.part!.split('/')[1] + '.webp')).toBe(true);
        if (slot !== 'pin') expect(parts.has(`${id}_${slot}_0.webp`)).toBe(true);
      }
    }
  });
  it('배경 꾸미기·장비·동료 그림이 있다', () => {
    for (const c of COS.filter((x) => x.art)) expect(assets.has(`${c.art}.webp`), c.id).toBe(true);
    for (const g of GEAR) expect(assets.has(`${g.icon}.webp`), g.id).toBe(true);
    for (const c of CREW) expect(assets.has(`${c.icon}.webp`), c.id).toBe(true);
  });
  it('장비가 가리키는 구버전 아이템이 있다', () => {
    for (const g of GEAR.filter((x) => x.item)) expect(ITEMS[g.item!], g.id).toBeDefined();
  });
  it('id 가 겹치지 않는다', () => {
    expect(new Set(COS.map((c) => c.id)).size).toBe(COS.length);
    expect(new Set(GEAR.map((g) => g.id)).size).toBe(GEAR.length);
  });
});

describe('커리어 · 합방', () => {
  it('라이벌은 있는 캐릭터를 가리키고, 캐릭터마다 라이벌이 하나씩 있다', () => {
    const ids = new Set(CHARACTERS.map((c) => c.id as string));
    for (const r of RIVALS) expect(ids.has(r.char), r.id).toBe(true);
    for (const c of CHARACTERS) expect(RIVALS.some((r) => r.char === c.id), c.id).toBe(true);
  });
  it('구독자 달성 기준은 오름차순', () => {
    for (let i = 1; i < SUB_MILESTONES.length; i++) expect(SUB_MILESTONES[i].at).toBeGreaterThan(SUB_MILESTONES[i - 1].at);
  });
});

describe('페르소나', () => {
  it('배율은 0보다 크다', () => {
    for (const p of PERSONA_LIST) for (const k of ['incomeMul', 'costMul', 'shopMul', 'hypeMul', 'mentalLossMul', 'mentalGainMul', 'staminaCostMul', 'controMul', 'clipMul'] as const) {
      expect(p[k], `${p.id}.${k}`).toBeGreaterThan(0);
    }
  });
});

describe('밸런스 수치 파일 (public/data/balance.json)', () => {
  it('덮어쓰기는 제자리에서: 다른 모듈이 들고 있는 객체에도 바로 반영된다', async () => {
    const { BALANCE, applyBalance } = await import('./balance');
    const { CHALLENGE, CRISIS, RULES } = await import('./rules');
    const { FAN_CARD_RATES } = await import('./fans');
    const before = JSON.parse(JSON.stringify(BALANCE));
    const skipped = applyBalance({ rules: { weeklyCost: 1 }, challenge: { winP: 99 }, crisis: { burnout: { waitHours: 1 } }, gacha: { fanCardRates: [['N', 1]] }, nope: 1, live: { stars: { S: 'x' } } });
    expect(RULES.weeklyCost).toBe(1);
    expect(CHALLENGE.winP).toBe(99);
    expect(CRISIS.burnout.waitHours).toBe(1);
    expect(CRISIS.burnout.restore?.stat).toBe('mental'); // 안 준 값은 그대로
    expect(FAN_CARD_RATES).toEqual([['N', 1]]);
    expect(skipped).toEqual(['nope (없는 키)', 'live.stars.S (number 이어야 함)']);
    applyBalance(before); // 되돌리기
    expect(RULES.weeklyCost).toBe(before.rules.weeklyCost);
    expect(CRISIS.burnout.waitHours).toBe(before.crisis.burnout.waitHours);
  });
});

describe('업데이트 내역', () => {
  it('최신 버전이 서비스 워커 캐시 버전과 같다 (배포할 때 내역을 꼭 쓰게)', async () => {
    const { APP_VERSION, CHANGELOG, unseenReleases } = await import('./changelog');
    const sw = Object.values(import.meta.glob('/public/sw.js', { query: '?raw', import: 'default', eager: true }))[0] as string;
    expect(sw).toContain(`'zto-v${APP_VERSION}'`);
    expect(new Set(CHANGELOG.map((r) => r.version)).size).toBe(CHANGELOG.length);
    for (const r of CHANGELOG) expect(r.notes.length).toBeGreaterThan(0);
    expect(unseenReleases(APP_VERSION)).toEqual([]);
    expect(unseenReleases(undefined)[0].version).toBe(APP_VERSION);
    expect(unseenReleases(CHANGELOG[2].version).map((r) => r.version)).toEqual([CHANGELOG[0].version, CHANGELOG[1].version]);
  });
});

describe('설정 뽑기: 고른 캐릭터에 맞춘 성별 · 설정', async () => {
  const { genderPool, lorePool } = await import('./personas');
  const { CHARACTERS } = await import('./characters');
  it('남성 캐릭터는 남성용 목록, 그 외는 여성용 목록 (공주 · 영애 · 왕자 · 대공이 섞이지 않는다)', () => {
    expect(genderPool(true)).not.toContain('여성');
    expect(genderPool(false)).not.toContain('남성');
    expect(lorePool(true).some((l) => /공주|무녀|대공비|하녀|영애,/.test(l))).toBe(false);
    expect(lorePool(false).some((l) => /황태자|왕자|기사단장|집사|대공,/.test(l))).toBe(false);
    expect(lorePool(true).length).toBeGreaterThanOrEqual(30);
    expect(CHARACTERS.some((c) => c.male)).toBe(true);
  });
});
