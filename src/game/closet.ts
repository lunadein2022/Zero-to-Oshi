import { GACHA } from '../data/fans';
import { COS, COS_BY_ID, COS_RATES, SLOT_LABEL, type CosDef } from '../data/cosmetics';
import { crisisBlocks } from './crisis';
import { getGrowth, power } from './growth';
import { rateUpPick } from '../events/runtime';
import { rand } from './store';
import type { BonusKind, GameState, Rarity } from './types';
export const equipKey = (d: CosDef) => (d.char ? `${d.slot}_${d.char}` : d.slot);
/** 꾸미기 성장 배율: 얻은 그대로(0성 0칸)면 1, 별 · 레벨 · 등급이 오를수록 커진다 */
export function cosGrowthMul(s: GameState, id: string, base: Rarity) {
  const g = getGrowth(s, 'look', id);
  return g ? power('look', g) / power('look', { grade: base, star: 0, lv: 0 }) : 1;
}
export function cosBonus(s: GameState, kind: BonusKind) {
  let b = 0;
  for (const id of Object.values(s.equip ?? {})) {
    const d = id && COS_BY_ID[id];
    if (!d || d.kind !== kind) continue;
    if (d.char && d.char !== s.outfit) continue; // 다른 캐릭터 룩은 보너스 없음
    b += (d.val / 100) * cosGrowthMul(s, d.id, d.r); // val 은 퍼센트(15 = +15%) × 성장 배율
  }
  return b;
}
export function cosPull(s: GameState, n: 1 | 10) {
  if (crisisBlocks(s, 'cosPull')) return null; // 생활비 연체 중
  const cost = GACHA.cosCost * n * (n === 10 ? 0.9 : 1);
  if (s.hearts < cost) return null;
  s.hearts -= cost;
  s.wardrobe ??= {}; s.equip ??= {};
  const out: { id: string; isNew: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    let x = rand(s); let r: Rarity = 'N';
    for (const [rr, p] of COS_RATES) { if (x < p) { r = rr; break; } x -= p; }
    const pool = COS.filter((c) => c.r === r && (!c.char || c.look === 'reaction'));
    const d = COS_BY_ID[rateUpPick('cos', pool.map((c) => c.id), () => rand(s))];
    const isNew = !s.wardrobe[d.id];
    s.wardrobe[d.id] = (s.wardrobe[d.id] ?? 0) + 1;
    if (isNew && !s.equip[equipKey(d)] && !conflicts(d).some(key => s.equip?.[key])) s.equip[equipKey(d)] = d.id;
    out.push({ id: d.id, isNew });
  }
  return out;
}
function conflicts(d: CosDef): string[] {
  if (d.slot === 'look') return [`body_${d.char}`, `hair_${d.char}`];
  if (d.slot === 'body' || d.slot === 'hair') return [`look_${d.char}`];
  return [];
}
export function equipCos(s: GameState, id: string) {
  const d = COS_BY_ID[id];
  if (!d || !s.wardrobe?.[id]) return;
  s.equip ??= {};
  const key = equipKey(d);
  if (s.equip[key] === id) delete s.equip[key];
  else {
    for (const other of conflicts(d)) delete s.equip[other];
    if (d.slot === 'look') for (const L of Object.values(s.loadouts ?? {})) if (L?.look === id) L.look = undefined; // 방송 세팅 중복 금지
    s.equip[key] = id;
  }
}
/** 서랍 아이템 목록 */
export interface DrawerItem { id: string; icon: string; name: string; n: number; desc: string }
export function drawerItems(s: GameState): DrawerItem[] {
  const o: DrawerItem[] = [
    { id: 'hearts', icon: '💖', name: '하트', n: s.hearts, desc: '캐릭터를 쓰다듬거나 방송하면 모여요. 꾸미기 뽑기와 동료 육성에 써요.' },
    { id: 'stars', icon: '⭐', name: '스타', n: s.stars, desc: '응원단 카드 뽑기에 쓰는 재화예요.' },
    { id: 'tickets', icon: '🎟️', name: '뽑기권', n: s.tickets, desc: '카드 뽑기 1회권. 미션과 출석으로 얻어요.' },
    { id: 'money', icon: '💴', name: '용돈', n: s.money, desc: '현생을 버티는 돈. 매주 생활비와 친구 만나기·장보기 같은 현생 활동에 쓰여요. 장비 강화는 🎟️P와 하트로 해요.' },
    { id: 'tip', icon: '💰', name: '누적 후원', n: s.donated ?? 0, desc: '지금까지 받은 후원 총액(₩)이에요.' },
  ];
  for (const c of COS) if (s.wardrobe?.[c.id]) o.push({ id: c.id, icon: c.icon, name: c.name, n: s.wardrobe[c.id], desc: `[${SLOT_LABEL[c.slot]} · ${c.r}] ${c.desc}` });
  return o;
}
export interface Platform { id: string; name: string; icon: string; minLv: number; color: string }
export const PLATFORMS: Platform[] = [
  { id: 'cafe', name: '팬카페', icon: '☕', minLv: 1, color: '#FF9CC2' },
  // minLv: 방송인 레벨 (src/game/level.ts)
  { id: 'x', name: 'X', icon: '🐦', minLv: 2, color: '#4AA8FF' },
  { id: 'yt', name: 'YouTube', icon: '▶️', minLv: 3, color: '#FF5A5A' },
  { id: 'ig', name: 'Instagram', icon: '📷', minLv: 5, color: '#C45BE6' },
  { id: 'tt', name: 'TikTok', icon: '🎵', minLv: 8, color: '#2BD3C8' },
];
export function snsStats(s: GameState, pid: string) {
  const real = s.platforms?.[pid as 'yt' | 'tt' | 'ig'];
  if (real) return real.subs; // 커리어 1단계부터는 실제 업로드로 쌓인 구독자
  const f = s.followers;
  const k = { cafe: 0.35, x: 0.6, yt: 1.2, ig: 0.9, tt: 2.4 }[pid] ?? 0.5;
  const base = Math.round(f * k + (s.donated ?? 0) / 8000 + s.lv * 2);
  return base;
}
export function perception(s: GameState): { tag: string; text: string }[] {
  const out: { tag: string; text: string }[] = [];
  const f = s.followers;
  out.push(f < 30 ? { tag: '하꼬', text: '"이런 방송이 있었어?" 아직 아는 사람만 아는 채널.' } : f < 300 ? { tag: '떡상 중?', text: '"요즘 자꾸 보이네" 슬슬 이름이 돌기 시작해요.' } : { tag: '핫루키', text: '"이번에 뜨는 버튜버" 커뮤니티에서 자주 언급돼요.' });
  if (s.controversy >= 30) out.push({ tag: '논란', text: '"좀 시끄러운 사람이더라" 구설이 따라다녀요.' });
  else out.push({ tag: '순한맛', text: '"분위기 좋은 방송" 안심하고 볼 수 있다는 평.' });
  if (s.tone > 0.3) out.push({ tag: '텐션', text: '"에너지가 미쳤다" 밝은 분위기가 소문났어요.' });
  else if (s.tone < -0.3) out.push({ tag: '츤데레', text: '"말은 거칠어도 정 있음" 독특한 매력으로 평가돼요.' });
  if ((s.donated ?? 0) >= 100000) out.push({ tag: '큰손', text: '"후원하는 팬이 많다" 단단한 팬층이 있어요.' });
  if (s.mental < 30) out.push({ tag: '걱정', text: '"요즘 힘들어 보여…" 팬들이 걱정하고 있어요.' });
  return out;
}
/** 캐릭터별 장착 룩 {luna:'a'} */
export function lookMap(s: GameState): Record<string, string> {
  const o: Record<string, string> = {};
  for (const id of Object.values(s.equip ?? {})) { const d = id && COS_BY_ID[id]; if (d && d.char) {
    if (d.look) o[d.char] = d.look;
    if (d.sheet) o['sheet_' + d.char] = d.sheet; // 신의상 그림 (없으면 캐릭터 기본 신의상)
    if (d.part) o[equipKey(d)] = d.part;
  } }
  return o;
}
export function avatarStyle(_s: GameState): string { return 'none'; }

export function hasWornArt(s: GameState, char: string) {
  return ['look', 'body', 'hair', 'pin'].some(slot => !!s.equip?.[`${slot}_${char}`]);
}
