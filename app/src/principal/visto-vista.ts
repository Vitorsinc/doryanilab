// «Craftear un item que has visto»: encima del planificador, para pegar un item o usar el último copiado.
import { tx } from '../i18n';
import type { PeticionVisto } from '../item-visto';
import type { Item } from '../item';

export interface OpcionesVisto {
  /** Último item copiado. */
  actual: () => Item | null;
  /** Lo lleva al planificador; devuelve el error, si lo hay. */
  craftear: (p: PeticionVisto) => Promise<string | undefined>;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function crearVisto(raiz: HTMLElement, op: OpcionesVisto) {
  raiz.hidden = false;
  raiz.innerHTML = `<div class="panel-title">${tx`Craftear un item que has visto`}</div>
    <p class="rec-nota">${tx`Pulsa ⚒ en una oferta del trade o pega aquí el texto de un item: sus mods pasan a ser los objetivos y sale la ruta más barata desde una base limpia.`}</p>
    <textarea spellcheck="false" placeholder="${tx`Pega aquí el texto del item`}" aria-label="${tx`Pega aquí el texto del item`}"></textarea>
    <div class="visto-acciones"><button type="button" class="btn btn-sm" hidden></button><span class="c-warn" role="alert"></span></div>`;
  const campo = raiz.querySelector('textarea')!;
  const boton = raiz.querySelector('button')!;
  const aviso = raiz.querySelector('[role="alert"]')!;

  async function craftear(texto: string): Promise<void> {
    if (!texto.trim()) return;
    aviso.textContent = '';
    const error = await op.craftear({ texto });
    aviso.textContent = error ?? '';
    if (!error) campo.value = '';
  }

  campo.addEventListener('input', () => void craftear(campo.value));
  boton.addEventListener('click', () => void craftear(op.actual()?.texto ?? ''));

  return {
    actualizar(): void {
      const item = op.actual();
      boton.hidden = !item || (item.rareza !== 'Rare' && item.rareza !== 'Magic') || !item.mods.length;
      if (item) boton.innerHTML = tx`Usar el último que copiaste: ${esc(item.nombre)}`;
    },
  };
}
