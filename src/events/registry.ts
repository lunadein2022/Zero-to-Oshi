// 게임에 들어 있는 이벤트 목록. 붙이기: list/ 에 파일을 만들고 여기 한 줄. 떼기: 이 줄을 지운다 (세이브는 그대로)
import type { EventDef } from './types';
import { weekendXp } from './list/weekend_xp';
import { launchAttend } from './list/launch_attend';
import { pickupFan } from './list/pickup_fan';

export const EVENTS: EventDef[] = [
  weekendXp,
  launchAttend,
  pickupFan,
] as unknown as EventDef[];
