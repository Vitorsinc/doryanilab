import { defineConfig } from 'vite';

// Tauri sirve la interfaz desde dist/ en producción y desde este servidor en desarrollo.
export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
  test: { include: ['src/**/*.test.ts'] },
} as never);
