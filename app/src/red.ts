// Acceso a la red a través del núcleo en Rust: pone el User-Agent, guarda en caché las respuestas de
// poe.ninja y respeta los límites de peticiones del trade de GGG. La interfaz nunca llama a la red directamente.
import { invoke } from '@tauri-apps/api/core';

export interface RespuestaHttp {
  estado: number;
  cuerpo: unknown;
  /** true si la respuesta viene de la caché del núcleo. */
  cache: boolean;
}

/** `conSesion`: manda también el POESESSID, si hay uno guardado. Solo para «Buscar mejora» y para un precio que el trade rechaza por complejo. */
export type Peticion = (metodo: 'GET' | 'POST', url: string, cuerpo?: unknown, conSesion?: boolean) => Promise<RespuestaHttp>;

/** true si hay un POESESSID guardado que el trade no haya rechazado. */
export const sesionGuardada = (): Promise<boolean> =>
  invoke<string>('poesessid_estado').then((estado) => estado === 'guardado', () => false);

export const peticion: Peticion = (metodo, url, cuerpo, conSesion = false) =>
  invoke<RespuestaHttp>('http_json', { metodo, url, cuerpo: cuerpo ?? null, conSesion });
