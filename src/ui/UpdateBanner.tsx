// 새 버전 알림: 홈 화면 앱은 완전히 닫았다 열기 전까지 예전 버전으로 계속 돈다.
// 앱이 다시 보일 때(그리고 30분마다) 배포된 sw.js 의 버전을 보고, 더 새 버전이면 위에 '눌러서 업데이트'를 띄운다 (방송 중에는 안 띄운다)
import { useEffect, useState } from 'react';
import { APP_VERSION } from '../data/changelog';

const newer = (a: string, b: string) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};
export function useNewVersion(): string | null {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const check = async () => {
      try {
        const t = await (await fetch('./sw.js', { cache: 'no-store' })).text();
        const m = /VERSION = 'zto-v([\d.]+)'/.exec(t);
        if (m && newer(m[1], APP_VERSION)) setV(m[1]);
        void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
      } catch { /* 오프라인 */ }
    };
    void check();
    const onVis = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onVis);
    const id = window.setInterval(check, 30 * 60_000);
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(id); };
  }, []);
  return v;
}
export function UpdateBanner({ hidden }: { hidden?: boolean }) {
  const v = useNewVersion();
  if (!v || hidden) return null;
  return <button type="button" className="update-banner" onClick={() => location.reload()}>✨ 새 버전 {v} 이 나왔어요 · 눌러서 업데이트</button>;
}
