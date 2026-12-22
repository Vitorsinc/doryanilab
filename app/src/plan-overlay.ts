// El «siguiente paso» del plan guardado y del item que se está copiando, en el overlay: se calcula al copiar un item de su base.
import { tx } from './i18n';
import type { EstadoCrafteo } from './crafteo';
import { leerCopia } from './item-visto';
import type { Ninja } from './ninja';
import { coincidePlan, crearCalculadora, iconoDeNinja, imagenesMonedas, peticionPlan, textoSiguiente } from './plan-calculo';
import { leerPlan, type PlanGuardado } from './planificador';
import './plan-overlay.css';

interface Linea { titulo: string; prefijo: string; plan: PlanGuardado; esfuerzo?: number; texto: string; imagenes: string }

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function crearPlanOverlay(repintar: () => void, cargarNinja: () => Promise<Ninja>) {
  const calculadoras = [crearCalculadora(), crearCalculadora()];
  let lineas: Linea[] = [];
  let seq = 0;
  return {
    async actualizar(crafteo: EstadoCrafteo | null): Promise<void> {
      const mio = ++seq;
      const espera = { texto: tx('Calculando el plan…'), imagenes: '' };
      const plan = leerPlan();
      const copia = leerCopia();
      lineas = [];
      if (crafteo && coincidePlan(plan, crafteo)) lineas.push({ titulo: tx('Del plan de crafteo de la ventana principal'), prefijo: '', plan, ...espera });
      if (crafteo && copia && coincidePlan(copia.plan, crafteo)) {
        lineas.push({ titulo: tx('De «Copiar un item», en la ventana principal'), prefijo: `${tx`Copia de ${copia.nombre}`} · `, plan: copia.plan, esfuerzo: copia.esfuerzo, ...espera });
      }
      repintar();
      if (!crafteo || !lineas.length) return;
      await Promise.all(lineas.map(async (l, i) => {
        try {
          const ninja = await cargarNinja();
          if (mio !== seq) return;
          const r = await calculadoras[i](peticionPlan(crafteo, l.plan, ninja, { esfuerzo: l.esfuerzo, simulaciones: 1 }));
          if (mio !== seq) return;
          l.texto = textoSiguiente(r);
          if (!('error' in r)) l.imagenes = imagenesMonedas(r.siguiente?.monedas ?? [], iconoDeNinja(ninja));
        } catch (e) {
          if (mio !== seq) return;
          l.texto = tx`Plan: ${String(e)}`;
        }
        repintar();
      }));
    },
    html(): string {
      return lineas.map((l) => `<div class="sec plan-siguiente" title="${l.titulo}">${l.imagenes}${esc(l.prefijo + l.texto)}</div>`).join('');
    },
  };
}
