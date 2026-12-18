// Interfaz del overlay. Recibe el texto del item desde el núcleo (evento "item-copiado"),
// lo analiza, busca el precio y lo pinta con el estilo de los tooltips de PoE2.
import './estilo.css';
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { listen } from '@tauri-apps/api/event';
import { type Item, parsearItem } from './item';
import { type Liga, Ninja } from './ninja';
import { resumirOfertas, type Valoracion, valorar } from './precio';
import { peticion, type Peticion } from './red';
import { type Filtro, type LigaTrade, type ResultadoTrade, Trade } from './trade';

interface Ajustes {
  ligaNinja: string;
  ligaTrade: string;
  opacidad: number;
  auto: boolean;
  soloJuego: boolean;
  tomarFoco: boolean;
  fijado: boolean;
  tolerancia: number;
  estado: 'online' | 'any';
  mismaBase: boolean;
}

const POR_DEFECTO: Ajustes = {
  ligaNinja: '', ligaTrade: '', opacidad: 0.94, auto: true, soloJuego: true, tomarFoco: false, fijado: false,
  tolerancia: 0.1, estado: 'online', mismaBase: false,
};

const esTauri = '__TAURI_INTERNALS__' in window;
let http: Peticion = peticion;
let ajustes: Ajustes = { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem('ajustes') ?? '{}') };
let ninja: Ninja | undefined;
let trade: Trade | undefined;
let ligasNinja: Liga[] = [];
let ligasTrade: LigaTrade[] = [];

// Estado de lo que se está mostrando.
let item: Item | null = null;
let textoCrudo = '';
let valoracion: Valoracion | 'cargando' | { error: string } = 'cargando';
let filtros: Filtro[] = [];
let busqueda: ResultadoTrade | 'buscando' | { error: string } | null = null;
let vista: 'item' | 'ajustes' = 'item';
// Actualización: versión nueva disponible, progreso de la descarga o mensaje del último intento.
let actualizacion: { version?: string; progreso?: number; mensaje?: string } = {};
let verTexto = false;

const app = document.getElementById('app')!;
let version = '0.2.0';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function guardar() {
  localStorage.setItem('ajustes', JSON.stringify(ajustes));
  document.documentElement.style.setProperty('--opacidad', String(ajustes.opacidad));
  if (esTauri) {
    void invoke('configurar', { auto: ajustes.auto, soloJuego: ajustes.soloJuego, tomarFoco: ajustes.tomarFoco, fijado: ajustes.fijado });
  }
}

async function prepararLigas() {
  if (!ligasNinja.length) {
    try { ligasNinja = await Ninja.ligas(http); } catch (e) { console.warn(e); }
  }
  if (!ligasTrade.length) {
    try { ligasTrade = await Trade.ligas(http); } catch (e) { console.warn(e); }
  }
  if (!ajustes.ligaNinja && ligasNinja[0]) ajustes.ligaNinja = ligasNinja[0].name;
  if (!ajustes.ligaTrade) {
    const mismo = ligasTrade.find((l) => l.id === ajustes.ligaNinja || l.text === ajustes.ligaNinja);
    const normal = ligasTrade.find((l) => !/Hardcore|HC|SSF|Standard/i.test(l.id));
    ajustes.ligaTrade = (mismo ?? normal ?? ligasTrade[0])?.id ?? ajustes.ligaNinja;
  }
  guardar();
  if (!ninja || ninja.liga !== ajustes.ligaNinja) ninja = new Ninja(http, ajustes.ligaNinja);
  if (!trade || trade.liga !== ajustes.ligaTrade) trade = new Trade(http, ajustes.ligaTrade);
}

async function procesar(texto: string) {
  textoCrudo = texto;
  item = parsearItem(texto);
  vista = 'item';
  busqueda = null;
  filtros = [];
  valoracion = 'cargando';
  pintar();
  if (!item) return;
  try {
    await prepararLigas();
    const actual = item;
    const v = await valorar(actual, ninja!);
    if (item !== actual) return; // llegó otro item mientras tanto
    valoracion = v;
    if (v.tipo === 'trade') {
      try {
        await trade!.cargarStats();
        filtros = trade!.filtros(actual, ajustes.tolerancia);
      } catch (e) {
        filtros = [];
        busqueda = { error: String(e) };
      }
    }
  } catch (e) {
    valoracion = { error: String(e) };
  }
  pintar();
}

async function buscarEnTrade() {
  if (!item || !trade || !ninja) return;
  busqueda = 'buscando';
  pintar();
  try {
    await ninja.cargarDivisas();
    busqueda = await trade.buscar(trade.consulta(item, filtros, ajustes));
  } catch (e) {
    busqueda = { error: String(e) };
  }
  pintar();
}

function abrir(url: string) {
  if (esTauri) void invoke('abrir_url', { url });
  else window.open(url, '_blank');
}

// ---------- Pintado ----------

function cabecera(): string {
  if (!item) {
    return `<div class="top"><h1>On my Path</h1><div class="sub">${
      textoCrudo ? 'El portapapeles no contiene un item de PoE2' : 'Pasa el ratón por un item y pulsa Ctrl+C'
    }</div></div>`;
  }
  const clase = { Normal: 'normal', Magic: 'magic', Rare: 'rare', Unique: 'unique', Currency: 'currency', Gem: 'gem' }[item.rareza as string] ?? '';
  const rarezas: Record<string, string> = { Normal: 'Normal', Magic: 'Mágico', Rare: 'Raro', Unique: 'Único', Currency: 'Divisa', Gem: 'Gema' };
  const sub = [rarezas[item.rareza] ?? '', item.clase, item.nivelItem ? `nivel ${item.nivelItem}` : '', item.corrupto ? 'corrupto' : '']
    .filter(Boolean).join(' · ');
  const base = item.base && item.base !== item.nombre ? `<div class="base">${esc(item.base)}</div>` : '';
  return `<div class="top ${clase}"><h1>${esc(item.nombre || 'Item')}</h1>${base}<div class="sub">${esc(sub)}</div></div>`;
}

function seccionPrecio(): string {
  if (!item) return '';
  const fmt = (v: number) => ninja!.divisas.formatear(v);
  if (valoracion === 'cargando') return `<div class="sec"><div class="cargando">Buscando precio…</div></div>`;
  if ('error' in valoracion) return `<div class="sec"><div class="error">${esc(valoracion.error)}</div></div>`;
  const v = valoracion;
  switch (v.tipo) {
    case 'sin-precio':
      return `<div class="sec"><h2>Precio</h2><div class="nota">${esc(v.motivo)}</div></div>`;
    case 'exchange':
      return `<div class="sec"><h2>Precio · poe.ninja</h2>
        <div class="precio"><b>${fmt(v.precio.valor)}</b><span class="rango">cada uno</span></div>
        ${v.total ? `<div class="nota">Pila de ${item.cantidad?.toLocaleString('es-ES')}: <i>${fmt(v.total)}</i></div>` : ''}
        <div class="nota">${esc(v.precio.tipo)} · <a data-url="${esc(v.precio.enlace)}">ver en poe.ninja</a></div></div>`;
    case 'unico': {
      const [p, ...otras] = v.variantes;
      const filas = otras.slice(0, 4).map((o) => `<tr><td class="dim">${esc(o.variante ?? o.base ?? 'otra variante')}</td><td class="r">${fmt(o.valor)}</td></tr>`).join('');
      return `<div class="sec"><h2>Precio · poe.ninja</h2>
        <div class="precio"><b>${fmt(p.valor)}</b></div>
        <div class="nota">${esc(p.variante ?? 'variante más habitual')} · ${p.ofertas ?? '?'} ofertas · <a data-url="${esc(p.enlace)}">ver en poe.ninja</a></div>
        ${filas ? `<table style="margin-top:6px">${filas}</table>` : ''}
        <div class="acciones"><button data-accion="a-trade">Comparar en el trade</button></div></div>`;
    }
    case 'trade':
      return seccionTrade();
  }
}

function seccionTrade(): string {
  if (!item) return '';
  const filas = filtros.map((f, i) => {
    const tier = f.mod.tier ? `<span class="tier ${f.mod.tier === 1 ? 't1' : ''}">T${f.mod.tier}</span>` : '';
    const clase = `mod ${f.mod.tipo} ${f.statId ? '' : 'sin-stat'}`;
    return `<tr><td><label class="fila"><input type="checkbox" data-filtro="${i}" ${f.activo ? 'checked' : ''} ${f.statId ? '' : 'disabled'}>
      <span>${tier}<span class="${clase}" title="${esc(f.statTexto ?? 'No encontrado en el trade')}">${esc(f.mod.texto)}</span></span></label></td>
      <td class="r">${f.statId && f.min !== undefined ? `≥ <input class="min" data-min="${i}" value="${f.min}">` : ''}</td></tr>`;
  }).join('');

  let resultado = '';
  if (busqueda === 'buscando') resultado = `<div class="cargando">Buscando en el trade…</div>`;
  else if (busqueda && 'error' in busqueda) resultado = `<div class="error">${esc(busqueda.error)}</div>`;
  else if (busqueda) {
    const r = resumirOfertas(busqueda.ofertas, ninja!.divisas);
    const fmt = (v: number) => ninja!.divisas.formatear(v);
    resultado = r.estimado !== undefined
      ? `<div class="precio"><b>${fmt(r.estimado)}</b><span class="rango">desde ${fmt(r.minimo!)}</span></div>
         <div class="nota">Confianza <i>${r.confianza}</i> · ${busqueda.total} ofertas parecidas · <a data-url="${esc(busqueda.enlace)}">abrir en el trade</a></div>`
      : `<div class="nota">${busqueda.total ? 'Hay ofertas pero sin precio convertible.' : 'No hay ofertas parecidas: prueba con menos mods.'} <a data-url="${esc(busqueda.enlace)}">abrir en el trade</a></div>`;
  }

  return `<div class="sec"><h2>Precio · trade oficial</h2>
    ${filas ? `<table>${filas}</table>` : `<div class="nota">Sin mods para filtrar: se buscará por tipo de objeto.</div>`}
    <div class="acciones"><button data-accion="buscar" ${busqueda === 'buscando' ? 'disabled' : ''}>Buscar en el trade</button></div>
    ${resultado ? `<div style="margin-top:8px">${resultado}</div>` : ''}</div>`;
}

function seccionAjustes(): string {
  const opcionesNinja = ligasNinja.map((l) => `<option value="${esc(l.name)}" ${l.name === ajustes.ligaNinja ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  const opcionesTrade = ligasTrade.map((l) => `<option value="${esc(l.id)}" ${l.id === ajustes.ligaTrade ? 'selected' : ''}>${esc(l.text ?? l.id)}</option>`).join('');
  const check = (k: keyof Ajustes, txt: string) => `<label>${txt}<input type="checkbox" data-ajuste="${k}" ${ajustes[k] ? 'checked' : ''}></label>`;
  return `<div class="top"><h1>Ajustes</h1><div class="sub">On my Path ${esc(version)} · versión de prueba</div></div>
    <div class="sec ajustes">
      <label>Liga (poe.ninja)<select data-ajuste="ligaNinja">${opcionesNinja || `<option>${esc(ajustes.ligaNinja || 'sin conexión')}</option>`}</select></label>
      <label>Liga (trade)<select data-ajuste="ligaTrade">${opcionesTrade || `<option>${esc(ajustes.ligaTrade || 'sin conexión')}</option>`}</select></label>
      <label>Ofertas del trade<select data-ajuste="estado">
        <option value="online" ${ajustes.estado === 'online' ? 'selected' : ''}>vendedor conectado</option>
        <option value="any" ${ajustes.estado === 'any' ? 'selected' : ''}>todas</option></select></label>
      <label>Margen de los mods<select data-ajuste="tolerancia">
        ${[0, 0.05, 0.1, 0.2, 0.3].map((t) => `<option value="${t}" ${t === ajustes.tolerancia ? 'selected' : ''}>−${t * 100} %</option>`).join('')}</select></label>
      <label>Opacidad del fondo <input type="range" min="0.4" max="1" step="0.02" value="${ajustes.opacidad}" data-ajuste="opacidad"></label>
      ${check('auto', 'Abrir al copiar un item (Ctrl+C)')}
      ${check('soloJuego', 'Solo con el juego activo')}
      ${check('mismaBase', 'Buscar raros con la misma base')}
      ${check('tomarFoco', 'El panel toma el foco (si los clics no funcionan)')}
      <div class="acciones"><button data-accion="buscar-actualizacion">Buscar actualizaciones</button></div>
      <div class="acciones"><button data-accion="ver-texto">${verTexto ? 'Ocultar' : 'Ver'} el texto copiado</button><button data-accion="volver">Volver</button></div>
      ${verTexto ? `<pre class="crudo">${esc(textoCrudo || '(vacío)')}</pre>` : ''}
    </div>`;
}

function avisoActualizacion(): string {
  const a = actualizacion;
  if (a.progreso !== undefined) return `<div class="aviso">Descargando la versión ${esc(a.version)}… ${a.progreso} %</div>`;
  if (a.version) return `<div class="aviso">Hay una versión nueva: <b>${esc(a.version)}</b> <button data-accion="actualizar">Instalar</button></div>`;
  if (a.mensaje && vista === 'ajustes') return `<div class="aviso">${esc(a.mensaje)}</div>`;
  return '';
}

async function comprobarActualizacion() {
  if (!esTauri) return;
  actualizacion = { mensaje: 'Buscando actualizaciones…' };
  pintar();
  try {
    const d = await invoke<{ version: string } | null>('comprobar_actualizacion');
    actualizacion = d ? { version: d.version } : { mensaje: 'Tienes la última versión.' };
  } catch (e) {
    actualizacion = { mensaje: `No se pudo comprobar: ${String(e)}` };
  }
  pintar();
}

async function instalarActualizacion() {
  actualizacion = { ...actualizacion, progreso: 0 };
  pintar();
  try {
    await invoke('instalar_actualizacion'); // la app se reinicia sola al terminar
  } catch (e) {
    actualizacion = { mensaje: `No se pudo actualizar: ${String(e)}` };
    pintar();
  }
}

function pintar() {
  const cuerpo = vista === 'ajustes' ? seccionAjustes() : `${cabecera()}${seccionPrecio()}`;
  app.innerHTML = `<div class="ov">${cuerpo}${avisoActualizacion()}
    <div class="foot"><span>Ctrl+C sobre un item · Alt+D muestra u oculta</span>
      <span class="iconos">
        <button data-accion="fijar" class="${ajustes.fijado ? 'on' : ''}" title="Fijar: no ocultar al mover el ratón">⚲</button>
        <button data-accion="ajustes" title="Ajustes">⚙</button>
        <button data-accion="cerrar" title="Ocultar">✕</button>
      </span></div></div>`;
}

// ---------- Eventos ----------

app.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const url = el.closest('[data-url]')?.getAttribute('data-url');
  if (url) return abrir(url);
  switch (el.closest('[data-accion]')?.getAttribute('data-accion')) {
    case 'buscar': return void buscarEnTrade();
    case 'a-trade':
      valoracion = { tipo: 'trade' };
      void trade?.cargarStats().then(() => { filtros = item ? trade!.filtros(item, ajustes.tolerancia) : []; pintar(); });
      return pintar();
    case 'ajustes':
      vista = vista === 'ajustes' ? 'item' : 'ajustes';
      void prepararLigas().then(pintar);
      return pintar();
    case 'volver': vista = 'item'; return pintar();
    case 'actualizar': return void instalarActualizacion();
    case 'buscar-actualizacion': return void comprobarActualizacion();
    case 'ver-texto': verTexto = !verTexto; return pintar();
    case 'fijar': ajustes.fijado = !ajustes.fijado; guardar(); return pintar();
    case 'cerrar': if (esTauri) void invoke('ocultar'); return;
  }
});

app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.filtro) filtros[Number(el.dataset.filtro)].activo = el.checked;
  if (el.dataset.min) {
    const n = Number(el.value.replace(',', '.'));
    filtros[Number(el.dataset.min)].min = Number.isFinite(n) && el.value.trim() !== '' ? n : undefined;
  }
  const k = el.dataset.ajuste as keyof Ajustes | undefined;
  if (!k) return;
  const valor = el.type === 'checkbox' ? el.checked : ['opacidad', 'tolerancia'].includes(k) ? Number(el.value) : el.value;
  (ajustes as unknown as Record<string, unknown>)[k] = valor;
  if (k === 'ligaNinja' || k === 'ligaTrade') { ninja = undefined; trade = undefined; void prepararLigas(); }
  guardar();
});

app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.ajuste === 'opacidad') document.documentElement.style.setProperty('--opacidad', el.value);
});

// Ctrl+rueda cambia la opacidad (funciona aunque el panel no tenga el foco).
app.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  ajustes.opacidad = Math.min(1, Math.max(0.4, Math.round((ajustes.opacidad + (e.deltaY < 0 ? 0.04 : -0.04)) * 100) / 100));
  guardar();
}, { passive: false });

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && esTauri) void invoke('ocultar'); });
window.addEventListener('blur', () => { if (esTauri && ajustes.tomarFoco && !ajustes.fijado) void invoke('ocultar'); });

// La ventana mide lo mismo que el panel: así no hay zonas transparentes que capturen clics del juego.
new ResizeObserver(() => {
  if (esTauri) void invoke('ajustar_alto', { alto: Math.ceil(app.getBoundingClientRect().height) + 2 });
}).observe(app);

async function arrancar() {
  guardar();
  pintar();
  if (esTauri) {
    await listen<{ texto: string; origen: string }>('item-copiado', (e) => void procesar(e.payload.texto));
    await listen<{ version: string }>('actualizacion-disponible', (e) => { actualizacion = { version: e.payload.version }; pintar(); });
    await listen<number>('actualizacion-progreso', (e) => { actualizacion = { ...actualizacion, progreso: e.payload }; pintar(); });
    version = await getVersion();
  } else {
    // Vista previa en el navegador (npm run web:dev): datos de ejemplo, sin red.
    const demo = await import('./demo');
    http = demo.httpDemo;
    void procesar(demo.itemDemo(new URLSearchParams(location.search).get('item')));
  }
}
void arrancar();
