// Español de Temple Solver. Su código escribe los textos en inglés y va sin tocar (public/templo): aquí se cambian ya
// pintados, cada nodo de texto por separado, con el diccionario inglés → español de es.json.
import es from './es.json';

interface Patron { readonly fijo: number; readonly regla: RegExp; readonly huecos: readonly string[]; readonly texto: string }

const DICCIONARIO: Readonly<Record<string, string>> = es;
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Claves con {0}, {1}…: primero las de más texto fijo, que son las más concretas. */
const PATRONES: readonly Patron[] = Object.entries(DICCIONARIO)
  .filter(([clave]) => /\{\d+\}/.test(clave))
  .map(([clave, texto]) => ({
    fijo: clave.replace(/\{\d+\}/g, '').length,
    regla: new RegExp(`^${clave.split(/\{\d+\}/).map(escapar).join('(.+?)')}$`),
    huecos: clave.match(/\{\d+\}/g)!,
    texto,
  }))
  .sort((a, b) => b.fijo - a.fijo);

function frase(texto: string): string {
  if (!/[a-z]{2}/i.test(texto)) return texto;
  if (Object.hasOwn(DICCIONARIO, texto)) return DICCIONARIO[texto];
  const marca = /^[✓+] (?=\D)/.exec(texto)?.[0];
  if (marca) return marca + frase(texto.slice(marca.length));
  if (texto.includes(' · ')) return texto.split(' · ').map(frase).join(' · ');
  for (const p of PATRONES) {
    const m = p.regla.exec(texto);
    if (!m) continue;
    const valores = new Map(p.huecos.map((h, i) => [h, frase(m[i + 1])]));
    return p.texto.replace(/\{\d+\}/g, (h) => valores.get(h) ?? h);
  }
  return texto;
}

/** Traduce un texto ya pintado; conserva los espacios de los extremos y deja igual lo que no conoce. */
export function alEspañol(texto: string): string {
  const [, antes, centro, despues] = /^(\s*(?:· )?)([\s\S]*?)((?: ·)?\s*)$/.exec(texto)!;
  const limpio = centro.replace(/\s+/g, ' ');
  const traducido = frase(limpio);
  return traducido === limpio ? texto : antes + traducido + despues;
}

const ATRIBUTOS = ['title', 'aria-label', 'aria-description', 'alt', 'placeholder'];

function traducirNodo(nodo: Node): void {
  if (nodo instanceof Text) {
    const texto = alEspañol(nodo.data);
    if (texto !== nodo.data) nodo.data = texto;
    return;
  }
  if (!(nodo instanceof Element)) return;
  for (const atributo of ATRIBUTOS) {
    const valor = nodo.getAttribute(atributo);
    const texto = valor && alEspañol(valor);
    if (texto && texto !== valor) nodo.setAttribute(atributo, texto);
  }
  nodo.childNodes.forEach(traducirNodo);
}

/** Traduce lo que haya y lo que se vaya pintando. Los cambios llegan antes de dibujar: el inglés no se ve. */
export function traducirSiempre(raiz: HTMLElement): void {
  traducirNodo(raiz);
  new MutationObserver((cambios) => {
    for (const c of cambios) {
      if (c.type === 'childList') c.addedNodes.forEach(traducirNodo);
      else traducirNodo(c.target);
    }
  }).observe(raiz, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
}
