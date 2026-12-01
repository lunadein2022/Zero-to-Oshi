// 팬카드 픽업: 그 등급이 나왔을 때 지정한 팬이 나올 확률을 올린다 (config.ids · share). 등급 확률 자체는 그대로
import type { EventDef } from '../types';

export const pickupFan: EventDef<{ ids: string[]; share: number; label: string }> = {
  id: 'pickup_fan',
  name: '팬카드 픽업',
  icon: '🎴',
  desc: (c) => `${c.label || '픽업 팬'} 등장 확률 UP (같은 등급 중 ${Math.round(c.share * 100)}%)`,
  defaults: { enabled: false },
  config: { ids: [], share: 0.5, label: '' },
  hooks: {
    rateUp: (c) => (c.ids.length ? { pool: 'fan', ids: c.ids, share: Math.max(0, Math.min(1, c.share)) } : null),
  },
};
