// Acceso a la red a través del núcleo en Rust: pone el User-Agent, guarda en caché las respuestas de
// poe.ninja y respeta los límites de peticiones del trade de GGG. La interfaz nunca llama a la red directamente.
import { invoke } from '@tauri-apps/api/core';

export interface RespuestaHttp {
  estado: number;
  cuerpo: unknown;
  /** true si la respuesta viene de la caché del núcleo. */
  cache: boolean;
}

export type Peticion = (metodo: 'GET' | 'POST', url: string, cuerpo?: unknown) => Promise<RespuestaHttp>;

export const peticion: Peticion = (metodo, url, cuerpo) =>
  invoke<RespuestaHttp>('http_json', { metodo, url, cuerpo: cuerpo ?? null });
