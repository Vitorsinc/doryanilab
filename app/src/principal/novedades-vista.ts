// Ventana de novedades de la ventana principal: la emergente tras actualizar y la consulta de todas las versiones.
import { getVersion } from '@tauri-apps/api/app';
import { version as versionPaquete } from '../../package.json';
import { tx } from '../i18n';
import { CLAVE_NOVEDADES, NOTAS, decidirArranque, lineaHtml, versionesHasta, type Novedad } from '../novedades';
import './novedades-vista.css';

const lista = (n: Novedad) => `<ul class="nov-lista">${n.lineas.map((l) => `<li>${lineaHtml(l)}</li>`).join('')}</ul>`;

/** Con la ventana escondida o sin foco, se espera: la emergente nunca pide que la enseñen. */
function cuandoSeVea(hacer: () => void): void {
  const aLaVista = () => !document.hidden && document.hasFocus();
  if (aLaVista()) return hacer();
  const mirar = () => {
    if (!aLaVista()) return;
    window.removeEventListener('focus', mirar);
    document.removeEventListener('visibilitychange', mirar);
    hacer();
  };
  window.addEventListener('focus', mirar);
  document.addEventListener('visibilitychange', mirar);
}

export function iniciarNovedades({ esTauri }: { esTauri: boolean }): void {
  const instalada = esTauri ? getVersion().catch(() => versionPaquete) : Promise.resolve(versionPaquete);

  const fondo = document.createElement('div');
  fondo.className = 'cmd-backdrop nov-backdrop';
  fondo.hidden = true;
  fondo.innerHTML = `<div class="cmd-dialog nov-dialog" role="dialog" aria-modal="true" aria-labelledby="nov-titulo">
    <div class="nov-cabecera">
      <h2 id="nov-titulo"></h2>
      <button type="button" class="cmd-esc-btn nov-cerrar" aria-label="${tx('Cerrar')}">✕</button>
    </div>
    <div class="nov-cuerpo" tabindex="-1"></div>
    <div class="nov-botones">
      <button type="button" class="btn-link nov-anteriores">${tx('Ver versiones anteriores')}</button>
      <button type="button" class="btn-primary nov-entendido">${tx('Entendido')}</button>
    </div>
  </div>`;
  document.body.append(fondo);
  const titulo = fondo.querySelector<HTMLElement>('#nov-titulo')!;
  const cuerpo = fondo.querySelector<HTMLElement>('.nov-cuerpo')!;
  const botones = fondo.querySelector<HTMLElement>('.nov-botones')!;
  const anteriores = fondo.querySelector<HTMLButtonElement>('.nov-anteriores')!;
  const entendido = fondo.querySelector<HTMLButtonElement>('.nov-entendido')!;
  let volverA: HTMLElement | null = null;

  const alTeclear = (e: KeyboardEvent) => {
    // Con la ventana abierta, las teclas no llegan a la paleta ni a los demás atajos.
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
    } else if (e.key === 'Tab') {
      const focos = Array.from(fondo.querySelectorAll<HTMLElement>('button, summary')).filter((el) => el.offsetParent);
      const i = focos.indexOf(document.activeElement as HTMLElement);
      const siguiente = e.shiftKey ? (i <= 0 ? focos.length - 1 : i - 1) : (i + 1) % focos.length;
      e.preventDefault();
      focos[siguiente]?.focus();
    }
  };

  const abrir = () => {
    if (!fondo.hidden) return;
    const paleta = document.getElementById('cmd-palette-backdrop');
    if (paleta) paleta.hidden = true;
    volverA = document.activeElement as HTMLElement | null;
    fondo.hidden = false;
    window.addEventListener('keydown', alTeclear, true);
  };

  const cerrar = () => {
    fondo.hidden = true;
    window.removeEventListener('keydown', alTeclear, true);
    // El pie se repinta solo: si el botón que la abrió ya no está, se busca el nuevo.
    const destino = volverA?.isConnected ? volverA : volverA?.id ? document.getElementById(volverA.id) : null;
    destino?.focus();
  };

  const consultar = (version: string) => {
    titulo.textContent = tx('Novedades');
    cuerpo.innerHTML = versionesHasta(NOTAS, version)
      .map((n) => {
        const actual = n.version === version;
        return `<details class="nov-version"${actual ? ' open' : ''}><summary><span>${n.version}</span>${
          actual ? `<span class="nov-actual">${tx('instalada')}</span>` : ''}</summary>${lista(n)}</details>`;
      })
      .join('');
    botones.hidden = true;
    abrir();
    cuerpo.scrollTop = 0;
    cuerpo.focus();
  };

  const contar = (nuevas: readonly Novedad[], version: string) => {
    titulo.textContent = tx`Novedades de la ${version}`;
    cuerpo.innerHTML = nuevas.length === 1 && nuevas[0].version === version
      ? lista(nuevas[0])
      : nuevas.map((n) => `<h3 class="nov-subtitulo">${n.version}</h3>${lista(n)}`).join('');
    anteriores.hidden = versionesHasta(NOTAS, version).length <= nuevas.length;
    botones.hidden = false;
    abrir();
    cuerpo.scrollTop = 0;
    entendido.focus();
  };

  fondo.querySelector('.nov-cerrar')!.addEventListener('click', cerrar);
  entendido.addEventListener('click', cerrar);
  anteriores.addEventListener('click', () => void instalada.then(consultar));
  fondo.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === fondo) cerrar();
  });

  document.getElementById('btn-ajustes-novedades')?.addEventListener('click', () => void instalada.then(consultar));
  // El pie se repinta: se escucha en su contenedor.
  document.getElementById('footer-version')?.addEventListener('click', (e) => {
    if ((e.target as Element).closest('#footer-notas')) void instalada.then(consultar);
  });

  // En la vista previa web no sale sola.
  if (!esTauri) return;
  void instalada.then((version) => {
    const { mostrar, guardar } = decidirArranque(NOTAS, localStorage.getItem(CLAVE_NOVEDADES), version);
    const marcar = () => { if (guardar) localStorage.setItem(CLAVE_NOVEDADES, guardar); };
    if (!mostrar.length) return marcar();
    cuandoSeVea(() => {
      contar(mostrar, version);
      marcar();
    });
  });
}
