// Genera app/src/arte-arbol/: iconos, marcos y fondos del árbol de pasivas, a partir del arte que trae Path of Building 2
// (© Grinding Gear Games). Repetirlo cuando el juego cambie el árbol: lo que falte se dibuja como un punto.
// Uso, desde app/: node herramientas/generar-arte-arbol.mjs [carpeta de TreeData/<versión>]
// Sin dependencias: descomprime con el zstd de Node (22.15 o más) y decodifica BC1/BC7 con WebGL en Edge sin ventana.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const arboles = path.join(process.env.APPDATA, 'Path of Building Community (PoE2)', 'TreeData');
const version = (d) => d.split('_').map(Number);
const ultima = () => fs.readdirSync(arboles).filter((d) => /^\d+_\d+$/.test(d)).sort((a, b) => version(b)[0] - version(a)[0] || version(b)[1] - version(a)[1])[0];
const origen = process.argv[2] ?? path.join(arboles, ultima());
const destino = path.resolve(import.meta.dirname, '../src/arte-arbol');
const arbol = JSON.parse(fs.readFileSync(path.join(origen, 'tree.json'), 'utf8'));

// Dónde está cada imagen: hoja y capa (con su recorte, si no ocupa la capa entera).
const sitio = new Map();
for (const [hoja, imagenes] of Object.entries(arbol.ddsCoords)) {
  if (hoja.startsWith('skills-disabled')) continue;
  for (const [nombre, c] of Object.entries(imagenes)) sitio.set(nombre, Array.isArray(c) ? { hoja, capa: c[4], w: c[2], h: c[3] } : { hoja, capa: c });
}
const nodos = Object.values(arbol.nodes).filter((n) => n.group && !n.isOnlyImage);
const recompensa = (n) => /bonusicons/i.test(n.icon ?? '');
const iconos = [...new Set(nodos.filter((n) => !recompensa(n)).map((n) => n.icon))].filter((n) => sitio.has(n)).sort();
const marcos = [...new Set([...Object.values(arbol.nodeOverlay), ...nodos.map((n) => n.nodeOverlay).filter(Boolean)].flatMap((o) => [o.alloc, o.unalloc]))]
  .filter((n) => sitio.has(n)).sort();
const fondos = Object.values(arbol.classes).flatMap((c) => [c.background, ...(c.ascendancies ?? []).map((a) => a.background)])
  .map((b) => b?.image).filter((n, i, l) => n && sitio.has(n) && l.indexOf(n) === i).sort();
const archivo = (n) => n.replace(/^Classes/, '').toLowerCase().replace(/[^a-z]+/g, '-');

const trabajos = [
  { archivo: 'iconos.webp', lado: 64, columnas: 26, imagenes: iconos },
  { archivo: 'marcos.webp', lado: 112, columnas: 14, imagenes: marcos },
  ...[['BGTree', 'anillo'], ['BGTreeActive', 'anillo-activo']].map(([n, a]) => ({ archivo: `${a}.webp`, lado: 1400, columnas: 1, imagenes: [n] })),
  ...fondos.map((n) => ({ archivo: `fondo-${archivo(n)}.webp`, lado: 800, columnas: 1, imagenes: [n], calidad: 0.8 })),
];

function capaDds(nombre) {
  const s = sitio.get(nombre);
  hojas[s.hoja] ??= zlib.zstdDecompressSync(fs.readFileSync(path.join(origen, s.hoja)));
  const b = hojas[s.hoja];
  const [alto, ancho, mips] = [b.readUInt32LE(12), b.readUInt32LE(16), Math.max(1, b.readUInt32LE(28))];
  const dx10 = b.toString('latin1', 84, 88) === 'DX10';
  const dxgi = dx10 ? b.readUInt32LE(128) : 0;
  const bloque = dxgi === 71 || dxgi === 72 ? 8 : dxgi === 98 || dxgi === 99 ? 16 : 0;
  if (!bloque) throw new Error(`${s.hoja}: formato ${dxgi} sin soporte`);
  const tam = (m) => Math.ceil(Math.max(1, ancho >> m) / 4) * Math.ceil(Math.max(1, alto >> m) / 4) * bloque;
  let porCapa = 0;
  for (let m = 0; m < mips; m++) porCapa += tam(m);
  const inicio = 148 + (s.capa - 1) * porCapa;
  return { datos: b.subarray(inicio, inicio + tam(0)), ancho, alto, w: s.w ?? ancho, h: s.h ?? alto, bc7: bloque === 16 };
}
const hojas = {};

// En la página: decodifica cada capa con WebGL y las junta en un lienzo.
async function pagina(trabajo) {
  const lienzo = new OffscreenCanvas(trabajo.columnas * trabajo.lado, Math.ceil(trabajo.imagenes.length / trabajo.columnas) * trabajo.lado);
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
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
  for (const [i, nombre] of trabajo.imagenes.entries()) {
    const r = await fetch(`/capa?n=${encodeURIComponent(nombre)}`);
    const { ancho, alto, w, h, esBc7 } = JSON.parse(r.headers.get('x-capa'));
    const datos = new Uint8Array(await r.arrayBuffer());
    const [t, salida, f] = [gl.createTexture(), gl.createTexture(), gl.createFramebuffer()];
    gl.bindTexture(gl.TEXTURE_2D, salida);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, ancho, alto);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, salida, 0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, esBc7 ? bc7.COMPRESSED_RGBA_BPTC_UNORM_EXT : bc1.COMPRESSED_RGBA_S3TC_DXT1_EXT, ancho, alto, 0, datos);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.viewport(0, 0, ancho, alto);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8ClampedArray(ancho * alto * 4);
    gl.readPixels(0, 0, ancho, alto, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (gl.getError()) throw new Error(`WebGL: ${nombre}`);
    gl.deleteTexture(t);
    gl.deleteTexture(salida);
    gl.deleteFramebuffer(f);
    const img = await createImageBitmap(new ImageData(px, ancho, alto), 0, 0, w, h);
    const [x, y] = [(i % trabajo.columnas) * trabajo.lado, Math.floor(i / trabajo.columnas) * trabajo.lado];
    ctx.drawImage(img, x, y, trabajo.lado, trabajo.lado);
    img.close();
  }
  const blob = await lienzo.convertToBlob({ type: 'image/webp', quality: trabajo.calidad ?? 0.85 });
  await fetch(`/guardar?a=${encodeURIComponent(trabajo.archivo)}`, { method: 'POST', body: blob });
  return blob.size;
}

fs.mkdirSync(destino, { recursive: true });
const servidor = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/capa') {
    const { datos, bc7, ...c } = capaDds(u.searchParams.get('n'));
    r.writeHead(200, { 'x-capa': JSON.stringify({ ...c, esBc7: bc7 }) }).end(datos);
  } else if (u.pathname === '/guardar') {
    const partes = [];
    q.on('data', (d) => partes.push(d)).on('end', () => {
      fs.writeFileSync(path.join(destino, path.basename(u.searchParams.get('a'))), Buffer.concat(partes));
      r.end();
    });
  } else r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>');
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));

const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'arte-arbol-'));
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', '--no-first-run', '--enable-unsafe-swiftshader', '--remote-debugging-port=9378', `--user-data-dir=${perfil}`, `http://127.0.0.1:${servidor.address().port}/`], { stdio: 'ignore' });
try {
  let hoja;
  for (let i = 0; i < 60 && !hoja; i++) {
    await new Promise((ok) => setTimeout(ok, 250));
    hoja = await fetch('http://127.0.0.1:9378/json').then((r) => r.json()).then((l) => l.find((x) => x.type === 'page' && x.url.startsWith('http://127'))).catch(() => undefined);
  }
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
  for (const t of trabajos) {
    const r = await cdp('Runtime.evaluate', { expression: `(${pagina})(${JSON.stringify(t)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    console.log(t.archivo, `${Math.round(r.result.value / 1024)} KB`);
  }
  const corto = (n) => n.replace(/^Art\/2DArt\/SkillIcons\//, '');
  fs.writeFileSync(path.join(destino, 'indice.json'), `${JSON.stringify({ arbol: path.basename(origen), iconos: iconos.map(corto), marcos })}\n`);
  await cdp('Browser.close', {});
} finally {
  edge.kill();
  servidor.close();
  await new Promise((ok) => setTimeout(ok, 800));
  fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 3 });
}
process.exit(0);
