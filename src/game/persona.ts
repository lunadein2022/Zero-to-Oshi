// v3 · 버튜버 설정 뽑기 · 성격 · 방장 톤을 따라가는 시청자
import { AGES, PERSONAS, PERSONA_LIST, RACES, genderPool, lorePool, type PersonaDef } from '../data/personas';
import type { GameState, Mood, PersonaId, Profile } from './types';

function rnd<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}
/** male: 고른 캐릭터가 남성이면 성별 · 설정을 그에 맞춰 뽑는다 */
export function rollProfile(persona?: PersonaId, male?: boolean): Profile {
  return { age: rnd(AGES), race: rnd(RACES), gender: rnd(genderPool(male)), lore: rnd(lorePool(male)), persona: persona ?? rnd(PERSONA_LIST).id };
}
export function rollField(key: keyof Profile, male?: boolean): string {
  if (key === 'age') return rnd(AGES);
  if (key === 'race') return rnd(RACES);
  if (key === 'gender') return rnd(genderPool(male));
  if (key === 'lore') return rnd(lorePool(male));
  return rnd(PERSONA_LIST).id;
}

export function persona(s: GameState): PersonaDef {
  return PERSONAS[s.profile?.persona ?? 'cheer'] ?? PERSONAS.cheer;
}

// 방장 톤이 퍼진 정도에 따라 채팅을 방장 말투로 바꾼다
export function toneLine(s: GameState, mood: Mood | undefined, r: number): string | null {
  const P = persona(s);
  const tone = s.tone ?? 0;
  if (r > tone * 0.55) return null;
  if (mood && P.chat[mood]?.length) {
    const arr = P.chat[mood]!;
    return arr[Math.floor(r * 997) % arr.length];
  }
  if (tone >= 0.5 && r < 0.12) return P.meme;
  return null;
}
