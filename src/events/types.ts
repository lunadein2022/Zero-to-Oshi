// 이벤트 모듈: 이벤트 하나 = 파일 하나 (src/events/list/*.ts). 붙이려면 파일을 만들고 registry.ts 에 한 줄, 떼려면 그 줄을 지운다.
// 이벤트 파일은 게임 로직을 직접 부르지 않고, 아래 '훅'에 값만 돌려준다 → 게임 쪽 연결점은 runtime.ts 한 곳뿐이다.
// 운영(켜기 · 기간 · 수치)은 서버 events 표가 정한다. 서버가 없거나 행이 없으면 defaults 로.
import type { BonusKind, Reward } from '../game/types';

export type EventConfig = Record<string, number | string | boolean | string[]>;
export interface EventDef<C extends EventConfig = EventConfig> {
  id: string; // 서버 events.id 와 같아야 한다 (영소문자 · 숫자 · _ -)
  name: string;
  icon: string;
  /** 홈 배너에 보일 한 줄 */
  desc: (cfg: C) => string;
  /** 서버 설정이 없을 때: 켜져 있나 · 기간(ISO). 보통은 꺼 두고 서버에서 켠다 */
  defaults: { enabled: boolean; starts?: string; ends?: string };
  /** 수치 기본값. 서버 config 가 같은 이름이면 덮어쓴다 */
  config: C;
  /** 요일 제한 (0 일 ~ 6 토). 없으면 기간 내내 */
  days?: (cfg: C) => number[] | undefined;
  hooks: {
    /** 보너스 더하기 (0.5 = +50%) */
    bonus?: (kind: BonusKind, cfg: C) => number;
    /** 뽑기 확률업: 그 등급을 뽑았을 때 이 id 들 중에서 share 확률로 고른다 */
    rateUp?: (cfg: C) => { pool: 'fan' | 'cos'; ids: string[]; share: number } | null;
    /** 기간 중 하루 한 번(실제 날짜 기준) 우편 보상 */
    dailyMail?: (cfg: C, dayIndex: number) => { title: string; reward: Reward } | null;
  };
}
