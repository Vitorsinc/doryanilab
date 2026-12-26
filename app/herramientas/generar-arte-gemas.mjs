// Genera app/src/arte-gemas/: ilustraciones de fondo propias de cada habilidad/gema (bg/<id>.webp) y hoja local
// de iconos de gemas (iconos.webp + indice.json) a partir de Data/Skills/ de Path of Building 2 (© Grinding Gear Games).
// Uso, desde app/: node herramientas/generar-arte-gemas.mjs [carpeta Data/Skills]
// Sin dependencias: descomprime con el zstd de Node (22.15+) y decodifica BC1/BC7/RGBA con WebGL en Edge sin ventana.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const origen = process.argv[2] ?? path.join(process.env.APPDATA, 'Path of Building Community (PoE2)', 'Data', 'Skills');
const destino = path.resolve(import.meta.dirname, '../src/arte-gemas');
const destinoBg = path.join(destino, 'bg');
const lua = fs.readFileSync(path.join(origen, 'SkillAssets.lua'), 'utf8');

// Parsea las secciones ["archivo.dds.zst"]={ ... } de SkillAssets.lua.
const sitio = new Map();
const fondosIds = [];
const iconosRutas = [];
const bloqueRe = /\["([^"]+\.dds\.zst)"\]=\{([\s\S]*?)\n\t\t\}/g;
let m;
while ((m = bloqueRe.exec(lua))) {
  const [, hoja, cuerpo] = m;
  if (hoja.startsWith('gem-backgrounds_')) {
    const entryRe = /\t\t\t([A-Za-z0-9_]+)=\{\s*\[1\]=(\d+),\s*\[2\]=(\d+),\s*\[3\]=(\d+),\s*\[4\]=(\d+),\s*\[5\]=(\d+)\s*\}/g;
    let e;
    while ((e = entryRe.exec(cuerpo))) {
      const [, id, x, y, w, h, capa] = e;
      if (!sitio.has(id)) {
        sitio.set(id, { hoja, capa: Number(capa), x: Number(x), y: Number(y), w: Number(w), h: Number(h) });
        fondosIds.push(id);
      }
    }
  } else if (hoja.startsWith('gem-icons_')) {
    const entryRe = /\["([^"]+)"\]=(\d+)/g;
    let e;
    while ((e = entryRe.exec(cuerpo))) {
      const [, ruta, capa] = e;
      if (!sitio.has(ruta)) {
        sitio.set(ruta, { hoja, capa: Number(capa) });
        iconosRutas.push(ruta);
      }
    }
  }
}
fondosIds.sort();
iconosRutas.sort();
console.log(`Encontrados ${fondosIds.length} fondos de gemas y ${iconosRutas.length} iconos en ${origen}`);

const hojas = {};
function capaDds(nombre) {
  const s = sitio.get(nombre);
  hojas[s.hoja] ??= zlib.zstdDecompressSync(fs.readFileSync(path.join(origen, s.hoja)));
  const b = hojas[s.hoja];
  const [alto, ancho, mips] = [b.readUInt32LE(12), b.readUInt32LE(16), Math.max(1, b.readUInt32LE(28))];
  const dx10 = b.toString('latin1', 84, 88) === 'DX10';
  const dxgi = dx10 ? b.readUInt32LE(128) : 0;
  // DXGI 71/72 = BC1, 98/99 = BC7, 28/29 = R8G8B8A8_UNORM, 87 = B8G8R8A8_UNORM
  let modo = '';
  let bloque = 0;
  if (dxgi === 71 || dxgi === 72) { modo = 'bc1'; bloque = 8; }
  else if (dxgi === 98 || dxgi === 99) { modo = 'bc7'; bloque = 16; }
  else if (dxgi === 28 || dxgi === 29 || (!dx10 && b.readUInt32LE(88) === 32)) { modo = 'rgba'; }
  else throw new Error(`${s.hoja}: formato DXGI ${dxgi} sin soporte`);
  const cabecera = dx10 ? 148 : 128;
  const tam = (mip) => {
    const mw = Math.max(1, ancho >> mip);
    const mh = Math.max(1, alto >> mip);
    return modo === 'rgba' ? mw * mh * 4 : Math.ceil(mw / 4) * Math.ceil(mh / 4) * bloque;
  };
  let porCapa = 0;
  for (let mip = 0; mip < mips; mip++) porCapa += tam(mip);
  const inicio = cabecera + (s.capa - 1) * porCapa;
  return {
    datos: b.subarray(inicio, inicio + tam(0)),
    ancho,
    alto,
    x: s.x ?? 0,
    y: s.y ?? 0,
    w: s.w ?? ancho,
    h: s.h ?? alto,
    modo,
  };
}

// En Edge headless: decodifica cada capa con WebGL2 (o RGBA directo) y guarda los WebP.
async function procesarFondos(ids) {
  const gl = (globalThis.gl ??= new OffscreenCanvas(4, 4).getContext('webgl2'));
  const bc7 = gl.getExtension('EXT_texture_compression_bptc');
  const bc1 = gl.getExtension('WEBGL_compressed_texture_s3tc');
  if (!globalThis.programa) {
    const p = (globalThis.programa = gl.createProgram());
    for (const [tipo, texto] of [
      [gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}'],
      [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform sampler2D t;out vec4 c;void main(){c=texelFetch(t,ivec2(gl_FragCoord.xy),0);}'],
    ]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, texto);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
  }
  gl.useProgram(globalThis.programa);

  globalThis.decodificar = async (nombre) => {
    const r = await fetch(`/capa?n=${encodeURIComponent(nombre)}`);
    const { ancho, alto, x, y, w, h, modo } = JSON.parse(r.headers.get('x-capa'));
    const datos = new Uint8Array(await r.arrayBuffer());
    let px;
    if (modo === 'rgba') {
      px = new Uint8ClampedArray(datos.buffer, datos.byteOffset, ancho * alto * 4);
    } else {
      const [t, salida, f] = [gl.createTexture(), gl.createTexture(), gl.createFramebuffer()];
      gl.bindTexture(gl.TEXTURE_2D, salida);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, ancho, alto);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, salida, 0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, modo === 'bc7' ? bc7.COMPRESSED_RGBA_BPTC_UNORM_EXT : bc1.COMPRESSED_RGBA_S3TC_DXT1_EXT, ancho, alto, 0, datos);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.viewport(0, 0, ancho, alto);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      px = new Uint8ClampedArray(ancho * alto * 4);
      gl.readPixels(0, 0, ancho, alto, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (gl.getError()) throw new Error(`WebGL: ${nombre}`);
      gl.deleteTexture(t);
      gl.deleteTexture(salida);
      gl.deleteFramebuffer(f);
    }
    return createImageBitmap(new ImageData(px, ancho, alto), x, y, w, h);
  };

  let totalBytes = 0;
  const dw = 420;
  const dh = 222;
  const lienzo = new OffscreenCanvas(dw, dh);
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  for (const id of ids) {
    const img = await globalThis.decodificar(id);
    ctx.clearRect(0, 0, dw, dh);
    ctx.drawImage(img, 0, 0, dw, dh);
    img.close();
    const blob = await lienzo.convertToBlob({ type: 'image/webp', quality: 0.78 });
    totalBytes += blob.size;
    await fetch(`/guardar-bg?a=${encodeURIComponent(id)}.webp`, { method: 'POST', body: blob });
  }
  return totalBytes;
}

async function procesarIconos(rutas) {
  const lado = 48;
  const columnas = 28;
  const lienzo = new OffscreenCanvas(columnas * lado, Math.ceil(rutas.length / columnas) * lado);
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  for (const [i, ruta] of rutas.entries()) {
    const img = await globalThis.decodificar(ruta);
    const [x, y] = [(i % columnas) * lado, Math.floor(i / columnas) * lado];
    ctx.drawImage(img, x, y, lado, lado);
    img.close();
  }
  const blob = await lienzo.convertToBlob({ type: 'image/webp', quality: 0.82 });
  await fetch('/guardar?a=iconos.webp', { method: 'POST', body: blob });
  return blob.size;
}

fs.mkdirSync(destinoBg, { recursive: true });
const servidor = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/capa') {
    const { datos, ...c } = capaDds(u.searchParams.get('n'));
    r.writeHead(200, { 'x-capa': JSON.stringify(c) }).end(datos);
  } else if (u.pathname === '/guardar-bg') {
    const partes = [];
    q.on('data', (d) => partes.push(d)).on('end', () => {
      fs.writeFileSync(path.join(destinoBg, path.basename(u.searchParams.get('a'))), Buffer.concat(partes));
      r.end();
    });
  } else if (u.pathname === '/guardar') {
    const partes = [];
    q.on('data', (d) => partes.push(d)).on('end', () => {
      fs.writeFileSync(path.join(destino, path.basename(u.searchParams.get('a'))), Buffer.concat(partes));
      r.end();
    });
  } else r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>');
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));

const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'arte-gemas-'));
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', '--no-first-run', '--enable-unsafe-swiftshader', '--remote-debugging-port=9379', `--user-data-dir=${perfil}`, `http://127.0.0.1:${servidor.address().port}/`], { stdio: 'ignore' });
try {
  let hoja;
  for (let i = 0; i < 60 && !hoja; i++) {
    await new Promise((ok) => setTimeout(ok, 250));
    hoja = await fetch('http://127.0.0.1:9379/json').then((r) => r.json()).then((l) => l.find((x) => x.type === 'page' && x.url.startsWith('http://127'))).catch(() => undefined);
  }
  if (!hoja) throw new Error('No se pudo conectar con Edge headless');
  const ws = new WebSocket(hoja.webSocketDebuggerUrl);
  await new Promise((ok) => { ws.onopen = ok; });
  let id = 0;
  const cdp = (method, params) => new Promise((ok) => {
    const mio = ++id;
    ws.addEventListener('message', function oir(m) {
      const d = JSON.parse(m.data);
      if (d.id !== mio) return;
      ws.removeEventListener('message', oir);
      ok(d.result);
    });
    ws.send(JSON.stringify({ id: mio, method, params }));
  });
  while ((await cdp('Runtime.evaluate', { expression: 'location.protocol + document.readyState' })).result.value !== 'http:complete') await new Promise((ok) => setTimeout(ok, 100));

  const rBg = await cdp('Runtime.evaluate', { expression: `(${procesarFondos})(${JSON.stringify(fondosIds)})`, awaitPromise: true, returnByValue: true });
  if (rBg.exceptionDetails) throw new Error(rBg.exceptionDetails.exception?.description);
  console.log(`Fondos (${fondosIds.length} WebP): ${Math.round(rBg.result.value / 1024)} KB`);

  const rIco = await cdp('Runtime.evaluate', { expression: `(${procesarIconos})(${JSON.stringify(iconosRutas)})`, awaitPromise: true, returnByValue: true });
  if (rIco.exceptionDetails) throw new Error(rIco.exceptionDetails.exception?.description);
  console.log(`Iconos (${iconosRutas.length} en hoja): ${Math.round(rIco.result.value / 1024)} KB`);

  const corto = (n) => n.replace(/^Art\/2DArt\/SkillIcons\//, '');
  fs.writeFileSync(
    path.join(destino, 'indice.json'),
    `${JSON.stringify({ lado: 48, columnas: 28, fondos: fondosIds, iconos: iconosRutas.map(corto) })}\n`,
  );
  await cdp('Browser.close', {});
} finally {
  edge.kill();
  servidor.close();
  await new Promise((ok) => setTimeout(ok, 800));
  fs.rmSync(perfil, { recursive: true, force: true });
}
