// Enlace al trade oficial para una pieza que pide una guía. Abre la búsqueda en la web: no gasta peticiones de búsqueda.
import { claseDeNombre } from './bases';
import type { ComparacionPieza } from './comparar-guia';
import { parsearItem } from './item';
import type { Trade } from './trade';

/** Un único, por su nombre. Lo demás, por el tipo de pieza y los mods: la base de la guía suele ser la de nivel 1, solo indica cuál es. */
export async function enlaceTradeGuia(trade: Pick<Trade, 'cargarStats' | 'filtros' | 'consulta' | 'enlaceWeb'>, p: Pick<ComparacionPieza, 'unico' | 'base' | 'mods'>, ajustes: { estado: string; tolerancia: number }): Promise<string | undefined> {
  if (p.unico) return trade.enlaceWeb({ query: { status: { option: ajustes.estado }, name: p.unico }, sort: { price: 'asc' } });
  if (!p.base) return undefined;
  // Los frascos y talismanes no están entre las clases: se buscan por su base.
  const clase = (await claseDeNombre(p.base)) ?? 'Flasks';
  const mods = p.mods.length ? `--------\n${p.mods.map((m) => m.texto).join('\n')}\n` : '';
  const item = parsearItem(`Item Class: ${clase}\nRarity: Rare\nGuide\n${p.base}\n--------\nItem Level: 80\n${mods}`);
  if (!item) return undefined;
  await trade.cargarStats();
  const filtros = trade.filtros(item, ajustes.tolerancia).map((f) => ({
    ...f, activo: Boolean(f.statId),
    // Con el margen, un +2 a niveles se quedaría en +1.
    ...(/ to Level of /.test(f.mod.texto) ? { min: f.mod.valores[0] } : {}),
  }));
  return trade.enlaceWeb(trade.consulta(item, filtros, { estado: ajustes.estado, mismaBase: false, web: true }));
}
