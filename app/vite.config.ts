import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Tauri sirve la interfaz desde dist/ en producción y desde este servidor en desarrollo.
export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        principal: fileURLToPath(new URL('./principal.html', import.meta.url)),
        templo: fileURLToPath(new URL('./templo.html', import.meta.url)),
        tarjetas: fileURLToPath(new URL('./tarjetas.html', import.meta.url)),
        ficha: fileURLToPath(new URL('./ficha.html', import.meta.url)),
        etiquetas: fileURLToPath(new URL('./etiquetas.html', import.meta.url)),
      },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
} as never);
