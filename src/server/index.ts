// 서버 연결 시작점. 서버 설정(환경 변수)이 없으면 아무것도 하지 않는다
import { startAccount } from './account';
import { startCloudSave } from './cloudSave';
import { serverEnabled } from './config';
import { fetchEvents } from './remote';
import { setRemoteEvents } from '../events/runtime';

export function startServer() {
  if (!serverEnabled()) return;
  startCloudSave();
  void startAccount();
  // 운영 이벤트 설정 (로그인 없이도 읽힌다). 못 받으면 기기에 남은 마지막 설정으로
  void fetchEvents().then((rows) => { if (rows) setRemoteEvents(rows); });
}
export { serverEnabled } from './config';
