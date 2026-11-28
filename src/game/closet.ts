import type { GameState } from './types';
import type { BonusKind } from './progress';
export type Slot = 'mic' | 'bg' | 'look';
export type Rar = 'N' | 'R' | 'SR' | 'SSR';
export interface CosDef { id: string; slot: Slot; name: string; r: Rar; icon: string; desc: string; kind: BonusKind; val: number; art?: string; hue?: number; glow?: string; char?: string; look?: 'a' | 'b' }
export const SLOT_LABEL: Record<Slot, string> = { mic: '마이크', bg: '배경', look: '의상·헤어' };
export const SLOT_ICON: Record<Slot, string> = { mic: '🎤', bg: '🖼️', look: '👗' };
export const COS: CosDef[] = [
  { id: 'mic0', slot: 'mic', name: '동네 콘덴서', r: 'N', icon: '🎙️', desc: '그래도 소리는 잘 들려요.', kind: 'quality', val: 2 },
  { id: 'mic1', slot: 'mic', name: '핑크 리본 마이크', r: 'R', icon: '🎀', desc: '목소리가 말랑해져요.', kind: 'hearts', val: 5 },
  { id: 'mic2', slot: 'mic', name: '스튜디오 암 마이크', r: 'SR', icon: '🎚️', desc: '방송 품질이 확 올라요.', kind: 'quality', val: 8 },
  { id: 'mic3', slot: 'mic', name: '황금 별 마이크', r: 'SSR', icon: '🌟', desc: '후원이 자꾸 터져요.', kind: 'money', val: 15 },
  { id: 'bg0', slot: 'bg', name: '내 자취방', r: 'N', icon: '🛏️', desc: '기본 방송 배경.', kind: 'mental', val: 2, art: 'bg_room0' },
  { id: 'bg1', slot: 'bg', name: '아늑한 방송실', r: 'R', icon: '🛋️', desc: '멘탈 회복이 빨라져요.', kind: 'mental', val: 5, art: 'bg_room1' },
  { id: 'bg2', slot: 'bg', name: '네온 스튜디오', r: 'SR', icon: '💡', desc: '텐션이 오르기 쉬워요.', kind: 'hype', val: 8, art: 'bg_studio' },
  { id: 'bg3', slot: 'bg', name: '꿈의 무대', r: 'SSR', icon: '🎪', desc: '팔로워가 크게 늘어요.', kind: 'follow', val: 15, art: 'bg_stage' },
  { id: 'look_luna_a', slot: 'look', char: 'luna', look: 'a', name: '사이버 후디 룩', r: 'SR', icon: '🧥', desc: '테크웨어 후디! EXP 획득량 증가.', kind: 'xp', val: 8 },
  { id: 'look_luna_b', slot: 'look', char: 'luna', look: 'b', name: '라벤더 레이스 룩', r: 'R', icon: '🌷', desc: '청초한 롱헤어. 하트가 더 모여요.', kind: 'hearts', val: 5 },
  { id: 'look_momo_a', slot: 'look', char: 'momo', look: 'a', name: '별빛 무대의상', r: 'SSR', icon: '⭐', desc: '아이돌 무대의상! 팔로워 대폭 증가.', kind: 'follow', val: 14 },
  { id: 'look_momo_b', slot: 'look', char: 'momo', look: 'b', name: '딸기 번헤어 룩', r: 'R', icon: '🍓', desc: '말랑한 번헤어. 하트 증가.', kind: 'hearts', val: 5 },
  { id: 'look_mint_a', slot: 'look', char: 'mint', look: 'a', name: '바시티 재킷 룩', r: 'SR', icon: '🧢', desc: '스포티 재킷. 텐션이 쉽게 올라요.', kind: 'hype', val: 8 },
  { id: 'look_mint_b', slot: 'look', char: 'mint', look: 'b', name: '땋은머리 테크 룩', r: 'R', icon: '🎧', desc: '깔끔한 땋은머리. 방송 품질 증가.', kind: 'quality', val: 5 },
  { id: 'look_duke_a', slot: 'look', char: 'duke', look: 'a', name: '설원의 모피 코트', r: 'SSR', icon: '❄️', desc: '대공의 위엄! 후원이 터져요.', kind: 'money', val: 15 },
  { id: 'look_duke_b', slot: 'look', char: 'duke', look: 'b', name: '서리 기사 룩', r: 'R', icon: '🗡️', desc: '낮게 묶은 머리. EXP 증가.', kind: 'xp', val: 5 },
  { id: 'look_butler_a', slot: 'look', char: 'butler', look: 'a', name: '캐주얼 니트 룩', r: 'SR', icon: '🧶', desc: '편안한 니트. 멘탈 회복.', kind: 'mental', val: 8 },
  { id: 'look_butler_b', slot: 'look', char: 'butler', look: 'b', name: '올백 정장 룩', r: 'R', icon: '🎩', desc: '올백 헤어. 팔로워 증가.', kind: 'follow', val: 5 },
  { id: 'look_undine_a', slot: 'look', char: 'undine', look: 'a', name: '물빛 여름 의상', r: 'SSR', icon: '🌊', desc: '청량한 여름 의상. 팔로워 대폭 증가.', kind: 'follow', val: 14 },
  { id: 'look_undine_b', slot: 'look', char: 'undine', look: 'b', name: '물방울 땋은머리', r: 'R', icon: '💧', desc: '긴 머리+물방울핀. 멘탈 회복.', kind: 'mental', val: 5 },
];
export const COS_BY_ID: Record<string, CosDef> = Object.fromEntries(COS.map((c) => [c.id, c]));
export const COS_COST = 30; // 하트 기준 (별 대체 불가)
const RW: [Rar, number][] = [['SSR', 0.04], ['SR', 0.16], ['R', 0.36], ['N', 0.44]];
export const equipKey = (d: CosDef) => (d.slot === 'look' ? `look_${d.char}` : d.slot);
export function cosBonus(s: GameState, kind: BonusKind) {
  let b = 0;
  for (const id of Object.values(s.equip ?? {})) { const d = id && COS_BY_ID[id]; if (d && d.kind === kind) b += d.val; }
  return b;
}
export function cosPull(s: GameState, n: 1 | 10) {
  const cost = COS_COST * n * (n === 10 ? 0.9 : 1);
  if (s.hearts < cost) return null;
  s.hearts -= cost;
  s.wardrobe ??= {}; s.equip ??= {};
  const out: { id: string; isNew: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    let x = Math.random(); let r: Rar = 'N';
    for (const [rr, p] of RW) { if (x < p) { r = rr; break; } x -= p; }
    const pool = COS.filter((c) => c.r === r);
    const d = pool[Math.floor(Math.random() * pool.length)];
    const isNew = !s.wardrobe[d.id];
    s.wardrobe[d.id] = (s.wardrobe[d.id] ?? 0) + 1;
    if (isNew && !s.equip[equipKey(d)]) s.equip[equipKey(d)] = d.id;
    out.push({ id: d.id, isNew });
  }
  return out;
}
export function equipCos(s: GameState, id: string) {
  const d = COS_BY_ID[id];
  if (!d || !s.wardrobe?.[id]) return;
  s.equip ??= {};
  const key = equipKey(d);
  s.equip[key] = s.equip[key] === id ? undefined : id;
}
/** 서랍 아이템 목록 */
export interface DrawerItem { id: string; icon: string; name: string; n: number; desc: string }
export function drawerItems(s: GameState): DrawerItem[] {
  const o: DrawerItem[] = [
    { id: 'hearts', icon: '💖', name: '하트', n: s.hearts, desc: '캐릭터를 쓰다듬거나 방송하면 모여요. 꾸미기 뽑기와 동료 육성에 써요.' },
    { id: 'stars', icon: '⭐', name: '스타', n: s.stars, desc: '응원단 카드 뽑기에 쓰는 재화예요.' },
    { id: 'tickets', icon: '🎟️', name: '뽑기권', n: s.tickets, desc: '카드 뽑기 1회권. 미션과 출석으로 얻어요.' },
    { id: 'money', icon: '💴', name: '용돈', n: s.money, desc: '현생을 버티는 돈. 월세와 장비에 쓰여요.' },
    { id: 'tip', icon: '💰', name: '누적 후원', n: s.donated ?? 0, desc: '지금까지 받은 후원 총액(₩)이에요.' },
  ];
  for (const c of COS) if (s.wardrobe?.[c.id]) o.push({ id: c.id, icon: c.icon, name: c.name, n: s.wardrobe[c.id], desc: `[${SLOT_LABEL[c.slot]} · ${c.r}] ${c.desc}` });
  return o;
}
export interface Platform { id: string; name: string; icon: string; minLv: number; color: string }
export const PLATFORMS: Platform[] = [
  { id: 'cafe', name: '팬카페', icon: '☕', minLv: 1, color: '#FF9CC2' },
  { id: 'x', name: 'X', icon: '🐦', minLv: 3, color: '#4AA8FF' },
  { id: 'yt', name: 'YouTube', icon: '▶️', minLv: 10, color: '#FF5A5A' },
  { id: 'ig', name: 'Instagram', icon: '📷', minLv: 20, color: '#C45BE6' },
  { id: 'tt', name: 'TikTok', icon: '🎵', minLv: 35, color: '#2BD3C8' },
];
export function snsStats(s: GameState, pid: string) {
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
  for (const id of Object.values(s.equip ?? {})) { const d = id && COS_BY_ID[id]; if (d && d.slot === 'look' && d.char && d.look) o[d.char] = d.look; }
  return o;
}
export function avatarStyle(_s: GameState): string { return 'none'; }
