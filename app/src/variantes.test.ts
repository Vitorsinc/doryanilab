import { describe, expect, it } from 'vitest';
import datos from './datos-bases.json';
import { lineasCompatiblesDeBase } from './bases';
import { elegirVariante, nombreVariante, partirImplicito, prefijoComun, varianteElegida } from './variantes';

const implicito = (base: string): string | undefined => (datos.bases as Array<{ nombre: string; implicito?: string }>)
  .find((b) => b.nombre === base)?.implicito;

describe('variantes de una base', () => {
  it('separa lo fijo de las opciones, sin etiquetas', () => {
    const { fijos, variantes } = partirImplicito(implicito('Lament Amulet'));
    expect(fijos).toEqual(['-1 Prefix Modifier allowed']);
    expect(variantes).toHaveLength(42);
    expect(variantes[0]).toBe('Grants Skill: Level (1-20) Arctic Armour');
    expect(nombreVariante(variantes[0])).toBe('Arctic Armour');
    expect(prefijoComun(variantes)).toBe('Grants Skill: Level (1-20)');
  });

  it('ninguna base deja etiquetas en sus líneas compatibles', async () => {
    const r = await lineasCompatiblesDeBase('Portent Amulet');
    expect(r?.implicitos.some((l) => l.includes('{'))).toBe(false);
  });

  it('recuerda la opción elegida de cada base', () => {
    elegirVariante('Lament Amulet', 'Grants Skill: Level (1-20) Berserk');
    expect(varianteElegida('Lament Amulet')).toBe('Grants Skill: Level (1-20) Berserk');
    elegirVariante('Lament Amulet', undefined);
    expect(varianteElegida('Lament Amulet')).toBeUndefined();
  });
});
