// Ajustes del chat (tarjetas de compraventa, respuestas rápidas y comandos con atajo). Van en su propia clave de
// localStorage: 'ajustes' la reescribe entera el overlay. Las tres ventanas la comparten.
import { leerAtajos, validarAtajos } from './atajos';
import { tx } from './i18n';

export const CLAVE_CHAT = 'onmypath.chat';
/** Se cambia por el nombre del último jugador que te ha escrito. */
export const ULTIMO = '{ultimo}';

export interface ComandoChat {
  id: string;
  /** Línea que se envía al chat. */
  texto: string;
  /** Combinación en el formato del núcleo; "" = sin atajo. */
  atajo: string;
}

export interface AjustesChat {
  tarjetas: boolean;
  sonido: boolean;
  respuestas: string[];
  comandos: ComandoChat[];
}

/** Comandos de serie. No se pueden borrar ni cambiar de texto, solo su atajo. */
export const COMANDOS: ReadonlyArray<{ id: string; texto: string; etiqueta: string }> = [
  { id: 'escondite', texto: '/hideout', etiqueta: tx('Ir a mi escondite') },
  { id: 'personajes', texto: '/exit', etiqueta: tx('Salir a la selección de personaje') },
  { id: 'dejar-grupo', texto: '/leave', etiqueta: tx('Salir del grupo') },
  { id: 'invitar', texto: `/invite ${ULTIMO}`, etiqueta: tx('Invitar al último que te ha escrito') },
  { id: 'comerciar', texto: `/tradewith ${ULTIMO}`, etiqueta: tx('Comerciar con el último que te ha escrito') },
  { id: 'gracias', texto: `@${ULTIMO} thanks!`, etiqueta: tx('Dar las gracias al último que te ha escrito') },
  { id: 'restantes', texto: '/remaining', etiqueta: tx('Monstruos restantes') },
  { id: 'experiencia', texto: '/reset_xp', etiqueta: tx('Reiniciar la experiencia por hora') },
  { id: 'no-molestar', texto: '/dnd', etiqueta: tx('No molestar') },
  { id: 'gremio', texto: '/guild', etiqueta: tx('Escondite del gremio') },
];

const RESPUESTAS = ['One minute, please', 'Sold already, sorry', 'Still interested?'];
const TECLA_ESCONDITE = 'F5';
export const MAXIMO_COMANDOS = 30;
const MAXIMO_RESPUESTAS = 6;
const LARGO_MAXIMO = 300;

type Almacen = Pick<Storage, 'getItem'>;

function leerJson(almacen: Almacen, clave: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(almacen.getItem(clave) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Texto de una sola línea y sin espacios sobrantes; lo demás no se puede enviar al chat. */
export function limpiarLinea(v: unknown): string {
  return typeof v === 'string' ? v.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, LARGO_MAXIMO) : '';
}

export function limpiarRespuestas(lineas: readonly unknown[]): string[] {
  return lineas.map(limpiarLinea).filter(Boolean).slice(0, MAXIMO_RESPUESTAS);
}

export function leerChat(almacen: Almacen = localStorage): AjustesChat {
  const g = leerJson(almacen, CLAVE_CHAT);
  const guardados = (Array.isArray(g.comandos) ? g.comandos : []) as Partial<ComandoChat>[];
  const atajoDe = (id: string) => {
    const a = guardados.find((c) => c?.id === id)?.atajo;
    if (typeof a === 'string') return a;
    // Quien ya usa F5 en la app para otra cosa la conserva.
    const libre = !Object.values(leerAtajos(leerJson(almacen, 'ajustes'))).includes(TECLA_ESCONDITE);
    return id === 'escondite' && libre ? TECLA_ESCONDITE : '';
  };
  const deSerie = COMANDOS.map(({ id, texto }) => ({ id, texto, atajo: atajoDe(id) }));
  const propios = guardados
    .filter((c) => typeof c?.id === 'string' && !COMANDOS.some((s) => s.id === c.id) && limpiarLinea(c.texto))
    .map((c) => ({ id: c.id!, texto: limpiarLinea(c.texto), atajo: typeof c.atajo === 'string' ? c.atajo : '' }));
  return {
    tarjetas: g.tarjetas !== false,
    sonido: g.sonido === true,
    respuestas: Array.isArray(g.respuestas) ? limpiarRespuestas(g.respuestas) : [...RESPUESTAS],
    comandos: [...deSerie, ...propios].slice(0, MAXIMO_COMANDOS),
  };
}

export function guardarChat(a: AjustesChat, almacen: Pick<Storage, 'setItem'> = localStorage): void {
  almacen.setItem(CLAVE_CHAT, JSON.stringify(a));
}

/** Error de los atajos de comandos, solos o frente a los demás atajos de la app; undefined si valen. */
export function validarComandos(comandos: readonly ComandoChat[], almacen: Almacen = localStorage): string | undefined {
  const usados = comandos.map((c) => c.atajo).filter(Boolean);
  for (const a of usados) {
    // Las mismas normas que el atajo de analizar: también se registran sobre el juego y le quitan la tecla.
    if (a === 'Ctrl+KeyC') return tx('Ctrl+C es la copia del juego: solo sirve para analizar');
    if (/(^|\+)(Enter|NumpadEnter|KeyV|KeyA)$/.test(a)) return tx('Esa tecla se usa para escribir en el chat: elige otra');
    if (!/^(.*\+)?F\d+$/.test(a) && !/(Ctrl|Alt|Super)\+/.test(a)) {
      return tx('Usa una tecla de función (F1…F12) o una combinación con Ctrl o Alt: una tecla suelta te impediría escribir en el juego');
    }
  }
  const deLaApp = Object.values(leerAtajos(leerJson(almacen, 'ajustes'))).filter(Boolean);
  if (new Set(usados).size !== usados.length || usados.some((a) => deLaApp.includes(a))) {
    return tx('Dos acciones no pueden usar el mismo atajo');
  }
  return undefined;
}

/** Valida los atajos de la app teniendo en cuenta también los de los comandos de chat. */
export function validarConComandos(atajos: Parameters<typeof validarAtajos>[0], almacen: Almacen | undefined): string | undefined {
  const error = validarAtajos(atajos);
  if (error || !almacen) return error;
  const deChat = leerChat(almacen).comandos.map((c) => c.atajo).filter(Boolean);
  return Object.values(atajos).some((a) => deChat.includes(a)) ? tx('Ese atajo ya lo usa un comando de chat') : undefined;
}

export type Invocar = (cmd: string, args: Record<string, unknown>) => Promise<unknown>;

/** Pasa al núcleo los comandos que tienen atajo y si se siguen las ofertas. */
export async function enviarChat(invocar: Invocar, a: AjustesChat): Promise<void> {
  await invocar('configurar_tarjetas', { activas: a.tarjetas });
  await invocar('configurar_comandos', { comandos: a.comandos.filter((c) => c.atajo).map(({ atajo, texto }) => ({ atajo, texto })) });
}
