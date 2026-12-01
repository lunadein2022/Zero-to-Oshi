// 주말 EXP 부스트: 토 · 일요일에만 EXP 보너스. 서버에서 켜고 기간 · 배율(config.xp)을 정한다
import type { EventDef } from '../types';

export const weekendXp: EventDef<{ xp: number; hearts: number }> = {
  id: 'weekend_xp',
  name: '주말 부스트',
  icon: '🌟',
  desc: (c) => `토 · 일 방송 EXP +${Math.round(c.xp * 100)}%${c.hearts ? ` · 하트 +${Math.round(c.hearts * 100)}%` : ''}`,
  defaults: { enabled: false },
  config: { xp: 0.5, hearts: 0 },
  days: () => [0, 6],
  hooks: {
    bonus: (kind, c) => (kind === 'xp' ? c.xp : kind === 'hearts' ? c.hearts : 0),
  },
};
