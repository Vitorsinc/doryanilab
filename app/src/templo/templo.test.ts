import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import es from './es.json';
import { alEspañol } from './traducir';

const FUENTES = import.meta.glob(['../../public/templo/*.mjs'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Un texto unido a otro (con «+» o dentro de una plantilla) se pinta con lo que lleva al lado: solo no es una frase. */
function unido(n: ts.Node): boolean {
  const p = n.parent;
  if (ts.isParenthesizedExpression(p) || ts.isConditionalExpression(p)) return unido(p);
  return ts.isBinaryExpression(p) || ts.isTemplateSpan(p);
}

/** Frases enteras del código de Temple Solver: textos sin HTML de cuatro palabras o más. */
function frases(codigo: string): string[] {
  const salida: string[] = [];
  const visitar = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n) && !unido(n) && /^[A-Z][^<>=]*(?: [^<>=\s]+){3}/.test(n.text) && !/^M[\d-]/.test(n.text)) salida.push(n.text);
    ts.forEachChild(n, visitar);
  };
  visitar(ts.createSourceFile('x.js', codigo, ts.ScriptTarget.Latest, true));
  return salida.filter((t) => /[a-z]{3}/.test(t) && !t.includes('<'));
}

describe('español del planificador del templo', () => {
  it('tiene todas las frases de Temple Solver', () => {
    const todas = Object.values(FUENTES).flatMap(frases);
    expect(todas.length).toBeGreaterThan(100);
    expect(todas.filter((t) => alEspañol(t) === t)).toEqual([]);
  });

  it('no usa huecos que no existen', () => {
    const malas = Object.entries(es).filter(([clave, texto]) => !texto || (texto.match(/\{\d+\}/g) ?? []).some((h) => !clave.includes(h)));
    expect(malas).toEqual([]);
  });

  it('traduce por trozos, con valores y sin tocar los nombres del juego', () => {
    expect(alEspañol('Step 3 · B7 · Alchemy Lab II · Protected')).toBe('Paso 3 · B7 · Alchemy Lab II · Protegida');
    expect(alEspañol(' · Disconnected ')).toBe(' · Desconectada ');
    expect(alEspañol('Treasure Vault')).toBe('Treasure Vault');
    expect(alEspañol('18 / 81 tiles')).toBe('18 / 81 casillas');
  });
});
