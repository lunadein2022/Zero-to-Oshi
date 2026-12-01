// 실제 시간 흐름: 화면을 볼 때마다(몇 초마다) 불러, 시간이 다 된 일을 처리한다.
// 레슨 맵 완료 (에너지 회복 · 하루 바뀜은 여기에 더한다)
import { now } from './clock';
import { tickLessons } from './lesson';
import type { GameState } from './types';

export function tickTime(s: GameState, at = now()) {
  const done = tickLessons(s, at);
  for (const n of done) s.noticeQueue.push({ id: `lesson_${n.id}`, title: `🎓 레슨 완료: ${n.name}`, body: '레슨이 끝났어요. 다음 레슨을 시작해 볼까요? (메뉴 → 🎓 레슨)', speaker: '매니저' });
  return { lessons: done };
}
