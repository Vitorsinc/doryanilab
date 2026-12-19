// Atajos de teclado globales editables en Ajustes. Se guardan en localStorage 'ajustes' (atajoCerrar,
// atajoPrincipal, atajoUltimo) con el formato que entiende el núcleo: modificadores + código de tecla
// (KeyboardEvent.code), p. ej. "Ctrl+Alt+KeyD" o "Escape". "" = sin atajo.
// Ctrl+C no es un atajo nuestro: es la copia del juego y no se puede cambiar.

export type AccionAtajo = 'atajoCerrar' | 'atajoPrincipal' | 'atajoUltimo';

export const ACCIONES_ATAJO: Array<{ clave: AccionAtajo; etiqueta: string; ayuda: string }> = [
  { clave: 'atajoCerrar', etiqueta: 'Cerrar overlay', ayuda: 'Solo está activo mientras el overlay se ve' },
  { clave: 'atajoPrincipal', etiqueta: 'Abrir la ventana principal', ayuda: 'Global: funciona también dentro del juego' },
  { clave: 'atajoUltimo', etiqueta: 'Mostrar el último item', ayuda: 'Vuelve a abrir el overlay con el item copiado' },
];

export const ATAJOS_POR_DEFECTO: Record<AccionAtajo, string> = {
  atajoCerrar: 'Escape',
  atajoPrincipal: '',
  atajoUltimo: '',
};

const MODIFICADORES = new Set(['ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ShiftLeft', 'ShiftRight', 'MetaLeft', 'MetaRight']);

/** Combinación de un keydown en el formato del núcleo, o undefined si solo se pulsó un modificador. */
export function comboDeEvento(e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>): string | undefined {
  if (!e.code || MODIFICADORES.has(e.code)) return undefined;
  const partes: string[] = [];
  if (e.ctrlKey) partes.push('Ctrl');
  if (e.altKey) partes.push('Alt');
  if (e.shiftKey) partes.push('Shift');
  if (e.metaKey) partes.push('Super');
  partes.push(e.code);
  return partes.join('+');
}

/** Texto legible: "Ctrl+Alt+KeyD" → "Ctrl+Alt+D", "Digit1" → "1", "Escape" → "Esc". */
export function formatearAtajo(combo: string): string {
  if (!combo) return 'Sin atajo';
  return combo
    .split('+')
    .map((p) => p.replace(/^Key([A-Z])$/, '$1').replace(/^Digit(\d)$/, '$1').replace(/^Numpad(\d)$/, 'Num $1').replace(/^Escape$/, 'Esc'))
    .join('+');
}

/** Valida en la interfaz lo que el núcleo también rechaza. Devuelve el error o undefined. */
export function validarAtajos(atajos: Record<AccionAtajo, string>): string | undefined {
  const usados = Object.values(atajos).filter(Boolean);
  if (usados.includes('Ctrl+KeyC')) return 'Ctrl+C es la copia del juego: no se puede usar como atajo';
  if (new Set(usados).size !== usados.length) return 'Dos acciones no pueden usar el mismo atajo';
  return undefined;
}

/** Lee los atajos de un objeto de ajustes (con los valores por defecto si faltan). */
export function leerAtajos(ajustes: Partial<Record<AccionAtajo, unknown>>): Record<AccionAtajo, string> {
  const r = { ...ATAJOS_POR_DEFECTO };
  for (const { clave } of ACCIONES_ATAJO) if (typeof ajustes[clave] === 'string') r[clave] = ajustes[clave] as string;
  return r;
}

/** Envía los atajos al núcleo. Rechaza con el mensaje del núcleo si alguno no se puede registrar. */
export function enviarAtajos(invocar: (cmd: string, args: Record<string, unknown>) => Promise<unknown>, a: Record<AccionAtajo, string>) {
  return invocar('configurar_atajos', { cerrar: a.atajoCerrar, principal: a.atajoPrincipal, ultimo: a.atajoUltimo });
}
