// v3 · 버튜버 설정 뽑기 · 성격 · 방장 톤을 따라가는 시청자
import { AGES, GENDERS, LORES, PERSONAS, PERSONA_LIST, RACES, type PersonaDef } from '../data/personas';
import type { GameState, Mood, PersonaId, Profile } from './types';

function rnd<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}
export function rollProfile(persona?: PersonaId): Profile {
  return { age: rnd(AGES), race: rnd(RACES), gender: rnd(GENDERS), lore: rnd(LORES), persona: persona ?? rnd(PERSONA_LIST).id };
}
export function rollField(key: keyof Profile): string {
  if (key === 'age') return rnd(AGES);
  if (key === 'race') return rnd(RACES);
  if (key === 'gender') return rnd(GENDERS);
  if (key === 'lore') return rnd(LORES);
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
