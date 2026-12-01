import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { keepStorage } from './game/store';
import App from './ui/App';
import KitShowcase from './ui/kit/Showcase';
import MockScreen, { type MockId } from './ui/kit/Mock';
import './styles.css';
import { loadBalance } from './data/balance';
import { startManagers } from './managers';
import { startServer } from './server';
import './landscape.css';

// 안드로이드 설치 프롬프트 보관 (홈 화면 추가 버튼에서 사용)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __bip?: Event }).__bip = e;
});

// 서비스 워커: 오프라인 실행 + 홈 화면 앱
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// iOS에서 100vh 대신 실제 높이 사용
const setVh = () => document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
setVh();
window.addEventListener('resize', setVh);
// 홈 화면 앱(standalone)에서 창이 화면보다 짧으면 그만큼 아래로 늘려서 하단 띠를 없앤다.
// 앱이 막 켜질 때 iOS가 높이를 잠깐 다르게 알려줄 수 있으므로, 한 번만 재지 않고
// 크기 변화 · 화면 복귀 때마다 다시 잰다. 60px보다 큰 차이(키보드 등)는 보정하지 않는다.
const fillBottom = () => {
  const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
  const d = Math.round(screen.height - window.innerHeight);
  const gap = standalone && d > 0 && d <= 60 ? d : 0;
  document.documentElement.style.setProperty('--gap-b', `${gap}px`);
};
let fillT = 0;
const refill = () => { window.clearTimeout(fillT); fillT = window.setTimeout(fillBottom, 150); };
fillBottom();
[300, 1000, 2500].forEach((ms) => window.setTimeout(fillBottom, ms));
window.addEventListener('resize', refill);
window.addEventListener('orientationchange', refill);
window.addEventListener('pageshow', refill);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refill(); });

keepStorage();
// ?kit : 일러스트 버튼 키트 모아 보기, ?mock=title|home|live|attend|gacha|palette (&char=&theme=&hit=1) : 가로 화면 시안 (개발용)
const qs = new URLSearchParams(location.search);
const showKit = qs.has('kit');
const mockId = qs.get('mock') as MockId | null;
// 배포된 최신 밸런스 수치(public/data/balance.json)를 받은 뒤 화면을 그린다. 못 받으면(오프라인) 빌드 때 값으로
startManagers();
startServer(); // 서버(Supabase) 설정이 있을 때만: 계정 · 클라우드 저장
loadBalance().finally(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {mockId ? <MockScreen id={mockId} /> : showKit ? <KitShowcase /> : <App />}
  </StrictMode>,
));
// ?debug=1 : 하단 흰 띠 진단용 오버레이 (실기기에서 높이 값을 확인)
if (new URLSearchParams(location.search).has('debug')) {
  const el = document.createElement('div');
  el.className = 'dbg';
  document.body.appendChild(el);
  const upd = () => {
    const app = document.querySelector('.app')?.getBoundingClientRect();
    const tab = document.querySelector('.tabbar')?.getBoundingClientRect();
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;height:0;padding-bottom:var(--sai-b)';
    document.body.appendChild(probe);
    const sab = probe.getBoundingClientRect().height;
    probe.remove();
    const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
    el.textContent = `inner ${innerWidth}x${innerHeight}\nscreen ${screen.width}x${screen.height}\nvisualVP ${Math.round(visualViewport?.height ?? 0)}\nsafeB ${sab}\napp bottom ${Math.round(app?.bottom ?? 0)}\ntab bottom ${Math.round(tab?.bottom ?? 0)}\nstandalone ${standalone}\ngap-b ${getComputedStyle(document.documentElement).getPropertyValue('--gap-b')}`;
  };
  upd(); setInterval(upd, 800);
}
