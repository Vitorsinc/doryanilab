// Precio medio de cada día desde que salió la liga, de poe2scout (que lo saca del Currency Exchange oficial de GGG).
// Solo para lo que se cambia ahí: en los únicos apunta la oferta más barata y no es de fiar.
import type { Ninja, PrecioNinja } from './ninja';
import type { Peticion } from './red';

const API = 'https://api.poe2scout.com/poe2/Leagues';
/** Días que se piden como mucho: más de lo que dura una liga. */
const MAX_DIAS = 200;

export interface PuntoHistorico { dia: string; total: number; volumen?: number }

interface DiaScout { precio: number; volumen?: number }

const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim();

export class HistoricoLiga {
  private ids?: Promise<Map<string, number>>;
  private dias = new Map<string, Promise<Map<string, DiaScout>>>();

  constructor(private http: Peticion, private liga: string) {}

  private async get(ruta: string): Promise<unknown> {
    const r = await this.http('GET', `${API}/${encodeURIComponent(this.liga)}/${ruta}`);
    if (r.estado !== 200) throw new Error(`poe2scout: HTTP ${r.estado}`);
    return r.cuerpo;
  }

  /** Si falla no se guarda, para poder pedirlo otra vez. */
  private async idDe(nombre: string): Promise<number | undefined> {
    this.ids ??= this.get('Items').then((lista) => {
      const ids = new Map<string, number>();
      for (const i of Array.isArray(lista) ? lista : []) {
        if (i?.BaseItemTypeId && typeof i.Text === 'string' && typeof i.ItemId === 'number') ids.set(norm(i.Text), i.ItemId);
      }
      return ids;
    });
    try {
      return (await this.ids).get(norm(nombre));
    } catch (e) {
      this.ids = undefined;
      throw e;
    }
  }

  /** Media de cada día en exalted (y volumen diario); vacío si poe2scout no sigue ese objeto. */
  private async enExalted(nombre: string): Promise<Map<string, DiaScout>> {
    const clave = norm(nombre);
    let p = this.dias.get(clave);
    if (!p) {
      p = this.idDe(nombre).then(async (id) => {
        const dias = new Map<string, DiaScout>();
        if (id === undefined) return dias;
        const c = await this.get(`Items/${id}/DailyStatsHistory?dayCount=${MAX_DIAS}`) as
          { BaseCurrencyApiId?: string; DailyStats?: { Time?: string; Average?: number; Volume?: number }[] } | null;
        if (c?.BaseCurrencyApiId !== 'exalted') return dias;
        for (const d of c.DailyStats ?? []) {
          if (typeof d.Time === 'string' && typeof d.Average === 'number' && d.Average > 0) {
            const volumen = typeof d.Volume === 'number' && Number.isFinite(d.Volume) && d.Volume >= 0 ? Math.round(d.Volume) : undefined;
            dias.set(d.Time.slice(0, 10), { precio: d.Average, ...(volumen !== undefined ? { volumen } : {}) });
          }
        }
        return dias;
      });
      this.dias.set(clave, p);
      p.catch(() => this.dias.delete(clave));
    }
    return p;
  }

  /**
   * Un punto por día en `moneda` (exalted o divine), cada uno con el cambio de su día. El de hoy es `ahora`, el precio
   * que ya enseña la app. Vacío si no hay histórico o no llega más atrás que los 7 días de poe.ninja.
   */
  async puntos(
    p: PrecioNinja,
    moneda: string,
    divisas: Ninja['divisas'],
    hoy: string,
    volumenHoy?: number,
  ): Promise<PuntoHistorico[]> {
    // El exalted es la unidad de poe2scout: contra sí mismo siempre vale 1.
    if (p.ofertas !== undefined || p.nombre === divisas.nombres.get('exalted')) return [];
    if (moneda !== 'exalted' && moneda !== 'divine') return [];
    const tasa = divisas.tasas.get(moneda);
    if (!tasa) return [];
    const [dias, divine] = await Promise.all([
      this.enExalted(p.nombre),
      moneda === 'divine' ? this.enExalted(divisas.nombres.get('divine') ?? 'Divine Orb') : undefined,
    ]);
    const puntos: PuntoHistorico[] = [];
    for (const [dia, dato] of dias) {
      const cambio = divine ? divine.get(dia)?.precio : 1;
      if (dia < hoy && cambio) {
        puntos.push({
          dia,
          total: dato.precio / cambio,
          ...(dato.volumen !== undefined ? { volumen: dato.volumen } : {}),
        });
      }
    }
    if (puntos.length < 8) return [];
    puntos.sort((a, b) => a.dia.localeCompare(b.dia));
    puntos.push({
      dia: hoy,
      total: p.valor * tasa,
      ...(typeof volumenHoy === 'number' && Number.isFinite(volumenHoy) && volumenHoy > 0 ? { volumen: Math.round(volumenHoy) } : {}),
    });
    return puntos;
  }
}
