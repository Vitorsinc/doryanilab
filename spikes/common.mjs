// Utilidades compartidas por las pruebas de la fase 0.
export const USER_AGENT = 'on-my-path/0.0 (fase-0; proyecto personal; github.com/Vitorsinc/on-my-path)';

export async function getJson(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(init.headers ?? {}) },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, headers: res.headers, body };
}

export function rateLimitHeaders(headers) {
  const out = {};
  for (const [k, v] of headers) {
    if (k.startsWith('x-rate-limit') || k === 'retry-after') out[k] = v;
  }
  return out;
}

export function result(ok, msg) {
  console.log(`\nRESULTADO: ${ok ? 'OK' : 'FALLO'}${msg ? ` (${msg})` : ''}`);
  process.exitCode = ok ? 0 : 1;
}
