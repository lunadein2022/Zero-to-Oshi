import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' 로 두면 GitHub Pages(/Zero-to-Oshi/), 루트 도메인, 어떤 정적 호스팅에서도 동작한다.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, host: '0.0.0.0', allowedHosts: true },
  preview: { port: 4173, host: '0.0.0.0', allowedHosts: true },
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
