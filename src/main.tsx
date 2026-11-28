import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { keepStorage } from './game/store';
import App from './ui/App';
import './styles.css';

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
// 홈 화면 앱(standalone)에서 창이 화면보다 짧으면 그만큼 아래로 늘려서 하단 띠를 없앤다
const fillBottom = () => {
  const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
  const gap = standalone ? Math.max(0, Math.min(60, Math.round(screen.height - window.innerHeight))) : 0;
  document.documentElement.style.setProperty('--gap-b', `${gap}px`);
};
fillBottom();
// 일시적인 resize(키보드·오버레이 등)로 값이 흔들려 화면 아래가 잘리지 않도록 가로폭이 바뀔 때만 다시 계산
let lastW = innerWidth;
window.addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; window.setTimeout(fillBottom, 300); } });
window.addEventListener('orientationchange', () => window.setTimeout(fillBottom, 400));

keepStorage();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
// ?debug=1 : 하단 흰 띠 진단용 오버레이 (실기기에서 높이 값을 확인)
if (new URLSearchParams(location.search).has('debug')) {
  const el = document.createElement('div');
  el.className = 'dbg';
  document.body.appendChild(el);
  const upd = () => {
    const app = document.querySelector('.app')?.getBoundingClientRect();
    const tab = document.querySelector('.tabbar')?.getBoundingClientRect();
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;height:0;padding-bottom:env(safe-area-inset-bottom,0px)';
    document.body.appendChild(probe);
    const sab = probe.getBoundingClientRect().height;
    probe.remove();
    const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
    el.textContent = `inner ${innerWidth}x${innerHeight}\nscreen ${screen.width}x${screen.height}\nvisualVP ${Math.round(visualViewport?.height ?? 0)}\nsafeB ${sab}\napp bottom ${Math.round(app?.bottom ?? 0)}\ntab bottom ${Math.round(tab?.bottom ?? 0)}\nstandalone ${standalone}\ngap-b ${getComputedStyle(document.documentElement).getPropertyValue('--gap-b')}`;
  };
  upd(); setInterval(upd, 800);
}
