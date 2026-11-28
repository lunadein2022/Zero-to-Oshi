import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

// public/ui/ 에 넣은 버튼·아이콘 이미지를 빌드 때 자동으로 목록화 → 게임이 이름 그대로 스킨 교체
function uiSkin(): Plugin {
  const VID = 'virtual:skin';
  const dir = path.resolve(__dirname, 'public/ui');
  return {
    name: 'ui-skin',
    resolveId(id) { return id === VID ? '\0' + VID : null; },
    load(id) {
      if (id !== '\0' + VID) return null;
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(png|webp|jpe?g|svg)$/i.test(f)) : [];
      return `export default ${JSON.stringify(files)};`;
    },
    configureServer(server) {
      if (fs.existsSync(dir)) server.watcher.add(dir);
    },
  };
}

// base: './' 로 두면 GitHub Pages(/Zero-to-Oshi/), 루트 도메인, 어떤 정적 호스팅에서도 동작한다.
export default defineConfig({
  base: './',
  plugins: [react(), uiSkin()],
  server: { port: 5173, host: '0.0.0.0', allowedHosts: true },
  preview: { port: 4173, host: '0.0.0.0', allowedHosts: true },
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
