import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
  test: { include: ['src/tests/**/*.test.ts'] },
} as any);
