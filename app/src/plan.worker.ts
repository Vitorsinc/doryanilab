// El cálculo del plan va en un hilo aparte: con muchos objetivos tarda segundos y no puede congelar la ventana.
import { planificar, type PeticionPlan } from './planificador';

self.onmessage = (e: MessageEvent<PeticionPlan>) => {
  const { crafteo, objetivos, evitar, precios, precioBase, simulaciones, esfuerzo, fases } = e.data;
  self.postMessage(planificar(crafteo, objetivos, { precio: (n) => precios[n], precioBase, evitar, simulaciones, esfuerzo, fases }));
};
