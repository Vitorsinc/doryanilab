import { tx } from './i18n';
import { WEB } from './trade';
import './consultas-favoritas.css';

const PREFIJO = 'doryanilab.consulta.v1.';
interface Consulta { nombre: string; url: string; grupo: string }
interface Favorita extends Consulta { clave: string; liga: string }

function leer(): Favorita[] {
  const consultas: Favorita[] = [];
  for (const clave of Object.keys(localStorage)) {
    if (!clave.startsWith(PREFIJO)) continue;
    try {
      const { nombre, grupo, url } = JSON.parse(localStorage.getItem(clave) ?? 'null');
      if (typeof nombre !== 'string' || typeof grupo !== 'string' || typeof url !== 'string') continue;
      if (!url.startsWith(WEB + '/') || !new URL(url).searchParams.has('q')) continue;
      const liga = decodeURIComponent(url.slice(WEB.length + 1).split('?')[0]);
      consultas.push({ nombre, grupo, url, clave, liga });
    } catch { /* Una entrada dañada no impide abrir las demás. */ }
  }
  return consultas.sort((a, b) => a.grupo.localeCompare(b.grupo) || a.nombre.localeCompare(b.nombre));
}

function elemento<K extends keyof HTMLElementTagNameMap>(tag: K, texto = '') {
  const nodo = document.createElement(tag);
  nodo.textContent = texto;
  return nodo;
}

function boton(texto: string, accion: () => void) {
  const b = elemento('button', texto);
  b.type = 'button';
  b.onclick = accion;
  return b;
}

export function abrirConsultas(abrir: (url: string) => void, actual?: Pick<Consulta, 'nombre' | 'url'>, teclado?: (activo: boolean) => void) {
  const modal = elemento('dialog');
  modal.className = 'consultas-trade';
  modal.setAttribute('aria-label', tx('Consultas favoritas'));
  const cabecera = elemento('header');
  cabecera.append(elemento('strong', tx('Consultas favoritas')), boton(tx('Cerrar'), () => modal.close()));
  const aviso = elemento('div');
  aviso.setAttribute('role', 'alert');
  const buscar = elemento('input');
  buscar.type = 'search';
  buscar.placeholder = tx('Buscar por nombre, grupo o liga');
  buscar.setAttribute('aria-label', buscar.placeholder);
  const lista = elemento('section');
  const contenido = elemento('div');
  modal.append(cabecera, aviso, contenido);
  const error = () => { aviso.textContent = tx('No se pudo acceder a las consultas guardadas.'); };

  function editar(original?: Favorita) {
    const consulta = original ?? actual;
    if (!consulta) return;
    const formulario = elemento('form');
    const nombre = elemento('input');
    nombre.required = true;
    nombre.value = consulta.nombre;
    const grupo = elemento('input');
    grupo.value = original?.grupo ?? '';
    const opciones = elemento('datalist');
    opciones.id = 'grupos-consultas';
    grupo.setAttribute('list', opciones.id);
    for (const valor of new Set(leer().map(f => f.grupo).filter(Boolean))) opciones.append(new Option(valor, valor));
    const etiquetaNombre = elemento('label', tx('Nombre'));
    const etiquetaGrupo = elemento('label', tx('Grupo (opcional)'));
    etiquetaNombre.append(nombre);
    etiquetaGrupo.append(grupo);
    const guardar = elemento('button', tx('Guardar'));
    guardar.type = 'submit';
    const acciones = elemento('footer');
    acciones.append(boton(tx('Cancelar'), mostrar), guardar);
    formulario.append(etiquetaNombre, etiquetaGrupo, opciones, acciones);
    formulario.onsubmit = e => {
      e.preventDefault();
      if (!nombre.value.trim()) return nombre.focus();
      try {
        const clave = original?.clave ?? PREFIJO + crypto.randomUUID();
        const datos: Consulta = { nombre: nombre.value.trim(), grupo: grupo.value.trim(), url: consulta.url };
        localStorage.setItem(clave, JSON.stringify(datos));
        buscar.value = '';
        mostrar();
      } catch { error(); }
    };
    contenido.replaceChildren(formulario);
    nombre.focus();
    nombre.select();
  }

  function pintarLista() {
    lista.replaceChildren();
    const filtro = buscar.value.trim().toLocaleLowerCase();
    let anterior: string | undefined;
    try {
      const todas = leer();
      for (const f of todas) {
        if (![f.nombre, f.grupo, f.liga].some(v => v.toLocaleLowerCase().includes(filtro))) continue;
        if (anterior !== f.grupo) lista.append(elemento('h3', f.grupo || tx('Sin grupo')));
        anterior = f.grupo;
        const fila = elemento('article');
        const datos = elemento('div', f.nombre);
        datos.append(elemento('small', f.liga));
        const lanzar = boton(tx('Buscar en el trade'), () => { modal.close(); abrir(f.url); });
        const borrar = boton(tx('Borrar'), () => {
          fila.replaceChildren(datos, boton(tx('Cancelar'), pintarLista), boton(tx('Confirmar borrado'), () => {
            try { localStorage.removeItem(f.clave); pintarLista(); } catch { error(); }
          }));
        });
        fila.append(datos, lanzar, boton(tx('Editar consulta'), () => editar(f)), borrar);
        lista.append(fila);
      }
      if (!lista.childElementCount) lista.append(elemento('p', todas.length ? tx('Sin coincidencias') : tx('Aún no tienes consultas guardadas.')));
    } catch { error(); }
  }

  function mostrar() {
    contenido.replaceChildren();
    if (actual) contenido.append(boton(tx('Guardar consulta actual'), () => editar()));
    contenido.append(buscar, lista);
    pintarLista();
  }

  function actualizar(e: StorageEvent) {
    if (lista.isConnected && (!e.key || e.key.startsWith(PREFIJO))) pintarLista();
  }
  buscar.oninput = pintarLista;
  window.addEventListener('storage', actualizar);
  modal.addEventListener('close', () => {
    window.removeEventListener('storage', actualizar);
    modal.remove();
  });
  modal.addEventListener('keydown', e => e.stopPropagation());
  document.body.append(modal);
  mostrar();
  modal.showModal();
  teclado?.(true);
  modal.addEventListener('close', () => teclado?.(false), { once: true });
}
