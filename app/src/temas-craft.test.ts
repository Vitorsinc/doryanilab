import { describe, expect, it } from 'vitest';

async function leerCss(relativa: string): Promise<string> {
  const fs = (await import('node:fs' as string)) as { readFileSync: (p: URL, enc: string) => string };
  return fs.readFileSync(new URL(relativa, import.meta.url), 'utf8');
}

const SIN_SOMBRAS = (css: string) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !/box-shadow\s*:/.test(l))
    .join('\n');

describe('tokens de tema en Craft', () => {
  it('base-vista.css no usa colores hexadecimales ni rgba fijos fuera de sombras', async () => {
    const raw = await leerCss('./principal/base-vista.css');
    expect(raw.length).toBeGreaterThan(0);
    const css = SIN_SOMBRAS(raw);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/rgba\(\s*(?:0\s*,\s*0\s*,\s*0|255\s*,\s*255\s*,\s*255)/);
  });

  it('el bloque Blueprint y buscador de mods en plan-vista.css usa solo tokens de tema', async () => {
    const raw = await leerCss('./principal/plan-vista.css');
    const inicio = raw.indexOf('.bp-contenedor');
    expect(inicio).toBeGreaterThan(-1);
    const css = SIN_SOMBRAS(raw.slice(inicio));
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/rgba\(\s*(?:0\s*,\s*0\s*,\s*0|255\s*,\s*255\s*,\s*255)/);
  });
});
