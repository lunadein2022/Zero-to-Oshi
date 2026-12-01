// 출시 기념 출석: 기간 중 하루 한 번 우편으로 선물. 날마다 보상이 커지고 마지막 날은 크게
import type { EventDef } from '../types';

export const launchAttend: EventDef<{ days: number; stars: number; tickets: number }> = {
  id: 'launch_attend',
  name: '오픈 기념 출석',
  icon: '🎉',
  desc: (c) => `접속하면 날마다 우편 선물 (${c.days}일)`,
  defaults: { enabled: false },
  config: { days: 7, stars: 100, tickets: 1 },
  hooks: {
    dailyMail: (c, i) => (i >= c.days ? null : {
      title: `🎉 오픈 기념 출석 ${i + 1}일째`,
      reward: i === c.days - 1 ? { tickets: c.tickets * 5, stars: c.stars * 5 } : { stars: c.stars * (i + 1), tickets: c.tickets },
    }),
  },
};
