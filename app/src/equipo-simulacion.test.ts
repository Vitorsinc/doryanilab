import { describe, expect, it } from 'vitest';
import {
  agregarCandidatoCarrito,
  aplicarCambioEscenario,
  cambiosParaPob,
  contarIncidencias,
  crearEscenarioVacio,
  deshacerEscenario,
  elegirHuecoDestino,
  esTextoItemEquipable,
  formatearIncidencia,
  huecosSugeridosDeItem,
  huellaTextoItem,
  ordenarIncidencias,
  quitarCandidatoCarrito,
  restaurarHuecoEscenario,
  quitarIncompatibles,
  resumenCosteCandidatos,
  revertirEscenario,
  textoAFichaItem,
  type IncidenciaEquipo,
} from './equipo-simulacion';

describe('equipo-simulacion', () => {
  it('detecta ítems equipables y rechaza divisas o texto arbitrario', () => {
    expect(esTextoItemEquipable('Item Class: Rings\nRarity: Rare\nStorm Coil\nRuby Ring')).toBe(true);
    expect(esTextoItemEquipable('Item Class: Stackable Currency\nRarity: Currency\nDivine Orb')).toBe(false);
    expect(esTextoItemEquipable('Item Class: Waystones\nRarity: Rare\nWaystone (Tier 15)')).toBe(false);
    expect(esTextoItemEquipable('Item Class: Jewels\nRarity: Rare\nEmerald')).toBe(false);
    expect(esTextoItemEquipable('hola mundo')).toBe(false);
  });

  it('elige el hueco compatible correcto sin forzar un selector incompatible como Botas', () => {
    expect(elegirHuecoDestino(['Ring 1', 'Ring 2'], 'Boots', 'Ring 1')).toBe('Ring 1');
    expect(elegirHuecoDestino(['Ring 1', 'Ring 2'], 'Ring 2', 'Ring 1')).toBe('Ring 2');
    expect(elegirHuecoDestino(['Helmet'], 'Boots', undefined)).toBe('Helmet');
    expect(elegirHuecoDestino([], 'Boots', undefined, 'Amulet')).toBe('Boots');
  });

  it('sugiere huecos compatibles según Item Class y filtra por huecos disponibles', () => {
    expect(huecosSugeridosDeItem('Item Class: Rings\nRarity: Rare\nA\nRuby Ring')).toEqual(['Ring 1', 'Ring 2', 'Ring 3']);
    expect(huecosSugeridosDeItem('Item Class: Rings\nRarity: Rare\nA\nRuby Ring', ['Ring 1', 'Ring 2', 'Amulet'])).toEqual(['Ring 1', 'Ring 2']);
    expect(huecosSugeridosDeItem('Item Class: Bows\nRarity: Rare\nB\nDualstring Bow', ['Weapon 1', 'Weapon 2'])).toEqual(['Weapon 1']);
    expect(huecosSugeridosDeItem('Item Class: Quivers\nRarity: Rare\nQ\nVolant Quiver', ['Weapon 1', 'Weapon 2'])).toEqual(['Weapon 2']);
  });

  it('permite múltiples candidatos por hueco en el carrito sin sobrescribir alternativas', () => {
    let lista = agregarCandidatoCarrito([], {
      hueco: 'Ring 1',
      nombre: 'Storm Coil',
      texto: 'Rarity: Rare\nStorm Coil\nRuby Ring',
      precio: 2,
      divisa: 'divine',
      origen: 'trade',
    });
    lista = agregarCandidatoCarrito(lista, {
      hueco: 'Ring 1',
      nombre: 'Doom Band',
      texto: 'Rarity: Rare\nDoom Band\nGold Ring',
      precio: 3,
      divisa: 'divine',
      origen: 'trade',
    });
    expect(lista).toHaveLength(2);
    // Misma huella y hueco: actualiza precio en vez de duplicar
    lista = agregarCandidatoCarrito(lista, {
      hueco: 'Ring 1',
      nombre: 'Storm Coil',
      texto: 'Rarity: Rare\r\nStorm Coil\r\nRuby Ring  ',
      precio: 1.5,
      divisa: 'divine',
      origen: 'trade',
    });
    expect(lista).toHaveLength(2);
    expect(huellaTextoItem('Rarity: Rare\r\nStorm Coil  ')).toBe('Rarity: Rare\nStorm Coil');
    expect(resumenCosteCandidatos(lista)).toEqual([{ divisa: 'divine', total: 4.5 }]);
    lista = quitarCandidatoCarrito(lista, lista[0].id);
    expect(lista).toHaveLength(1);
  });

  it('gestiona escenario con equipar, quitar, deshacer, restaurar hueco y revertir', () => {
    let esc = crearEscenarioVacio();
    esc = aplicarCambioEscenario(esc, 'Ring 1', {
      accion: 'equipar',
      piezaId: 'p1',
      texto: 'Rarity: Rare\nA\nRuby Ring',
      nombre: 'A',
      copiarRunas: true,
    });
    esc = aplicarCambioEscenario(esc, 'Weapon 2', { accion: 'quitar' });
    expect(cambiosParaPob(esc)).toEqual({
      'Ring 1': { accion: 'equipar', texto: 'Rarity: Rare\nA\nRuby Ring', copiarRunas: true },
      'Weapon 2': { accion: 'quitar' },
    });
    esc = deshacerEscenario(esc);
    expect(Object.keys(esc.cambios)).toEqual(['Ring 1']);
    esc = restaurarHuecoEscenario(esc, 'Ring 1');
    expect(Object.keys(esc.cambios)).toEqual([]);
    esc = aplicarCambioEscenario(esc, 'Amulet', { accion: 'quitar' });
    esc = revertirEscenario();
    expect(Object.keys(esc.cambios)).toEqual([]);
  });

  it('ordena, cuenta y formatea incidencias sin dejar marcadores literales', () => {
    const lista: IncidenciaEquipo[] = [
      { codigo: 'res_baja_cap', gravedad: 'advertencia', huecos: [], atributo: 'Cold', actual: 64, requerido: 75, preexistente: false },
      { codigo: 'habilidad_inutilizable', gravedad: 'bloqueante', huecos: [], habilidad: 'Lightning Arrow', preexistente: false },
      { codigo: 'atributo_insuficiente', gravedad: 'bloqueante', huecos: [], atributo: 'Str', actual: 162, requerido: 180, preexistente: true },
    ];
    const ordenadas = ordenarIncidencias(lista);
    expect(ordenadas.map((i) => i.codigo)).toEqual([
      'habilidad_inutilizable',
      'atributo_insuficiente',
      'res_baja_cap',
    ]);
    expect(contarIncidencias(ordenadas)).toEqual({ bloqueantes: 2, advertencias: 1, info: 0 });
    for (const inc of ordenadas) {
      const f = formatearIncidencia(inc, (h) => h);
      expect(f.titulo).not.toContain('${');
      expect(f.detalle).not.toContain('${');
      expect(f.titulo.length).toBeGreaterThan(0);
    }
  });

  it('convierte texto del juego y texto PoB2 en FichaItem legible', () => {
    const juego = textoAFichaItem(
      'Item Class: Rings\nRarity: Rare\nStorm Coil\nRuby Ring\n--------\nRequirements:\nLevel: 64\n--------\nItem Level: 82\n--------\n+24% to Fire Resistance (implicit)\n--------\n+78 to maximum Life\n+32% to Cold Resistance\n--------\nCorrupted',
    );
    expect(juego.nombre).toBe('Storm Coil');
    expect(juego.base).toBe('Ruby Ring');
    expect(juego.rareza).toBe('RARE');
    expect(juego.requisitos).toBe('Level 64');
    expect(juego.implicitos).toBe(1);
    expect(juego.mods).toEqual(['+24% to Fire Resistance', '+78 to maximum Life', '+32% to Cold Resistance']);
    expect(juego.corrupto).toBe(true);

    const pob = textoAFichaItem(
      'Rarity: UNIQUE\nHeadhunter\nHeavy Belt\nLevelReq: 40\nImplicits: 1\n{range:0.5}+25 to Strength\nWhen you Kill a Rare monster, you gain its Modifiers for 20 seconds',
    );
    expect(pob.nombre).toBe('Headhunter');
    expect(pob.base).toBe('Heavy Belt');
    expect(pob.rareza).toBe('UNIQUE');
    expect(pob.implicitos).toBe(1);
    expect(pob.mods?.[0]).toBe('+25 to Strength');
  });

  it('retira de una prueba guardada las piezas que no encajan en su hueco', () => {
    let esc = crearEscenarioVacio();
    esc = aplicarCambioEscenario(esc, 'Boots', { accion: 'equipar', piezaId: 'j', texto: 'Rarity: RARE\nEagle Creed\nEmerald', nombre: 'Eagle Creed' });
    esc = aplicarCambioEscenario(esc, 'Amulet', { accion: 'quitar' });
    const res = quitarIncompatibles(esc, [
      { codigo: 'hueco_incompatible', gravedad: 'bloqueante', huecos: ['Boots'], preexistente: false },
    ]);
    expect(Object.keys(res.escenario.cambios)).toEqual(['Amulet']);
    expect(res.escenario.historial).toEqual([]);
    expect(res.quitadas.map((i) => i.huecos[0])).toEqual(['Boots']);
    expect(quitarIncompatibles(res.escenario, []).escenario).toBe(res.escenario);
  });
});
