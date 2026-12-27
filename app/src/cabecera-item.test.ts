import { describe, expect, it } from 'vitest';
import { partesCabecera, tituloOferta, type OpcionesCabecera } from './cabecera-item';
import { parsearItem } from './item';
import { filtrosEstadoItem, filtrosPropiedades } from './filtros-propiedades';
import { leerPropiedades } from './propiedades';
import { AJUSTES_TRADE_DEFECTO, renderCabeceraItemTrade, renderFiltrosItemTrade } from './principal/trade-vista';
import { ANILLO_RARO, UNICO, WAYSTONE_PELIGROSO } from './test/ejemplos';

const anillo = parsearItem(ANILLO_RARO)!;
const partes = (o: Partial<OpcionesCabecera> = {}) => partesCabecera({
  item: anillo, conTrade: true, filtros: filtrosPropiedades(leerPropiedades(anillo.texto)),
  mismaBase: false, filtrarCategoria: true, filtrarRareza: false, atributo: 'data-accion', ...o,
});

describe('título de una oferta', () => {
  it('separa el nombre de la base en raros y únicos', () => {
    expect(tituloOferta({ nombreItem: 'Gale Coil Sapphire Ring', baseItem: 'Sapphire Ring' }, 'Rare')).toEqual({ nombre: 'Gale Coil', base: 'Sapphire Ring' });
    expect(tituloOferta({ nombreItem: 'Sapphire Ring', baseItem: 'Sapphire Ring' }, 'Rare')).toEqual({ nombre: 'Sapphire Ring', base: '' });
  });

  it('deja entero el nombre de los mágicos y normales', () => {
    expect(tituloOferta({ nombreItem: 'Healthy Sapphire Ring', baseItem: 'Sapphire Ring' }, 'Magic')).toEqual({ nombre: 'Healthy Sapphire Ring', base: 'Sapphire Ring' });
    expect(tituloOferta({ nombreItem: 'Superior Sapphire Ring', baseItem: 'Sapphire Ring' }, 'Normal').base).toBe('');
    expect(tituloOferta({}, 'Normal').nombre).toBe('Item');
  });
});

describe('cabecera del item', () => {
  it('la base, la rareza, la clase y los niveles se pulsan en el sitio', () => {
    const p = partes();
    expect(p.titulo).toBe('Gale Band');
    expect(p.base).toMatch(/data-accion="alternar-base" aria-pressed="false"[^>]*>Sapphire Ring</);
    expect(p.sub).toMatch(/data-accion="alternar-rareza" aria-pressed="false"/);
    expect(p.sub).toMatch(/data-accion="alternar-categoria" aria-pressed="true"[^>]*>Rings</);
    expect(p.sub).toMatch(/data-accion="alternar-filtro" data-idx="\d+"[^>]*>iLvl 75</);
  });

  it('con la base marcada, la clase deja de contar', () => {
    const p = partes({ mismaBase: true });
    expect(p.base).toContain('aria-pressed="true"');
    expect(p.sub).toMatch(/alternar-categoria" aria-pressed="false"/);
  });

  it('un Waystone se busca siempre por su base: la clase no se pulsa', () => {
    const p = partes({ item: parsearItem(WAYSTONE_PELIGROSO)!, filtros: [] });
    expect(p.sub).toContain('Waystones');
    expect(p.sub).not.toContain('alternar-categoria');
    expect(p.sub).toContain('alternar-rareza');
  });

  it('sin trade o en un único no hay base que elegir', () => {
    expect(partes({ conTrade: false }).base).toBe('Sapphire Ring');
    expect(partes({ conTrade: false }).sub).not.toContain('<button');
    expect(partes({ item: parsearItem(UNICO)!, filtros: [] }).base).not.toContain('<button');
  });

  it('un item corrupto muestra Corrupto con mayúscula y como botón seleccionable con trade', () => {
    const corrupto = { ...anillo, corrupto: true };
    const filtros = filtrosPropiedades(leerPropiedades(anillo.texto), false, true);
    const conTrade = partes({ item: corrupto, filtros });
    expect(conTrade.sub).toMatch(/data-accion="alternar-filtro" data-idx="\d+" aria-pressed="false"[^>]*>Corrupto</);
    expect(conTrade.sub).not.toContain('>corrupto<');
    const sinTrade = partes({ item: corrupto, filtros, conTrade: false });
    expect(sinTrade.sub).toContain('Corrupto');
    expect(sinTrade.sub).not.toContain('<button');
  });

  it('Twice Corrupted y Sanctified salen como chips clicables en la cabecera', () => {
    const doble = { ...anillo, corrupto: true, dobleCorrupto: true, santificado: true };
    const filtros = [
      ...filtrosPropiedades(leerPropiedades(anillo.texto), false, true),
      ...filtrosEstadoItem(doble),
    ];
    const p = partes({ item: doble, filtros });
    expect(p.sub).toMatch(/data-accion="alternar-filtro" data-idx="\d+" aria-pressed="false"[^>]*>Doble corrupto</);
    expect(p.sub).toMatch(/data-accion="alternar-filtro" data-idx="\d+" aria-pressed="false"[^>]*>Santificado</);
    expect(p.sub).not.toContain('>Corrupto<');
  });

  it('Price Check la pinta en el título y no repite la base ni los niveles debajo', () => {
    const opts = { item: anillo, filtros: filtrosPropiedades(leerPropiedades(anillo.texto)), ajustes: AJUSTES_TRADE_DEFECTO };
    expect(renderCabeceraItemTrade(opts, 'rare')).toMatch(/item-base"><button[^>]*data-trade-accion="alternar-base"/);
    const cuerpo = renderFiltrosItemTrade({ ...opts, cargandoStats: false, busqueda: null, menuAbierto: null, verDerivados: false, verPropiedades: false });
    expect(cuerpo).not.toContain('Sapphire Ring');
    expect(cuerpo).not.toContain('Item Level');
  });
});
