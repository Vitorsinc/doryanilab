// Selector de base en Crafteo: clase, base y nivel de item.
import { tx } from '../i18n';
import { claseDeBase, textoDeBase, type BasePob } from '../bases';
import './base-vista.css';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function crearSelectorBase(contenedor: HTMLElement, usar: (texto: string) => void) {
  let porClase = new Map<string, BasePob[]>();

  function opcionesBase(clase: string): string {
    return (porClase.get(clase) ?? []).map((b) => `<option>${esc(b.nombre)}</option>`).join('');
  }

  const aplicar = () => {
    const valor = (n: string) => contenedor.querySelector<HTMLInputElement>(`[name="${n}"]`)!.value;
    const nivel = Math.min(100, Math.max(1, Math.round(Number(valor('nivel'))) || 82));
    if (valor('base')) usar(textoDeBase(valor('clase'), valor('base'), nivel));
  };

  contenedor.addEventListener('change', (e) => {
    const sel = e.target as HTMLSelectElement;
    if (sel.name === 'clase') {
      contenedor.querySelector<HTMLSelectElement>('[name="base"]')!.innerHTML = opcionesBase(sel.value);
    }
    if (sel.name === 'clase' || sel.name === 'base' || sel.name === 'nivel') {
      aplicar();
    }
  });
  contenedor.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('button')) return;
    aplicar();
  });

  return {
    cargar(bases: BasePob[], version: string): void {
      porClase = new Map();
      // De más a menos nivel: las bases buenas primero.
      for (const b of [...bases].sort((a, z) => (z.nivel ?? 0) - (a.nivel ?? 0) || a.nombre.localeCompare(z.nombre))) {
        const clase = claseDeBase(b);
        if (!clase || porClase.get(clase)?.some((x) => x.nombre === b.nombre)) continue;
        porClase.set(clase, [...(porClase.get(clase) ?? []), b]);
      }
      const clases = [...porClase.keys()].sort();
      contenedor.hidden = clases.length === 0;
      contenedor.innerHTML = `<div class="base-campos" title="${tx`Datos del juego: ${esc(version)}`}">
        <label>${tx`Clase`} <select name="clase">${clases.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
        <label>${tx`Base`} <select name="base">${opcionesBase(clases[0] ?? '')}</select></label>
        <label>iLvl <input name="nivel" type="number" min="1" max="100" value="82"></label>
        <button type="button">${tx`Usar`}</button></div>`;
    },
  };
}
