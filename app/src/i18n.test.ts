// Vigila que todo lo que ve el usuario tenga traducción: al añadir un texto en español hay que envolverlo en `tx`
// y poner su inglés en `i18n/en.json`.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import paginaPrincipal from '../principal.html?raw';
import en from './i18n/en.json';
import { ATRIBUTOS_VISIBLES, claveTexto, leerIdioma, traducir } from './i18n';

const DICCIONARIO = en as Record<string, string>;
const FUENTES = import.meta.glob(['./**/*.ts', '!./**/*.test.ts', '!./test/**', '!./i18n.ts'], {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

/** Letras o palabras que solo aparecen en un texto en español. */
const ESPAÑOL = /[áéíóúñ¿¡«]|(?<![\p{L}-])(?:el|la|los|las|un|una|del|con|sin|para|por|que|tu|tus|ofertas?|precios?|pulsa|ning[uú]n|hace|desde|estimados?|usos?|mediana|resultados)(?![\p{L}-])/iu;
/** Una sola palabra en minúsculas y sin acentos («precio», «ofertas») es un identificador, no un texto. */
const IDENTIFICADOR = /^[a-z]+$/;

interface Textos { claves: { clave: string; sitio: string }[]; sueltos: string[] }

function partesPlantilla(n: ts.TemplateLiteral): string[] {
  return ts.isNoSubstitutionTemplateLiteral(n) ? [n.text] : [n.head.text, ...n.templateSpans.map((s) => s.literal.text)];
}

/** Lo visible de un trozo de HTML: el texto entre etiquetas y los atributos que se leen. */
function visibles(html: string): string[] {
  if (!/<[a-z/]/i.test(html)) return [html];
  const atributos = [...html.matchAll(new RegExp(`\\s(?:${ATRIBUTOS_VISIBLES.join('|')})="([^"]*)"`, 'g'))].map((m) => m[1]);
  return [...html.replace(/<[^>]*(?:>|$)/g, '\n').split('\n'), ...atributos];
}

function esComparacion(n: ts.Node): boolean {
  const p = n.parent;
  if (ts.isBinaryExpression(p)) return /^[!=]==?$/.test(p.operatorToken.getText());
  if (ts.isPropertyAssignment(p) && p.name === n) return true;
  return ts.isCaseClause(p) || ts.isLiteralTypeNode(p) || ts.isImportDeclaration(p) || ts.isElementAccessExpression(p);
}

function leerFuente(ruta: string, codigo: string): Textos {
  const archivo = ts.createSourceFile(ruta, codigo, ts.ScriptTarget.Latest, true);
  const r: Textos = { claves: [], sueltos: [] };
  const sitio = (n: ts.Node) => `${ruta}:${archivo.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const visitar = (n: ts.Node): void => {
    if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === 'tx') {
      r.claves.push({ clave: claveTexto(partesPlantilla(n.template)), sitio: sitio(n) });
      if (ts.isTemplateExpression(n.template)) n.template.templateSpans.forEach((s) => visitar(s.expression));
      return;
    }
    if (ts.isCallExpression(n) && n.expression.getText() === 'tx' && ts.isStringLiteralLike(n.arguments[0])) {
      r.claves.push({ clave: claveTexto([n.arguments[0].text]), sitio: sitio(n) });
      return;
    }
    if ((ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) && !esComparacion(n)) {
      const texto = ts.isStringLiteralLike(n) ? n.text : partesPlantilla(n).join('\u0000');
      for (const v of visibles(texto)) {
        if (ESPAÑOL.test(v.replaceAll('\u0000', ' ')) && !IDENTIFICADOR.test(v)) r.sueltos.push(`${sitio(n)} ${v.trim()}`);
      }
    }
    ts.forEachChild(n, visitar);
  };
  visitar(archivo);
  return r;
}

function textosHtml(html: string): string[] {
  const cuerpo = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
  const entidades = (s: string) => s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const textos = cuerpo.split(/<[^>]*>/);
  const atributos = [...cuerpo.matchAll(new RegExp(`\\s(?:${ATRIBUTOS_VISIBLES.join('|')})="([^"]*)"`, 'g'))].map((m) => m[1]);
  return [...textos, ...atributos].map((t) => claveTexto([entidades(t)])).filter((t) => /\p{L}{2}/u.test(t));
}

const leidas = Object.entries(FUENTES).map(([ruta, codigo]) => leerFuente(ruta, codigo));

describe('traducción al inglés', () => {
  it('tiene todos los textos del código', () => {
    const faltan = leidas.flatMap((l) => l.claves).filter((c) => !Object.hasOwn(DICCIONARIO, c.clave));
    expect(faltan).toEqual([]);
  });

  it('tiene todos los textos de principal.html', () => {
    expect([...new Set(textosHtml(paginaPrincipal))].filter((t) => !Object.hasOwn(DICCIONARIO, t))).toEqual([]);
  });

  it('no deja textos en español sin pasar por tx', () => {
    expect(leidas.flatMap((l) => l.sueltos).join("\n")).toBe("");
  });

  it('no deja español en las traducciones ni usa valores que no existen', () => {
    const malas = Object.entries(DICCIONARIO).filter(([clave, texto]) => {
      const huecos = new Set(clave.match(/\{\d+\}/g));
      return !texto || /[áéíóúñ¿¡«»]/i.test(texto) || (texto.match(/\{\d+\}/g) ?? []).some((h) => !huecos.has(h));
    });
    expect(malas).toEqual([]);
  });
});

describe('traducir', () => {
  const dic = { 'Pila de {0}: {1}': '{1} for a stack of {0}', 'Sin precio': 'No price' };

  it('coloca los valores en el orden de la traducción', () => {
    expect(traducir(dic, ['Pila de ', ': ', ''], [3, '2 ex'])).toBe('2 ex for a stack of 3');
  });

  it('conserva los espacios de los extremos y deja igual lo que no conoce', () => {
    expect(traducir(dic, [' Sin precio '])).toBe(' No price ');
    expect(traducir(dic, ['Otra cosa'])).toBe('Otra cosa');
    expect(traducir(dic, ['constructor'])).toBe('constructor');
  });
});

describe('idioma inicial', () => {
  const almacen = (datos: Record<string, string>) => ({ getItem: (k: string) => datos[k] ?? null });

  it('respeta el guardado', () => {
    expect(leerIdioma(almacen({ 'onmypath.idioma': 'en', ajustes: '{}' }), 'es-ES')).toBe('en');
  });

  it('mantiene el español a quien ya usaba la app', () => {
    expect(leerIdioma(almacen({ ajustes: '{}' }), 'en-US')).toBe('es');
  });

  it('usa el de Windows en una instalación nueva', () => {
    expect(leerIdioma(almacen({}), 'es-MX')).toBe('es');
    expect(leerIdioma(almacen({}), 'de-DE')).toBe('en');
  });
});
