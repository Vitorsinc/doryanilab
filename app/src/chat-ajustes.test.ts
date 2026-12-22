import { describe, expect, it } from 'vitest';
import { ATAJOS_POR_DEFECTO } from './atajos';
import { CLAVE_CHAT, COMANDOS, enviarChat, leerChat, limpiarLinea, validarComandos, validarConComandos } from './chat-ajustes';

const almacen = (datos: Record<string, unknown> = {}) => ({ getItem: (k: string) => (k in datos ? JSON.stringify(datos[k]) : null) });
const atajo = (a: ReturnType<typeof leerChat>, id: string) => a.comandos.find((c) => c.id === id)?.atajo;

describe('ajustes del chat', () => {
  it('de serie solo el escondite tiene tecla, salvo que F5 ya esté en uso', () => {
    const a = leerChat(almacen());
    expect(a.comandos.filter((c) => c.atajo)).toEqual([{ id: 'escondite', texto: '/hideout', atajo: 'F5' }]);
    expect([a.tarjetas, a.sonido]).toEqual([true, false]);
    expect(atajo(leerChat(almacen({ ajustes: { atajoUltimo: 'F5' } })), 'escondite')).toBe('');
    expect(atajo(leerChat(almacen({ [CLAVE_CHAT]: { comandos: [{ id: 'escondite', atajo: '' }] } })), 'escondite')).toBe('');
  });
  it('conserva los comandos propios y no deja cambiar el texto de los de serie', () => {
    const a = leerChat(almacen({ [CLAVE_CHAT]: { comandos: [{ id: 'escondite', texto: '/kick x', atajo: 'F6' }, { id: 'p1', texto: '/deaths', atajo: 'F7' }, { id: 'p2', texto: ' ' }, null] } }));
    expect(a.comandos).toHaveLength(COMANDOS.length + 1);
    expect(a.comandos[0]).toEqual({ id: 'escondite', texto: '/hideout', atajo: 'F6' });
    expect(a.comandos.at(-1)).toEqual({ id: 'p1', texto: '/deaths', atajo: 'F7' });
  });
  it('aguanta datos rotos', () => {
    expect(leerChat({ getItem: () => '{' }).comandos).toHaveLength(COMANDOS.length);
  });
  it('un comando es siempre una sola línea', () => {
    expect(limpiarLinea(' /kick a\n/leave\t ')).toBe('/kick a /leave');
  });
  it('valida los atajos entre sí y con los de la app', () => {
    const con = (...teclas: string[]) => validarComandos(teclas.map((t, i) => ({ id: `${i}`, texto: '/x', atajo: t })), almacen());
    expect(con('F5', 'Ctrl+Digit1', '', '')).toBeUndefined();
    expect(con('F5', 'F5')).toMatch(/mismo atajo/);
    expect(con('F8')).toMatch(/mismo atajo/); // captura
    expect(con('KeyH')).toMatch(/tecla de función/);
    expect(con('Ctrl+KeyC')).toMatch(/copia del juego/);
    expect(con('Ctrl+KeyV')).toMatch(/escribir en el chat/);
    expect(validarConComandos({ ...ATAJOS_POR_DEFECTO, atajoUltimo: 'F5' }, almacen())).toMatch(/comando de chat/);
    expect(validarConComandos({ ...ATAJOS_POR_DEFECTO, atajoUltimo: 'F6' }, almacen())).toBeUndefined();
  });
  it('al núcleo solo van los comandos con atajo', async () => {
    const llamadas: unknown[] = [];
    await enviarChat(async (cmd, args) => { llamadas.push([cmd, args]); }, leerChat(almacen()));
    expect(llamadas).toEqual([['configurar_tarjetas', { activas: true }], ['configurar_comandos', { comandos: [{ atajo: 'F5', texto: '/hideout' }] }]]);
  });
});
