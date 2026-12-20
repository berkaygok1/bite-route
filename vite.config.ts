import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(process.env.GITHUB_SHA ?? 'dev') }, // live-update version id (src/systems/liveUpdate.ts)
  server: { host: true, port: 5173 },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
  test: { include: ['src/tests/**/*.test.ts'] },
} as any);
