import { expect, it } from 'vitest';

const paginas = import.meta.glob('../*.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// Con un <style> en la página, Tauri añade un nonce al CSP y la app publicada ignora todos los style="…" (0.9.0 y 0.9.1).
it('ninguna página lleva <style>', () => {
  expect(Object.keys(paginas)).toContain('../principal.html');
  for (const [ruta, html] of Object.entries(paginas)) expect(html.replace(/<!--[\s\S]*?-->/g, ''), ruta).not.toMatch(/<style[\s>]/i);
});
