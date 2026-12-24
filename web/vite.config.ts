import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const SERVER = 'http://127.0.0.1:47821';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../server/guitar_lessons/web',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
  server: {
    host: '127.0.0.1',
    proxy: { '/api': { target: SERVER, changeOrigin: true } },
  },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
