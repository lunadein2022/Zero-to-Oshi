// 서버 연결 시작점. 서버 설정(환경 변수)이 없으면 아무것도 하지 않는다
import { startAccount } from './account';
import { startCloudSave } from './cloudSave';
import { serverEnabled } from './config';

export function startServer() {
  if (!serverEnabled()) return;
  startCloudSave();
  void startAccount();
}
export { serverEnabled } from './config';
