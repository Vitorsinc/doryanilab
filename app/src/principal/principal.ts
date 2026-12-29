// @ts-nocheck
import { iniciarHistorialRaton } from './historial-raton';
import { abrirConsultas } from '../consultas-favoritas';
import { ICO_BALANZA } from '../ico-balanza';
import { CLAVE_BUSQUEDA_PRECIOS, leerBusquedaPrecios, opcionesBusquedaPrecios } from '../busqueda-precios';
import { busquedaVisible, CLAVE_NIVEL_BASE, guardarNivelBase, leerNivelBase } from '../base-crafteo';
import { ayudaEstimacion } from '../precio';
import { origenPrecioHtml } from '../origen-precio';
import { COMA, LOCAL, MILES, PCT, cambiarIdioma, esIdioma, fechaCorta, fechaLarga, opcionesIdioma, seguirIdioma, traducirPagina, tx } from '../i18n';
import './principal.css';
import './ui-moderna.css';
import '../ofertas-mejora.css';
import { claseMod, claseTipo } from '../mods-tipo';
import { iniciarUiModerna, simboloVeredicto } from './ui-moderna';
import { iniciarNovedades } from './novedades-vista';
import { simboloVeredictoOverlay } from '../overlay-ui';
import { buscarEnHistorial, diaDeEntrada, fuenteDePrecio, hayCopiaNueva } from './historial';
import { FUENTES, guardarFuente, iniciarFuente, leerFuente, esFuente } from '../fuentes';
import { iniciarLogger, logError, vaciarLogs } from '../logger';
import { TEMAS, esTema, guardarTema, iniciarTema, leerTema } from '../temas';
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { version as versionPaquete } from '../../package.json';
import { emit, listen } from '@tauri-apps/api/event';
import { iniciarBarraTitulo } from './barra-titulo';
import { temploEnCaptura, temploEnCapturaAuto } from './templo-captura';
import { adornosDeArte, aplicarAdornosArte, aplicarArteRarezas, attrsAdornosArte, claseDeAscendencia, rarezaDeArte, urlArte } from '../arte';
import {
  formatearRangos,
  gruposDisponibles,
  notaPesos,
  resumenHuecosTexto,
  tituloTierEstimado,
} from '../crafteo';
import { formatearCambio, graficoDias, svgSparkline, tendencia, textoDias, textoVentana } from '../grafico';
import { iniciarDesplegables } from '../desplegables';
import { iniciarAyudas } from '../ayudas';
import { iniciarCampoObjeto } from './objeto-stash';
import { iconosCargados, urlIconoPermitida, urlIconoSegura } from '../iconos';
import { iconoBase } from '../iconos-bases';
import retratosClase from '../datos-retratos-clase.json';
import { calcularBeneficio, CLAVE_BASE_SESION, formatearDuracion, leerBase, mapasDeSesion, mapasMedidos, minutosSegundos, resumirSesion, siguienteBase } from '../sesion';
import { CLAVE_LOOT, leerModoLoot, leerRegistroLoot, lootDeSesion, lootPorHora } from '../loot';
import { contarImplicitos, parsearItem } from '../item';
import {
  aplicarCosteASesion,
  compararMapas,
  costeEnPrimaria,
  costePorMapa,
  guardarConfigCoste,
  guardarHistorico,
  leerConfigCoste,
  leerHistorico,
  netoDeLoot,
  ponerCosteManual,
  registrarMapas,
} from '../historico-mapas';
import {
  esMapa,
  etiquetaVeredictoMapa,
  evaluarMapa,
  formatearPropiedadesMapa,
  idsPeligroPorDefecto,
  leerLimiteBuscador,
  leerMapa,
  PATRONES_MAPA_DEFECTO,
  buscarModsMapa,
  modsDePatron,
  patronesEvitables,
  resumenEvaluacionMapa,
  simboloVeredictoMapa,
  textosBuscadorStash,
} from '../mapas';
import { equipoDeBuild, huecosCambiados, pareceCodigo } from '../pob-codigo';
import { botonesEquipar, etiquetaBasica, guardarEquipado, guardarPieza, itemFrenteAEquipadoHtml, leerEquipado, modsComparadosHtml, nombrePieza } from '../equipado';
import { esHuecoPropio, traducirHueco, etiquetaHueco, etiquetaVeredicto, nombreHuecoComparado, selectorHuecoHtml, formatearValorLinea, marcaPropiedad, marcasEquipado, mejorHueco, perdidosHtml, referenciaEquipado } from '../mejora';
import { abreviar, precioEn, redondear, redondearCorto } from '../ninja';
import { aplicarModoRendimiento, cantidadHtml, modoRendimientoActivo, precioHtml, restaurarSigla, siglaDivisa, urlMonedaTrade } from '../precio-html';
import {
  CLAVE_AVISADOS, CLAVE_AVISO_JUEGO, avisoEnJuego, evaluarFavorito, leerFavoritos, parsearObjetivo, ponerFavorito,
  quitarFavorito, revisarAvisados,
} from '../favoritos';
import { conservarCampo, iniciarLimites, opcionesMargen } from '../limites';
import { esOrdenOfertas, guardarOrdenOfertas } from '../ofertas-mejora';
import { arteDeFicha, avisoMejoraHtml, fichaMejoraHtml, tablaCambioHtml } from './mejora-vista';
import { resumirOfertas, textoApartados } from '../precio';
import { diaLocal, serieHistoricoStash } from '../stash';
import { WAYSTONE_PELIGROSO } from '../test/ejemplos';
import { haceCuanto, rangoInvalido } from '../trade';
import {
  esTauri,
  guardarMapasPeligroOverlay,
  iniciarDatosReales,
  leerLigaOverlay,
  leerMapasPeligroOverlay,
  nombreBuildDesdeRuta,
  rarezaACss,
  abrirUrlExterna,
} from './datos';
import { iniciarEditorAtajos } from './atajos-vista';
import { iniciarChatVista } from './chat-vista';
import { formatearAtajo, leerAtajos, teclaAnalizar } from '../atajos';
import { DIVISAS_TRADE, ESTADOS_TRADE, guardarAjustesTrade, leerAjustesTrade, renderCabeceraItemTrade, renderFiltrosItemTrade, renderPanelFiltrosTrade, renderPanelResultadosTrade } from './trade-vista';
import { guardarPlan, leerPlan } from "../planificador";
import { modsDeBase, propiedadesDeBase, textoCopiado, textoDeBase } from '../bases';
import { crearBuscarMejora } from './buscar-mejora-vista';
import { crearCalculo, nombreEnemigo } from './calculo-vista';
import { crearPersonaje } from './personaje-vista';
import { crearMercado } from './mercado-vista';
import { type EstadoPoesessid, reiniciarLimiteMejora } from '../buscar-mejora';
import { crearExchange } from './exchange-vista';
import { crearTiendaVista } from './tienda-vista';
import { crearGuardados } from './guardados-vista';
import { crearCopia } from './copia-principal';
import { decodificarBase64 } from '../ritual';
import { LADO_IMAGEN_STASH } from '../stash-capturas';
import { peticionDeOferta, planDeVisto, type PeticionVisto } from '../item-visto';
import { formatearPropiedades, leerPropiedades } from '../propiedades';
import { crearRecetas } from './recetas-vista';
import { crearSelectorBase } from './base-vista';
import { crearEmulador } from './emulador-vista';
import { coincidePlan, iconoDeNinja } from '../plan-calculo';
import { precioMoneda, sePuedeAbrirEnCraft, textoFuente } from '../crafteo';
import { metodosParaObjetivo } from '../planificador';
import { filasMetodosHtml } from './metodos-vista';
import { ladoHtml } from './plan-vista';
import './craft-vista.css';
import { crearPlanPrincipal } from './plan-principal';

// Antes de que la interfaz lea o cambie nada de la página.
traducirPagina();

(function () {
  // Idioma (compartido con el overlay): al cambiarlo se recargan las dos ventanas.
  const selIdioma = document.getElementById("setting-idioma") as HTMLSelectElement | null;
  if (selIdioma) {
    selIdioma.innerHTML = opcionesIdioma();
    selIdioma.addEventListener("change", () => {
      if (esIdioma(selIdioma.value)) cambiarIdioma(selIdioma.value);
    });
  }
  seguirIdioma();

  // Tema visual (compartido con el overlay).
  const selTema = document.getElementById("setting-theme") as HTMLSelectElement | null;
  if (selTema) {
    selTema.innerHTML = TEMAS.map((t) => `<option value="${t.id}">${t.nombre} (${t.modo === "claro" ? tx("Claro") : tx("Oscuro")})</option>`).join("");
    selTema.value = leerTema();
    selTema.addEventListener("change", () => {
      if (esTema(selTema.value)) guardarTema(selTema.value);
    });
  }
  iniciarLogger("app");
  iniciarTema((id) => {
    if (selTema) selTema.value = id;
  });

  iniciarDesplegables();
  iniciarAyudas();
  // Fuente de la interfaz (compartida con el overlay).
  iniciarFuente((id) => {
    const sel = document.getElementById("setting-font");
    if (sel) sel.value = id;
  });
  const selFuente = document.getElementById("setting-font");
  if (selFuente) {
    selFuente.innerHTML = FUENTES.map((f) => `<option value="${f.id}">${f.nombre}</option>`).join("");
    selFuente.value = leerFuente();
    selFuente.addEventListener("change", () => {
      if (esFuente(selFuente.value)) guardarFuente(selFuente.value);
    });
  }
  "use strict";

  /* =======================================================================
     ICONOS REALES DE PATH OF EXILE 2 (CDN GGG y poe.ninja)
     ======================================================================= */
  const ICONOS = {
    "Hinekora's Lock": "https://assets.poe.ninja/poe2/items/stackablecurrency/hinekoraslock.webp",
    "Cryptic Key": "https://assets.poe.ninja/poe2/items/stackablecurrency/strongboxskeletonkey.webp",
    "Omen of Putrefaction": "https://assets.poe.ninja/poe2/items/omen/omenonabyssveilallandcorrupt.webp",
    "Omen of Dextral Crystallisation": "https://assets.poe.ninja/poe2/items/omen/omenonperfectessencesuffix.webp",
    "Perfect Essence of Battle": "https://assets.poe.ninja/poe2/items/stackablecurrency/attackessenceperfect.webp",
    "Ingenuity": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9XaWRvd21ha2VyIiwidyI6MiwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/394f71de07/Widowmaker.png",
    "Vaal Mitts": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvQmFzZXR5cGVzL0dsb3Zlc1N0cjA1IiwidyI6MiwiaCI6Miwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/30e916dc14/GlovesStr05.png",
    "Sekhema Sandals": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb290cy9CYXNldHlwZXMvQm9vdHNJbnQwNiIsInciOjIsImgiOjIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/0fe23f857a/BootsInt06.png",
    "Amethyst Ring": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL0FtZXRoeXN0UmluZyIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/352427171d/AmethystRing.png",
    "Prismatic Ring": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1ByaXNtYXRpY1JpbmciLCJ3IjoxLCJoIjoxLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/a9bd534c46/PrismaticRing.png",
    "Utility Belt": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvQmFzZXR5cGVzL0JlbHQxMCIsInciOjIsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/d95952e174/Belt10.png",
    "Dualstring Bow": "https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9Ud29IYW5kV2VhcG9ucy9Cb3dzL0Jhc2V0eXBlcy9Cb3cwNiIsInciOjIsImgiOjQsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/b0a606586d/Bow06.png",
    "Exalted Orb": "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyaddmodtorare.webp",
    "Chaos Orb": "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyrerollrare.webp",
    "Divine Orb": "https://assets.poe.ninja/poe2/items/stackablecurrency/currencymodvalues.webp",
    "Orb of Annulment": "https://assets.poe.ninja/poe2/items/stackablecurrency/annullorb.webp",
    "Mirror of Kalandra": "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyduplicate.webp",
    "Greater Essence of Haste": "https://assets.poe.ninja/poe2/items/stackablecurrency/greaterspeedessence.webp",
    "Omen of Dextral Erasure": "https://assets.poe.ninja/poe2/items/omen/voodooomens3dark.webp",
    "Omen of Whittling": "https://assets.poe.ninja/poe2/items/omen/voodooomens1dark.webp"
  };

  let DIV_TO_EX = 277.5;
  let DIV_TO_CHAOS = 32.1;
  // En la app, los cambios de ejemplo no valen hasta que llega el de poe.ninja. Cada uno por su lado: puede faltar uno.
  let tasaExLista = !esTauri;
  let tasaChaosLista = !esTauri;
  let tasaBarraModo: "ex" | "chaos" = (() => {
    try { return localStorage.getItem("onmypath.tasaBarra") === "chaos" ? "chaos" : "ex"; } catch { return "ex"; }
  })();

  const DIVISA_NOMBRE = {
    div: "Divine Orb",
    divine: "Divine Orb",
    ex: "Exalted Orb",
    exalt: "Exalted Orb",
    chaos: "Chaos Orb",
    annul: "Orb of Annulment",
    mirror: "Mirror of Kalandra"
  };

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Fallback de imágenes rotas compatible con CSP estricta (sin atributos onerror inline).
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (restaurarSigla(img)) return;
    if (img.classList.contains("curr-ico")) {
      const s = document.createElement("span");
      s.className = "curr-ico-empty";
      s.style.width = `${img.width || 17}px`;
      s.style.height = `${img.height || 17}px`;
      s.setAttribute("aria-hidden", "true");
      img.replaceWith(s);
    } else if (img.parentElement && img.parentElement.classList.contains("item-slot")) {
      img.parentElement.classList.add("is-empty");
      if (img.dataset.emptyTitle) {
        img.parentElement.title = img.dataset.emptyTitle;
        img.parentElement.setAttribute("aria-label", img.dataset.emptyTitle);
      }
      img.remove();
    }
  }, true);

  const TITULO_ICONO_TRADE = tx("Icono disponible al buscar en el trade");

  function esRarezaSinIconoBase(rareza) {
    return rareza === "Rare" || rareza === "Magic" || rareza === "Normal";
  }

  function iconoItemReal(item, tamano = 32) {
    if (!item) {
      return `<span class="item-slot is-empty" style="width:${tamano}px;height:${tamano}px"></span>`;
    }
    const nombre = item.nombre || item.name || "";
    const base = item.base || "";
    const url = urlIconoPermitida(
      item.iconoUrl ||
      controladorReal?.obtenerIcono(item) ||
      item.icono ||
      (nombre && ICONOS[nombre]) ||
      (base && ICONOS[base]) ||
      (esRarezaSinIconoBase(item.rareza) ? iconoBase(base, nombre) : undefined)
    );
    const tituloVacio = esRarezaSinIconoBase(item.rareza)
      ? TITULO_ICONO_TRADE
      : (nombre || base || "Item");
    if (!url) {
      const safeTitle = escHtml(tituloVacio);
      return `<span class="item-slot is-empty" style="width:${tamano}px;height:${tamano}px" title="${safeTitle}" aria-label="${safeTitle}"></span>`;
    }
    const imgSize = Math.max(12, tamano - 8);
    const safeAlt = escHtml(nombre || base || "Item");
    const safeEmpty = escHtml(tituloVacio);
    return `<span class="item-slot" style="width:${tamano}px;height:${tamano}px"><img src="${escHtml(url)}" alt="${safeAlt}" data-empty-title="${safeEmpty}" loading="lazy" width="${imgSize}" height="${imgSize}"></span>`;
  }

  function renderCabeceraItem(nombre, base, ilvl, rarityCss, arte, incluirIlvl = false, usarH2 = false) {
    const dosLineas = arte === "rare" || arte === "unique" || arte === "magic" || arte === "foil";
    const tag = usarH2 ? "h2" : "div";
    const baseVisible = base && base !== nombre ? base : "";
    const subTexto = incluirIlvl
      ? [baseVisible, ilvl ? `ilvl ${ilvl}` : ""].filter(Boolean).join(" · ")
      : baseVisible;

    if (dosLineas) {
      const subHtml = subTexto ? `<div class="item-base">${escHtml(subTexto)}</div>` : "";
      return `
        <div class="item-header rarity-${escHtml(rarityCss)}">
          <${tag} class="item-name">${escHtml(nombre)}</${tag}>
          ${subHtml}
        </div>
      `;
    }

    const subHtml = subTexto ? `<div class="item-header-sub">${escHtml(subTexto)}</div>` : "";
    return `
      <div class="item-header rarity-${escHtml(rarityCss)}">
        <${tag} class="item-name">${escHtml(nombre)}</${tag}>
      </div>
      ${subHtml}
    `;
  }

  function renderPropiedadesReal(item) {
    const lineas = item.lineasPropiedades;
    if (lineas && lineas.length) {
      const ref = referenciaEquipadoReal(item);
      const contenido = lineas
        .map((l) => {
          if (l.tipo === "separador") {
            return '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>';
          }
          if (l.tipo === "secundario") {
            return `<div class="item-prop-line is-secondary"><span class="prop-label">${escHtml(l.etiqueta)}: </span><span class="prop-val num">${escHtml(l.valor)}</span></div>`;
          }
          const valCls = l.tipo === "mod" ? "prop-val is-mod num" : "prop-val num";
          const extra = l.extra ? ` <span class="prop-extra">(${escHtml(l.extra)})</span>` : "";
          return `<div class="item-prop-line"><span class="prop-label">${escHtml(l.etiqueta)}: </span><span class="${valCls}">${escHtml(l.valor)}</span>${extra}${marcaPropiedad(l, ref)}</div>`;
        })
        .join("");
      return `<div class="item-props-block">${contenido}</div>`;
    }
    if (item.props && item.props.length) {
      return `<div class="item-props">${item.props.map((p) => `<div>${escHtml(p)}</div>`).join("")}</div>`;
    }
    return "";
  }

  function renderEstadoFinalReal(item) {
    const estados = [];
    if (item.sinIdentificar) estados.push("Unidentified");
    if (item.corrupto) estados.push("Corrupted");
    if (!estados.length) return "";
    return `<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>` +
      estados.map((e) => `<div class="item-status-flag c-bad">${e}</div>`).join("");
  }

  // Flechas ▲/▼ frente al item equipado: solo si «¿Me mejora?» ya calculó este mismo item.
  function huecosDeMejora(item) {
    if (!esTauri || !item || (realMejora?.estado !== "listo" && realMejora?.estado !== "basica")) return undefined;
    if (realMejora.item !== item && realMejora.item?.texto !== item.texto) return undefined;
    return realMejora.huecos;
  }

  function referenciaEquipadoReal(item) {
    return referenciaEquipado(huecosDeMejora(item));
  }

  function selectorHuecoReal(item) {
    return selectorHuecoHtml(huecosDeMejora(item));
  }

  /** Diferencia de un implícito con lo equipado; si el mismo mod está también en los explícitos, la suma va allí. */
  function marcaImplicito(item, texto) {
    return marcasEquipado(texto, referenciaEquipadoReal(item), [...item.implicitos, ...item.mods.map((x) => x.text)], item.implicitos.indexOf(texto), item.implicitos.length).despues;
  }

  function renderModsYAmbientacionReal(item, sinModsTexto, mostrarKind = false, conPerdidos = true) {
    const tieneMods = Boolean(item.mods && item.mods.length);
    const tieneAmb = Boolean(item.ambientacion && item.ambientacion.length);
    const emparejadosItem = esTauri && realCrafteo?.estado === "listo" && realCrafteo.item.texto === item.texto
      ? realCrafteo.crafteo.emparejados
      : null;
    let html = "";
    if (tieneMods) {
      const modsHtml = item.mods
        .map((m, idx) => {
          const emp = emparejadosItem
            ? (emparejadosItem[idx]?.mod.texto === m.text ? emparejadosItem[idx] : emparejadosItem.find((e) => e.mod.texto === m.text))
            : null;
          const tierVal = m.tier ?? emp?.tier;
          const kindVal = (m.kind === "P" || m.kind === "S")
            ? m.kind
            : (emp?.afijo === "prefix" ? "P" : emp?.afijo === "suffix" ? "S" : m.kind);
          const tierCls = tierVal === 1 ? "tier-badge tier-1" : tierVal >= 6 ? "tier-badge tier-low" : "tier-badge";
          const estCls = !m.tier && emp?.tier !== undefined ? " is-est" : "";
          const tierTitle = emp && tierVal !== undefined ? tituloTierEstimado(emp) : "";
          const kindHtml = mostrarKind && (kindVal === "P" || kindVal === "S")
            ? `<span class="affix-kind" title="${kindVal === "P" ? tx("Prefijo") : tx("Sufijo")}${m.kind === kindVal ? "" : tx(" estimado")}">${kindVal}</span>`
            : "";
          const badge = tierVal !== undefined
            ? `<span class="${tierCls}${estCls}"${tierTitle ? ` title="${escHtml(tierTitle)}"` : ""}>T${tierVal}</span>`
            : "";
          const cmp = marcasEquipado(m.text, referenciaEquipadoReal(item), [...(item.implicitos || []), ...item.mods.map((x) => x.text)], (item.implicitos || []).length + idx, (item.implicitos || []).length);
          return `<li class="mod-row"><span class="mod-row-txt${claseTipo(m.tipo)}">${cmp.antes}${escHtml(m.text)}${cmp.despues}</span><span class="mod-meta">${kindHtml}${badge}</span></li>`;
        })
        .join("");
      html += `<ul class="mod-list">${modsHtml}</ul>`;
      if (conPerdidos) html += perdidosHtml([...(item.implicitos || []), ...item.mods.map((m) => m.text)], referenciaEquipadoReal(item), (item.implicitos || []).length);
    } else if (!tieneAmb) {
      html += `<ul class="mod-list"><li class="c-muted" style="font-size: var(--fs-sm); text-align: center;">${escHtml(sinModsTexto)}</li></ul>`;
    }
    if (tieneAmb) {
      if (tieneMods) {
        html += '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>';
      }
      html += `<div class="item-flavour">${item.ambientacion.map((l) => `<div>${escHtml(l)}</div>`).join("")}</div>`;
    }
    return html;
  }

  function icono(nombre, tamano = 32) {
    const safe = escHtml(nombre);
    const url = ICONOS[nombre];
    if (!url) {
      return `<span class="item-slot is-empty" style="width:${tamano}px;height:${tamano}px" title="${safe}" aria-label="${safe}"></span>`;
    }
    const imgSize = Math.max(12, tamano - 8);
    return `<span class="item-slot" style="width:${tamano}px;height:${tamano}px"><img src="${url}" alt="${safe}" loading="lazy" width="${imgSize}" height="${imgSize}"></span>`;
  }

  function iconoDivisa(unidad, tamano = 17) {
    const key = DIVISA_NOMBRE[unidad] || unidad;
    const safe = escHtml(key);
    if (modoRendimientoActivo()) {
      return `<span class="curr-ico-texto" title="${safe}">${escHtml(siglaDivisa(key, unidad))}</span>`;
    }
    const url = ICONOS[key];
    if (!url) {
      return `<span class="curr-ico-empty" style="width:${tamano}px;height:${tamano}px" title="${safe}" aria-hidden="true"></span>`;
    }
    return `<img class="curr-ico" src="${url}" alt="${safe}" title="${safe}" loading="lazy" width="${tamano}" height="${tamano}">`;
  }

  function itemIconName(item) {
    if (!item) return "";
    const n = item.name || item.nombre || "";
    const b = item.base || "";
    if (ICONOS[n]) return n;
    if (ICONOS[b]) return b;
    return n || b;
  }

  /** Los iconos fijos de arriba, y si falta alguno, el del trade. */
  const urlDivisa = (nombre) => ICONOS[nombre] ?? urlMonedaTrade(nombre);
  function precioConIcono(texto) {
    return precioHtml(String(texto ?? ""), urlDivisa);
  }

  function hydrateStaticCurrencyIcons() {
    document.querySelectorAll("[data-currency-text]").forEach((el) => {
      el.innerHTML = precioConIcono(el.dataset.currencyText);
    });
  }

  function hydratePresetIcons() {
    document.querySelectorAll("[data-preset-icon]").forEach((btn) => {
      const iconKey = btn.dataset.presetIcon;
      const label = btn.textContent.trim();
      btn.innerHTML = `${icono(iconKey, 24)}<span>${escHtml(label)}</span>`;
    });
    const craftIconEl = document.getElementById("craft-item-icon");
    if (craftIconEl) {
      craftIconEl.innerHTML = icono("Vaal Mitts", 48);
    }
  }

  /* =======================================================================
     DATOS DE EJEMPLO (INICIO Y VISTAS AÚN NO CONECTADAS)
     ======================================================================= */
  let DIVISAS_TASAS = [
    { from: "Divine Orb", to: "Exalted Orb", label: tx("1 div = 277,5 ex"), sub: "Exalted Orb", delta: "+4,2%", dir: "good" },
    { from: "Divine Orb", to: "Chaos Orb", label: tx("1 div = 19,2 chaos"), sub: "Chaos Orb", delta: "-1,8%", dir: "bad" },
    { from: "Mirror of Kalandra", to: "Divine Orb", label: tx("1 mirror = 1.303 div"), sub: tx("Referencia liga"), delta: "-6,4%", dir: "bad" }
  ];

  const MERCADO_SUBIDAS = [
    { name: "Mirror of Kalandra", icon: "Mirror of Kalandra", rarity: "currency", valueDiv: 1303, change7d: "+716,8%" },
    { name: "Hinekora's Lock", icon: "Hinekora's Lock", rarity: "currency", valueDiv: 322.7, change7d: "+587,1%" },
    { name: "Cryptic Key", icon: "Cryptic Key", rarity: "currency", valueDiv: 0.333, change7d: "+539,4%" }
  ];

  const MERCADO_BAJADAS = [
    { name: "Omen of Putrefaction", icon: "Omen of Putrefaction", rarity: "currency", valueDiv: 0.114, change7d: "-74,6%" },
    { name: "Omen of Dextral Crystallisation", icon: "Omen of Dextral Crystallisation", rarity: "currency", valueDiv: 0.338, change7d: "-69,3%" },
    { name: "Perfect Essence of Battle", icon: "Perfect Essence of Battle", rarity: "currency", valueDiv: 0.242, change7d: "-60,4%" }
  ];

  const FAVORITOS = [
    { name: "Omen of Whittling", icon: "Omen of Whittling", rarity: "currency", current: tx("0,92 div"), target: tx("≤ 1,0 div"), hit: true },
    { name: "Ingenuity", icon: "Ingenuity", rarity: "unique", current: tx("19,8 div"), target: tx("≤ 18,0 div"), hit: false },
    { name: "Greater Essence of Haste", icon: "Greater Essence of Haste", rarity: "currency", current: "18 ex", target: "≤ 20 ex", hit: true }
  ];

  const SAMPLE_ITEMS = [
    {
      id: "doom_grip",
      time: "19:38",
      name: "Doom Grip",
      base: "Vaal Mitts",
      rarity: "rare",
      ilvl: 79,
      props: [
        tx("Guantes · Calidad: +20%"),
        tx("Escudo de Energía: 68"),
        tx("Requiere Nivel 65, 58 Int · ilvl 79")
      ],
      implicit: null,
      mods: [
        { text: tx("+54 al Escudo de Energía máximo"), tier: 1, kind: "P" },
        { text: tx("+82 a la Vida máxima"), tier: 2, kind: "P" },
        { text: tx("Añade 12 a 21 de Daño Físico a los Ataques"), tier: 3, kind: "P" },
        { text: tx("+12% de Velocidad de Ataque"), tier: 2, kind: "S" },
        { text: tx("+41% a la Resistencia al Rayo"), tier: 2, kind: "S" },
        { text: tx("+19% a la Resistencia al Frío"), tier: 7, kind: "S" }
      ],
      price: tx("1,8 – 2,4 div"),
      confidence: tx("Media"),
      confCls: "tag tag-warn",
      verdict: "Lateral",
      verdictNote: tx("+3,1% DPS · +88 ES · -410 Evasión"),
      craftHint: tx("3/3 P · 3/3 S · T7 Frío objetivo de Whittling"),
      comparePreset: "gloves_sidegrade"
    },
    {
      id: "sol_band",
      time: "19:31",
      name: "Sol Band",
      base: "Amethyst Ring",
      rarity: "rare",
      ilvl: 81,
      props: [
        tx("Anillo · Requiere Nivel 64 · ilvl 81")
      ],
      implicit: tx("+23% a la Resistencia al Caos"),
      mods: [
        { text: tx("+74 a la Vida máxima"), tier: 1, kind: "P" },
        { text: tx("Añade 18 a 34 de Daño de Rayo a los Ataques"), tier: 1, kind: "P" },
        { text: tx("+52 al Maná máximo"), tier: 3, kind: "P" },
        { text: tx("+145 a la Puntuación de Evasión"), tier: 2, kind: "S" },
        { text: tx("+38% a la Resistencia al Frío"), tier: 2, kind: "S" },
        { text: tx("+24% a la Resistencia al Fuego"), tier: 5, kind: "S" }
      ],
      price: tx("3,4 – 4,2 div"),
      confidence: tx("Alta"),
      confCls: "tag tag-good",
      verdict: "Mejora",
      verdictNote: tx("+8,4% DPS · +64 Vida · cap Caos 75%"),
      craftHint: tx("3/3 P · 3/3 S · base lista para equipar"),
      comparePreset: "ring_upgrade"
    },
    {
      id: "whispering_edge",
      time: "19:22",
      name: "Whispering Edge",
      base: "Dualstring Bow",
      rarity: "rare",
      ilvl: 82,
      props: [
        tx("Arco · Calidad: +20%"),
        tx("Daño Físico: 142–296 · DPS: 368"),
        tx("Dispara 1 flecha adicional · ilvl 82")
      ],
      implicit: tx("Los ataques de arco disparan 1 flecha adicional"),
      mods: [
        { text: tx("156% de Daño Físico aumentado"), tier: 2, kind: "P" },
        { text: tx("Añade 24 a 45 de Daño Físico"), tier: 2, kind: "P" },
        { text: tx("+21% de Velocidad de Ataque"), tier: 1, kind: "S" },
        { text: tx("+3,8% a la Probabilidad de Golpe Crítico"), tier: 2, kind: "S" },
        { text: tx("+28 a la Destreza"), tier: 4, kind: "S" }
      ],
      price: tx("6,5 – 7,8 div"),
      confidence: tx("Media"),
      confCls: "tag tag-warn",
      verdict: "Mejora",
      verdictNote: tx("+14,2% DPS · 1 prefijo libre para Exalted"),
      craftHint: tx("2/3 P · 3/3 S · admite 1 Exalted Orb seguro"),
      comparePreset: null
    },
    {
      id: "dread_treads",
      time: "19:08",
      name: "Dread Treads",
      base: "Sekhema Sandals",
      rarity: "rare",
      ilvl: 77,
      props: [
        tx("Botas · Escudo de Energía: 54"),
        tx("Requiere Nivel 62 · ilvl 77")
      ],
      implicit: null,
      mods: [
        { text: tx("+20% de Velocidad de Movimiento"), tier: 4, kind: "P" },
        { text: tx("+48 a la Vida máxima"), tier: 5, kind: "P" },
        { text: tx("+31% a la Resistencia al Fuego"), tier: 3, kind: "S" },
        { text: tx("+19% a la Resistencia al Rayo"), tier: 6, kind: "S" }
      ],
      price: "35 – 45 ex",
      confidence: tx("Alta"),
      confCls: "tag tag-good",
      verdict: "Empeora",
      verdictNote: tx("-10% Vel. Mov. · -62 Vida · -1.180 Evasión"),
      craftHint: tx("2/3 P · 2/3 S · no compensa invertir currency"),
      comparePreset: "boots_downgrade"
    },
    {
      id: "mire_loop",
      time: "18:54",
      name: "Mire Loop",
      base: "Prismatic Ring",
      rarity: "rare",
      ilvl: 80,
      props: [
        tx("Anillo · Requiere Nivel 60 · ilvl 80")
      ],
      implicit: tx("+10% a todas las Resistencias Elementales"),
      mods: [
        { text: tx("+28% de Daño Elemental con Ataques"), tier: 2, kind: "P" },
        { text: tx("+44 al Escudo de Energía máximo"), tier: 2, kind: "P" },
        { text: tx("+32 a la Inteligencia"), tier: 2, kind: "S" },
        { text: tx("+16% de Rareza de Objetos encontrados"), tier: 3, kind: "S" }
      ],
      price: tx("1,1 – 1,5 div"),
      confidence: tx("Alta"),
      confCls: "tag tag-good",
      verdict: "Incierto",
      verdictNote: tx("+4,6% DPS · -42 Vida · Res. Rayo bajo cap"),
      craftHint: tx("2/3 P · 2/3 S · 2 huecos abiertos"),
      comparePreset: "ring_uncertain"
    },
    {
      id: "ingenuity",
      time: "18:40",
      name: "Ingenuity",
      base: "Utility Belt",
      rarity: "unique",
      ilvl: 82,
      props: [
        tx("Cinturón · Requiere Nivel 56 · ilvl 82")
      ],
      implicit: tx("El 20% de la recuperación de Frascos se aplica al instante"),
      mods: [
        { text: tx("+68% de bonificación ganada de los Anillos equipados"), tier: 1, kind: "U" }
      ],
      price: tx("18,5 – 21,0 div"),
      confidence: tx("Alta"),
      confCls: "tag tag-good",
      verdict: "Mejora",
      verdictNote: tx("+19,4% DPS al potenciar ambos anillos"),
      craftHint: tx("Único · Divine Orb re-rollea rango 40–80%"),
      comparePreset: null
    },
    {
      id: "lightning_arrow",
      time: "18:27",
      name: tx("Lightning Arrow (Niv. 20 · 20%)"),
      base: tx("Gema de habilidad"),
      rarity: "gem",
      ilvl: 80,
      props: [
        tx("Gema · Nivel 20 · Calidad +20% · 5 huecos")
      ],
      implicit: null,
      mods: [
        { text: tx("Dispara un rayo encadenado a 3 objetivos cercanos"), tier: 1, kind: "G" }
      ],
      price: tx("2,6 – 3,0 div"),
      confidence: tx("Alta"),
      confCls: "tag tag-good",
      verdict: "Lateral",
      verdictNote: tx("Mismo nivel y calidad que tu gema equipada"),
      craftHint: tx("Gema · solo corruptible con Vaal Orb"),
      comparePreset: null
    },
    {
      id: "omen_whittling",
      time: "18:15",
      name: "Omen of Whittling",
      base: tx("Presagio de Ritual"),
      rarity: "currency",
      ilvl: 80,
      props: [
        tx("Currency / Omen · Se consume al usar Chaos Orb")
      ],
      implicit: null,
      mods: [
        { text: tx("Tu próximo Chaos Orb elimina el modificador de menor nivel"), tier: 1, kind: "C" }
      ],
      price: tx("0,9 – 1,0 div"),
      confidence: tx("Alta"),
      confCls: "tag tag-good",
      verdict: "—",
      verdictNote: tx("Consumible de crafteo (no equipable)"),
      craftHint: tx("Ideal sobre Doom Grip para quitar T7 Frío"),
      comparePreset: null
    }
  ];

  const TRADE_LISTINGS = [
    { price: tx("1,8 div"), seller: "Vex_Wraeclast", online: true, age: tx("hace 8 min"), mods: ["ES 52", tx("Vida 78"), tx("Vel. Atq 11%"), tx("Res. Rayo 38%")], needsCold: false },
    { price: tx("2,0 div"), seller: "Kaelen_PoE2", online: true, age: tx("hace 19 min"), mods: ["ES 56", tx("Vida 81"), tx("Fís 11–19"), tx("Vel. Atq 12%"), tx("Res. Rayo 36%")], needsCold: false },
    { price: tx("2,0 div"), seller: "MorvathTrade", online: false, age: tx("hace 42 min"), mods: ["ES 51", tx("Vida 84"), tx("Vel. Atq 10%"), tx("Res. Rayo 40%")], needsCold: false },
    { price: tx("2,2 div"), seller: "SeraDeadeye", online: true, age: tx("hace 1 h"), mods: ["ES 55", tx("Vida 80"), tx("Fís 12–20"), tx("Vel. Atq 12%"), tx("Res. Rayo 39%"), tx("Res. Frío 18%")], needsCold: true },
    { price: tx("2,3 div"), seller: "Nox_Sanctum", online: true, age: tx("hace 2 h"), mods: ["ES 58", tx("Vida 76"), tx("Fís 10–19"), tx("Vel. Atq 13%"), tx("Res. Rayo 41%")], needsCold: false },
    { price: tx("2,4 div"), seller: "TalanCraft", online: true, age: tx("hace 3 h"), mods: ["ES 54", tx("Vida 83"), tx("Fís 13–21"), tx("Vel. Atq 11%"), tx("Res. Rayo 42%"), tx("Res. Frío 22%")], needsCold: true },
    { price: tx("2,5 div"), seller: "Aurelia_ES", online: true, age: tx("hace 5 h"), mods: ["ES 60", tx("Vida 79"), tx("Fís 12–22"), tx("Vel. Atq 12%"), tx("Res. Rayo 40%"), tx("Res. Frío 27%")], needsCold: true }
  ];

  const COMPARE_PRESETS = {
    ring_upgrade: {
      icon: "Amethyst Ring",
      verdict: "Mejora",
      verdictClass: "v-mejora",
      headline: tx("Sol Band / Amethyst Ring — sustituye al Anillo derecho"),
      summary: tx("Aumenta el DPS efectivo en +8,4%, suma +64 de vida y cierra la resistencia al caos sin perder el cap de fuego ni rayo."),
      columns: [
        {
          title: tx("vs Anillo izquierdo"),
          equipped: "Dread Coil · Ruby Ring",
          equippedBase: "Ruby Ring",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "+1,2% (+2.040)", dir: "good" },
            { stat: tx("Vida"), delta: "-18 (2.342)", dir: "bad" },
            { stat: "ES", delta: "0 (1.120)", dir: "flat" },
            { stat: tx("Maná"), delta: "-12 (688)", dir: "bad" },
            { stat: tx("Res. Fuego"), delta: tx("-32% (62% bajo cap)"), dir: "bad" },
            { stat: tx("Res. Frío"), delta: "+12% (75% cap)", dir: "good" },
            { stat: tx("Res. Rayo"), delta: "0% (75% cap)", dir: "flat" },
            { stat: tx("Res. Caos"), delta: "+23% (75% cap)", dir: "good" },
            { stat: tx("Armadura"), delta: "-110 (1.420)", dir: "bad" },
            { stat: tx("Evasión"), delta: "+40 (14.280)", dir: "good" }
          ]
        },
        {
          title: tx("vs Anillo derecho"),
          equipped: "Bramble Eye · Topaz Ring",
          equippedBase: "Topaz Ring",
          recommended: true,
          rows: [
            { stat: "DPS", delta: "+8,4% (+14.280)", dir: "good" },
            { stat: tx("Vida"), delta: "+64 (2.424)", dir: "good" },
            { stat: "ES", delta: "+22 (1.142)", dir: "good" },
            { stat: tx("Maná"), delta: "+38 (738)", dir: "good" },
            { stat: tx("Res. Fuego"), delta: "+14% (75% cap)", dir: "good" },
            { stat: tx("Res. Frío"), delta: "+28% (75% cap)", dir: "good" },
            { stat: tx("Res. Rayo"), delta: "-18% (75% cap)", dir: "flat" },
            { stat: tx("Res. Caos"), delta: "+23% (75% cap)", dir: "good" },
            { stat: tx("Armadura"), delta: "0 (1.530)", dir: "flat" },
            { stat: tx("Evasión"), delta: "+145 (14.385)", dir: "good" }
          ]
        }
      ]
    },
    gloves_sidegrade: {
      icon: "Vaal Mitts",
      verdict: "Lateral",
      verdictClass: "v-lateral",
      headline: tx("Doom Grip / Vaal Mitts — intercambio equilibrado"),
      summary: tx("Gana +3,1% de DPS y +88 de ES, pero reduce tu evasión y baja 11% la resistencia al frío (aún en cap)."),
      columns: [
        {
          title: tx("vs Guantes equipados"),
          equipped: "Gale Knuckle · Siphoning Mitts",
          equippedBase: "Siphoning Mitts",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "+3,1% (+5.270)", dir: "good" },
            { stat: tx("Vida"), delta: "+14 (2.374)", dir: "good" },
            { stat: "ES", delta: "+88 (1.208)", dir: "good" },
            { stat: tx("Maná"), delta: "-24 (676)", dir: "bad" },
            { stat: tx("Res. Fuego"), delta: "0% (75% cap)", dir: "flat" },
            { stat: tx("Res. Frío"), delta: "-11% (75% cap)", dir: "bad" },
            { stat: tx("Res. Rayo"), delta: "+19% (75% cap)", dir: "good" },
            { stat: tx("Res. Caos"), delta: "0% (52%)", dir: "flat" },
            { stat: tx("Armadura"), delta: "0 (1.530)", dir: "flat" },
            { stat: tx("Evasión"), delta: "-410 (13.830)", dir: "bad" }
          ]
        }
      ]
    },
    boots_downgrade: {
      icon: "Sekhema Sandals",
      verdict: "Empeora",
      verdictClass: "v-empeora",
      headline: tx("Dread Treads / Sekhema Sandals — pérdida clara de supervivencia"),
      summary: tx("Pierdes 10% de velocidad de movimiento, -62 de vida y -1.180 de evasión sin aporte ofensivo."),
      columns: [
        {
          title: tx("vs Botas equipadas"),
          equipped: "Storm Stride · Hunting Shoes",
          equippedBase: "Hunting Shoes",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "-1,8% (-3.060)", dir: "bad" },
            { stat: tx("Vida"), delta: "-62 (2.298)", dir: "bad" },
            { stat: "ES", delta: "+54 (1.174)", dir: "good" },
            { stat: tx("Maná"), delta: "0 (700)", dir: "flat" },
            { stat: tx("Res. Fuego"), delta: "+6% (75% cap)", dir: "good" },
            { stat: tx("Res. Frío"), delta: tx("-26% (64% bajo cap)"), dir: "bad" },
            { stat: tx("Res. Rayo"), delta: "-14% (75% cap)", dir: "bad" },
            { stat: tx("Res. Caos"), delta: "-19% (33%)", dir: "bad" },
            { stat: tx("Armadura"), delta: "0 (1.530)", dir: "flat" },
            { stat: tx("Evasión"), delta: "-1.180 (13.060)", dir: "bad" }
          ]
        }
      ]
    },
    ring_uncertain: {
      icon: "Prismatic Ring",
      verdict: "Incierto",
      verdictClass: "v-incierto",
      headline: tx("Mire Loop / Prismatic Ring — depende de reajustar resistencias"),
      summary: tx("Sube el DPS +4,6% y añade rareza de loot, pero quita vida plana y deja el atributo Destreza justo al límite del arco."),
      columns: [
        {
          title: tx("vs Anillo izquierdo"),
          equipped: "Dread Coil · Ruby Ring",
          equippedBase: "Ruby Ring",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "+2,1% (+3.570)", dir: "good" },
            { stat: tx("Vida"), delta: "-58 (2.302)", dir: "bad" },
            { stat: "ES", delta: "+66 (1.186)", dir: "good" },
            { stat: tx("Maná"), delta: "+16 (716)", dir: "good" },
            { stat: tx("Res. Fuego"), delta: tx("-24% (70% bajo cap)"), dir: "bad" },
            { stat: tx("Res. Frío"), delta: "+10% (75% cap)", dir: "good" },
            { stat: tx("Res. Rayo"), delta: "+10% (75% cap)", dir: "good" },
            { stat: tx("Res. Caos"), delta: "0% (52%)", dir: "flat" },
            { stat: tx("Armadura"), delta: "-110 (1.420)", dir: "bad" },
            { stat: tx("Evasión"), delta: "-85 (14.155)", dir: "bad" }
          ]
        },
        {
          title: tx("vs Anillo derecho"),
          equipped: "Bramble Eye · Topaz Ring",
          equippedBase: "Topaz Ring",
          recommended: true,
          rows: [
            { stat: "DPS", delta: "+4,6% (+7.820)", dir: "good" },
            { stat: tx("Vida"), delta: "-42 (2.318)", dir: "bad" },
            { stat: "ES", delta: "+66 (1.186)", dir: "good" },
            { stat: tx("Maná"), delta: "+22 (722)", dir: "good" },
            { stat: tx("Res. Fuego"), delta: "+10% (75% cap)", dir: "good" },
            { stat: tx("Res. Frío"), delta: "+10% (75% cap)", dir: "good" },
            { stat: tx("Res. Rayo"), delta: tx("-22% (72% bajo cap)"), dir: "bad" },
            { stat: tx("Res. Caos"), delta: "0% (52%)", dir: "flat" },
            { stat: tx("Armadura"), delta: "0 (1.530)", dir: "flat" },
            { stat: tx("Evasión"), delta: "-30 (14.210)", dir: "bad" }
          ]
        }
      ]
    }
  };

  const STASH_HISTORY = [
    { day: 1, val: 6.2 },
    { day: 2, val: 14.8 },
    { day: 3, val: 24.0 },
    { day: 4, val: 38.5 },
    { day: 5, val: 51.2 },
    { day: 6, val: 64.0 },
    { day: 7, val: 79.4 },
    { day: 8, val: 92.1 },
    { day: 9, val: 108.6 },
    { day: 10, val: 124.0 },
    { day: 11, val: 141.8 },
    { day: 12, val: 156.2 },
    { day: 13, val: 170.3 },
    { day: 14, val: 184.5 }
  ];

  const STASH_TABS = [
    { id: "currency", name: "Currency", type: "Currency", value: 74.2, delta: tx("+6,4 div"), captured: tx("hace 11 min") },
    { id: "venta", name: tx("Venta — Raros"), type: tx("Premium (comercio)"), value: 38.5, delta: tx("+3,1 div"), captured: tx("hace 18 min") },
    { id: "mapas", name: tx("Waystones y Tablets"), type: tx("Mapas"), value: 24.8, delta: tx("+1,8 div"), captured: tx("hace 25 min") },
    { id: "esencias", name: tx("Esencias y Omens"), type: tx("Esencia / Ritual"), value: 19.4, delta: tx("+1,2 div"), captured: tx("hace 41 min") },
    { id: "breach", name: tx("Brecha y Delirium"), type: tx("Fragmentos"), value: 16.1, delta: tx("+2,1 div"), captured: tx("hace 1 h") },
    { id: "dump", name: "Quad — Dump", type: "Quad", value: 11.5, delta: tx("-0,4 div"), captured: tx("hace 2 h") }
  ];

  const MAPS_LOG = [
    { map: "Savannah", tier: "T16", tablet: "Breach", time: "4m 18s", deaths: 0, loot: 1.48, net: 1.24 },
    { map: "Steppe", tier: "T15", tablet: "Irradiated", time: "3m 54s", deaths: 0, loot: 0.96, net: 0.78 },
    { map: "Blooming Field", tier: "T16", tablet: "Breach", time: "5m 02s", deaths: 1, loot: 1.82, net: 1.54 },
    { map: "Sandspit", tier: "T15", tablet: "Delirium", time: "4m 36s", deaths: 0, loot: 0.74, net: 0.56 },
    { map: "Crypt", tier: "T15", tablet: "Ritual", time: "5m 14s", deaths: 0, loot: 0.52, net: 0.34 },
    { map: "Willow", tier: "T16", tablet: "Breach", time: "4m 44s", deaths: 0, loot: 1.35, net: 1.11 },
    { map: "Ravine", tier: "T15", tablet: "Irradiated", time: "4m 05s", deaths: 1, loot: 0.14, net: -0.08 },
    { map: "Rustbowl", tier: "T16", tablet: "Delirium", time: "4m 51s", deaths: 0, loot: 1.09, net: 0.85 }
  ];

  /* =======================================================================
     ESTADO DE LA APLICACIÓN
     ======================================================================= */
  let activeView = "inicio";
  iniciarHistorialRaton(() => activeView, switchView);
  let currentItemIndex = 0;
  let selectedStashId = "currency";
  let craftOpenAffix = false;
  let tradeUsedRequests = 12;
  let toastTimer = null;

  // Estado real (usado cuando esTauri === true)
  let controladorReal = null;
  let realCurrentItem = null;
  let realHistory = [];
  let selectedRealHistoryIndex = 0;
  let realEstadoPob = null;
  // Motor de PoB2 que descarga la app para quien no lo tiene instalado: solo se baja al pulsar el botón. `novedad` es la
  // versión nueva del PoB2 que se usa, sea ese motor o el instalado; `preguntado`, para qué PoB2 se preguntó.
  const motorPob = { ocupado: false, texto: "", novedad: null as string | null, alDia: false, preguntado: "" };
  let realBuildPob = "";
  let realInfoBuild = null;
  let realMejora = null;
  let realCrafteo = null;
  let realCraftGrupo = "";
  let realCraftTierMin = 1;
  let realCraftTodos = false;
  let realCraftUltimoTexto = "";
  let craftBasePlegada: boolean | undefined;
  let planPrincipal = null;
  let selectorBase = null;
  let emulador = null;
  let huecoEmulador = null;
  let recetas = null;
  let guardados = null;
  let copia = null;
  /** Item visto en el overlay antes de que la ventana terminara de cargar. */
  let vistoPendiente: PeticionVisto | null = null;
  let exchange = null;
  let buscarMejora = null;
  let personajeVista = null;
  let huecoMejora = ""; // el hueco elegido en la tabla de Upgrade
  let itemEnBuscarMejora = ""; // el item cuya pieza ya se puso en «Buscar mejora»
  let huecoPedido: { texto: string; hueco: string; oferta: import('../trade').Oferta; similares: string } | null = null; // una oferta copiada se compara con la pieza que se buscaba
  let calculoBuild: ReturnType<typeof crearCalculo> | null = null;
  let buscarMejoraPob = ""; // build y versión de PoB2 con las que se leyeron los huecos
  let basesPedidas = false;
  let realStash = null;
  let selectedRealStashTab = "";
  let stashEditando = ""; // hueco cuyo nombre puesto a mano se está cambiando
  let faltantesStashAbiertos = ""; // pestaña con los huecos por completar a la vista
  let realMapa = null;
  let mapasPeligroActual = leerMapasPeligroOverlay();
  const demoWaystoneItem = parsearItem(WAYSTONE_PELIGROSO);
  let realTrade = null;
  let realTradeMenuAbierto = null;
  let realTradeVerDerivados = false;
  let realTradeVerPropiedades = false;
  let realTradeWhisperCopiado = null;
  let realTradeUltimoTexto = "";

  /* =======================================================================
     UTILIDADES
     ======================================================================= */
  function showToast(message) {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.classList.add("is-open");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-open"), 2400);
  }

  /** Veredicto en las tablas del historial: el mismo símbolo que en el menú y el overlay, con el texto al pasar el ratón. */
  function veredictoSimboloHtml(clase, etiqueta, simbolo) {
    const texto = escHtml(etiqueta);
    return `<span class="${clase} is-sym" role="img" title="${texto}" aria-label="${texto}">${simbolo}</span>`;
  }

  /** Resultado de Upgrade en el panel derecho; la palabra queda en `data-veredicto`, de donde la lee el menú (ui-moderna.ts). */
  function pintarVeredictoRail(el, clase, texto, simbolo) {
    el.className = simbolo ? `${clase} is-sym` : clase;
    if (simbolo) {
      el.dataset.veredicto = texto;
      el.title = texto;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", texto);
    } else {
      delete el.dataset.veredicto;
      for (const a of ["title", "role", "aria-label"]) el.removeAttribute(a);
    }
    el.textContent = simbolo || texto;
  }

  function verdictTagClass(v) {
    if (v === "Mejora") return "tag tag-good";
    if (v === "Empeora") return "tag tag-bad";
    if (v === "Incierto" || v === "Mixto" || v === "Lateral") return "tag tag-warn";
    return "tag";
  }

  /** Color de un nombre de poe.ninja: único, gema o divisa según su lista; '' si no se sabe. */
  function claseColorNinja(tipo) {
    if (!tipo || tipo === "PrecursorTablets") return "";
    return rarityColorClass(tipo.startsWith("Unique") ? "unique" : /Gems$/.test(tipo) ? "gem" : "currency");
  }

  function rarityColorClass(r) {
    return "c-" + (r || "normal");
  }

  function fmtComma(num, decimals = 1) {
    return num.toFixed(decimals).replace(".", COMA);
  }

  function fmtIntDots(num) {
    return String(Math.round(num)).replace(/\B(?=(\d{3})+(?!\d))/g, MILES);
  }

  function syncTradeRateUi() {
    const txt = tx`${tradeUsedRequests}/20 peticiones`;
    const topEl = document.getElementById("trade-rate");
    if (topEl) topEl.textContent = txt;
  }

  /* =======================================================================
     NAVEGACIÓN ENTRE VISTAS
     ======================================================================= */
  const navButtons = document.querySelectorAll(".nav-btn[data-view]");
  const viewSections = document.querySelectorAll(".view-section");
  const workspaceEl = document.getElementById("workspace");
  let uiModerna = null;
  let mercado = null;

  /** Carga un item visto (de Trade o de Guía) directamente en el Planificador. */
  async function craftearVisto(peticion: PeticionVisto): Promise<void> {
    if (!controladorReal) {
      vistoPendiente = peticion;
      return;
    }
    const res = await planDeVisto(peticion);
    if ("error" in res) return showToast(res.error);
    guardarPlan(res.plan);
    const c = realCrafteo?.estado === "listo" ? realCrafteo.crafteo : null;
    if (c && coincidePlan(res.plan, c)) planPrincipal?.mostrar(c);
    else controladorReal.usarBase(res.texto);
    switchView("crafteo");
    document.querySelector<HTMLElement>('#craft-subtabs [data-craft-tab="planificador"]')?.click();
  }
  const craftearOferta = (o) => {
    const peticion = o && peticionDeOferta(o);
    if (peticion) void craftearVisto(peticion);
  };
  async function craftearPiezaGuia(pieza: { unico?: string; base?: string; fichaGuia?: { nombre?: string; base?: string; rareza?: string; mods?: Array<{ texto: string; implicito?: boolean }> }; mods: Array<{ texto: string }> }): Promise<void> {
    if (pieza.unico) return showToast(tx("Los objetos únicos no se pueden craftear."));
    const base = pieza.fichaGuia?.base ?? pieza.base;
    if (!base) return showToast(tx("Esta pieza no tiene base reconocible para craftear."));
    const nombre = pieza.fichaGuia?.nombre ?? base;
    const rareza = (pieza.fichaGuia?.rareza ?? "RARE").toUpperCase();
    const explicitos = pieza.fichaGuia?.mods
      ? pieza.fichaGuia.mods.filter((m) => !m.implicito).map((m) => m.texto)
      : pieza.mods.map((m) => m.texto);
    const texto = `Rarity: ${rareza === "MAGIC" ? "MAGIC" : "RARE"}\n${nombre}\n${base}\nItem Level: 82\nImplicits: 0\n${explicitos.join("\n")}`;
    await craftearVisto({ texto });
  }

  // El overlay pide abrir una vista (p. ej. «Crafteo ›»): escribe 'onmypath.irA' en localStorage.
  const irA = (valor: string | null) => {
    if (!valor) return;
    try {
      const { vista, t, visto } = JSON.parse(valor);
      // Al abrir la ventana desde cero solo vale una petición reciente (no una antigua que quedó guardada).
      if (typeof t === "number" && Date.now() - t > 10_000) return;
      if (typeof vista === "string" && (vista === "mejora" || vista === "guia" || document.getElementById(`view-${vista}`))) switchView(vista);
      if (visto && typeof visto.texto === "string") void craftearVisto(visto);
    } catch {
      /* valor no válido: se ignora */
    }
  };
  window.addEventListener("storage", (ev) => {
    if (ev.key === "onmypath.irA") irA(ev.newValue);
  });
  irA(localStorage.getItem("onmypath.irA"));

  function switchView(viewName) {
    let subtabPersonaje = null;
    if (viewName === "mejora") {
      viewName = "personaje";
      subtabPersonaje = "equipo";
    } else if (viewName === "guia") {
      viewName = "personaje";
      subtabPersonaje = "guia";
    }
    activeView = viewName;
    navButtons.forEach((btn) => {
      const isMatch = btn.dataset.view === viewName;
      if (isMatch) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
    viewSections.forEach((sec) => {
      sec.classList.toggle("is-visible", sec.id === "view-" + viewName);
    });
    if (subtabPersonaje) uiModerna?.activarSubtabPersonaje(subtabPersonaje);
    // El inspector lateral es bajo demanda (píldora superior o clic en el historial).
    if (uiModerna) uiModerna.alCambiarVista(viewName);
    else workspaceEl.classList.add("hide-inspector");
    document.getElementById("main-stage").scrollTop = 0;
    if (esTauri && viewName === "precio") {
      renderPriceReal(realCurrentItem);
      renderTradeReal();
    }
    if (esTauri && viewName === "crafteo") {
      void controladorReal?.asegurarPreciosCrafteo();
      renderCrafteoReal();
    }
    if (esTauri && viewName === "stash") {
      renderStashReal();
    }
    if (viewName === "mapas") {
      renderChequeoMapa();
      renderAjustesMapas();
    }
    if (viewName === "ajustes") {
      renderAjustesMapas();
      void cargarLigas();
    }
    if (viewName === "personaje") {
      void personajeVista?.actualizar();
      if (esTauri) renderMejoraReal();
    }
    if (viewName === "mercado") void mercado?.mostrar();
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  function renderTasaBarra() {
    const rateSummary = document.getElementById("price-rate-summary");
    if (!rateSummary) return;
    const usarChaos = tasaBarraModo === "chaos";
    const valor = usarChaos ? DIV_TO_CHAOS : DIV_TO_EX;
    const sufijo = usarChaos ? "c" : "ex";
    if (!(usarChaos ? tasaChaosLista : tasaExLista) || !Number.isFinite(valor) || valor <= 0) {
      rateSummary.textContent = `1 div = … ${sufijo}`;
    } else {
      rateSummary.innerHTML = `${precioConIcono("1 div")} = ${precioConIcono(`${fmtComma(valor, 1)} ${sufijo}`)}`;
    }
    rateSummary.title = usarChaos
      ? tx("Cambiar a equivalencia Divine / Exalted")
      : tx("Cambiar a equivalencia Divine / Chaos");
  }

  // En la app, sin cambio todavía no se enseña el de ejemplo.
  renderTasaBarra();
  document.getElementById("price-rate-summary")?.addEventListener("click", () => {
    tasaBarraModo = tasaBarraModo === "ex" ? "chaos" : "ex";
    try { localStorage.setItem("onmypath.tasaBarra", tasaBarraModo); } catch { /* noop */ }
    renderTasaBarra();
  });

  uiModerna = iniciarUiModerna({
    irAVista: switchView,
    alCambiarSubtabPersonaje: (tab) => {
      personajeVista?.setSubtab(tab);
      if (tab === "calculo") void calculoBuild?.actualizar();
      if (tab === "equipo" && esTauri) renderMejoraReal();
    },
    obtenerTasaDivEx: () => (tasaExLista ? DIV_TO_EX : 0),
    obtenerTasaDivChaos: () => (tasaChaosLista ? DIV_TO_CHAOS : 0),
  });

  /* =======================================================================
     RENDERIZADO DE ITEM REAL (INICIO, PANEL DERECHO, PRECIO Y ¿ME MEJORA?)
     ======================================================================= */
  function verdictTagClassReal(v) {
    if (v === "mejora") return "tag tag-good";
    if (v === "empeora") return "tag tag-bad";
    if (v === "mixto") return "tag tag-warn";
    return "tag tag-igual";
  }

  function veredictoMapaTagCls(v) {
    if (v === "evitar") return "tag tag-bad";
    if (v === "precaucion") return "tag tag-warn";
    if (v === "ok") return "tag tag-good";
    return "tag";
  }

  function mapaDeItemActual(item) {
    if (!item || !realMapa || !realMapa.item || !realMapa.mapa || !realMapa.evaluacion) return null;
    return realMapa.item.texto === item.texto ? realMapa : null;
  }

  function formatearDespuesLinea(l) {
    if (l.clave === "EffectiveMovementSpeedMod") {
      const sign = l.despues > 0 ? "+" : l.despues < 0 ? "−" : "";
      const dec = Math.abs(l.despues - Math.round(l.despues)) > 0.05 ? 1 : 0;
      return `${sign}${Math.abs(l.despues).toFixed(dec).replace(".", COMA)}${PCT}`;
    }
    if (l.unidad === "%") {
      return `${Math.round(l.despues)}${PCT}`;
    }
    if (l.clave === "DPS" && Math.abs(l.despues) < 1000) {
      return l.despues.toFixed(1).replace(".", COMA);
    }
    return fmtIntDots(l.despues);
  }

  function resumenMejoraCorto(mejora) {
    if (!mejora) {
      return { tagTexto: "—", tagCls: "tag", detalleHtml: `<div class="c-muted">${tx`Comprobando Path of Building 2…`}</div>` };
    }
    switch (mejora.estado) {
      case "sin-pob":
        return {
          tagTexto: tx("Sin PoB2"),
          tagCls: "tag",
          detalleHtml: `<div class="c-muted">${tx`Descarga PoB2 en Ajustes > Builds para usar Upgrade.`}</div>`,
        };
      case "sin-build":
        return {
          tagTexto: tx("Sin build"),
          tagCls: "tag",
          detalleHtml: `<div class="c-muted">${tx`Elige una build de PoB2 en Ajustes para comparar.`}</div>`,
        };
      case "basica": {
        const mejor = mejorHueco(mejora.huecos);
        if (!mejor) {
          return {
            tagTexto: tx("Sin comparar"),
            tagCls: "tag",
            detalleHtml: `<div class="c-muted">${tx`Copia lo que llevas puesto y pulsa «Lo llevo puesto» para comparar con ello.`}</div>`,
          };
        }
        return {
          tagTexto: etiquetaBasica(mejor),
          tagSimbolo: mejor.basico?.mismo ? "=" : simboloVeredictoOverlay(mejor.veredicto),
          tagCls: mejor.basico?.mismo ? "tag tag-igual" : verdictTagClassReal(mejor.veredicto),
          detalleHtml: `<div class="c-muted">${tx`Comparado con ${escHtml(mejor.actual || "")} (${escHtml(mejor.hueco)})`}</div>`,
        };
      }
      case "sin-item":
        return { tagTexto: "—", tagCls: "tag", detalleHtml: `<div class="c-muted">${tx`Copia un item equipable con`} ` + teclaAnalizar() + '.</div>' };
      case "no-equipable":
        return {
          tagTexto: tx("No equipable"),
          tagCls: "tag",
          detalleHtml: `<div class="c-muted">${tx`No aplicable a divisas, gemas, mapas ni tablets.`}</div>`,
        };
      case "cargando":
        return {
          tagTexto: tx("Calculando…"),
          tagCls: "tag",
          detalleHtml: `<div class="trade-loading-state" style="font-size: var(--fs-sm);"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Calculando con PoB2…`}</span></div>`,
        };
      case "error":
        return {
          tagTexto: "Error",
          tagCls: "tag",
          detalleHtml: `<div class="mejora-error-txt">${escHtml(mejora.mensaje)}</div>`,
        };
      case "listo": {
        const best = mejorHueco(mejora.huecos);
        if (!best) {
          return {
            tagTexto: tx("Sin hueco"),
            tagCls: "tag",
            detalleHtml: `<div class="c-muted">${tx`No encaja en ningún hueco de la build.`}</div>`,
          };
        }
        const prefijo = mejora.huecos.length > 1 ? `<span class="c-muted">${escHtml(best.hueco)}:</span> ` : "";
        const lineasHtml = best.lineas.length
          ? `<div class="home-mejora-lineas num">${prefijo}${best.lineas.slice(0, 3).map((l) => {
              const cls = l.sentido === "mejor" ? "c-good" : "c-bad";
              return `<span class="home-mejora-item"><span class="c-muted">${escHtml(l.etiqueta)}</span> <strong class="${cls}">${escHtml(formatearValorLinea(l))}</strong></span>`;
            }).join("")}</div>`
          : `<div class="c-muted">${tx`${prefijo}Sin cambios apreciables respecto a tu equipo.`}</div>`;
        return {
          tagTexto: etiquetaHueco(best),
          tagSimbolo: simboloVeredictoOverlay(best.veredicto),
          tagCls: verdictTagClassReal(best.veredicto),
          detalleHtml: lineasHtml,
        };
      }
    }
  }

  function resumenCrafteoCorto(estado) {
    if (!estado) {
      return { tagTexto: "—", tagCls: "tag", detalleHtml: `<div class="c-muted">${tx`Comprobando Path of Building 2…`}</div>` };
    }
    switch (estado.estado) {
      case "sin-pob":
        return {
          tagTexto: tx("Sin PoB2"),
          tagCls: "tag",
          detalleHtml: `<div class="c-muted">${tx`Descarga PoB2 en Ajustes > Builds para ver tiers y probabilidades de crafteo.`}</div>`,
        };
      case "sin-item":
        return { tagTexto: "—", tagCls: "tag", detalleHtml: `<div class="c-muted">${tx`Copia un item equipable con`} ` + teclaAnalizar() + '.</div>' };
      case "no-crafteable":
        return {
          tagTexto: tx("No aplicable"),
          tagCls: "tag",
          detalleHtml: `<div class="c-muted">${tx`Craft solo admite armas, armaduras, joyería y jewels de rareza Normal, Mágico o Raro.`}</div>`,
        };
      case "cargando":
        return {
          tagTexto: tx("Analizando…"),
          tagCls: "tag",
          detalleHtml: `<div class="trade-loading-state" style="font-size: var(--fs-sm);"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Leyendo pool de mods en PoB2…`}</span></div>`,
        };
      case "error":
        return {
          tagTexto: "Error",
          tagCls: "tag",
          detalleHtml: `<div class="mejora-error-txt">${escHtml(estado.mensaje)}</div>`,
        };
      case "listo": {
        const c = estado.crafteo;
        const h = c.huecos;
        if (estado.item.corrupto) {
          return {
            tagTexto: tx("Corrupto"),
            tagCls: "tag tag-bad",
            detalleHtml: `<div class="c-muted">${tx`${escHtml(resumenHuecosTexto(h))} · No admite crafteo.`}</div>`,
          };
        }
        const libres = h.prefijosLibres + h.sufijosLibres;
        const tagTexto = resumenHuecosTexto(h);
        const tagCls = libres > 0 ? "tag tag-good" : "tag";
        const partes = [];
        if (estado.item.rareza === "Normal") {
          partes.push(tx("Base normal lista para esencia o transmutación"));
        } else if (libres === 0) {
          partes.push(tx("Sin huecos libres (requiere Chaos Orb)"));
        } else {
          const detLibres = [];
          if (h.prefijosLibres > 0) detLibres.push(`${h.prefijosLibres} ${h.prefijosLibres === 1 ? tx("prefijo libre") : tx("prefijos libres")}`);
          if (h.sufijosLibres > 0) detLibres.push(`${h.sufijosLibres} ${h.sufijosLibres === 1 ? tx("sufijo libre") : tx("sufijos libres")}`);
          partes.push(detLibres.join(" · "));
        }
        const buenos = c.emparejados.filter((e) => e.tier !== undefined && e.tier <= 2).length;
        if (buenos > 0) partes.push(`${buenos} ${buenos === 1 ? tx("mod T1–T2") : tx("mods T1–T2")}`);
        return {
          tagTexto,
          tagCls,
          detalleHtml: `<div class="c-muted">${escHtml(partes.join(" · "))}</div>`,
        };
      }
    }
  }

  function resumenTradeActualParaItem(item) {
    if (
      !esTauri ||
      !item ||
      !realTrade ||
      realTrade.itemTexto !== item.texto ||
      !realTrade.busqueda ||
      typeof realTrade.busqueda !== "object" ||
      !("ofertas" in realTrade.busqueda) ||
      !realTrade.divisas
    ) {
      return null;
    }
    return {
      busqueda: realTrade.busqueda,
      resumen: resumirOfertas(realTrade.busqueda.ofertas, realTrade.divisas),
      divisas: realTrade.divisas,
    };
  }

  function estaBuscandoTrade() {
    return Boolean(esTauri && realTrade && realTrade.busqueda === "buscando");
  }

  function cerrarMenuTradeReal() {
    if (!realTradeMenuAbierto) return;
    realTradeMenuAbierto = null;
    const panel = document.getElementById("price-filters-panel");
    if (!panel) return;
    const btn = panel.querySelector(".desp-btn.abierto");
    if (btn) {
      btn.classList.remove("abierto");
      btn.setAttribute("aria-expanded", "false");
      const chev = btn.querySelector(".desp-chev");
      if (chev) chev.textContent = "˅";
    }
    panel.querySelector(".desp-menu")?.remove();
  }

  function marcarLimitesTradeDom(inputEl, filtro) {
    if (!inputEl || !filtro) return;
    const mal = rangoInvalido(filtro);
    const wrap = inputEl.closest(".limites");
    if (!wrap) return;
    wrap.querySelectorAll("input").forEach((x) => x.classList.toggle("invalido", mal));
    const casilla = wrap.closest("tr")?.querySelector("[data-trade-filtro]");
    if (casilla) casilla.checked = Boolean(filtro.activo);
    if (mal) {
      wrap.setAttribute("title", tx("El mínimo supera al máximo: se intercambian al buscar"));
    } else {
      wrap.removeAttribute("title");
    }
  }

  /** Hay filtros del trade para el item que muestra la tarjeta de Precio (se pintan dentro de ella). */
  function filtrosTradeEnItem(item) {
    return Boolean(esTauri && item && realTrade?.item && realTrade.itemTexto === item.texto);
  }

  function opcionesFiltrosTrade() {
    const st = realTrade;
    const crafteoListo =
      realCrafteo?.estado === "listo" && st?.item && realCrafteo.item.texto === st.item.texto
        ? realCrafteo.crafteo
        : undefined;
    return {
      item: st?.item ?? null,
      filtros: st?.filtros ?? [],
      ajustes: st?.ajustes,
      cargandoStats: st?.cargandoStats ?? false,
      busqueda: st?.busqueda ?? null,
      comoBase: st?.comoBase,
      menuAbierto: realTradeMenuAbierto,
      verDerivados: realTradeVerDerivados,
      verPropiedades: realTradeVerPropiedades,
      enlaceWeb: st?.enlaceWeb,
      crafteo: crafteoListo,
      equipado: referenciaEquipadoReal(st?.item),
      selectorHueco: selectorHuecoReal(st?.item),
    };
  }

  /** Abre una oferta en el trade; si ya se ha vendido abre las parecidas, avisa y devuelve true. */
  async function abrirOfertaTrade(oferta, similares) {
    const vendida = (await controladorReal?.abrirOferta(oferta, similares)) ?? false;
    if (vendida) showToast(tx("Esa oferta ya no está a la venta a ese precio: se abren las parecidas."));
    return vendida;
  }

  function renderTradeReal() {
    const restaurar = conservarCampo(() => realTrade?.itemTexto);
    pintarTradeReal();
    restaurar();
  }

  function pintarTradeReal() {
    if (!esTauri) return;
    const filtersPanel = document.getElementById("price-filters-panel");
    const listingsPanel = document.getElementById("price-listings-panel");
    if (!filtersPanel || !listingsPanel) return;
    const enItem = Boolean(realTrade?.item) && filtrosTradeEnItem(realCurrentItem);
    // Con los filtros marcados en el propio item, el panel (divisa, ofertas, buscar) va arriba a la derecha:
    // primero se configura y se busca, debajo sale la estimación y abajo los anuncios.
    const destino = enItem ? document.getElementById("price-right-col") : document.getElementById("price-filters-home");
    if (destino && filtersPanel.parentElement !== destino) {
      if (enItem) destino.prepend(filtersPanel);
      else destino.after(filtersPanel);
    }
    // Las ofertas van debajo de la estimación, junto al item, en vez de a todo el ancho tras un hueco vacío.
    if (enItem && listingsPanel.parentElement !== destino) destino.append(listingsPanel);
    else if (!enItem && listingsPanel.previousElementSibling !== filtersPanel) filtersPanel.after(listingsPanel);
    document.getElementById("price-hero-panel")?.classList.toggle("is-compacta", enItem);
    // Los botones Buscar / Abrir de la estimación repiten los del panel: fuera mientras el panel está al lado.
    const accionesHero = document.getElementById("price-hero-acciones");
    if (accionesHero) accionesHero.style.display = enItem ? "none" : "flex";
    const filtrosItem = document.getElementById("price-item-filters");
    if (enItem && filtrosItem) filtrosItem.innerHTML = renderFiltrosItemTrade(opcionesFiltrosTrade());
    const cabeceraItem = document.getElementById("price-item-head");
    if (enItem && cabeceraItem) cabeceraItem.innerHTML = renderCabeceraItemTrade(opcionesFiltrosTrade(), realCurrentItem.rarityCss);

    const st = realTrade || {
      item: null,
      itemTexto: "",
      ajustes: {
        ligaTrade: "",
        estado: "online",
        divisa: "",
        tiempo: "",
        modoPrecio: "rapido",
        tolerancia: 0,
        mismaBase: false,
      },
      cargandoStats: false,
      filtros: [],
      busqueda: null,
    };
    const crafteoListo =
      realCrafteo?.estado === "listo" && st.item && realCrafteo.item.texto === st.item.texto
        ? realCrafteo.crafteo
        : undefined;

    filtersPanel.innerHTML = renderPanelFiltrosTrade({
      item: st.item,
      filtros: st.filtros,
      ajustes: st.ajustes,
      cargandoStats: st.cargandoStats,
      busqueda: st.busqueda,
      comoBase: st.comoBase,
      divisas: st.divisas || controladorReal?.obtenerNinja()?.divisas,
      menuAbierto: realTradeMenuAbierto,
      verDerivados: realTradeVerDerivados,
      verPropiedades: realTradeVerPropiedades,
      enlaceWeb: st.enlaceWeb,
      crafteo: crafteoListo,
      equipado: referenciaEquipadoReal(st.item),
      selectorHueco: selectorHuecoReal(st.item),
      filtrosEnItem: enItem,
    });

    listingsPanel.innerHTML = renderPanelResultadosTrade({
      item: st.item,
      filtros: st.filtros,
      ajustes: st.ajustes,
      busqueda: st.busqueda,
      divisas: st.divisas || controladorReal?.obtenerNinja()?.divisas,
      whisperCopiado: realTradeWhisperCopiado,
      ofertasPob: st.ofertasPob,
      comoBase: st.comoBase,
    });
  }

  function renderRealPriceInline(item, tamano = 18) {
    if (item.estadoPrecio === "cargando") {
      return `<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando precio…`}</span></span>`;
    }
    if (item.estadoPrecio === "listo") {
      return precioConIcono(item.precioTexto);
    }
    if (item.estadoPrecio === "trade-raro") {
      if (estaBuscandoTrade() && realTrade?.itemTexto === item.texto) {
        return `<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando en el trade…`}</span></span>`;
      }
      const tradeRes = resumenTradeActualParaItem(item);
      if (tradeRes && tradeRes.resumen.estimado !== undefined) {
        return precioConIcono(precioEn(tradeRes.divisas, tradeRes.resumen.estimado, tradeRes.resumen.moneda).texto);
      }
      return `<span class="price-trade-notice">${escHtml(item.precioTexto)}</span>`;
    }
    return `<span class="c-muted" style="font-family: var(--font-body); font-variant: normal; font-size: var(--fs-md); font-weight: 500;">${escHtml(item.precioTexto)}</span>`;
  }

  function renderHomeLastItemReal(item) {
    const box = document.getElementById("home-last-item");
    if (!box) return;

    if (!item) {
      delete box.dataset.arte;
      box.innerHTML = `
        <div class="home-card-body">
          <div class="empty-item-box">
            <div style="color: var(--text-strong); font-weight: 600; margin-bottom: 4px;">${tx`Aún no has copiado ningún item`}</div>
            <div>${tx`Pasa el ratón por un objeto en Path of Exile 2 y pulsa`} <span class="kbd">${teclaAnalizar()}</span> ${tx`para verlo aquí y valorar su precio.`}</div>
          </div>
          <div class="home-btn-row">
            <button type="button" class="btn-primary" id="home-btn-view-price">Price Check</button>
            <button type="button" id="home-btn-search-trade" disabled title="${tx`Copia un item para buscar en el trade`}">${tx`Buscar`}</button>
          </div>
        </div>
      `;
      document.getElementById("home-btn-view-price").addEventListener("click", () => switchView("precio"));
      return;
    }

    const arte = rarezaDeArte(item.rareza);
    box.dataset.arte = arte;
    aplicarAdornosArte(box, adornosDeArte(item));
    const headerHtml = renderCabeceraItem(item.nombre, item.base, item.ilvl, item.rarityCss, arte, true, false);
    const iconHtml = iconoItemReal(item, 64);
    const modsPreview = item.mods.length
      ? item.mods.slice(0, 3).map((m) => `<div class="c-mod${claseTipo(m.tipo)}" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escHtml(m.text)}</div>`).join("")
      : item.ambientacion && item.ambientacion.length
        ? `<div class="item-flavour" style="text-align: left; padding: 0;">${escHtml(item.ambientacion.join(" "))}</div>`
        : `<div class="c-muted">${tx`Sin mods equipables detectados.`}</div>`;
    const linkHtml = item.enlaceNinja
      ? `<a class="ninja-link" id="home-ninja-link">${tx`Ver en poe.ninja`}</a>`
      : "";
    const mejoraResumen = resumenMejoraCorto(realMejora);
    const craftResumen = resumenCrafteoCorto(realCrafteo);
    const mapaActual = mapaDeItemActual(item);
    const buscando = estaBuscandoTrade();
    const mapaResumenHtml = mapaActual
      ? (() => {
          const ev = mapaActual.evaluacion;
          const partes = resumenEvaluacionMapa(ev) || (ev.veredicto === "sin-identificar" ? "" : tx("Sin mods destacados"));
          return `
            <div class="home-diff-row">
              <span class="c-muted">${tx`Chequeo de mapa`}</span>
              <span class="${veredictoMapaTagCls(ev.veredicto)}">${escHtml(etiquetaVeredictoMapa(ev.veredicto))}</span>
            </div>
            ${partes ? `<div class="c-muted num">${escHtml(partes)}</div>` : ""}
            <div class="poe-sep" style="margin: 2px 0;" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
          `;
        })()
      : "";

    box.innerHTML = `
      ${headerHtml}
      <div class="home-card-body">
        <div>
          <div class="home-item-preview">
            ${iconHtml}
            <div style="min-width: 0; flex: 1;">
              <div class="home-item-price num">${renderRealPriceInline(item, 18)}</div>
              ${item.precioTotal ? `<div class="c-currency num" style="font-size: var(--fs-sm); margin-top: 2px;">${escHtml(item.precioTotal)}</div>` : ""}
              <div style="margin-top: 4px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                ${(item.enlaceNinja && item.confianza === "poe.ninja") || item.confianza === tx("Trade oficial") ? "" : `<span class="${escHtml(item.confCls)}">${escHtml(item.confianza)}</span>`}
                ${linkHtml}
              </div>
            </div>
          </div>
          <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
        </div>

        <div class="home-diff-box">
          ${mapaResumenHtml}
          <div class="home-diff-row">
            <span class="c-muted">Upgrade (PoB2)</span>
            ${mejoraResumen.tagSimbolo
              ? veredictoSimboloHtml(mejoraResumen.tagCls, mejoraResumen.tagTexto, mejoraResumen.tagSimbolo)
              : `<span class="${escHtml(mejoraResumen.tagCls)}">${escHtml(mejoraResumen.tagTexto)}</span>`}
          </div>
          ${mejoraResumen.detalleHtml}
          <div class="poe-sep" style="margin: 2px 0;" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
          <div class="home-diff-row">
            <span class="c-muted">Craft</span>
            <span class="${escHtml(craftResumen.tagCls)}">${escHtml(craftResumen.tagTexto)}</span>
          </div>
          ${craftResumen.detalleHtml}
          ${planPrincipal?.siguiente() ? `<div class="c-mod">${planPrincipal.imagenSiguiente()}${escHtml(planPrincipal.siguiente())}</div>` : ""}
          <div class="poe-sep" style="margin: 2px 0;" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
          ${modsPreview}
        </div>

        <div class="home-btn-row">
          <button type="button" class="btn-primary" id="home-btn-view-price">Price Check</button>
          <button type="button" id="home-btn-search-trade" ${buscando ? "disabled" : ""}>${buscando ? tx("Buscando…") : tx("Buscar")}</button>
          ${mapaActual
            ? `<button type="button" id="home-btn-view-mapas" data-mapas-ir="chequeo">${tx`Ver en Mapas`}</button>`
            : `<button type="button" id="home-btn-view-mejora">Upgrade</button>${sePuedeAbrirEnCraft(parsearItem(item.texto)) ? '<button type="button" id="home-btn-view-crafteo">Craft</button>' : ""}`}
        </div>
      </div>
    `;

    document.getElementById("home-btn-view-price").addEventListener("click", () => {
      renderPriceReal(realCurrentItem);
      renderTradeReal();
      switchView("precio");
    });

    document.getElementById("home-btn-search-trade")?.addEventListener("click", () => {
      renderPriceReal(realCurrentItem);
      renderTradeReal();
      switchView("precio");
      void controladorReal?.buscarEnTrade();
    });

    document.getElementById("home-btn-view-mapas")?.addEventListener("click", () => {
      renderChequeoMapa();
      renderAjustesMapas();
      switchView("mapas");
    });

    document.getElementById("home-btn-view-mejora")?.addEventListener("click", () => {
      renderMejoraReal();
      switchView("mejora");
    });

    document.getElementById("home-btn-view-crafteo")?.addEventListener("click", () => {
      renderCrafteoReal();
      switchView("crafteo");
    });

    const ninjaLink = document.getElementById("home-ninja-link");
    if (ninjaLink && item.enlaceNinja) {
      ninjaLink.addEventListener("click", () => controladorReal?.abrirUrl(item.enlaceNinja));
    }
  }

  function renderRightRailReal(item) {
    const priceEl = document.getElementById("rail-price");
    const verdictEl = document.getElementById("rail-verdict");
    const cardEl = document.getElementById("rail-item-card");

    if (!item) {
      delete cardEl.dataset.arte;
      priceEl.textContent = "—";
      pintarVeredictoRail(verdictEl, "tag", "—");
      cardEl.innerHTML = `<div class="empty-item-box">${tx`Aún no has copiado ningún item.`}<br>${tx`Pulsa`} <span class="kbd">${teclaAnalizar()}</span> ${tx`sobre un item en PoE2.`}</div>`;
      renderHomeLastItemReal(null);
      return;
    }

    priceEl.innerHTML = renderRealPriceInline(item, 16);
    const mapaActual = mapaDeItemActual(item);
    if (mapaActual) {
      pintarVeredictoRail(verdictEl, veredictoMapaTagCls(mapaActual.evaluacion.veredicto), tx`Mapa: ${etiquetaVeredictoMapa(mapaActual.evaluacion.veredicto)}`);
    } else {
      const mejoraResumen = resumenMejoraCorto(realMejora);
      pintarVeredictoRail(verdictEl, mejoraResumen.tagCls, mejoraResumen.tagTexto, mejoraResumen.tagSimbolo);
    }

    const propsHtml = renderPropiedadesReal(item);
    const propsSep = propsHtml ? '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>' : "";

    const implicitHtml = item.implicitos.length
      ? `${item.implicitos.map((imp, i) => `<div class="c-mod${claseTipo(item.tiposImplicitos?.[i])}" style="font-size: var(--fs-sm); text-align: center;">${escHtml(imp)}${marcaImplicito(item, imp)}</div>`).join("")}
         <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>`
      : "";

    const bodyModsHtml = renderModsYAmbientacionReal(item, tx("Sin mods"), false, false);
    const statusHtml = renderEstadoFinalReal(item);
    const arte = rarezaDeArte(item.rareza);

    cardEl.dataset.arte = arte;
    aplicarAdornosArte(cardEl, adornosDeArte(item));
    cardEl.innerHTML = `
      ${renderCabeceraItem(item.nombre, item.base, item.ilvl, item.rarityCss, arte, false, false)}
      <div class="item-body">
        <div class="item-icon-row">${iconoItemReal(item, 48)}</div>
        ${propsHtml}
        ${propsSep}
        ${implicitHtml}
        ${bodyModsHtml}
        ${statusHtml}
      </div>
    `;

    renderHomeLastItemReal(item);
  }

  // Sin PoB2: con qué pieza guardada se compara y los botones para guardar esta.
  function comparacionBasicaPrecioHtml(item) {
    const m = realMejora;
    if (!esTauri || m?.estado !== "basica" || m.item.texto !== item.texto) return "";
    const mejor = mejorHueco(m.huecos);
    const con = !mejor
      ? tx("Guarda aquí lo que llevas puesto para comparar con ello los demás items.")
      : mejor.basico?.mismo ? tx("Esta es la pieza que llevas puesta.") : tx`Comparado con ${mejor.actual} (${mejor.hueco})`;
    return `<div class="equipar-bloque"><div class="c-muted">${escHtml(con)}</div>${botonesEquipar(m.item, leerEquipado())}</div>`;
  }

  // «Lo llevo puesto» y quitar una pieza guardada (tarjeta de Precio y vista ¿Me mejora?).
  document.addEventListener("click", (e) => {
    if (!esTauri || !(e.target instanceof Element)) return;
    const compararCon = e.target.closest("[data-comparar-con]")?.getAttribute("data-comparar-con");
    if (compararCon) return void controladorReal?.elegirHueco(compararCon);
    const hueco = e.target.closest("[data-equipar]")?.getAttribute("data-equipar");
    if (hueco && realMejora?.item) {
      guardarPieza(hueco, realMejora.item.texto);
      showToast(tx`Guardado en ${traducirHueco(hueco)}: ${nombrePieza(realMejora.item.texto)}`);
      return;
    }
    const quitar = e.target.closest("[data-quitar-pieza]")?.getAttribute("data-quitar-pieza");
    if (quitar) {
      guardarPieza(quitar, null);
      renderEquipoGuardado();
    }
  });

  function renderEquipoGuardado() {
    const panel = document.getElementById("equipo-guardado");
    if (!panel) return;
    const conPob = Boolean(realBuildPob) && realEstadoPob?.instalado !== false;
    panel.hidden = conPob;
    const nota = document.getElementById("mejora-pob-note");
    if (nota) nota.style.display = conPob ? "" : "none";
    // Solo en la comparación básica: en ningún otro sitio se dice cómo ver el cambio de DPS y defensas.
    const sub = document.getElementById("mejora-view-sub");
    if (sub) {
      sub.hidden = realMejora?.estado !== "basica";
      sub.textContent = sub.hidden ? "" : tx("Elige una build de PoB2 en Ajustes para ver el cambio en tu DPS y defensas.");
    }
    if (conPob) return;
    const piezas = Object.entries(leerEquipado()).sort((a, b) => traducirHueco(a[0]).localeCompare(traducirHueco(b[0])));
    panel.innerHTML = `<div class="panel-title"><span>${tx`Tu equipo guardado`}</span><span class="panel-title-right">${realMejora?.estado === "basica" ? botonesEquipar(realMejora.item, leerEquipado()) : ""}</span></div>${piezas.length
      ? piezas.map(([h, texto]) => `<div class="home-list-row"><div class="home-list-main"><span class="c-muted" style="min-width: 92px;">${escHtml(traducirHueco(h))}</span><span>${escHtml(nombrePieza(texto))}</span></div>
          <button type="button" class="btn-link" data-quitar-pieza="${escHtml(h)}" title="${tx`Quitar`}" aria-label="${tx`Quitar ${escHtml(traducirHueco(h))}`}">✕</button></div>`).join("")
      : `<div class="c-muted">${tx`Aún no has guardado nada. Pulsa`} ` + teclaAnalizar() + ` ${tx`en el juego sobre cada pieza que llevas y luego «Lo llevo puesto».`}</div>`}`;
  }

  function renderPriceReal(item) {
    const restaurar = conservarCampo(() => realTrade?.itemTexto);
    pintarPriceReal(item);
    restaurar();
  }

  function pintarPriceReal(item) {
    const limpiarPrecio = document.getElementById("btn-limpiar-precio");
    if (limpiarPrecio) limpiarPrecio.hidden = !item;
    const card = document.querySelector("#view-precio .item-card");
    const confBadge = document.getElementById("price-conf-badge");
    const rangeVal = document.getElementById("price-range-val");
    const exaltVal = document.getElementById("price-exalt-val");
    const sideMetrics = document.getElementById("price-side-metrics");
    const explainEl = document.getElementById("price-conf-explain");
    const stratWrap = document.getElementById("price-strategies-wrap");
    const variantsWrap = document.getElementById("price-variants-wrap");
    const btnOpen = document.getElementById("btn-open-trade");
    const btnOpenLabel = document.getElementById("btn-open-trade-label");
    btnOpen?.classList.remove("btn-trade"); // solo cuando abre el trade: también busca o lleva a poe.ninja
    const btnRefresh = document.getElementById("btn-refresh-price");

    if (stratWrap) stratWrap.style.display = "none";
    if (sideMetrics) sideMetrics.style.display = "none";
    if (btnRefresh) btnRefresh.textContent = tx("Volver a valorar");
    confBadge.hidden = false;
    confBadge.title = "";

    const ayudaEl = document.getElementById("price-ayuda");
    const ponerAyuda = (texto) => {
      ayudaEl.hidden = !texto;
      ayudaEl.title = texto;
      ayudaEl.setAttribute("aria-label", texto);
    };
    ponerAyuda(item ? ayudaEstimacion("trade") : "");

    // Sin buscar todavía: la fuente se dice una vez (en «Fuente:») y el aviso de «Buscar» queda solo en Ofertas.
    const esSoloFuente = (c) => c === "poe.ninja" || c === tx("Trade oficial");
    const sinFuente = (s) => String(s || "").replace(/\s*·\s*poe\.ninja\s*$/i, "");
    const pintarSinBuscar = () => {
      confBadge.textContent = item.confianza;
      confBadge.className = item.confCls;
      confBadge.hidden = esSoloFuente(item.confianza);
      rangeVal.innerHTML = renderRealPriceInline(item, 18);
      // Del historial: la etiqueta ya dice que no es de ahora (el detalle completo, al pasar el ratón).
      const previo = item.confianza === tx("Historial");
      if (previo) confBadge.title = item.precioDetalle;
      const detalle = previo ? "" : item.precioTotal || item.precioDetalle || "";
      exaltVal.textContent = detalle === tx("Pulsa «Buscar» para consultar ofertas comparables en el trade oficial.") ? "" : sinFuente(detalle);
      if (item.rareza === "Unique" && item.estadoPrecio === "listo" && item.confianza === "poe.ninja") {
        exaltVal.insertAdjacentHTML("afterbegin", `${origenPrecioHtml("ninja")} `);
      }
      const delTrade = previo && item.fuentePrecio === "trade";
      const fuente = esSoloFuente(item.confianza) ? item.confianza : delTrade ? tx("Trade oficial") : "poe.ninja";
      if (fuente === "poe.ninja" && !["Rare", "Magic"].includes(item.rareza)) ponerAyuda(ayudaEstimacion(item.rareza === "Unique" ? "unico" : "ninja"));
      explainEl.innerHTML = `<span><strong>${tx`Fuente:`}</strong> ${escHtml(fuente)}</span><span class="c-muted num">${tx`Copiado a las ${escHtml(item.hora)}`}</span>`;
    };

    if (!item) {
      if (card) {
        delete card.dataset.arte;
        card.innerHTML = `<div class="empty-item-box" style="padding: 36px 16px;">${tx`Aún no has copiado ningún item.`}<br>${tx`Pulsa`} <span class="kbd">${teclaAnalizar()}</span> ${tx`sobre un item en PoE2 para valorarlo.`}</div>`;
      }
      confBadge.textContent = tx("Sin item");
      confBadge.className = "tag";
      rangeVal.textContent = "—";
      exaltVal.textContent = tx("Copia un item con ") + teclaAnalizar() + tx(" para consultar su precio en poe.ninja.");
      explainEl.innerHTML = `<span><strong>${tx`Estado:`}</strong> ${tx`esperando item copiado desde el juego.`}</span><span class="c-muted">${tx`Solo lectura`}</span>`;
      variantsWrap.style.display = "none";
      variantsWrap.innerHTML = "";
      btnOpen.disabled = true;
      btnOpen.title = tx("Copia un item para buscar en el trade");
      btnOpenLabel.textContent = tx("Buscar");
      return;
    }

    const propsHtml = renderPropiedadesReal(item);
    const propsSep = propsHtml ? '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>' : "";

    const implicitHtml = item.implicitos.length
      ? `${item.implicitos.map((imp, i) => `<div class="c-mod${claseTipo(item.tiposImplicitos?.[i])}" style="font-size: var(--fs-md); text-align: center;">${escHtml(imp)}${marcaImplicito(item, imp)}</div>`).join("")}
         <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>`
      : "";

    // Como en el overlay: si el trade tiene este item, sus mods son los propios filtros (casilla + mín/máx).
    const filtrosEnItem = filtrosTradeEnItem(item);
    const bodyModsHtml = filtrosEnItem
      ? `<div class="item-filtros" id="price-item-filters">${renderFiltrosItemTrade(opcionesFiltrosTrade())}</div>${
          item.ambientacion?.length ? `<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div><div class="item-flavour">${item.ambientacion.map((l) => `<div>${escHtml(l)}</div>`).join("")}</div>` : ""}`
      : renderModsYAmbientacionReal(item, tx("Sin mods equipables"), true);
    // «Corrupto» ya va en la línea bajo el título cuando la cabecera es la del trade.
    const statusHtml = renderEstadoFinalReal(filtrosEnItem ? { ...item, corrupto: false } : item);
    const arte = rarezaDeArte(item.rareza);

    if (card) {
      card.dataset.arte = arte;
      aplicarAdornosArte(card, adornosDeArte(item));
      card.innerHTML = `
        ${filtrosEnItem
          ? `<div id="price-item-head">${renderCabeceraItemTrade(opcionesFiltrosTrade(), item.rarityCss)}</div>`
          : renderCabeceraItem(item.nombre, item.base, item.ilvl, item.rarityCss, arte, false, true)}
        <div class="item-body">
          ${filtrosEnItem ? "" : `<div class="item-icon-row">${iconoItemReal(item, 64)}</div>${propsHtml}${propsSep}${implicitHtml}`}
          ${bodyModsHtml}
          ${statusHtml}
          ${comparacionBasicaPrecioHtml(item)}
        </div>
      `;
    }

    const tradeRes = resumenTradeActualParaItem(item);
    const buscando = estaBuscandoTrade() && realTrade?.itemTexto === item.texto;
    const tradeError =
      realTrade?.itemTexto === item.texto &&
      realTrade.busqueda &&
      typeof realTrade.busqueda === "object" &&
      "error" in realTrade.busqueda
        ? realTrade.busqueda.error
        : null;

    if (item.estadoPrecio === "trade-raro" || (!item.enlaceNinja && (buscando || tradeRes || tradeError))) {
      if (buscando) {
        confBadge.hidden = true;
        rangeVal.innerHTML = `<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando en el trade…`}</span></span>`;
        exaltVal.textContent = "";
        explainEl.innerHTML = `<span><strong>${tx`Fuente:`}</strong> ${tx`Trade oficial`}</span><span class="c-muted num">${tx`Copiado a las ${escHtml(item.hora)}`}</span>`;
        btnOpen.disabled = true;
        btnOpen.title = tx("Buscando en el trade…");
        btnOpenLabel.textContent = tx("Buscando…");
      } else if (tradeRes) {
        const { busqueda, resumen, divisas } = tradeRes;
        const fmt = (v) => precioEn(divisas, v, resumen.moneda).texto;
        if (resumen.estimado !== undefined) {
          const maxVal = resumen.valores[resumen.valores.length - 1];
          rangeVal.innerHTML = precioConIcono(fmt(resumen.estimado));
          const { equivale } = precioEn(divisas, resumen.estimado, resumen.moneda);
          // El precio grande es la mediana: se dice aquí y no se repite a la derecha.
          exaltVal.innerHTML = precioConIcono([
            equivale ? `≈ ${equivale}` : "",
            maxVal !== undefined && maxVal !== resumen.minimo
              ? tx`mediana · rango ${fmt(resumen.minimo)} – ${fmt(maxVal)}`
              : "",
            textoApartados(resumen.apartados),
          ].filter(Boolean).join(" · "));
          if (sideMetrics) sideMetrics.style.display = "block";
          const medEl = document.getElementById("price-median-val");
          const cntEl = document.getElementById("price-count-val");
          if (medEl?.parentElement) medEl.parentElement.hidden = true;
          if (cntEl) cntEl.textContent = busqueda.total.toLocaleString(LOCAL);
          const confMap = {
            alta: [tx("Confianza: Alta"), "tag tag-good"],
            media: [tx("Confianza: Media"), "tag tag-warn"],
            baja: [tx("Confianza: Baja"), "tag tag-bad"],
          };
          const [cTxt, cCls] = confMap[resumen.confianza] || [tx("Trade oficial"), "tag"];
          confBadge.textContent = cTxt;
          confBadge.className = cCls;
        } else {
          rangeVal.innerHTML = `<span class="c-muted" style="font-family: var(--font-body); font-variant: normal; font-size: var(--fs-md);">${tx`Sin ofertas comparables`}</span>`;
          exaltVal.textContent = busqueda.total
            ? tx("Hay ofertas pero sin precio convertible.")
            : realTrade?.ajustes?.modoPrecio === "amplio"
              ? tx("No hay ofertas parecidas: prueba con menos mods o mínimos más bajos.")
              : tx("No hay ofertas parecidas: prueba el modo Amplio o con menos mods.");
          confBadge.textContent = tx`${busqueda.total.toLocaleString(LOCAL)} ofertas`;
          confBadge.className = "tag";
        }
        explainEl.innerHTML = `<span><strong>${tx`Fuente:`}</strong> ${tx`Trade oficial`}</span><span class="c-muted num">${tx`Copiado a las ${escHtml(item.hora)}`}</span>`;
        btnOpen.disabled = false;
        btnOpen.title = tx("Abrir resultados en pathofexile.com/trade2");
        btnOpenLabel.innerHTML = ICO_BALANZA + tx("Trade");
        btnOpen.classList.add("btn-trade");
      } else if (tradeError) {
        confBadge.textContent = "Error";
        confBadge.className = "tag tag-bad";
        rangeVal.innerHTML = `<span class="c-bad" style="font-family: var(--font-body); font-variant: normal; font-size: var(--fs-md); font-weight: 600;">${tx`Error al buscar`}</span>`;
        exaltVal.textContent = tradeError;
        explainEl.innerHTML = `<span><strong>${tx`Fuente:`}</strong> ${tx`Trade oficial`}</span><span class="c-muted num">${tx`Copiado a las ${escHtml(item.hora)}`}</span>`;
        btnOpen.disabled = false;
        btnOpen.title = tx("Volver a buscar en el trade oficial");
        btnOpenLabel.textContent = tx("Buscar");
      } else {
        pintarSinBuscar();
        btnOpen.disabled = false;
        btnOpen.title = tx("Buscar ofertas en el trade oficial");
        btnOpenLabel.textContent = tx("Buscar");
      }
      variantsWrap.style.display = "none";
      variantsWrap.innerHTML = "";
      return;
    }

    pintarSinBuscar();

    if (item.variantes && item.variantes.length) {
      variantsWrap.style.display = "block";
      variantsWrap.innerHTML = `
        <div class="panel-title" style="margin-bottom: 6px;"><span>${tx`Otras variantes en poe.ninja`}</span></div>
        <table class="poe-table">
          <tbody>
            ${item.variantes.map((v) => `<tr><td class="c-muted">${escHtml(v.etiqueta)}</td><td class="ta-r num c-rare">${precioConIcono(v.precio)}</td></tr>`).join("")}
          </tbody>
        </table>
      `;
    } else {
      variantsWrap.style.display = "none";
      variantsWrap.innerHTML = "";
    }

    if (item.enlaceNinja) {
      btnOpen.disabled = false;
      btnOpen.title = tx("Abrir en poe.ninja");
      btnOpenLabel.textContent = tx("Ver en poe.ninja");
    } else {
      btnOpen.disabled = buscando;
      btnOpen.title = buscando ? tx("Buscando en el trade…") : tx("Buscar ofertas en el trade oficial");
      btnOpenLabel.textContent = buscando ? tx("Buscando…") : tx("Buscar");
    }
  }

  /* =======================================================================
     VISTA 0: INICIO (RESUMEN DE UN VISTAZO)
     ======================================================================= */
  function renderHomeLastItem(item) {
    const box = document.getElementById("home-last-item");
    if (!box) return;
    const arte = rarezaDeArte(item.rarity);
    box.dataset.arte = arte;
    const headerHtml = renderCabeceraItem(item.name, item.base, item.ilvl, item.rarity, arte, true, false);
    const iconHtml = icono(itemIconName(item), 64);
    const priceHtml = precioConIcono(item.price);
    const confText = item.confidence || tx("Media");
    const confCls = item.confCls || "tag tag-warn";

    box.innerHTML = `
      ${headerHtml}
      <div class="home-card-body">
        <div>
          <div class="home-item-preview">
            ${iconHtml}
            <div style="min-width: 0; flex: 1;">
              <div class="home-item-price num">${priceHtml}</div>
              <div style="margin-top: 4px;"><span class="${confCls}">${tx`Confianza: ${escHtml(confText)}`}</span></div>
            </div>
          </div>
          <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
        </div>

        <div class="home-diff-box">
          <div class="home-diff-row">
            <span class="c-muted">Upgrade (PoB2)</span>
            ${veredictoSimboloHtml(verdictTagClass(item.verdict), tx(item.verdict), simboloVeredicto(item.verdict)?.simbolo ?? "=")}
          </div>
          <div style="color: var(--text-main);">${escHtml(item.verdictNote || tx("Simulación local lista con tu build activa."))}</div>
          <div class="c-muted">${tx`Crafteo: ${escHtml(item.craftHint || tx("Abre Craft para ver afijos y ruta."))}`}</div>
        </div>

        <div class="home-btn-row">
          <button type="button" class="btn-primary" id="home-btn-view-price">Price Check</button>
          <button type="button" id="home-btn-search-trade">${tx`Buscar`}</button>
        </div>
      </div>
    `;

    document.getElementById("home-btn-view-price").addEventListener("click", () => {
      renderPriceItemCard(SAMPLE_ITEMS[currentItemIndex]);
      switchView("precio");
    });

    document.getElementById("home-btn-search-trade").addEventListener("click", () => {
      searchHistoryItemInTrade(currentItemIndex);
    });
  }

  function renderHomeMiniChart() {
    const recent = STASH_HISTORY.slice(-7);
    const xStart = 18, xEnd = 302, yTop = 12, yBottom = 80;
    const minVal = 80, maxVal = 195;
    const stepX = (xEnd - xStart) / (recent.length - 1);

    const coords = recent.map((pt, i) => ({
      day: pt.day,
      val: pt.val,
      x: xStart + i * stepX,
      y: yBottom - ((pt.val - minVal) / (maxVal - minVal)) * (yBottom - yTop)
    }));

    const polyStr = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaStr = `M ${coords[0].x.toFixed(1)},${yBottom} L ` +
      coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L ") +
      ` L ${coords[coords.length - 1].x.toFixed(1)},${yBottom} Z`;

    document.getElementById("home-chart-line").setAttribute("points", polyStr);
    document.getElementById("home-chart-area").setAttribute("d", areaStr);

    const pointsG = document.getElementById("home-chart-points");
    const labelsG = document.getElementById("home-chart-labels");
    const readout = document.getElementById("home-chart-readout");
    pointsG.innerHTML = "";
    labelsG.innerHTML = "";

    coords.forEach((p, idx) => {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", p.x.toFixed(1));
      c.setAttribute("cy", p.y.toFixed(1));
      c.setAttribute("r", idx === coords.length - 1 ? "4" : "3");
      c.setAttribute("fill", idx === coords.length - 1 ? "#FFFF77" : "#1A130C");
      c.setAttribute("stroke", "#C8A86B");
      c.setAttribute("stroke-width", "1.5");
      c.style.cursor = "pointer";
      c.addEventListener("mouseenter", () => {
        readout.innerHTML = precioConIcono(tx`Día ${p.day} · ${fmtComma(p.val)} div`);
      });
      pointsG.appendChild(c);

      const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
      txt.setAttribute("x", p.x.toFixed(1));
      txt.setAttribute("y", "97");
      txt.textContent = "D" + p.day;
      labelsG.appendChild(txt);
    });
  }

  function renderHomeMaps() {
    const tbody = document.getElementById("home-maps-body");
    if (!tbody) return;
    tbody.innerHTML = MAPS_LOG.slice(0, 3)
      .map((m) => {
        const netSign = m.net >= 0 ? "+" : "";
        const netCls = m.net >= 0 ? "c-good" : "c-bad";
        return `
          <tr>
            <td><span class="item-cell">${icono(m.map, 28)}<strong style="color: var(--text-strong);">${escHtml(m.map)}</strong></span></td>
            <td><span class="tag">${escHtml(m.tier)}</span></td>
            <td class="c-muted">${escHtml(m.tablet)}</td>
            <td class="ta-r num">${escHtml(m.time)}</td>
            <td class="ta-c num ${m.deaths > 0 ? "c-bad" : "c-muted"}">${m.deaths}</td>
            <td class="ta-r num ${netCls}" style="font-weight: 600;">${precioConIcono(`${netSign}${fmtComma(m.net, 2)} div`)}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderHomeRates() {
    const container = document.getElementById("home-rates-list");
    if (!container) return;
    if (!DIVISAS_TASAS.length) {
      container.innerHTML = `<div class="empty-item-box">${tx`Sin datos de divisas disponibles.`}</div>`;
      return;
    }
    container.innerHTML = DIVISAS_TASAS.map((r) => {
      const dirCls = r.dir === "good" ? "c-good" : r.dir === "bad" ? "c-bad" : "c-muted";
      return `
        <div class="home-list-row">
          <div class="home-list-main">
            <span class="icon-combo">
              ${icono(r.from, 32)}
              <span class="icon-combo-plus">→</span>
              ${icono(r.to, 32)}
            </span>
            <div style="min-width: 0;">
              <a class="home-list-name num" data-mercado="${escHtml(r.to === "Divine Orb" ? r.from : r.to)}" title="${tx`Ver en Mercado`}" style="cursor:pointer">${precioConIcono(r.label)}</a>
              <div class="c-muted">${escHtml(r.sub)}</div>
            </div>
          </div>
          <div class="home-list-right num ${dirCls}" style="font-weight: 600;">
            ${escHtml(r.delta)}
            <div class="c-muted" style="font-weight: 400;">7 d</div>
          </div>
        </div>
      `;
    }).join("");
  }

  /** Nombre de un item en Inicio: al pulsarlo se abre en Mercado. */
  const enlaceMercado = (nombre, tipo) =>
    `<a class="home-list-name ${claseColorNinja(tipo)}" data-mercado="${escHtml(nombre)}" title="${tx`Ver en Mercado`}" style="cursor:pointer">${escHtml(nombre)}</a>`;

  // Mayores subidas/bajadas reales: cambio de 7 días de poe.ninja (exchange y únicos ya descargados).
  let moversCargando = false;
  async function renderHomeMoversReal() {
    const n = controladorReal?.obtenerNinja();
    if (!n || moversCargando) return;
    moversCargando = true;
    try {
      await Promise.all([n.cargarExchange(), n.cargarUnicos()]);
    } catch {
      /* se pinta con lo que haya */
    }
    moversCargando = false;
    const { subidas, bajadas } = n.mayoresCambios(5);
    const fila = (p, cls) => {
      const url = urlIconoPermitida(p.icono);
      const ico = url
        ? `<span class="item-slot" style="width:32px;height:32px"><img src="${escHtml(url)}" alt="" loading="lazy" width="26" height="26"></span>`
        : `<span class="item-slot is-empty" style="width:32px;height:32px"></span>`;
      const nombre = enlaceMercado(p.nombre, p.tipo);
      return `<div class="home-list-row">
          <div class="home-list-main">${ico}
            <div style="min-width: 0;">${nombre}
              <div class="c-muted num">${precioConIcono(n.divisas.formatear(p.valor))}${p.variante ? ` · ${escHtml(p.variante)}` : ""}${(p.serie.dias ?? 7) !== 7 ? ` · ${textoDias(p.serie.dias)}` : ""}</div>
            </div>
          </div>
          <div class="home-list-right num ${cls}" style="font-weight: 700;" title="${escHtml(textoVentana(p.serie, n.divisas.nombres))}">${escHtml(formatearCambio(p.serie.cambio))}</div>
        </div>`;
    };
    const vacio = `<div class="c-muted" style="font-size: var(--fs-sm); padding: 8px 0;">${tx`Sin datos suficientes en poe.ninja.`}</div>`;
    const up = document.getElementById("home-movers-up");
    const down = document.getElementById("home-movers-down");
    if (up) up.innerHTML = subidas.map((p) => fila(p, "c-good")).join("") || vacio;
    if (down) down.innerHTML = bajadas.map((p) => fila(p, "c-bad")).join("") || vacio;
    document.getElementById("movers-up-demo-tag")?.remove();
    document.getElementById("movers-down-demo-tag")?.remove();
  }

  document.getElementById("view-inicio")?.addEventListener("click", (e) => {
    if (!mercado || !(e.target instanceof Element)) return;
    const item = e.target.closest("[data-mercado]");
    const ver = e.target.closest("[data-ver-mercado]");
    if (!item && !ver) return;
    switchView("mercado");
    if (item) mercado.abrirItem(item.getAttribute("data-mercado"));
    else if (ver.getAttribute("data-ver-mercado") === "favoritos") mercado.abrirCategoria("favoritos");
    else {
      const pestana = document.querySelector("#home-market-tabs .is-active")?.getAttribute("data-home-market");
      if (pestana === "rates") mercado.abrirCategoria("Currency");
      else mercado.abrirOrden("cambio", pestana !== "down");
    }
  });

  document.getElementById("home-fav-list")?.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    const quitar = e.target.closest("[data-fav-quitar]");
    if (quitar) {
      quitarFavorito(quitar.getAttribute("data-fav-quitar"));
      renderHomeFavoritesReal();
    }
  });

  /** En la app, mientras no hay precios reales (cargando o sin conexión), un aviso en lugar de los de ejemplo. */
  function mostrarMercadoSinDatos(texto) {
    document.getElementById("movers-up-demo-tag")?.remove();
    document.getElementById("movers-down-demo-tag")?.remove();
    for (const id of ["home-movers-up", "home-movers-down", "home-rates-list"]) {
      const el = document.getElementById(id);
      if (el) el.innerHTML = `<div class="c-muted" style="font-size: var(--fs-sm); padding: 8px 0;">${escHtml(texto)}</div>`;
    }
  }

  function renderHomeMovers() {
    const renderList = (elId, items, dirCls) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.innerHTML = items.map((m) => `
        <div class="home-list-row">
          <div class="home-list-main">
            ${icono(m.icon, 32)}
            <div style="min-width: 0;">
              <div class="home-list-name ${rarityColorClass(m.rarity)}">${escHtml(m.name)}</div>
              <div class="c-muted num">${precioConIcono(`${fmtComma(m.valueDiv, m.valueDiv >= 100 ? 0 : 2)} div`)}</div>
            </div>
          </div>
          <div class="home-list-right num ${dirCls}" style="font-weight: 700;">${escHtml(m.change7d.replace(",", COMA))}</div>
        </div>
      `).join("");
    };
    renderList("home-movers-up", MERCADO_SUBIDAS, "c-good");
    renderList("home-movers-down", MERCADO_BAJADAS, "c-bad");
  }

  /** Fila de favorito: nombre y objetivo a la izquierda; el valor actual, una sola vez, a la derecha. */
  function filaFavorito({ ico, nombre, valor, sinValor = "", objetivo, alcanzado, quitar = "" }) {
    return `<div class="home-list-row ${alcanzado ? "is-hit" : ""}">
        <div class="home-list-main">${ico}
          <div style="min-width: 0;">${nombre}
            ${objetivo ? `<div class="fav-meta num"${alcanzado ? ` title="${tx`Objetivo conseguido`}"` : ""}>${alcanzado ? "✓ " : ""}${tx`Objetivo ${precioConIcono(objetivo)}`}</div>` : ""}
          </div>
        </div>
        <div class="home-list-right">
          ${valor ? `<span class="fav-valor num">${valor}</span>` : `<span class="c-muted">${escHtml(sinValor)}</span>`}
          ${quitar}
        </div>
      </div>`;
  }

  /* Aviso de favoritos: toast aquí y tarjeta sobre el juego, con los precios ya descargados. */
  let avisosJuego = [];
  let ultimaRevision = null;
  function textoObjetivo(f) {
    return f.cantidad !== undefined && f.divisa ? `≤ ${redondear(f.cantidad)} ${abreviar(f.divisa)}` : "";
  }
  function avisarFavoritos(n, estados) {
    const r = revisarAvisados(localStorage.getItem(CLAVE_AVISADOS), n.liga, estados);
    localStorage.setItem(CLAVE_AVISADOS, r.guardar);
    for (const e of r.nuevos) showToast(tx`${e.favorito.nombre} está en tu precio objetivo`);
    if (!esTauri || !avisoEnJuego()) { avisosJuego = []; return; }
    const nuevos = r.nuevos.map((e) => ({
      liga: n.liga,
      nombre: e.favorito.nombre,
      // En la divisa del objetivo, para compararlos de un vistazo.
      precio: precioEn(n.divisas, e.actual, e.favorito.divisa).texto,
      objetivo: textoObjetivo(e.favorito),
      icono: urlIconoPermitida(e.precio?.icono),
    }));
    avisosJuego = [...nuevos, ...avisosJuego.filter((a) => a.liga === n.liga && r.vigentes.includes(a.nombre)
      && !nuevos.some((x) => x.nombre === a.nombre))];
    ultimaRevision = { liga: n.liga, vigentes: r.vigentes };
    void emit("favoritos-alcanzados", { ...ultimaRevision, nuevos });
  }
  // Si las tarjetas terminan de cargar después del primer aviso, se les repite lo enviado.
  if (esTauri) {
    void listen("tarjetas-lista", () => {
      if (avisosJuego.length && avisoEnJuego()) void emit("favoritos-alcanzados", { ...ultimaRevision, nuevos: avisosJuego });
    });
  }

  /* Favoritos reales (Tauri): guardados en local y comparados con los precios de poe.ninja ya descargados. */
  function renderHomeFavoritesReal() {
    const container = document.getElementById("home-fav-list");
    if (!container) return;
    document.getElementById("fav-demo-tag")?.remove();
    const n = controladorReal?.obtenerNinja();
    const lista = leerFavoritos();
    const estados = n ? lista.map((f) => evaluarFavorito(f, n)) : [];
    if (n) avisarFavoritos(n, estados); // también sin favoritos: olvida los quitados
    const alcanzados = estados.filter((e) => e.alcanzado).map((e) => e.favorito);
    const badge = document.getElementById("nav-badge-mercado");
    if (badge) {
      badge.hidden = !alcanzados.length;
      badge.classList.add("is-good");
      badge.textContent = String(alcanzados.length);
      badge.title = tx("Favoritos en tu precio objetivo");
    }
    // Sugerencias del formulario: todo lo que poe.ninja conoce en la liga.
    if (n) {
      const nombres = n.nombresConocidos();
      if (nombres.length) favNombresConocidos = nombres;
    }
    if (!lista.length) {
      container.innerHTML = `<div class="c-muted" style="padding: 8px 0;">${tx`Sin favoritos. Pulsa «+ Añadir favorito» para vigilar el precio de una currency o un único.`}</div>`;
      return;
    }
    // En Inicio, los primeros, con los que ya están en su objetivo delante; el resto se ve en Mercado.
    const MAX_INICIO = 8;
    const visibles = [...alcanzados, ...lista.filter((f) => !alcanzados.includes(f))].slice(0, MAX_INICIO);
    container.innerHTML = visibles.map((f) => {
      const est = n ? evaluarFavorito(f, n) : { favorito: f, alcanzado: false };
      const url = urlIconoPermitida(est.precio?.icono);
      const ico = url
        ? `<span class="item-slot" style="width:32px;height:32px"><img src="${escHtml(url)}" alt="" loading="lazy" width="26" height="26"></span>`
        : icono(f.nombre, 32);
      const nombre = est.precio ? enlaceMercado(f.nombre, est.precio.tipo) : `<div class="home-list-name">${escHtml(f.nombre)}</div>`;
      return filaFavorito({
        ico,
        nombre,
        valor: est.actual !== undefined ? precioConIcono(formatearEnPrimaria(est.actual)) : "",
        sinValor: n ? tx("Sin precio") : tx("Cargando precios…"),
        objetivo: textoObjetivo(f),
        alcanzado: est.alcanzado,
        quitar: `<button type="button" class="btn-link fav-quitar" data-fav-quitar="${escHtml(f.nombre)}" title="${tx`Quitar favorito`}" aria-label="${tx`Quitar ${escHtml(f.nombre)}`}">✕</button>`,
      });
    }).join("") + (lista.length > visibles.length ? `<button type="button" class="btn-link home-ver-mercado" data-ver-mercado="favoritos">${tx`Y ${lista.length - visibles.length} más en Mercado ›`}</button>` : "");
  }

  function renderHomeFavorites() {
    if (esTauri) { renderHomeFavoritesReal(); return; }
    const container = document.getElementById("home-fav-list");
    if (!container) return;
    container.innerHTML = FAVORITOS.map((f) => filaFavorito({
      ico: icono(f.icon, 32),
      nombre: `<div class="home-list-name ${rarityColorClass(f.rarity)}">${escHtml(f.name)}</div>`,
      valor: precioConIcono(f.current),
      objetivo: f.target,
      alcanzado: f.hit,
    })).join("");
  }

  const raizMercado = document.getElementById("view-mercado");
  if (raizMercado) {
    mercado = crearMercado({
      raiz: raizMercado,
      ninja: () => controladorReal?.obtenerNinja(),
      cargar: async (forzar) => { await controladorReal?.cargarPrecios(forzar); },
      actualizado: () => {
        const n = controladorReal?.obtenerNinja();
        return n ? new Date(n.creado).toLocaleTimeString(LOCAL, { hour: "2-digit", minute: "2-digit" }) : "";
      },
      icono: (p, px = 32) => {
        const url = urlIconoPermitida(p.icono);
        return url
          ? `<span class="item-slot" style="width:${px}px;height:${px}px"><img src="${escHtml(url)}" alt="" loading="lazy" width="${px - 6}" height="${px - 6}"></span>`
          : icono(p.nombre, px);
      },
      colorNombre: claseColorNinja,
      precioHtml: precioConIcono,
      grafico: (puntos, dir, moneda) => graficoDiasHtml(puntos.map((p) => ({ fecha: p.dia, total: p.total })), dir, (v) => `${cifraGrafica(v)} ${abreviar(moneda)}`),
      abrirUrl: (url) => controladorReal?.abrirUrl(url),
      alCambiarFavoritos: renderHomeFavorites,
      avisar: showToast,
    });
  }

  // Divisa del objetivo: se elige con su icono; en el campo solo se escribe la cantidad.
  document.querySelectorAll("[data-fav-ico]").forEach((el) => {
    el.innerHTML = iconoDivisa(el.getAttribute("data-fav-ico"), 20);
  });

  let favNombresConocidos: string[] = [
    "Omen of Dextral Erasure",
    "Orb of Annulment",
    "Mirror of Kalandra",
    "Divine Orb",
    "Chaos Orb",
    "Exalted Orb",
    "Headhunter",
    "Ingenuity",
  ];

  const pintarSugerenciasFav = (texto: string): void => {
    const lista = document.getElementById("fav-resultados");
    if (!lista) return;
    const palabras = texto.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtrados = palabras.length
      ? favNombresConocidos.filter((n) => {
          const t = n.toLowerCase();
          return palabras.every((p) => t.includes(p));
        })
      : favNombresConocidos;
    const visibles = filtrados.slice(0, 25);
    if (!visibles.length) {
      lista.innerHTML = `<div class="fav-vacio c-muted">${tx("Sin coincidencias")}</div>`;
    } else {
      const buscarIcono = iconoDeNinja(controladorReal?.obtenerNinja());
      lista.innerHTML = visibles
        .map((nombre) => {
          const url = buscarIcono(nombre);
          const img = url ? `<img class="fav-opcion-ico" src="${escHtml(url)}" alt="" loading="lazy">` : "";
          return `<button type="button" class="fav-opcion" data-fav-opcion="${escHtml(nombre)}">${img}<span>${escHtml(nombre)}</span></button>`;
        })
        .join("");
    }
    lista.hidden = false;
  };

  const favInputEl = document.getElementById("fav-item-select") as HTMLInputElement | null;
  const favResultadosEl = document.getElementById("fav-resultados");
  favInputEl?.addEventListener("focus", () => pintarSugerenciasFav(favInputEl.value));
  favInputEl?.addEventListener("input", () => pintarSugerenciasFav(favInputEl.value));
  favInputEl?.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && favResultadosEl) favResultadosEl.hidden = true;
  });
  favResultadosEl?.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-fav-opcion]");
    if (!btn || !favInputEl) return;
    favInputEl.value = btn.dataset.favOpcion ?? "";
    favResultadosEl.hidden = true;
    (document.getElementById("fav-target-input") as HTMLInputElement | null)?.focus();
  });
  document.addEventListener("click", (e) => {
    if ((e.target as HTMLElement | null)?.closest?.(".fav-buscador")) return;
    if (favResultadosEl) favResultadosEl.hidden = true;
  });

  document.getElementById("btn-add-fav").addEventListener("click", () => {
    const form = document.getElementById("fav-add-form");
    const isOpen = form.classList.toggle("is-open");
    if (isOpen) document.getElementById("fav-item-select").focus();
  });

  document.getElementById("fav-add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const itemName = document.getElementById("fav-item-select").value.trim();
    const escrito = document.getElementById("fav-target-input").value.trim();
    const elegida = document.querySelector('input[name="fav-divisa"]:checked').value;
    // El precio es opcional: sin él solo se sigue el item. Si aun así se escribe la divisa («25 ex»), manda lo escrito.
    const obj = escrito && parsearObjetivo(/[a-z]/i.test(escrito) ? escrito : `${escrito} ${elegida}`);
    if (!itemName) { showToast(tx("Escribe el nombre del item")); return; }
    if (escrito && !obj) { showToast(tx("Precio no válido: escribe solo la cantidad, por ejemplo 0,6")); return; }
    const objetivo = obj ? `≤ ${redondear(obj.cantidad)} ${abreviar(obj.divisa)}` : "";
    const aviso = tx("Favorito añadido: ") + itemName + (objetivo ? ` (${objetivo})` : "");
    if (esTauri) {
      if (!ponerFavorito({ nombre: itemName, ...(obj || {}) })) { showToast(tx("No caben más favoritos: quita alguno.")); return; }
      renderHomeFavoritesReal();
      document.getElementById("fav-add-form").classList.remove("is-open");
      document.getElementById("fav-item-select").value = "";
      document.getElementById("fav-target-input").value = "";
      showToast(aviso);
      return;
    }
    const refPrices = {
      "Omen of Dextral Erasure": { cur: tx("0,68 div"), rarity: "currency" },
      "Orb of Annulment": { cur: "22 ex", rarity: "currency" },
      "Dualstring Bow": { cur: tx("2,1 div"), rarity: "rare" },
      "Mirror of Kalandra": { cur: "685 div", rarity: "currency" }
    };
    const ref = refPrices[itemName] || { cur: tx("1,0 div"), rarity: "currency" };
    FAVORITOS.unshift({
      name: itemName,
      icon: itemName,
      rarity: ref.rarity,
      current: ref.cur,
      target: objetivo,
      hit: false,
      status: tx("Vigilando precio")
    });
    if (FAVORITOS.length > 4) FAVORITOS.pop();
    renderHomeFavorites();
    document.getElementById("fav-add-form").classList.remove("is-open");
    showToast(aviso);
  });

  /* -----------------------------------------------------------------------
     Estado en el pie de la app: PoB2, límite del trade, versión y actualizaciones.
     ----------------------------------------------------------------------- */
  let actualizacionDisponible = null; // { version, actual, notas } | null
  let estadoActualizacion = "comprobando"; // "comprobando" | "comprobada" | "error"
  let ultimaComprobacion = ""; // hora de la última comprobación correcta
  let descargaActualizacion = null; // % descargado mientras se instala
  let avisoPospuesto = ""; // versión para la que se ha pulsado «Más tarde» en esta sesión
  let versionApp = `v${versionPaquete}`;
  function pill(id, nivel, html) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    el.innerHTML = `<span class="status-dot ${nivel === "ok" ? "dot-ok" : nivel === "mal" ? "dot-bad" : "dot-warn"}" aria-hidden="true"></span><span>${html}</span>`;
  }
  function renderAvisosPob() {
    if (!esTauri) return;
    const est = realEstadoPob;
    if (!est) return pill("footer-pob", "warn", tx("PoB2: comprobando…"));
    if (motorPob.ocupado && motorPob.texto) return pill("footer-pob", "warn", escHtml(motorPob.texto));
    const accion = (texto: string) => `<button type="button" class="btn-link" id="footer-pob-novedad">${texto}</button>`;
    if (!est.instalado) return pill("footer-pob", "warn", `${tx("Sin PoB2 · comparación básica con lo equipado")} · ${accion(tx("Descargar"))}`);
    if (motorPob.novedad) {
      return pill("footer-pob", "warn", `<strong>PoB2 ${escHtml(est.version ?? "?")}</strong> · ${accion(tx`Actualizar a ${escHtml(motorPob.novedad)}`)}`);
    }
    const ver = est.version ? ` ${escHtml(est.version)}` : "";
    // La build ya sale en la barra superior: aquí, la versión y si está al día (solo si se ha podido comprobar).
    if (realBuildPob) return pill("footer-pob", "ok", `<strong>PoB2${ver}</strong>${motorPob.alDia ? tx(" · al día") : ""}`);
    pill("footer-pob", "warn", `<strong>PoB2${ver}</strong> ${tx`· sin build (elígela en Ajustes)`}`);
  }
  async function renderAvisoTrade() {
    if (!esTauri || document.hidden) return;
    try {
      const l = await invoke("trade_limites");
      if (l.bloqueado > 0) {
        pill("footer-trade", "mal", `Trade: <strong class="num">${tx`en pausa ${l.bloqueado} s`}</strong> ${tx`por el límite de GGG`}`);
      } else if (l.restantes == null) {
        document.getElementById("footer-trade").hidden = true; // nada que contar hasta la primera búsqueda
      } else {
        const nivel = l.restantes === 0 ? "mal" : l.restantes <= Math.ceil(l.maximo / 4) ? "warn" : "ok";
        pill("footer-trade", nivel, `Trade: <strong class="num">${l.restantes}/${l.maximo}</strong> ${tx`búsquedas libres`}`);
      }
    } catch {
      /* sin núcleo: se deja como esté */
    }
  }
  function renderAvisoActualizacion() {
    const nueva = actualizacionDisponible?.version;
    const descargando = descargaActualizacion !== null;
    const progreso = descargando ? tx`Descargando ${escHtml(nueva)}… ${descargaActualizacion} %` : "";

    const alDia = esTauri && !nueva && estadoActualizacion === "comprobada" ? tx(" · al día") : "";
    document.getElementById("footer-version").innerHTML = `DoryaniLab <button type="button" class="btn-link" id="footer-notas" title="${escHtml(tx("Novedades"))}"><strong>${escHtml(versionApp)}</strong></button>${
      descargando ? ` · ${progreso}`
        : nueva ? ` · <button type="button" class="btn-link" id="footer-update">${tx`${escHtml(nueva)} disponible`}</button>`
          : alDia}`;

    const estado = document.getElementById("ajustes-update-estado");
    if (!esTauri) estado.textContent = tx`Versión ${versionApp} · vista previa web`;
    else if (descargando) estado.innerHTML = progreso;
    else if (nueva) estado.innerHTML = `${tx`Tienes la ${escHtml(versionApp)} ·`} <strong class="c-rare">${tx`${escHtml(nueva)} disponible`}</strong>`;
    else if (estadoActualizacion === "comprobando") estado.textContent = tx`Versión ${versionApp} · comprobando…`;
    else if (estadoActualizacion === "error") estado.textContent = tx`Versión ${versionApp} · no se pudo comprobar, revisa la conexión`;
    else estado.textContent = tx`Versión ${versionApp} · al día (comprobado a las ${ultimaComprobacion})`;

    if (esTauri) {
      const btn = document.getElementById("btn-ajustes-update");
      const accion = nueva ? tx("Descargar e instalar") : tx("Comprobar actualizaciones");
      btn.textContent = nueva ? accion : "↻";
      btn.title = accion;
      btn.setAttribute("aria-label", accion);
      btn.classList.toggle("aj-ico", !nueva);
      btn.disabled = descargando || (!nueva && estadoActualizacion === "comprobando");
    }

    const aviso = document.getElementById("aviso-actualizacion");
    aviso.hidden = !nueva || (!descargando && avisoPospuesto === nueva);
    document.getElementById("aviso-actualizacion-texto").innerHTML = descargando
      ? `${progreso}<br><span class="c-muted">${tx`La app se reiniciará sola al terminar.`}</span>`
      : `${tx`Hay una versión nueva:`} <strong>${tx`DoryaniLab ${escHtml(nueva)}`}</strong><br><span class="c-muted">${tx`Tienes la ${escHtml(versionApp)}.`}</span>`;
    document.getElementById("aviso-actualizacion-botones").hidden = descargando;
  }
  async function comprobarActualizacionPrincipal(manual) {
    estadoActualizacion = "comprobando";
    renderAvisoActualizacion();
    try {
      actualizacionDisponible = await invoke("comprobar_actualizacion");
      estadoActualizacion = "comprobada";
      ultimaComprobacion = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
      if (manual) {
        avisoPospuesto = "";
        if (!actualizacionDisponible) showToast(tx("Tienes la última versión."));
      }
    } catch (e) {
      estadoActualizacion = "error";
      if (manual) showToast(tx`No se pudo comprobar: ${String(e)}`);
    }
    renderAvisoActualizacion();
  }
  async function instalarActualizacionPrincipal() {
    if (!actualizacionDisponible || descargaActualizacion !== null) return;
    descargaActualizacion = 0;
    renderAvisoActualizacion();
    try {
      await invoke("instalar_actualizacion"); // la app se reinicia sola al terminar
    } catch (e) {
      descargaActualizacion = null;
      renderAvisoActualizacion();
      showToast(tx`No se pudo instalar: ${String(e)}`);
    }
  }
  if (esTauri) {
    document.getElementById("footer-demo")?.remove();
    void getVersion().then((v) => { versionApp = `v${v}`; renderAvisoActualizacion(); });
    // El núcleo busca una versión nueva cada media hora y avisa con este evento.
    void listen("actualizacion-disponible", (ev) => {
      actualizacionDisponible = ev.payload;
      estadoActualizacion = "comprobada";
      renderAvisoActualizacion();
    });
    // Menú del icono de la bandeja: abre la ventana en una vista concreta.
    void listen("ir-a", (ev) => {
      if (document.getElementById(`view-${ev.payload}`)) switchView(ev.payload);
    });
    void listen("actualizacion-progreso", (ev) => {
      if (!actualizacionDisponible) return;
      descargaActualizacion = ev.payload;
      renderAvisoActualizacion();
    });
    void comprobarActualizacionPrincipal(false);
    renderAvisosPob();
    void renderAvisoTrade();
    setInterval(() => void renderAvisoTrade(), 3000);
  }

  // «Arrancar con Windows»: el estado sale siempre del registro (también se puede cambiar desde Windows).
  const casillaArranque = document.getElementById("setting-arranque");
  const leerArranque = async () => {
    if (esTauri) casillaArranque.checked = await invoke("arranque_activo").catch(() => false);
  };
  casillaArranque.addEventListener("change", async () => {
    const activo = casillaArranque.checked;
    if (!esTauri) {
      casillaArranque.checked = false;
      return showToast(tx("Solo disponible en la aplicación de escritorio."));
    }
    try {
      await invoke("configurar_arranque", { activo });
      showToast(activo ? tx("DoryaniLab arrancará con Windows") : tx("DoryaniLab ya no arrancará con Windows"));
    } catch (e) {
      showToast(tx`No se pudo cambiar el arranque: ${String(e)}`);
    }
    await leerArranque();
  });
  window.addEventListener("focus", () => void leerArranque());
  void leerArranque();

  // «Diagnóstico»: registro local de errores, modo detallado, copia de informe y carpeta de logs.
  const casillaLogDebug = document.getElementById("setting-log-debug");
  const estadoLogsEl = document.getElementById("ajustes-logs-estado");
  const btnLogsCopiar = document.getElementById("btn-logs-copiar");
  const btnLogsCarpeta = document.getElementById("btn-logs-carpeta");
  const formatearBytesLog = (bytes) => {
    if (!bytes) return tx("Sin registros aún");
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };
  const leerEstadoLogs = async () => {
    if (!esTauri) {
      if (estadoLogsEl) estadoLogsEl.textContent = tx("Solo disponible en la aplicación de escritorio.");
      return;
    }
    try {
      const est = await invoke("logs_estado");
      if (casillaLogDebug) casillaLogDebug.checked = Boolean(est?.detallado);
      if (estadoLogsEl) estadoLogsEl.textContent = formatearBytesLog(est?.bytes ?? 0);
    } catch {
      if (estadoLogsEl) estadoLogsEl.textContent = "—";
    }
  };
  casillaLogDebug?.addEventListener("change", async () => {
    const detallado = casillaLogDebug.checked;
    if (!esTauri) {
      casillaLogDebug.checked = false;
      return showToast(tx("Solo disponible en la aplicación de escritorio."));
    }
    try {
      await invoke("logs_configurar", { detallado });
      showToast(detallado ? tx("Registro detallado activado") : tx("Registro detallado desactivado"));
    } catch (e) {
      logError("ajustes", "logs_configurar failed", e);
      showToast(tx`No se pudo cambiar el registro: ${String(e)}`);
    }
    await leerEstadoLogs();
  });
  btnLogsCopiar?.addEventListener("click", async () => {
    if (!esTauri) return showToast(tx("Solo disponible en la aplicación de escritorio."));
    try {
      await vaciarLogs();
      const entorno = `idioma=${document.documentElement.lang || "es"} | pantalla=${window.screen.width}x${window.screen.height}@${window.devicePixelRatio}x | tema=${leerTema()}`;
      const informe = await invoke("logs_informe", { entorno, lineas: 200 });
      await navigator.clipboard.writeText(informe);
      showToast(tx("Informe de diagnóstico copiado al portapapeles"));
      void leerEstadoLogs();
    } catch (e) {
      logError("ajustes", "logs_informe failed", e);
      showToast(tx`No se pudo copiar el informe: ${String(e)}`);
    }
  });
  btnLogsCarpeta?.addEventListener("click", async () => {
    if (!esTauri) return showToast(tx("Solo disponible en la aplicación de escritorio."));
    try {
      await vaciarLogs();
      await invoke("logs_abrir_carpeta");
    } catch (e) {
      logError("ajustes", "logs_abrir_carpeta failed", e);
      showToast(tx`No se pudo abrir la carpeta de logs: ${String(e)}`);
    }
  });
  void leerEstadoLogs();

  // Tarjeta sobre el juego al llegar un favorito a su objetivo. Clave propia: 'ajustes' la reescribe el overlay.
  const casillaAvisoFavoritos = document.getElementById("setting-aviso-favoritos");
  casillaAvisoFavoritos.checked = avisoEnJuego();
  casillaAvisoFavoritos.addEventListener("change", () => {
    localStorage.setItem(CLAVE_AVISO_JUEGO, casillaAvisoFavoritos.checked ? "1" : "0");
  });

  // «Archivos del juego»: lo que la app encuentra en el PC (solo lectura) y lo que lee de ello.
  const MODOS_PANTALLA = {
    ventana: () => tx("En ventana"),
    sin_bordes: () => tx("Ventana sin bordes"),
    exclusiva: () => tx("Pantalla completa exclusiva"),
  };
  const renderArchivos = async () => {
    const caja = document.getElementById("ajustes-archivos");
    const boton = document.getElementById("btn-ajustes-archivos");
    if (!esTauri) {
      caja.textContent = tx("Solo disponible en la aplicación de escritorio.");
      return;
    }
    caja.textContent = tx("Buscando…");
    boton.disabled = true;
    let a;
    try {
      a = await invoke("archivos_locales");
    } catch (e) {
      caja.textContent = tx`No se pudieron leer los archivos: ${String(e)}`;
      return;
    } finally {
      boton.disabled = false;
    }
    const noEncontrado = `<span class="c-muted">${escHtml(tx("No encontrado"))}</span>`;
    // Si no cabe, la ruta se recorta por el principio: lo que distingue un archivo de otro es el final.
    const ruta = (r) => (r ? `<span class="num aj-ruta" title="${escHtml(r)}"><bdi>${escHtml(r)}</bdi></span>` : noEncontrado);
    const fila = (titulo, valor, aviso = "") => `<div class="setting-row"><span>${escHtml(titulo)}</span>${valor}${aviso}</div>`;
    const lista = (titulo, resumen, elementos) =>
      `<details class="setting-row aj-plegable"><summary><span>${escHtml(titulo)}</span><span class="setting-desc">${escHtml(resumen)}</span></summary><div class="aj-lista">${elementos.join("")}</div></details>`;
    const rutas = (titulo, r) => (r.length > 1 ? lista(titulo, String(r.length), r.map(ruta)) : fila(titulo, ruta(r[0])));
    const j = a.juego || {};
    const datos = [];
    if (j.ancho && j.alto) datos.push(`${j.ancho}×${j.alto}`);
    if (j.modo) datos.push(MODOS_PANTALLA[j.modo]?.() ?? j.modo);
    if (j.escala_ui) datos.push(tx`interfaz al ${`${Math.round(j.escala_ui * 100)}${PCT}`}`);
    if (j.idioma) datos.push(tx`idioma ${j.idioma}`);
    const avisoModo =
      j.modo === "exclusiva"
        ? `<span class="c-warn aj-aviso">${escHtml(tx("Con pantalla completa exclusiva el overlay no se ve encima del juego: elige «Windowed Fullscreen» en las opciones gráficas de PoE2."))}</span>`
        : "";
    const filtros = a.filtros || [];
    const filtroActivo = j.filtro || "";
    const enUso = filtroActivo ? tx`En uso: ${filtroActivo}` : "";
    const filasFiltros = filtros.map((f) => {
      const activo = filtroActivo && f.nombre === filtroActivo;
      const etiqueta = f.en_linea ? ` <span class="c-muted">(${escHtml(tx("web"))})</span>` : "";
      return `<div title="${escHtml(f.ruta)}">${activo ? "★ " : ""}${escHtml(f.nombre)}${etiqueta}</div>`;
    });
    // Lo leído de la configuración dice más que su ruta, que queda al pasar el ratón.
    const config = a.config && datos.length ? `<span class="setting-desc aj-datos" title="${escHtml(`${datos.join(" · ")}\n${a.config}`)}">${escHtml(datos.join(" · "))}</span>` : ruta(a.config);
    caja.innerHTML = [
      fila(tx("Configuración del juego"), config, avisoModo),
      filtros.length
        ? lista(tx("Filtros de objetos"), [enUso, filtros.length].filter(Boolean).join(" · "), filasFiltros)
        : fila(tx("Filtros de objetos"), enUso ? `<span class="setting-desc">${escHtml(enUso)}</span>` : noEncontrado),
      fila(tx("Registro del juego (Client.txt)"), ruta(a.client_txt)),
      rutas(tx("Builds de Path of Building 2"), a.builds_pob || []),
      rutas(tx("Bibliotecas de Steam"), a.bibliotecas_steam || []),
    ].join("");
  };
  document.getElementById("btn-ajustes-archivos").addEventListener("click", () => void renderArchivos());
  void renderArchivos();

  // Sesión opcional del trade (POESESSID): se guarda solo en disco desde Rust y solo va en las búsquedas ponderadas de «Buscar mejora».
  const inputPoesessid = document.getElementById("setting-poesessid") as HTMLInputElement | null;
  const btnPoesessidGuardar = document.getElementById("btn-poesessid-guardar") as HTMLButtonElement | null;
  const btnPoesessidBorrar = document.getElementById("btn-poesessid-borrar") as HTMLButtonElement | null;
  const tagPoesessidEstado = document.getElementById("setting-poesessid-estado");
  const pintarPoesessid = (estado: EstadoPoesessid) => {
    if (tagPoesessidEstado) {
      tagPoesessidEstado.textContent = estado === "no" ? tx("No configurado") : estado === "caducado" ? tx("Caducado o no válido") : tx("Guardado");
    }
    if (btnPoesessidBorrar) btnPoesessidBorrar.disabled = estado === "no";
  };
  const leerPoesessid = async () => {
    if (!esTauri) return pintarPoesessid("no");
    pintarPoesessid(await invoke<EstadoPoesessid>("poesessid_estado").catch((): EstadoPoesessid => "no"));
  };
  btnPoesessidGuardar?.addEventListener("click", async () => {
    if (!esTauri) return showToast(tx("Solo disponible en la aplicación de escritorio."));
    const valor = inputPoesessid?.value.trim() ?? "";
    if (!valor) return showToast(tx("Pega antes tu POESESSID."));
    try {
      await invoke("poesessid_guardar", { valor });
      if (inputPoesessid) inputPoesessid.value = "";
      reiniciarLimiteMejora();
      pintarPoesessid("guardado");
      showToast(tx("POESESSID guardado en tu PC."));
    } catch (e) {
      showToast(String(e));
    }
  });
  btnPoesessidBorrar?.addEventListener("click", async () => {
    if (!esTauri) return showToast(tx("Solo disponible en la aplicación de escritorio."));
    try {
      await invoke("poesessid_borrar");
      if (inputPoesessid) inputPoesessid.value = "";
      reiniciarLimiteMejora();
      pintarPoesessid("no");
      showToast(tx("POESESSID borrado."));
    } catch (e) {
      showToast(String(e));
    }
  });
  document.getElementById("btn-poesessid-trade")?.addEventListener("click", () => {
    if (controladorReal) controladorReal.abrirUrl("https://www.pathofexile.com/trade2/search/poe2");
    else showToast(tx("Solo disponible en la aplicación de escritorio."));
  });
  void leerPoesessid();

  document.getElementById("btn-ajustes-update").addEventListener("click", () => {
    if (!esTauri) return showToast(tx("Solo disponible en la aplicación de escritorio."));
    if (actualizacionDisponible) void instalarActualizacionPrincipal();
    else void comprobarActualizacionPrincipal(true);
  });
  document.getElementById("footer-kofi").addEventListener("click", () => abrirUrlExterna("https://ko-fi.com/vitorsinc"));
  // «X disponible» del pie: vuelve a sacar el aviso aunque se hubiera pulsado «Más tarde».
  document.getElementById("footer-version").addEventListener("click", (e) => {
    if (!e.target.closest("#footer-update")) return;
    avisoPospuesto = "";
    renderAvisoActualizacion();
  });
  // «Actualizar a X» o «Descargar» PoB2: lo hace ya; el detalle queda en Ajustes › Builds, donde se enseña si falla.
  document.getElementById("footer-pob").addEventListener("click", (e) => {
    if (!e.target.closest("#footer-pob-novedad")) return;
    descargarMotor(() => {
      switchView("ajustes");
      document.querySelector<HTMLElement>('[data-ajustes-tab="pob"]')?.click();
    });
  });
  document.getElementById("btn-aviso-instalar").addEventListener("click", () => void instalarActualizacionPrincipal());
  document.getElementById("btn-aviso-luego").addEventListener("click", () => {
    avisoPospuesto = actualizacionDisponible?.version ?? "";
    renderAvisoActualizacion();
  });
  renderAvisoActualizacion();
  iniciarNovedades({ esTauri });

  /* =======================================================================
     PANEL DERECHO: ÚLTIMO ITEM COPIADO (MODO DEMO)
     ======================================================================= */
  function renderRightRail(item) {
    document.getElementById("rail-price").innerHTML = precioConIcono(item.price);

    const verdictEl = document.getElementById("rail-verdict");
    pintarVeredictoRail(verdictEl, verdictTagClass(item.verdict), tx(item.verdict), simboloVeredicto(item.verdict)?.simbolo ?? "=");

    const implicitHtml = item.implicit
      ? `<div class="c-mod" style="font-size: var(--fs-sm); text-align: center;">${escHtml(item.implicit)}</div>
         <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>`
      : "";

    const modsHtml = item.mods
      .map((m) => {
        const tierCls = m.tier === 1 ? "tier-badge tier-1" : m.tier >= 6 ? "tier-badge tier-low" : "tier-badge";
        const badge = m.kind === "P" || m.kind === "S"
          ? `<span class="${tierCls}">T${m.tier}</span>`
          : "";
        return `<li class="mod-row"><span>${escHtml(m.text)}</span><span class="mod-meta">${badge}</span></li>`;
      })
      .join("");

    const arte = rarezaDeArte(item.rarity);
    const railCard = document.getElementById("rail-item-card");
    railCard.dataset.arte = arte;
    railCard.innerHTML = `
      ${renderCabeceraItem(item.name, item.base, item.ilvl, item.rarity, arte, false, false)}
      <div class="item-body">
        <div class="item-top-row">
          ${icono(itemIconName(item), 48)}
          <div class="item-props">${item.props.map((p) => `<div>${escHtml(p)}</div>`).join("")}</div>
        </div>
        <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
        ${implicitHtml}
        <ul class="mod-list">${modsHtml}</ul>
      </div>
    `;

    renderHomeLastItem(item);
  }

  document.getElementById("btn-sim-ctrlc").addEventListener("click", () => {
    if (esTauri) return;
    currentItemIndex = (currentItemIndex + 1) % SAMPLE_ITEMS.length;
    const item = SAMPLE_ITEMS[currentItemIndex];
    renderRightRail(item);
    renderPriceItemCard(item);
    showToast(tx("Ctrl+C simulado: ") + item.name + " (" + item.base + ")");
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.jump;
      if (esTauri) {
        if (target === "precio") renderPriceReal(realCurrentItem);
        if (target === "mejora") renderMejoraReal();
        if (target === "crafteo") renderCrafteoReal();
        switchView(target);
        return;
      }
      const item = SAMPLE_ITEMS[currentItemIndex];
      if (target === "mejora" && item.comparePreset) {
        renderCompare(item.comparePreset);
      }
      if (target === "precio") {
        renderPriceItemCard(item);
      }
      switchView(target);
    });
  });

  /* =======================================================================
     VISTA 1: PRECIO (FILTROS INTERACTIVOS Y ANUNCIOS - MODO DEMO)
     ======================================================================= */
  function renderPriceView() {
    const chips = Array.from(document.querySelectorAll("#price-filter-chips .chip"));
    const activeKeys = chips.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.dataset.filter);
    const relaxedNames = [];
    const labelMap = {
      es: tx("escudo de energía"),
      life: tx("vida máxima"),
      phys: tx("daño físico"),
      as: tx("velocidad de ataque"),
      lres: tx("resistencia al rayo"),
      cres: tx("resistencia al frío"),
      ilvl: tx("nivel de objeto")
    };
    chips.forEach((c) => {
      const pressed = c.getAttribute("aria-pressed") === "true";
      c.classList.toggle("is-relaxed", !pressed);
      if (!pressed) relaxedNames.push(labelMap[c.dataset.filter]);
    });

    const strictness = activeKeys.length;
    const coldActive = activeKeys.includes("cres");
    let minDiv = 1.8, maxDiv = 2.4, count = 23, conf = tx("Media"), confCls = "tag tag-warn";

    if (strictness >= 7) {
      minDiv = 2.1; maxDiv = 2.7; count = 7; conf = tx("Baja"); confCls = "tag tag-bad";
    } else if (strictness === 6 && !coldActive) {
      minDiv = 1.8; maxDiv = 2.4; count = 23; conf = tx("Media"); confCls = "tag tag-warn";
    } else if (strictness >= 4) {
      minDiv = 1.5; maxDiv = 2.1; count = 41; conf = tx("Alta"); confCls = "tag tag-good";
    } else {
      minDiv = 1.0; maxDiv = 1.7; count = 86; conf = tx("Alta"); confCls = "tag tag-good";
    }

    const median = (minDiv + maxDiv) / 2;
    const listPrice = Math.round((median + 0.1) * 10) / 10;
    const waitPrice = Math.round((maxDiv + 0.1) * 10) / 10;

    if (!esTauri) {
      document.getElementById("price-range-val").innerHTML = precioConIcono(`${fmtComma(minDiv)} – ${fmtComma(maxDiv)} divine`);
      document.getElementById("price-exalt-val").innerHTML = precioConIcono(tx`≈ ${fmtIntDots(minDiv * DIV_TO_EX)} – ${fmtIntDots(maxDiv * DIV_TO_EX)} exaltados`);
      document.getElementById("price-median-val").innerHTML = precioConIcono(`${fmtComma(median)} div`);
      document.getElementById("price-count-val").textContent = String(count);

      const confBadge = document.getElementById("price-conf-badge");
      confBadge.textContent = tx("Confianza: ") + conf;
      confBadge.className = confCls;

      const relaxedText = relaxedNames.length === 0
        ? tx("sin filtros relajados (búsqueda exacta)")
        : tx`se relajó ${relaxedNames.length} ${relaxedNames.length === 1 ? tx("filtro") : tx("filtros")}: ${relaxedNames.join(", ")}`;
      document.getElementById("price-conf-explain").innerHTML =
        `<span><strong>${tx`Motivo:`}</strong> ${tx`${count} anuncios comparables; ${relaxedText}.`}</span><span class="c-muted">${tx`Actualizado hace 12 s`}</span>`;

      document.getElementById("strat-fast").innerHTML = precioConIcono(`${fmtComma(minDiv)} div`);
      document.getElementById("strat-list").innerHTML = precioConIcono(`${fmtComma(listPrice)} div`);
      document.getElementById("strat-wait").innerHTML = precioConIcono(`${fmtComma(waitPrice)} div`);

      const activeStrat = document.querySelector(".strategy-btn.is-active")?.dataset.strategy || "listar";
      updateStrategyHeading(activeStrat);
    }

    const rows = coldActive ? TRADE_LISTINGS.filter((l) => l.needsCold) : TRADE_LISTINGS;
    document.getElementById("trade-listings-body").innerHTML = rows
      .map((l) => `
        <tr>
          <td class="c-rare num" style="font-weight: 600;">${precioConIcono(l.price)}</td>
          <td>
            <span class="status-dot ${l.online ? "dot-ok" : "dot-muted"}" style="display: inline-block; margin-right: 6px;"></span>
            <span>${escHtml(l.seller)}</span>
            <span class="c-muted" style="margin-left: 4px;">${l.online ? "online" : "AFK"}</span>
          </td>
          <td class="c-muted">${escHtml(l.age)}</td>
          <td>${l.mods.map((m) => `<span class="tag" style="margin: 1px 3px 1px 0; color: var(--mod-color);">${escHtml(m)}</span>`).join("")}</td>
        </tr>
      `)
      .join("");
  }

  function updateStrategyHeading(strategy) {
    const fast = document.getElementById("strat-fast").innerHTML;
    const list = document.getElementById("strat-list").innerHTML;
    const wait = document.getElementById("strat-wait").innerHTML;
    const map = {
      vender: { h: tx`Recomendación: Vender ya a ${fast}`, d: tx("Prioriza liquidez inmediata por debajo de la mediana") },
      listar: { h: tx`Recomendación: Listar a ${list}`, d: tx("Equilibrio entre liquidez y margen de beneficio") },
      esperar: { h: tx`Recomendación: Esperar a ${wait}`, d: tx("Para jugadores sin prisa; menor rotación") }
    };
    document.getElementById("price-rec-heading").innerHTML = map[strategy].h;
    document.getElementById("price-rec-detail").textContent = map[strategy].d;
  }

  document.querySelectorAll("#price-filter-chips .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const next = chip.getAttribute("aria-pressed") !== "true";
      chip.setAttribute("aria-pressed", String(next));
      renderPriceView();
    });
  });

  document.querySelectorAll(".strategy-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".strategy-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      updateStrategyHeading(btn.dataset.strategy);
    });
  });

  document.getElementById("btn-open-trade").addEventListener("click", () => {
    if (esTauri) {
      if (!realCurrentItem) return;
      if (realCurrentItem.enlaceNinja) {
        controladorReal?.abrirUrl(realCurrentItem.enlaceNinja);
        return;
      }
      const b = realTrade && realTrade.itemTexto === realCurrentItem.texto ? realTrade.busqueda : null;
      if (b && typeof b === "object" && "enlace" in b && b.enlace) {
        controladorReal?.abrirUrl(b.enlace);
        return;
      }
      void controladorReal?.buscarEnTrade();
      return;
    }
    showToast(tx("En el programa real abre pathofexile.com/trade2 con los filtros activos."));
  });

  document.getElementById("btn-refresh-price").addEventListener("click", () => {
    if (esTauri) {
      void controladorReal?.revalorarActual();
      return;
    }
    tradeUsedRequests = tradeUsedRequests >= 20 ? 1 : tradeUsedRequests + 1;
    syncTradeRateUi();
    showToast(tx("Consulta refrescada (simulado · ") + tradeUsedRequests + tx("/20 peticiones)."));
  });

  /* =======================================================================
     VISTA 2: ¿ME MEJORA?
     ======================================================================= */
  function renderCompare(presetKey) {
    const data = COMPARE_PRESETS[presetKey] || COMPARE_PRESETS.ring_upgrade;

    document.querySelectorAll("[data-compare-preset]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.comparePreset === presetKey);
    });

    const iconWrap = document.getElementById("verdict-item-icon");
    if (iconWrap) {
      iconWrap.innerHTML = icono(data.icon || "", 64);
    }

    const badge = document.getElementById("verdict-badge");
    badge.textContent = tx(data.verdict);
    badge.className = "verdict-word " + data.verdictClass;

    document.getElementById("verdict-headline").textContent = data.headline;
    document.getElementById("verdict-summary").textContent = data.summary;

    document.querySelectorAll(".verdict-pip").forEach((pip) => {
      pip.classList.toggle("is-current", pip.dataset.vlevel === data.verdict);
    });

    const grid = document.getElementById("compare-columns");
    grid.classList.toggle("single-col", data.columns.length === 1);

    grid.innerHTML = data.columns
      .map((col) => {
        const rowsHtml = col.rows
          .map((r) => {
            const cls = r.dir === "good" ? "c-good" : r.dir === "bad" ? "c-bad" : "c-muted";
            return `
              <tr>
                <td>${escHtml(r.stat)}</td>
                <td class="ta-r num ${cls}" style="font-weight: 600;">${escHtml(r.delta)}</td>
              </tr>
            `;
          })
          .join("");

        const eqChip = `<span class="compare-equipped-head">${icono(col.equippedBase || col.equipped, 28)}<span>${escHtml(col.equipped)}</span></span>`;

        return `
          <div class="panel compare-card ${col.recommended ? "is-recommended" : ""}">
            <div class="panel-title">
              <span>${escHtml(col.title)}</span>
              ${col.recommended ? `<span class="tag tag-good">${tx`Conviene sustituir`}</span>` : `<span class="c-muted" style="font-family: var(--font-body); font-variant: normal; font-size: var(--fs-sm);">${eqChip}</span>`}
            </div>
            ${col.recommended ? `<div class="c-muted" style="font-size: var(--fs-sm); margin: -4px 0 8px 0;">${tx`Equipado: ${eqChip}`}</div>` : ""}
            <table class="poe-table">
              <thead>
                <tr>
                  <th>${tx`Estadística`}</th>
                  <th class="ta-r">${tx`Cambio estimado`}</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
      })
      .join("");
  }

  function renderMejoraReal() {
    if (!esTauri) return;

    const limpiarMejora = document.getElementById("btn-limpiar-mejora");
    if (limpiarMejora) limpiarMejora.hidden = !realMejora || realMejora.estado === "sin-item";

    const ficha = document.getElementById("mejora-ficha");
    const grid = document.getElementById("compare-columns");
    const cabeceraUpg = document.querySelector("#view-mejora .pj-upgrade-head");
    if (cabeceraUpg) cabeceraUpg.hidden = true;

    renderEquipoGuardado();
    const m = realMejora;
    const botonLimpiar = `<button type="button" class="btn-icon-clear" data-upg-limpiar title="${tx`Quita el item de la comparación`}" aria-label="${tx`Limpiar`}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button>`;
    const botonTrade = (item) => {
      const ayuda = huecoPedido?.texto === item.texto && huecoPedido.oferta.enlace ? tx`Abrir esta oferta en el trade` : tx`Buscar este item en la web del trade`;
      return `<button type="button" class="trade-whisper-btn btn-trade" data-upg-trade title="${ayuda}" aria-label="${ayuda}">${ICO_BALANZA}</button>`;
    };
    const pintarFicha = (item, cuerpo = "") => {
      if (!ficha) return;
      ficha.hidden = !item;
      ficha.innerHTML = item ? `<div class="upg-rotulo">${botonLimpiar}${tx`Item copiado`}${botonTrade(item)}</div>${fichaMejoraHtml(item, "", cuerpo)}` : "";
      if (item) {
        ficha.dataset.arte = arteDeFicha(item);
        aplicarAdornosArte(ficha, adornosDeArte(item));
      } else {
        aplicarAdornosArte(ficha, null);
      }
    };
    grid.classList.add("single-col");

    const aviso = avisoMejoraHtml(m, teclaAnalizar());
    if (aviso !== undefined) {
      personajeVista?.mostrarComparacion(null);
      // Sin build también se sabe qué item se ha copiado.
      pintarFicha(m?.item ?? (m?.estado === "sin-build" && realCurrentItem?.texto ? parsearItem(realCurrentItem.texto) : null));
      if (m?.estado !== "cargando") buscarMejora?.comparar(null);
      // Si hay PoB2 + build activa y no hay item copiado, ocultamos la caja vacía para que Buscar mejora suba arriba.
      const ocultarVacio = m?.estado === "sin-item" && Boolean(realEstadoPob?.instalado && realBuildPob);
      grid.hidden = ocultarVacio;
      grid.innerHTML = ocultarVacio ? "" : aviso;
      document.getElementById("mejora-btn-ir-ajustes")?.addEventListener("click", () => { switchView("ajustes"); uiModerna?.activarSubtabAjustes("pob"); });
      return;
    }

    const { huecos: todosHuecos } = m;
    const otrosHuecos = todosHuecos.filter((h) => !esHuecoPropio(h));
    const huecos = otrosHuecos.length ? otrosHuecos : todosHuecos;
    const basica = m.estado === "basica";
    // Con un item nuevo se elige el hueco donde más conviene, también en «Buscar mejora»; luego manda lo que se pulse.
    if (m.item.texto !== itemEnBuscarMejora) {
      itemEnBuscarMejora = m.item.texto;
      const pedido = huecoPedido?.texto === m.item.texto ? huecoPedido.hueco : undefined;
      huecoMejora = (huecos.find((h) => h.huecoOriginal === pedido) ?? mejorHueco(huecos)).huecoOriginal;
      buscarMejora?.elegirHueco(huecoMejora);
    }
    const activo = huecos.find((h) => h.huecoOriginal === huecoMejora) ?? mejorHueco(huecos);
    buscarMejora?.comparar(activo.huecoOriginal);
    const cuerpo = basica ? modsComparadosHtml(m.item, activo.modsActual || [], activo.nImplicitosActual)
      : itemFrenteAEquipadoHtml(m.item, activo);
    const nota = huecos.length > 1 ? `<div class="ficha-nota">${tx`Frente a ${escHtml(nombreHuecoComparado(activo, todosHuecos))}`}</div>` : "";
    pintarFicha(m.item, nota + cuerpo);
    if (!basica && personajeVista) {
      // Los deltas de «Cambio en tu build» van integrados en la columna izquierda de Stats.
      personajeVista.mostrarComparacion({
        itemNombre: m.item.nombre || m.item.base || "Item",
        huecos,
        activo,
      });
      grid.hidden = true;
      grid.innerHTML = "";
    } else {
      personajeVista?.mostrarComparacion(null);
      grid.hidden = false;
      grid.innerHTML = tablaCambioHtml(huecos, activo, basica ? undefined : formatearDespuesLinea);
    }
  }

  document.getElementById("mejora-ficha")?.addEventListener("click", (e) => {
    if (e.target instanceof Element && e.target.closest("[data-upg-limpiar]")) {
      controladorReal?.limpiarMejora();
    }
  });

  document.getElementById("compare-columns")?.addEventListener("click", (e) => {
    const hueco = e.target instanceof Element && e.target.closest("[data-mejora-hueco]")?.getAttribute("data-mejora-hueco");
    if (!hueco) return;
    huecoMejora = hueco;
    renderMejoraReal();
    document.querySelector(`[data-mejora-hueco="${hueco}"]`)?.focus();
  });

  function renderMotorPob() {
    const fila = document.getElementById("pob-motor-fila");
    const texto = document.getElementById("pob-motor-texto");
    const descargar = document.getElementById("btn-motor-descargar") as HTMLButtonElement | null;
    const borrar = document.getElementById("btn-motor-borrar") as HTMLButtonElement | null;
    const volver = document.getElementById("btn-motor-volver") as HTMLButtonElement | null;
    const enCodigo = document.getElementById("btn-codigo-motor") as HTMLButtonElement | null;
    if (!fila || !texto || !descargar || !volver || !borrar || !enCodigo) return;
    const propio = Boolean(realEstadoPob?.propio);
    const falta = Boolean(realEstadoPob) && !realEstadoPob.instalado;
    const instaladoViejo = Boolean(realEstadoPob?.instalado) && !propio && Boolean(motorPob.novedad);
    const anterior = propio ? null : realEstadoPob?.volver;
    fila.hidden = !falta && !propio && !instaladoViejo && !anterior && !motorPob.ocupado && !motorPob.texto;
    descargar.disabled = volver.disabled = borrar.disabled = enCodigo.disabled = motorPob.ocupado;
    descargar.textContent = falta ? tx("Descargar PoB2") : tx("Actualizar PoB2");
    descargar.hidden = !falta && !motorPob.novedad;
    volver.hidden = !anterior;
    volver.textContent = tx`Volver a la ${anterior ?? ""}`;
    borrar.hidden = !propio;
    if (!falta) enCodigo.hidden = true;
    if (motorPob.texto) texto.textContent = motorPob.texto;
    else if (propio) {
      texto.textContent = motorPob.novedad
        ? tx`Versión ${realEstadoPob.version ?? "?"}. Hay una nueva: ${motorPob.novedad}.`
        : tx`Versión ${realEstadoPob.version ?? "?"}. Si instalas Path of Building PoE2, se usará el tuyo.`;
    } else if (instaladoViejo) {
      texto.textContent = tx`Tienes la ${realEstadoPob.version ?? "?"} y ya está la ${motorPob.novedad}. Cierra Path of Building antes de actualizar; tus builds y ajustes no se tocan.`;
    } else if (anterior) {
      texto.textContent = tx`Versión ${realEstadoPob.version ?? "?"}. Si te da problemas, puedes volver a la ${anterior}.`;
    } else {
      texto.textContent = tx("Permite calcular el DPS y las defensas sin instalar Path of Building PoE2. Se bajan unos 40 MB de su repositorio oficial, sin su ventana ni sus imágenes.");
    }
    // Al cambiar de PoB2 o de versión (p. ej., tras actualizarlo) se vuelve a preguntar.
    const cual = realEstadoPob?.instalado ? `${propio}|${realEstadoPob.version}` : "";
    if (cual !== motorPob.preguntado) {
      motorPob.preguntado = cual;
      motorPob.novedad = null;
      motorPob.alDia = false;
      if (!motorPob.ocupado) motorPob.texto = ""; // el error de antes ya no vale
      renderAvisosPob();
      renderMotorPob();
      buscarNovedadMotor();
    }
  }

  function buscarNovedadMotor() {
    if (!realEstadoPob?.instalado) return;
    const cual = motorPob.preguntado;
    void invoke<string | null>("pob_motor_novedad").then((v) => {
      if (cual !== motorPob.preguntado) return; // ha cambiado de PoB2 mientras tanto
      motorPob.novedad = v;
      motorPob.alDia = !v;
      renderMotorPob();
      renderAvisosPob();
    }).catch(() => {});
  }
  // La app puede pasar días abierta; el núcleo pregunta a la red como mucho una vez al día.
  if (esTauri) setInterval(buscarNovedadMotor, 60 * 60_000);

  /** Descarga el motor de la app o, si PoB2 está instalado, actualiza ese. `alFallar`: para enseñar dónde sale el error. */
  function descargarMotor(alFallar?: () => void) {
    if (!esTauri || !controladorReal) {
      showToast(tx("Solo funciona en la app instalada."));
      return;
    }
    if (motorPob.ocupado) return;
    const filaCodigo = document.getElementById("pob-codigo-resultado");
    const textoCodigo = document.getElementById("pob-codigo-texto");
    const desdeCodigo = !document.getElementById("btn-codigo-motor").hidden;
    const avisar = (t: string) => {
      motorPob.texto = t;
      if (desdeCodigo && !filaCodigo.hidden) textoCodigo.textContent = t;
      renderMotorPob();
      renderAvisosPob();
    };
    const instalado = Boolean(realEstadoPob?.instalado) && !realEstadoPob.propio;
    motorPob.ocupado = true;
    avisar(instalado ? tx("Comprobando tu PoB2…") : tx("Descargando PoB2…"));
    controladorReal.descargarMotorPob((hechos, total) => avisar(tx`Descargando PoB2… ${Math.floor((hechos / total) * 100)} %`)).then((version) => {
      motorPob.ocupado = false;
      buscarNovedadMotor();
      const listo = instalado ? tx`PoB2 actualizado a la ${version}.` : tx`PoB2 ${version} listo para usar en «Upgrade».`;
      avisar(listo);
      if (desdeCodigo) document.getElementById("btn-codigo-equipo").hidden = true;
      motorPob.texto = "";
      renderMotorPob();
      showToast(listo);
    }).catch((err) => {
      motorPob.ocupado = false;
      avisar(String(err));
      alFallar?.();
    });
  }

  function volverPobAnterior() {
    if (!controladorReal || motorPob.ocupado) return;
    motorPob.ocupado = true;
    motorPob.texto = tx("Volviendo a la versión anterior…");
    renderMotorPob();
    controladorReal.volverPob().then((version) => {
      motorPob.texto = "";
      showToast(tx`PoB2 vuelve a estar en la ${version}.`);
    })
      .catch((err) => { motorPob.texto = String(err); })
      .finally(() => {
        motorPob.ocupado = false;
        renderMotorPob();
        renderAvisosPob();
      });
  }

  /** Con el nombre de una build cargada, el botón dice que la actualiza en vez de guardar otra. */
  function renderBotonCodigo() {
    const nombre = document.getElementById("pob-codigo-nombre").value.trim().toLowerCase();
    const existe = Boolean(nombre) && (realEstadoPob?.builds ?? []).some((b) => b.pegada && b.nombre.toLowerCase() === nombre);
    document.getElementById("btn-pegar-codigo").textContent = existe ? tx("Actualizar build") : tx("Guardar build");
  }

  /** Las de un .build y las que tienen un código por nombre no se cambian por otro código. */
  const esBuildDeCodigo = (b) => Boolean(b?.pegada) && !/ - planner$|^e[\w-]{39,}$/.test(b.nombre);
  let borrarPendiente = ""; // ruta de la build cuyo botón espera la segunda pulsación
  let borrarPendienteTimer = 0;
  let htmlBuilds = "";
  /** Todas las builds: se pulsa una para hacerla la activa. Las cargadas en la app llevan botones; las de PoB2 no, que se
   *  guardan allí. «Actualizar» es para las de código: no sale en las de un .build ni en las que tienen un código por nombre. */
  function renderBuildsCargadas() {
    const builds = realEstadoPob?.builds ?? [];
    const falta = Boolean(realBuildPob) && !builds.some((b) => b.ruta === realBuildPob);
    document.getElementById("pob-cargadas-vacia").hidden = builds.length > 0 || !realEstadoPob;
    renderBotonCodigo();
    const fila = (ruta, nombre, detalle = "", botones = "") => {
      const activa = ruta === (realBuildPob || "");
      const datos = [activa && ruta ? `<strong class="c-rare">${tx`Activa`}</strong>` : "", detalle].filter(Boolean).join(" · ");
      return `<div class="setting-row pob-cargada">
        <label class="pob-cargada-elegir"><input type="radio" name="build-activa" value="${escHtml(ruta)}"${activa ? " checked" : ""}><span class="pob-cargada-nombre" title="${escHtml(nombre)}">${escHtml(nombre)}</span><span class="setting-desc">${datos}</span></label>${botones}
      </div>`;
    };
    const filas = builds.map((b) => {
      const cuando = new Date(b.modificada * 1000).toLocaleString(LOCAL, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      if (!b.pegada) return fila(b.ruta, b.nombre, `${tx`De PoB2`} · ${escHtml(cuando)}`);
      const deCodigo = esBuildDeCodigo(b);
      return fila(b.ruta, b.nombre, escHtml(cuando), `
        ${deCodigo ? `<button type="button" data-actualizar-build="${escHtml(b.nombre)}" aria-label="${tx`Actualizar ${escHtml(b.nombre)}`}">${tx`Actualizar`}</button>` : ""}
        <button type="button" data-borrar-build="${escHtml(b.ruta)}" aria-label="${tx`Borrar ${escHtml(b.nombre)}`}">${b.ruta === borrarPendiente ? tx`¿Seguro?` : tx`Borrar`}</button>`);
    });
    if (falta) filas.unshift(fila(realBuildPob, nombreBuildDesdeRuta(realBuildPob)));
    if (filas.length) filas.push(fila("", tx("Ninguna")));
    const html = filas.join("");
    if (html === htmlBuilds) return;
    htmlBuilds = html;
    const lista = document.getElementById("pob-cargadas-lista");
    const conFoco = lista.contains(document.activeElement) && document.activeElement.matches("input");
    lista.innerHTML = html;
    if (conFoco) lista.querySelector("input:checked")?.focus();
  }

  function renderAjustesPobReal() {
    if (!esTauri) return;
    const statusEl = document.getElementById("setting-pob-status");
    const builds = realEstadoPob?.builds ?? [];

    if (statusEl) {
      if (!realEstadoPob) {
        statusEl.textContent = tx("Comprobando instalación de PoB2…");
      } else if (!realEstadoPob.instalado) {
        statusEl.textContent = tx("PoB2 no detectado (es opcional): los items se comparan con tu equipo guardado");
      } else {
        const n = builds.length;
        statusEl.textContent = realEstadoPob.propio
          ? tx`Motor de PoB2 descargado por la app · ${n} ${n === 1 ? "build" : "builds"}`
          : tx`Path of Building PoE2 detectado · ${n} ${n === 1 ? "build" : "builds"}`;
      }
    }
    renderMotorPob();

    renderBuildsCargadas();
    const nombreVisible = realInfoBuild?.nombre || nombreBuildDesdeRuta(realBuildPob, builds) || tx("Ninguna");
    const pobNote = document.getElementById("pob-build-note");
    if (pobNote) pobNote.textContent = nombreVisible;
    document.querySelectorAll("[data-bind-pob-build]").forEach((el) => {
      el.textContent = nombreVisible;
    });
    const enBarra = document.getElementById("topbar-build");
    if (enBarra) {
      enBarra.hidden = !realBuildPob || realEstadoPob?.instalado === false;
      const version = realEstadoPob?.version ? ` · PoB2 ${realEstadoPob.version}` : "";
      enBarra.title = tx`Build de PoB2` + `: ${nombreVisible}${version}`;
      document.getElementById("topbar-build-name").textContent = nombreVisible;
    }

    if (realInfoBuild?.ascendencia || realInfoBuild?.clase) {
      aplicarFondoClase(realInfoBuild.ascendencia, realInfoBuild.clase);
    }
  }

  // Cabecera de Inicio con datos reales: cuenta (Patrimonio) y clase/nivel de la build activa de PoB2.
  // La zona necesitaría leer Client.txt, que aún no se hace: se oculta en lugar de inventarla.
  function renderCharBannerReal() {
    if (!esTauri) return;
    document.getElementById("char-demo-tag")?.remove();
    const cuenta = String(realStash?.cuentaPoe || "").trim();
    const nombre = cuenta.replace(/#\d+$/, "") || tx("Exiliado");
    const titulo = document.getElementById("heading-inicio");
    if (titulo) titulo.textContent = nombre;
    const iniciales = document.getElementById("char-initials");
    if (iniciales) iniciales.textContent = nombre.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";
    aplicarRetratoClase(nombreConArte(realInfoBuild?.ascendencia, realInfoBuild?.clase));
    const claseTag = document.getElementById("char-class-tag");
    if (claseTag) {
      const clase = realInfoBuild?.ascendencia || realInfoBuild?.clase || "";
      claseTag.textContent = clase;
      claseTag.hidden = !clase;
    }
    const nivelEl = document.getElementById("char-level");
    if (nivelEl) {
      nivelEl.textContent = realInfoBuild?.nivel ? String(realInfoBuild.nivel) : "";
      nivelEl.title = realInfoBuild?.nivel ? tx`Nivel ${realInfoBuild.nivel}` : "";
      nivelEl.hidden = !realInfoBuild?.nivel;
    }
    const fuente = document.getElementById("char-source");
    if (fuente) {
      fuente.innerHTML = cuenta
        ? `${tx`Cuenta`} <strong>${escHtml(cuenta)}</strong>`
        : `${tx`Cuenta`} <strong>${tx`sin indicar`} ${tx`(ponla en Patrimonio)`}</strong>`;
    }
  }

  // Avatar: retrato de la ascendencia (o de la clase) recortado de la lámina background-<clase>.webp.
  // Coordenadas sacadas de TreeData/1_0/tree.lua → src/datos-retratos-clase.json [lámina, x, y, lado, ancho, alto, caraX, caraY].
  /** La ascendencia si tiene ilustración propia; si no (p. ej. una nueva), su clase. */
  function nombreConArte(ascendencia, clase) {
    return [ascendencia, clase].find((n) => n && retratosClase[n]) || "";
  }

  let retratoActual = "";
  function aplicarRetratoClase(nombre) {
    const emblema = document.querySelector(".char-emblem");
    if (!emblema || nombre === retratoActual) return;
    retratoActual = nombre;
    const celda = retratosClase[nombre];
    const quitar = () => {
      emblema.classList.remove("con-retrato");
      emblema.style.removeProperty("background-image");
      emblema.removeAttribute("title");
    };
    if (!celda) return quitar();
    const [lamina, x, y, lado, ancho, alto, caraX = 0.48, caraY = 0.29] = celda;
    const url = urlArte(`background-${lamina}`);
    if (!url) return quitar();
    emblema.classList.add("con-retrato");
    // Encuadre tipo retrato: un 18 % del lado centrado en la cara (posición medida a mano en cada ilustración),
    // algo desplazado hacia abajo para que entren también los hombros.
    const px = emblema.clientWidth || 64;
    const zoom = 0.18;
    const k = px / (lado * zoom);
    const ox = x + lado * (caraX - zoom / 2);
    const oy = y + lado * (caraY - zoom * 0.4);
    emblema.style.backgroundImage = `url("${url}")`;
    emblema.style.backgroundSize = `${ancho * k}px ${alto * k}px`;
    emblema.style.backgroundPosition = `${-ox * k}px ${-oy * k}px`;
    emblema.title = nombre;
  }

  // «Sesión de hoy» real: tiempos desde Client.txt (desde la última apertura del juego) y beneficio estimado
  // como la diferencia de Patrimonio desde la primera lectura hecha durante la sesión.
  let sesionRust = null;
  function lecturaPatrimonioActual() {
    const hist = realStash?.historico ?? [];
    const ultima = hist[hist.length - 1];
    return realStash?.valoracion && ultima ? ultima : null;
  }
  function fijarBaseSesion() {
    const inicio = sesionRust?.sesion?.inicio;
    const lectura = lecturaPatrimonioActual();
    if (!inicio || !lectura || !realStash?.ligaTrade) return;
    const base = leerBase(localStorage);
    const { base: nueva, procesada } = siguienteBase(base, {
      inicio,
      liga: realStash.ligaTrade,
      total: lectura.total,
      fecha: lectura.fecha,
      cambios: realStash.cambios,
    });
    if (procesada && realStash.cambios) realStash = { ...realStash, cambios: undefined };
    if (nueva && nueva !== base) localStorage.setItem(CLAVE_BASE_SESION, JSON.stringify(nueva));
  }
  /** Cantidad en la divisa primaria con su signo; el color sigue siempre al signo. */
  const conSigno = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${formatearEnPrimaria(Math.abs(v))}`;
  const claseSigno = (v) => (v > 0 ? "c-good" : v < 0 ? "c-bad" : "");
  function renderSesionReal() {
    if (!esTauri) return;
    const $ = (id) => document.getElementById(id);
    $("home-session-demo-tag")?.remove();
    const resumen = sesionRust ? resumirSesion(sesionRust) : null;
    const nota = $("home-session-note");
    if (!resumen) {
      $("home-session-title").textContent = tx("Sesión actual");
      $("home-session-duration").textContent = "—";
      $("home-session-label").textContent = "";
      $("home-session-bar").innerHTML = "";
      $("home-session-bar").hidden = true;
      $("home-session-legend").innerHTML = "";
      $("home-session-profit").textContent = "—";
      $("home-session-profit").className = "ses-beneficio num";
      $("home-session-rate").textContent = "";
      if (nota) {
        nota.hidden = false;
        nota.textContent = sesionRust?.archivo ? tx("Aún no hay actividad en el registro del juego.") : tx("No se encontró logs/Client.txt de Path of Exile 2.");
      }
      return;
    }
    $("home-session-title").textContent = resumen.enCurso ? tx("Sesión actual") : tx("Última sesión");
    const hInicio = new Date(resumen.inicioMs).toLocaleTimeString(LOCAL, { hour: "2-digit", minute: "2-digit" });
    $("home-session-label").textContent = tx`desde las ${hInicio}`;
    $("home-session-duration").textContent = formatearDuracion(resumen.totalS);
    const total = Math.max(1, resumen.totalS);
    const pct = (s) => Math.round((s / total) * 100);
    const tramos = [
      ["seg-maps", tx("Mapas"), resumen.porTipo.mapas],
      ["seg-hideout", tx("Escondite"), resumen.porTipo.escondite],
      ["seg-town", tx("Ciudad"), resumen.porTipo.ciudad],
      ["seg-campaign", tx("Campaña y otros"), resumen.porTipo.campana + resumen.porTipo.otros],
    ].filter(([, , seg], i) => i < 3 || seg >= 60);
    const bar = $("home-session-bar");
    bar.hidden = false;
    bar.innerHTML = tramos
      .map(([cls, nombre, seg]) => `<span class="${cls}" style="width: ${(seg / total) * 100}%;" title="${nombre}: ${formatearDuracion(seg)} (${pct(seg)}%)"></span>`)
      .join("");
    bar.setAttribute("aria-label", tx("Distribución de tiempo: ") + tramos.map(([, n, seg]) => `${pct(seg)}% ${n.toLowerCase()}`).join(", "));
    $("home-session-legend").innerHTML = tramos
      .map(([cls, nombre, seg]) => `<div class="legend-item">
        <div class="legend-head"><span class="legend-swatch ${cls}"></span><span>${nombre}</span></div>
        <div class="num" style="color: var(--text-strong); font-weight: 600;">${formatearDuracion(seg)}</div>
        <div class="c-muted num">${pct(seg)}${PCT}</div></div>`)
      .join("");

    const lectura = lecturaPatrimonioActual();
    const ben = calcularBeneficio(
      leerBase(localStorage),
      sesionRust.sesion.inicio,
      realStash?.ligaTrade || "",
      lectura?.total,
      lectura ? Date.parse(lectura.fecha) : Date.now(),
    );
    const profitEl = $("home-session-profit");
    const rateEl = $("home-session-rate");
    profitEl.removeAttribute("data-currency-text");
    if (ben.valor === null) {
      profitEl.textContent = "—";
      profitEl.className = "ses-beneficio num";
      rateEl.textContent = tx("Actualiza Patrimonio al empezar y al acabar");
    } else {
      profitEl.innerHTML = precioConIcono(conSigno(ben.valor));
      profitEl.className = `ses-beneficio num ${claseSigno(ben.valor)}`;
      rateEl.innerHTML = ben.porHora === null ? "" : precioConIcono(`${conSigno(ben.porHora)}/h`);
    }
    if (nota) {
      nota.hidden = false;
      const muertes = resumen.muertes ? ` · ${resumen.muertes} ${resumen.muertes === 1 ? tx("muerte") : tx("muertes")}` : "";
      const base = ben.valor === null
        ? tx("Beneficio: actualiza Patrimonio al empezar y otra vez después; se compara el valor total.")
        : tx("Beneficio estimado: diferencia de Patrimonio desde la primera lectura de esta sesión.");
      nota.textContent = `${resumen.mapas} ${resumen.mapas === 1 ? tx("mapa") : tx("mapas")}${muertes} · ${base}`;
    }
  }
  // Loot medido con el inventario (loot.ts): el overlay guarda las lecturas y aquí se comparan.
  function lootActual() {
    return sesionRust?.sesion ? lootDeSesion(sesionRust.sesion, leerRegistroLoot()) : null;
  }
  function formatearLoot(valor) {
    return controladorReal?.obtenerNinja()?.divisas?.formatear(valor) ?? formatearEnPrimaria(valor);
  }
  /** Lo que no se ha podido sumar y a qué mapas corresponde. */
  function notasLoot(l) {
    return [
      l.mapas.length > 1 ? tx`Incluye los ${l.mapas.length - 1} anteriores sin lectura` : "",
      l.dudosos ? tx`${l.dudosos} sin sumar: precio o cantidad dudosos` : "",
      l.sinIdentificar ? tx`${l.sinIdentificar} casillas con equipo u objetos sin precio` : "",
    ].filter(Boolean);
  }

  // «Mapas de la sesión» real: mapas distintos desde Client.txt; el beneficio medio solo si hay
  // beneficio de Patrimonio en esta sesión (no se sabe qué deja cada mapa por separado).
  function renderMapasSesionReal() {
    if (!esTauri) return;
    document.getElementById("home-maps-demo-tag")?.remove();
    const kpis = document.getElementById("home-map-kpis");
    const body = document.getElementById("home-maps-body");
    if (!kpis || !body) return;
    const resumen = sesionRust ? resumirSesion(sesionRust) : null;
    const mapas = sesionRust ? mapasDeSesion(sesionRust) : [];
    const n = mapas.length;
    const tEnMapas = mapas.reduce((a, m) => a + m.segundos, 0);
    const horas = resumen ? resumen.totalS / 3600 : 0;
    const muertes = mapas.reduce((a, m) => a + m.muertes, 0);
    const lectura = lecturaPatrimonioActual();
    const ben = resumen ? calcularBeneficio(leerBase(localStorage), sesionRust.sesion.inicio, realStash?.ligaTrade || "", lectura?.total, lectura ? Date.parse(lectura.fecha) : Date.now()) : { valor: null };
    const medidos = ben.valor !== null ? mapasMedidos(mapas, leerBase(localStorage), Date.parse(lectura.fecha)).length : 0;
    const celda = (label, valor, sub = "", cls = "") => `<div class="ses-dato"><div class="ses-etiqueta">${label}</div><div class="ses-valor num ${cls}">${valor}</div>${sub ? `<div class="ses-sub num">${sub}</div>` : ""}</div>`;
    const pctMapas = resumen ? Math.round((resumen.porTipo.mapas / Math.max(1, resumen.totalS)) * 100) : 0;
    kpis.innerHTML = [
      celda(tx("Mapas"), String(n), n && horas >= 0.1 ? tx`${fmtComma(n / horas, 1)} por hora` : ""),
      celda(tx("Tiempo por mapa"), n ? minutosSegundos(tEnMapas / n) : "—", resumen ? tx`${pctMapas} % en mapas` : ""),
      celda(tx("Muertes"), String(muertes), "", muertes ? "c-bad" : ""),
      // Con un solo mapa sería el mismo número que el beneficio de la sesión.
      medidos > 1 ? celda(tx("Beneficio por mapa"), precioConIcono(conSigno(ben.valor / medidos)), "", claseSigno(ben.valor)) : "",
    ].join("");
    const thTier = document.getElementById("home-maps-th-tier");
    if (thTier) thTier.textContent = tx("Nivel");
    document.getElementById("home-maps-th-tablet")?.remove();
    const thLoot = document.getElementById("home-maps-th-loot");
    if (thLoot) thLoot.textContent = tx("Loot");
    const loot = lootActual();
    const celdaLoot = (m) => {
      const l = loot?.porMapa.get(m.clave);
      return l
        ? `<td class="ta-r num c-good" title="${escHtml(notasLoot(l).join(" · "))}">${precioConIcono(formatearLoot(l.valor))}</td>`
        : `<td class="ta-r c-muted">—</td>`;
    };
    const ultimos = mapas.slice(-3).reverse();
    body.innerHTML = ultimos.length
      ? ultimos.map((m) => `<tr>
          <td>${escHtml(m.nombre)}</td>
          <td class="num">${m.nivel}</td>
          <td class="ta-r num">${minutosSegundos(m.segundos)}</td>
          <td class="ta-c num ${m.muertes ? "c-bad" : ""}">${m.muertes}</td>
          ${celdaLoot(m)}
        </tr>`).join("")
      : `<tr><td colspan="5" class="ta-c c-muted" style="padding: 12px;">${sesionRust?.archivo ? tx("Aún no has entrado en ningún mapa en esta sesión.") : tx("No se encontró logs/Client.txt.")}</td></tr>`;
  }

  // Coste e histórico de mapas (historico-mapas.ts). La liga es la de las lecturas del loot o la del trade.
  function ligaMapas() {
    return leerRegistroLoot().liga || realStash?.ligaTrade || "";
  }
  function divisasMapas() {
    return controladorReal?.obtenerNinja()?.divisas;
  }
  function primariaMapas() {
    return divisasMapas()?.primaria ?? divisaPrimariaActual();
  }
  /** El coste del ajuste, listo para el histórico: en la primaria (null sin cambio de divisas) y con su origen. */
  function costeActualMapas() {
    const config = leerConfigCoste();
    return { coste: costeEnPrimaria(config, divisasMapas()), origenCoste: `${costePorMapa(config)} ${config.moneda}` };
  }
  function cambiarHistorico(cambiar) {
    const antes = leerHistorico();
    const despues = cambiar(antes);
    if (despues !== antes) guardarHistorico(despues);
  }
  function registrarHistorico() {
    const inicioSesion = sesionRust?.sesion?.inicio;
    const liga = ligaMapas();
    if (!inicioSesion || !liga) return;
    const { coste, origenCoste } = costeActualMapas();
    cambiarHistorico((h) => registrarMapas(h, {
      liga, primaria: primariaMapas(), inicioSesion, mapas: mapasDeSesion(sesionRust), loot: lootActual(), costeActual: coste, origenCoste,
    }));
  }

  /** `conOculta`: con una lectura nueva del loot se apunta aunque la ventana esté oculta, sin pintar. */
  async function refrescarSesion(conOculta = false) {
    if (document.hidden && !conOculta) return;
    try {
      sesionRust = await invoke("sesion_actual");
    } catch {
      sesionRust = null;
    }
    registrarHistorico();
    if (document.hidden) return;
    fijarBaseSesion();
    renderSesionReal();
    renderMapasSesionReal();
    renderVistaMapasReal();
  }
  if (esTauri) {
    void refrescarSesion();
    setInterval(() => void refrescarSesion(), 60_000);
    document.addEventListener("visibilitychange", () => void refrescarSesion());
  }

  // Zona actual desde logs/Client.txt (solo lectura del final del registro, en Rust). Se consulta cada 5 s
  // mientras la ventana está visible; el texto sale en el idioma del juego.
  function tipoZona(area) {
    const a = String(area || "").toLowerCase();
    if (a.startsWith("hideout")) return tx("Escondite");
    if (a.includes("town")) return tx("Ciudad");
    if (a.startsWith("map")) return tx("Mapa");
    return "";
  }
  async function refrescarZona() {
    const tag = document.getElementById("char-zone-tag");
    if (!tag || document.hidden) return;
    try {
      const res = await invoke("zona_actual");
      const z = res?.zona;
      if (!z) {
        tag.hidden = false;
        tag.className = "tag tag-est";
        tag.textContent = res?.archivo ? tx("Zona: sin datos aún") : tx("Zona: Client.txt no encontrado");
        tag.title = res?.archivo || tx("Busca en las carpetas de instalación de PoE2 (Steam y cliente independiente)");
        return;
      }
      const tipo = tipoZona(z.area);
      const nivel = z.nivel && tipo !== tx("Escondite") && tipo !== tx("Ciudad") ? ` ${tx`· Nv ${z.nivel}`}` : "";
      tag.hidden = false;
      tag.className = tipo === tx("Escondite") || tipo === tx("Ciudad") ? "tag tag-good" : "tag";
      tag.innerHTML = `<span class="status-dot ${tipo === tx("Escondite") || tipo === tx("Ciudad") ? "dot-ok" : "dot-warn"}" aria-hidden="true"></span>${tx`Zona: ${escHtml(z.nombre)}${escHtml(nivel)}`}`;
      tag.title = tx`${tipo ? tipo + " · " : ""}desde ${z.hora} (Client.txt)`;
    } catch {
      tag.hidden = true;
    }
  }
  if (esTauri) {
    void refrescarZona();
    setInterval(() => void refrescarZona(), 5000);
    document.addEventListener("visibilitychange", () => void refrescarZona());
  }

  document.querySelectorAll("[data-compare-preset]").forEach((btn) => {
    btn.addEventListener("click", () => renderCompare(btn.dataset.comparePreset));
  });

  /* =======================================================================
     VISTA 3: CRAFTEO
     ======================================================================= */
  function renderCraftCurrency() {
    if (esTauri) return; // en la app, Crafteo lo pintan renderCrafteoReal y el planificador
    const preCount = document.getElementById("craft-pre-count");
    const sufCount = document.getElementById("craft-suf-count");
    const sufPips = document.getElementById("craft-suf-pips");
    const note = document.getElementById("craft-affix-note");
    const t7Row = document.getElementById("craft-t7-row");
    const toggleBtn = document.getElementById("btn-toggle-open-affix");

    preCount.textContent = "3/3";
    if (craftOpenAffix) {
      sufCount.textContent = "2/3";
      sufPips.innerHTML = '<span class="slot-pip is-filled"></span><span class="slot-pip is-filled"></span><span class="slot-pip"></span>';
      note.textContent = tx("Simulación con 1 sufijo libre (2/3): puedes aplicar Exalted Orb directamente sin arriesgar mods existentes.");
      t7Row.style.opacity = "0.4";
      toggleBtn.textContent = tx("Volver a estado actual (3/3)");
    } else {
      sufCount.textContent = "3/3";
      sufPips.innerHTML = '<span class="slot-pip is-filled"></span><span class="slot-pip is-filled"></span><span class="slot-pip is-filled"></span>';
      note.textContent = tx("Item completo (3/3): sin huecos libres para Exalted Orb. Requiere abrir hueco o usar Omen of Whittling + Chaos.");
      t7Row.style.opacity = "1";
      toggleBtn.textContent = tx("Simular 1 sufijo libre (3/3 → 2/3)");
    }

    const rows = [
      {
        icons: ["Exalted Orb"],
        name: "Exalted Orb",
        effect: craftOpenAffix ? tx("Añade 1 sufijo aleatorio al hueco libre") : tx("Bloqueado (3/3 afijos llenos · requiere hueco libre)"),
        prob: craftOpenAffix ? `${tx`21,5% resistencia T1–T3`} <span class="tag tag-est">${tx`estimado`}</span>` : `— <span class="c-muted">${tx`(0% en 3/3)`}</span>`,
        risk: craftOpenAffix ? `<span class="c-good">${tx`Ninguno`}</span>` : `<span class="c-muted">${tx`No aplicable`}</span>`,
        cost: "1 ex"
      },
      {
        icons: ["Chaos Orb"],
        name: "Chaos Orb",
        effect: tx("Elimina 1 mod aleatorio y añade 1 mod nuevo"),
        prob: `${tx`9,4% mejorar sufijo`} <span class="tag tag-est">${tx`estimado`}</span>`,
        risk: `<span class="c-bad">${tx`Alto (83% borrar T1–T3)`}</span>`,
        cost: "4 ex"
      },
      {
        icons: ["Greater Essence of Haste"],
        name: "Greater Essence of Haste",
        effect: tx("Sobre base mágica: garantiza Velocidad de Ataque al subir a raro"),
        prob: `${tx`100% Vel. Atq · 24% buen prefijo`} <span class="tag tag-est">${tx`estimado`}</span>`,
        risk: `<span class="c-good">${tx`Bajo (requiere base nueva)`}</span>`,
        cost: "18 ex"
      },
      {
        icons: ["Omen of Whittling", "Chaos Orb"],
        name: "Omen of Whittling + Chaos",
        effect: tx("Elimina siempre el mod de menor nivel (T7 Res. Frío) y añade otro"),
        prob: `${tx`31,0% sufijo útil T1–T3`} <span class="tag tag-est">${tx`estimado`}</span>`,
        risk: `<span class="c-good">${tx`Muy bajo (protege T1–T3)`}</span>`,
        cost: tx("0,93 div")
      },
      {
        icons: ["Omen of Dextral Erasure", "Orb of Annulment"],
        name: "Omen of Dextral Erasure + Annul",
        effect: tx("Elimina únicamente 1 sufijo aleatorio (1/3 quitar T7)"),
        prob: tx('33,3% abrir hueco seguro'),
        risk: `<span class="c-bad">${tx`Alto (66,7% borrar Vel. Atq o Rayo)`}</span>`,
        cost: tx("0,68 div")
      }
    ];

    const currBodyDemo = document.getElementById("craft-currency-body");
    if (currBodyDemo) currBodyDemo.innerHTML = rows
      .map((r) => {
        const iconsHtml = r.icons.map((ic) => icono(ic, 32)).join('<span class="icon-combo-plus">+</span>');
        return `
          <tr>
            <td class="c-currency" style="font-weight: 600;">
              <span class="item-cell">
                <span class="icon-combo">${iconsHtml}</span>
                <span>${escHtml(r.name)}</span>
              </span>
            </td>
            <td>${escHtml(r.effect)}</td>
            <td class="num">${r.prob}</td>
            <td>${r.risk}</td>
            <td class="ta-r num" style="color: var(--text-strong);">${precioConIcono(r.cost)}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderCraftPlanner() {
    if (esTauri) return; // en la app, Crafteo lo pintan renderCrafteoReal y el planificador
    const goals = Array.from(document.querySelectorAll("#craft-goal-chips .chip[aria-pressed='true']")).map((c) => c.dataset.goal);
    const count = Math.max(1, goals.length);

    const costTable = {
      1: { exp: 0.6, low: 0.3, high: 1.0, buy: 1.2 },
      2: { exp: 1.4, low: 0.9, high: 2.2, buy: 2.0 },
      3: { exp: 2.4, low: 1.6, high: 3.5, buy: 3.1 },
      4: { exp: 4.8, low: 3.1, high: 7.4, buy: 3.9 }
    };
    const c = costTable[count];
    const diff = c.buy - c.exp;

    document.getElementById("craft-expected-cost").innerHTML = precioConIcono(`${fmtComma(c.exp)} div`);
    document.getElementById("craft-cost-range").innerHTML = precioConIcono(`${fmtComma(c.low)} – ${fmtComma(c.high)} div`);
    document.getElementById("craft-buy-cost").innerHTML = precioConIcono(`${fmtComma(c.buy)} div`);

    const deltaEl = document.getElementById("craft-delta-cost");
    if (diff >= 0) {
      deltaEl.innerHTML = precioConIcono(tx`Ahorro de ~${fmtComma(diff)} div`);
      deltaEl.className = "c-good num";
      document.getElementById("craft-verdict-note").textContent =
        tx("Con los objetivos elegidos compensa craftear paso a paso. Pesos de afijos marcados como «estimado».");
    } else {
      deltaEl.innerHTML = precioConIcono(tx`Más caro por ~${fmtComma(Math.abs(diff))} div`);
      deltaEl.className = "c-bad num";
      document.getElementById("craft-verdict-note").textContent =
        tx("Con 4 mods estrictos la varianza dispara el coste: sale mejor comprarlo hecho por ~3,9 div en el trade.");
    }

    const steps = [
      tx("Parte de una base mágica Vaal Mitts ilvl 79+ con T1–T2 Escudo de Energía (Transmutation + Augmentation)."),
      tx("Aplica Greater Essence of Haste → sube a raro garantizando Velocidad de Ataque sin perder el prefijo."),
      tx("Si sale un afijo de bajo tier (T6–T8) usa Omen of Whittling + Chaos Orb; si sale buen roll, rellena con Exalted Orb (hasta 2 veces)."),
      count >= 4
        ? tx("Para forzar un 4.º mod (Vida T1–T2) sería necesario encadenar Omen of Sinistral Erasure; valora parar y vender el resultado intermedio.")
        : tx("Detente en cuanto consigas 1 resistencia T2+ útil o vende la pieza intermedia por 1,5–2,0 div para recuperar inversión.")
    ];

    document.getElementById("craft-steps-list").innerHTML = steps
      .map((s, idx) => `<li class="step-item"><span class="step-num">${idx + 1}</span><span>${escHtml(s)}</span></li>`)
      .join("");
  }

  document.getElementById("btn-toggle-open-affix").addEventListener("click", () => {
    if (esTauri) return;
    craftOpenAffix = !craftOpenAffix;
    renderCraftCurrency();
  });

  function renderPipsCraft(ocupados, max) {
    if (max <= 0) return '<span class="c-muted">—</span>';
    let html = "";
    for (let i = 0; i < max; i++) {
      html += `<span class="slot-pip${i < ocupados ? " is-filled" : ""}"></span>`;
    }
    return html;
  }

  function iconoMonedaCraft(nombre, tamano = 28) {
    if (!nombre) return "";
    const url = urlIconoPermitida(
      controladorReal?.obtenerIcono({ rareza: "Currency", nombre, base: nombre }) || ICONOS[nombre]
    );
    if (!url) {
      return `<span class="item-slot is-empty" style="width:${tamano}px;height:${tamano}px" title="${escHtml(nombre)}"></span>`;
    }
    const imgSize = Math.max(12, tamano - 8);
    return `<span class="item-slot" style="width:${tamano}px;height:${tamano}px"><img src="${escHtml(url)}" alt="${escHtml(nombre)}" loading="lazy" width="${imgSize}" height="${imgSize}"></span>`;
  }

  const claveGrupo = (g) => `${g.tipo}:${g.grupo}`;

  function renderCrafteoReal() {
    if (!esTauri) return;

    if (!basesPedidas && selectorBase && controladorReal) {
      basesPedidas = true;
      Promise.all([controladorReal.listarBases(), controladorReal.versionBases()]).then(([bases, version]) => selectorBase.cargar(bases, version)).catch((e) => {
        basesPedidas = false;
        console.warn(tx("No se pudieron cargar las bases:"), e);
      });
    }

    const limpiar = document.getElementById("btn-limpiar-crafteo");
    if (limpiar) limpiar.hidden = !realCrafteo || realCrafteo.estado === "sin-item" || realCrafteo.estado === "sin-pob";

    const iconEl = document.getElementById("craft-item-icon");
    const titleEl = document.getElementById("craft-item-title");
    const noteEl = document.getElementById("craft-affix-note");
    const preCount = document.getElementById("craft-pre-count");
    const prePips = document.getElementById("craft-pre-pips");
    const sufCount = document.getElementById("craft-suf-count");
    const sufPips = document.getElementById("craft-suf-pips");
    const modsBody = document.getElementById("craft-mods-body");
    const currTag = document.getElementById("craft-currency-est-tag");
    const controlsEl = document.getElementById("craft-real-controls");
    const currHead = document.getElementById("craft-currency-head");
    const currBody = document.getElementById("craft-currency-body");
    const afijosEl = document.getElementById("craft-afijos");
    const huecosEl = document.getElementById("craft-affix-slots");

    if (currHead) {
      currHead.innerHTML = `
        <tr>
          <th>${tx`Método`}</th>
          <th class="ta-r" title="${tx`Probabilidad de que salga en cada intento`}">${tx`Acierto`}</th>
          <th class="ta-r" title="${tx`Intentos que hacen falta de media`}">${tx`Intentos`}</th>
          <th class="ta-r" title="${tx`Lo que cuestan esos intentos`}">${tx`Coste`}</th>
        </tr>
      `;
    }
    const pesosUsados = realCrafteo?.estado === "listo" ? realCrafteo.crafteo.modsPob.pesos : undefined;
    if (currTag) {
      currTag.textContent = notaPesos(pesosUsados).etiqueta;
      currTag.title = notaPesos(pesosUsados).nota;
    }

    const est = realCrafteo;
    // Sin item con el que trabajar solo queda su panel, con el selector de base abierto.
    const listo = est?.estado === "listo";
    if (afijosEl) afijosEl.hidden = !listo;
    if (huecosEl) huecosEl.hidden = !listo;
    // De estas cifras sale la marca del menú lateral: sin item, ninguna.
    if (!listo) for (const c of [preCount, sufCount]) if (c) c.textContent = "";
    const ocultarCabecera = !est || est.estado === "sin-item" || est.estado === "no-crafteable";
    const headerBar = document.getElementById("craft-header-bar");
    if (headerBar) headerBar.hidden = ocultarCabecera;
    const ponerEstadoSimple = (titulo, notaHtml, itemRef = null) => {
      if (iconEl) {
        iconEl.hidden = !itemRef;
        iconEl.innerHTML = itemRef ? iconoItemReal(itemRef, 48) : "";
      }
      if (titleEl) {
        titleEl.style.color = "var(--text-strong)";
        titleEl.textContent = titulo;
      }
      if (noteEl) noteEl.innerHTML = notaHtml;
    };

    if (!est) {
      ponerEstadoSimple(tx("Cargando…"), tx("Comprobando instalación de Path of Building PoE2…"));
      return;
    }
    if (est.estado === "sin-pob") {
      ponerEstadoSimple(
        tx("Path of Building PoE2 no detectado"),
        tx("Para un item copiado, descarga PoB2 en Ajustes > Builds; o elige una base aquí abajo."),
      );
      return;
    }
    if (est.estado === "sin-item") {
      ponerEstadoSimple(
        tx("Aún no has copiado ningún item"),
        tx`Pulsa <span class="kbd">${escHtml(teclaAnalizar())}</span> sobre un item Normal, Mágico o Raro en el juego, o elige una base aquí abajo.`,
      );
      return;
    }

    const it = est.item;
    const tituloItem = it.base && it.base !== it.nombre ? `${it.nombre} — ${it.base}` : (it.nombre || it.base || "Item");
    const itemVisual = realCurrentItem?.texto === it.texto ? realCurrentItem : it;

    if (est.estado === "no-crafteable") {
      ponerEstadoSimple(tituloItem, tx("Craft solo admite armas, armaduras, joyería y jewels de rareza Normal, Mágico o Raro."), itemVisual);
      return;
    }

    if (est.estado === "cargando") {
      ponerEstadoSimple(
        tituloItem,
        `<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Consultando pool de mods en PoB2…`}</span></span>`,
        itemVisual,
      );
      return;
    }

    if (est.estado === "error") {
      ponerEstadoSimple(tituloItem, `<span class="mejora-error-txt">${escHtml(est.mensaje)}</span>`, itemVisual);
      return;
    }

    // Estado: 'listo'
    const c = est.crafteo;
    const h = c.huecos;
    const ilvl = it.nivelItem ?? c.modsPob.nivelItem;
    const rarityVar = it.rareza === "Rare" ? "var(--rarity-rare)" : it.rareza === "Magic" ? "var(--rarity-magic)" : "var(--rarity-normal)";

    if (iconEl) {
      iconEl.hidden = false;
      iconEl.innerHTML = iconoItemReal(itemVisual, 48);
    }
    if (titleEl) {
      titleEl.style.color = rarityVar;
      titleEl.textContent = tituloItem;
    }
    if (noteEl) {
      const meta = [it.clase || c.modsPob.tipo, ilvl ? `iLvl ${ilvl}` : ""].filter(Boolean).map(escHtml).join(" · ");
      const props = formatearPropiedades(leerPropiedades(it.texto), it.texto, { incluirRareza: false, incluirNiveles: false })
        .filter((p) => p.etiqueta && p.valor)
        .map((p) => `<span class="craft-prop">${escHtml(p.etiqueta)}: <strong>${escHtml(p.valor)}</strong></span>`)
        .join("");
      const implicitos = it.mods
        .filter((m) => m.tipo === "implicit")
        .map((m) => `<div class="c-mod">${escHtml(m.texto)}</div>`)
        .join("");
      const lineaBase = it.corrupto ? `${meta} · <span class="c-bad">${tx`Corrupto: no admite crafteo`}</span>` : meta;
      noteEl.innerHTML = `${lineaBase}${props ? `<div class="craft-props">${props}</div>` : ""}${implicitos}`;
      if (!props && !implicitos && it.base) {
        const textoRef = it.texto;
        void propiedadesDeBase(it.base).then((info) => {
          if (!info || realCrafteo?.estado !== "listo" || realCrafteo.item.texto !== textoRef) return;
          const pBase = info.props?.length
            ? `<div class="craft-props">${info.props.map((x) => `<span class="craft-prop">${escHtml(x)}</span>`).join("")}</div>`
            : "";
          const iBase = info.implicito
            ? info.implicito.split("\n").map((l) => `<div class="c-mod">${escHtml(l)}</div>`).join("")
            : "";
          noteEl.innerHTML = `${lineaBase}${pBase}${iBase}`;
        });
      }
    }
    // Una base normal aún no tiene huecos que contar.
    if (huecosEl) huecosEl.hidden = h.maxPrefijos + h.maxSufijos <= 0;

    if (preCount) preCount.textContent = `${h.prefijosOcupados}/${h.maxPrefijos}`;
    if (prePips) prePips.innerHTML = renderPipsCraft(h.prefijosOcupados, h.maxPrefijos);
    if (sufCount) sufCount.textContent = `${h.sufijosOcupados}/${h.maxSufijos}`;
    if (sufPips) sufPips.innerHTML = renderPipsCraft(h.sufijosOcupados, h.maxSufijos);

    if (modsBody) {
      if (c.emparejados.length === 0) {
        modsBody.innerHTML = `<tr><td colspan="3" class="ta-c c-muted" style="padding: 14px;">${tx`Este item no tiene modificadores explícitos.`}</td></tr>`;
      } else {
        const mods = it.mods.map((m) => m.texto);
        const nImplicitos = contarImplicitos(it.mods);
        const ref = referenciaEquipadoReal(it);
        const faltan = perdidosHtml(mods, ref, nImplicitos);
        modsBody.innerHTML = c.emparejados
          .map((e) => {
            const fractTag = e.mod.tipo === "fractured" ? ` <span class="tag tag-warn">${tx`Fracturado`}</span>` : "";
            const tierCls = e.tier === 1 ? "tier-badge tier-1" : (e.totalTiers && e.tier >= Math.max(5, e.totalTiers - 1)) ? "tier-badge tier-low" : "tier-badge";
            const estCls = e.tierEstimado ? " is-est" : "";
            const title = tituloTierEstimado(e);
            const tierHtml = e.tier !== undefined
              ? `<span class="${tierCls}${estCls}"${title ? ` title="${escHtml(title)}"` : ""}>T${e.tier}</span>`
              : '<span class="c-muted">—</span>';
            const rangoTxt = formatearRangos(e.rangos) || "—";
            const lado = e.afijo === "prefix" ? ladoHtml("Prefix") : e.afijo === "suffix" ? ladoHtml("Suffix") : "";
            const deCuantos = e.totalTiers
              ? `<span class="craft-de-tiers" title="${tx`Tiers que admite a este nivel de item`}">/${e.totalTiers}</span>`
              : `<span class="c-muted" title="${tx`No encontrado en el pool`}">?</span>`;
            return `
              <tr>
                <td class="c-mod">${lado}<span class="craft-mod-txt${claseMod(e.mod)}">${escHtml(e.mod.texto)}</span>${marcasEquipado(e.mod.texto, ref, mods, it.mods.indexOf(e.mod), nImplicitos).despues}${fractTag}</td>
                <td class="craft-tier">${tierHtml}${deCuantos}</td>
                <td class="ta-r num">${escHtml(rangoTxt)}</td>
              </tr>
            `;
          })
          .join("") + (faltan ? `<tr><td colspan="3">${faltan}</td></tr>` : "");
      }
    }

    const grupos = gruposDisponibles(c);

    if (grupos.length === 0) {
      if (controlsEl) {
        controlsEl.hidden = true;
        controlsEl.innerHTML = "";
      }
      if (currBody) {
        currBody.innerHTML = `<tr><td colspan="4" class="ta-c c-muted" style="padding: 14px;">${tx`No hay mods disponibles en el pool para este item.`}</td></tr>`;
      }
      return;
    }

    const elegido = grupos.find((g) => claveGrupo(g) === realCraftGrupo) ?? grupos[0];
    realCraftGrupo = claveGrupo(elegido);
    const tierMin = Math.min(Math.max(1, realCraftTierMin), elegido.totalTiers);
    realCraftTierMin = tierMin;

    if (controlsEl) {
      const prefijos = grupos.filter((g) => g.tipo === "Prefix");
      const sufijos = grupos.filter((g) => g.tipo === "Suffix");
      const opcionGrupo = (g) => `<option value="${escHtml(claveGrupo(g))}" ${g === elegido ? "selected" : ""}>${escHtml(g.etiqueta)}${g.fuente ? ` · ${escHtml(textoFuente(g.fuente))}` : ""}</option>`;
      const optsGrupo = [
        prefijos.length
          ? `<optgroup label="${tx`Prefijos`}">${prefijos.map(opcionGrupo).join("")}</optgroup>`
          : "",
        sufijos.length
          ? `<optgroup label="${tx`Sufijos`}">${sufijos.map(opcionGrupo).join("")}</optgroup>`
          : "",
      ].join("");
      const optsTier = elegido.tiers
        .map((t) => {
          const label = t.tier === 1
            ? `T1${t.rangoTexto ? ` (${t.rangoTexto})` : ""}`
            : `T1–T${t.tier}${t.rangoTexto ? ` (${t.rangoTexto})` : ""}`;
          return `<option value="${t.tier}" ${t.tier === tierMin ? "selected" : ""}>${escHtml(label)}</option>`;
        })
        .join("");

      controlsEl.hidden = false;
      controlsEl.innerHTML = `
        <label class="craft-control-field is-mod">
          <span>${tx`Mod`}</span>
          <select id="craft-real-grupo">${optsGrupo}</select>
        </label>
        <label class="craft-control-field">
          <span>${tx`Peor tier`}</span>
          <select id="craft-real-tier">${optsTier}</select>
        </label>
      `;

      document.getElementById("craft-real-grupo")?.addEventListener("change", (ev) => {
        realCraftGrupo = ev.target.value;
        const g = grupos.find((x) => claveGrupo(x) === realCraftGrupo);
        if (g) realCraftTierMin = Math.min(realCraftTierMin, g.totalTiers);
        renderCrafteoReal();
      });
      document.getElementById("craft-real-tier")?.addEventListener("change", (ev) => {
        realCraftTierMin = Math.max(1, Number(ev.target.value) || 1);
        renderCrafteoReal();
      });
    }

    if (currBody) {
      if (it.corrupto) {
        currBody.innerHTML = `<tr><td colspan="4" class="ta-c c-bad" style="padding: 14px;">${tx`Item corrupto: no admite crafteo.`}</td></tr>`;
        return;
      }
      const ninja = controladorReal?.obtenerNinja();
      const metodos = metodosParaObjetivo(c, { grupo: elegido.grupo, tipo: elegido.tipo, tierMin }, (n) => precioMoneda(n, ninja));
      if (metodos.length === 0) {
        currBody.innerHTML = `<tr><td colspan="4" class="ta-c c-muted" style="padding: 14px;">${tx`Ningún material da este mod en el estado actual del item. En Planificador tienes la ruta para llegar a él.`}</td></tr>`;
        return;
      }
      currBody.innerHTML = filasMetodosHtml(metodos, {
        icono: (n) => iconoMonedaCraft(n, 26),
        coste: (v) => (ninja ? precioConIcono(ninja.divisas.formatear(v)) : '<span class="c-muted">—</span>'),
        todos: realCraftTodos,
      });
      document.getElementById("craft-real-todos")?.addEventListener("click", () => {
        realCraftTodos = !realCraftTodos;
        renderCrafteoReal();
      });
    }
  }

  document.querySelectorAll("#craft-goal-chips .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const pressed = chip.getAttribute("aria-pressed") === "true";
      const activeCount = document.querySelectorAll("#craft-goal-chips .chip[aria-pressed='true']").length;
      if (pressed && activeCount <= 1) return;
      chip.setAttribute("aria-pressed", String(!pressed));
      renderCraftPlanner();
    });
  });

  /* =======================================================================
     VISTA 4: STASH (GRÁFICO SVG INLINE Y CAPTURA F8)
     ======================================================================= */
  function renderStashChart() {
    const xStart = 60, xEnd = 735, yTop = 20, yBottom = 170, maxVal = 200;
    const stepX = (xEnd - xStart) / (STASH_HISTORY.length - 1);

    const coords = STASH_HISTORY.map((pt, i) => ({
      day: pt.day,
      val: pt.val,
      delta: i === 0 ? pt.val : pt.val - STASH_HISTORY[i - 1].val,
      x: xStart + i * stepX,
      y: yBottom - (pt.val / maxVal) * (yBottom - yTop)
    }));

    const polyStr = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaStr = `M ${coords[0].x.toFixed(1)},${yBottom} L ` +
      coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L ") +
      ` L ${coords[coords.length - 1].x.toFixed(1)},${yBottom} Z`;

    document.getElementById("chart-line").setAttribute("points", polyStr);
    document.getElementById("chart-area").setAttribute("d", areaStr);

    const pointsG = document.getElementById("chart-points");
    const labelsG = document.getElementById("chart-xlabels");
    pointsG.innerHTML = "";
    labelsG.innerHTML = "";

    const readout = document.getElementById("chart-hover-readout");

    coords.forEach((p, idx) => {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", p.x.toFixed(1));
      circle.setAttribute("cy", p.y.toFixed(1));
      circle.setAttribute("r", idx === coords.length - 1 ? "4.5" : "3.5");
      circle.setAttribute("fill", idx === coords.length - 1 ? "#FFFF77" : "#1A130C");
      circle.setAttribute("stroke", "#C8A86B");
      circle.setAttribute("stroke-width", "1.6");
      circle.style.cursor = "pointer";
      circle.addEventListener("mouseenter", () => {
        readout.innerHTML = precioConIcono(tx`Día ${p.day} · ${fmtComma(p.val)} div (+${fmtComma(p.delta)} div)`);
      });
      pointsG.appendChild(circle);

      if (p.day === 1 || p.day % 2 === 0 || p.day === 14) {
        const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
        txt.setAttribute("x", p.x.toFixed(1));
        txt.setAttribute("y", "189");
        txt.textContent = "D" + p.day;
        labelsG.appendChild(txt);
      }
    });
  }

  function renderStashTabs() {
    document.getElementById("stash-tabs-body").innerHTML = STASH_TABS.map((t) => {
      const isNeg = t.delta.startsWith("-");
      return `
        <tr class="${t.id === selectedStashId ? "is-selected" : ""}" data-stash-id="${t.id}" style="cursor: pointer;">
          <td style="color: var(--text-strong); font-weight: 600;">${escHtml(t.name)}</td>
          <td class="c-muted">${escHtml(t.type)}</td>
          <td class="ta-r c-rare num" style="font-weight: 600;">${precioConIcono(`${fmtComma(t.value)} div`)}</td>
          <td class="ta-r num ${isNeg ? "c-bad" : "c-good"}">${precioConIcono(t.delta)}</td>
          <td class="ta-r c-muted">${escHtml(t.captured)}</td>
        </tr>
      `;
    }).join("");

    document.querySelectorAll("#stash-tabs-body tr").forEach((row) => {
      row.addEventListener("click", () => {
        selectedStashId = row.dataset.stashId;
        renderStashTabs();
      });
    });
  }

  function triggerStashCapture() {
    if (esTauri) return;
    const tab = STASH_TABS.find((t) => t.id === selectedStashId) || STASH_TABS[0];
    tab.captured = tx("hace unos segundos");
    renderStashTabs();
    showToast(tx`Pestaña «${tab.name}» (datos de ejemplo).`);
  }

  document.getElementById("btn-capture-stash").addEventListener("click", triggerStashCapture);

  function formatearFechaCortaStash(iso) {
    if (!iso || typeof iso !== "string") return "";
    return fechaCorta(diaLocal(iso) || iso);
  }

  function formatearFechaLargaStash(iso) {
    if (!iso || typeof iso !== "string") return "";
    return fechaLarga(diaLocal(iso) || iso);
  }

  function divisaPrimariaActual() {
    return controladorReal?.obtenerNinja()?.divisas?.primaria || realStash?.valoracion?.divisaPrimaria || "divine";
  }

  function formatearEnPrimaria(valor) {
    const prim = divisaPrimariaActual();
    return `${redondear(valor)} ${abreviar(prim)}`;
  }

  function precioListadoHtml(precio) {
    const entrada = iconosCargados().get(precio.divisa);
    const nombre = entrada?.texto || DIVISA_NOMBRE[precio.divisa] || precio.divisa;
    return cantidadHtml(redondear(precio.cantidad), abreviar(precio.divisa), nombre, urlIconoSegura(entrada?.url) ?? ICONOS[nombre]);
  }

  function iconoListadoStash(item, tamano = 32) {
    const url = urlIconoPermitida(item.icono) ||
      (item.nombre && ICONOS[item.nombre]) ||
      (item.base && ICONOS[item.base]);
    const alt = escHtml(item.nombre || item.base || "Item");
    if (!url) {
      return `<span class="item-slot is-empty" style="width:${tamano}px;height:${tamano}px" title="${alt}" aria-label="${alt}"></span>`;
    }
    const imgSize = Math.max(12, tamano - 8);
    return `<span class="item-slot" style="width:${tamano}px;height:${tamano}px"><img src="${escHtml(url)}" alt="${alt}" data-empty-title="${alt}" loading="lazy" width="${imgSize}" height="${imgSize}"></span>`;
  }

  function renderHomeWealthReal() {
    if (!esTauri) return;
    const totalEl = document.getElementById("home-wealth-total");
    const deltaEl = document.getElementById("home-wealth-delta");
    const subEl = document.getElementById("home-wealth-sub");
    const chartBox = document.getElementById("home-wealth-chart-box");
    if (!totalEl || !deltaEl || !subEl || !chartBox) return;

    const historico = realStash?.historico ?? [];
    const ligaTrade = realStash?.ligaTrade || "";

    if (historico.length === 0) {
      totalEl.textContent = "—";
      deltaEl.className = "tag";
      deltaEl.textContent = tx("Sin lecturas");
      subEl.textContent = ligaTrade
        ? tx`${ligaTrade} · Lee una pestaña del stash en el juego o pulsa «Actualizar» en Patrimonio.`
        : tx("Lee una pestaña del stash en el juego o pulsa «Actualizar» en Patrimonio.");
      chartBox.innerHTML = `<div class="empty-item-box" style="padding: 16px 8px;">${tx`El gráfico aparecerá tras tu primera lectura.`}</div>`;
      return;
    }

    const ultimo = historico[historico.length - 1];
    totalEl.innerHTML = precioConIcono(formatearEnPrimaria(ultimo.total));

    if (historico.length >= 2) {
      pintarCambioStash(deltaEl, historico);
    } else {
      deltaEl.className = "tag num";
      deltaEl.textContent = tx("1 día registrado");
    }

    const partesSub = [tx`Última lectura: ${formatearFechaLargaStash(ultimo.fecha)}`];
    if (ligaTrade) partesSub.push(ligaTrade);
    if (realStash?.valoracion) {
      const nTabs = realStash.valoracion.pestañas.length;
      partesSub.push(`${nTabs} ${nTabs === 1 ? tx("pestaña") : tx("pestañas")}`);
    }
    subEl.textContent = partesSub.join(" · ");

    const serie = serieHistoricoStash(historico);
    const prim = abreviar(divisaPrimariaActual());
    const etiqueta = `${historico.length} ${historico.length === 1 ? tx("día") : tx("días")} · ${redondear(ultimo.total)} ${prim}`;
    const spark = serie ? svgSparkline(serie, etiqueta, 320, 76) : "";
    const readout = historico.length >= 2
      ? tx`Histórico (${historico.length} días): ${redondear(historico[0].total)} → ${redondear(ultimo.total)} ${prim}`
      : tx`Registro del ${formatearFechaCortaStash(ultimo.fecha)}: ${redondear(ultimo.total)} ${prim}`;

    chartBox.innerHTML = `
      <div class="home-wealth-spark">${spark}</div>
      <div class="c-muted num" style="font-size: var(--fs-sm); text-align: right;">${precioConIcono(readout)}</div>
    `;
  }

  /** Etiqueta con lo que ha cambiado el total desde el día anterior que hay guardado. */
  function pintarCambioStash(el, historico) {
    const [anterior, ultimo] = historico.slice(-2);
    const diff = ultimo.total - anterior.total;
    const [simbolo, cls] = diff > 0.005 ? ["▲", " tag-good"] : diff < -0.005 ? ["▼", " tag-bad"] : ["=", ""];
    const pct = cls && anterior.total > 0 ? ` (${formatearCambio((diff / anterior.total) * 100)})` : "";
    el.className = `tag num${cls}`;
    el.innerHTML = cls ? precioConIcono(`${simbolo} ${formatearEnPrimaria(Math.abs(diff))}${pct}`) : simbolo;
    el.title = tx`Cambio desde el ${formatearFechaLargaStash(anterior.fecha)}`;
  }

  /** De dónde sale una pestaña: leída en el juego (pantalla) o pública del trade (etiqueta de precio). */
  function origenStash(p) {
    const icono = (trazo, titulo) => `<span class="stash-origen" role="img" title="${titulo}" aria-label="${titulo}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazo}</svg></span>`;
    const pantalla = '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/>';
    const precio = '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.2"/>';
    if (!p.captura) return icono(precio, tx`Pestaña pública del trade`);
    return icono(pantalla, tx`Leída en el juego`)
      + (p.captura.publica ? icono(precio, tx`Sin lo que ya vendes en «${escHtml(p.captura.publica)}»`) : "");
  }

  function haceTiempoStash(iso) {
    const edad = haceCuanto(iso);
    return edad === tx("ahora") ? tx("ahora") : tx`hace ${edad}`;
  }

  /** Un valor de la divisa primaria, en la moneda menor si no llega a una unidad (casi todo vale mucho menos de 1 div). */
  function formatearStash(valor) {
    return controladorReal?.obtenerNinja()?.divisas.formatear(valor) ?? formatearEnPrimaria(valor);
  }

  /** Gráfica del patrimonio: día y valor de cada punto; al pasar por encima, el cambio desde el día anterior. */
  /** Como `redondear`, pero sin dejar en 0 lo muy pequeño (un exalted en divines). */
  const cifraGrafica = (v) => v && Math.abs(v) < 0.1 ? Number(v.toPrecision(2)).toLocaleString(LOCAL, { maximumFractionDigits: 6 }) : redondear(v);

  function graficoDiasHtml(historico, dir, formatear = formatearEnPrimaria) {
    const { puntos, marcas } = graficoDias(historico.map((e) => ({ dia: diaLocal(e.fecha) || e.fecha, total: e.total })));
    const pc = (n) => `${(n * 100).toFixed(2)}%`;
    const linea = puntos.map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(" ");
    const resumen = puntos.map((p) => `${fechaCorta(p.dia)}: ${formatear(p.total)}`).join("; ");
    return `
      <div class="graf-plano ${dir}" role="img" aria-label="${escHtml(resumen)}">
        ${marcas.map((m) => `<div class="graf-marca" style="top:${pc(m.y)}"><span>${escHtml(cifraGrafica(m.valor))}</span></div>`).join("")}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points="0,100 ${linea} 100,100"/>
          <polyline points="${linea}"/>
        </svg>
        ${puntos.map((p, i) => {
          const dif = i ? p.total - puntos[i - 1].total : 0;
          const cambio = dif ? ` <span class="${dif > 0 ? "c-good" : "c-bad"}">${dif > 0 ? "▲" : "▼"} ${escHtml(cifraGrafica(Math.abs(dif)))}</span>` : "";
          const ancho = p.hasta - p.desde;
          return `<div class="graf-dia" style="left:${pc(p.desde)};width:${pc(ancho)};--x:${pc((p.x - p.desde) / ancho)};--yn:${p.y.toFixed(4)}">
            <i></i>
            ${p.conValor ? `<span class="graf-valor${p.abajo ? " is-abajo" : ""}">${precioConIcono(formatear(p.total))}</span>` : ""}
            ${p.conDia ? `<span class="graf-fecha">${escHtml(fechaCorta(p.dia))}</span>` : ""}
            <span class="graf-detalle">${escHtml(fechaCorta(p.dia))} · ${precioConIcono(formatear(p.total))}${cambio}</span>
          </div>`;
        }).join("")}
      </div>`;
  }

  /** Fila de un hueco con los campos para completarlo o, con `editar`, para cambiar el nombre que se le puso. */
  // Imagen del hueco tal como se ve en el juego (RGB de 48×48 en base64).
  const imagenesHueco = new Map();
  function imagenHuecoHtml(b64) {
    if (!imagenesHueco.has(b64)) {
      const rgb = decodificarBase64(b64);
      const lado = LADO_IMAGEN_STASH;
      if (rgb.length !== lado * lado * 3) return "";
      const lienzo = document.createElement("canvas");
      lienzo.width = lienzo.height = lado;
      const ctx = lienzo.getContext("2d");
      const datos = ctx.createImageData(lado, lado);
      for (let i = 0; i < lado * lado; i++) {
        datos.data.set([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], 255], i * 4);
      }
      ctx.putImageData(datos, 0, 0);
      imagenesHueco.set(b64, lienzo.toDataURL());
    }
    return `<img class="stash-hueco-img" src="${imagenesHueco.get(b64)}" alt="${tx`Lo que hay en el hueco`}">`;
  }

  function filaDudosaStash(it, editar = false) {
    const { id, falta, imagen, posibles } = it.casilla;
    const vista = imagen ? imagenHuecoHtml(imagen) : "";
    const pideNombre = editar || falta.includes("nombre");
    const pideCantidad = falta.includes("cantidad");
    const conocido = it.nombre === tx("Objeto sin identificar") ? "" : it.nombre;
    const [x, y] = id.split(",").map(Number);
    const lugar = tx`hueco ${x < 330 ? tx("de la izquierda") : x < 550 ? tx("del centro") : tx("de la derecha")}, ${y < 450 ? tx("arriba") : y < 720 ? tx("a media altura") : tx("abajo")}`;
    return `
      <tr>
        <td colspan="4">
          <form class="stash-corregir" data-casilla="${escHtml(id)}">
            ${vista || (editar ? "" : `<span class="tag tag-warn">?</span>`)}
            ${pideNombre
              ? `<span class="stash-objeto"><span class="stash-objeto-ico">${conocido ? iconoListadoStash(it, 26) : ""}</span><input type="text" name="nombre" role="combobox" aria-expanded="false" aria-controls="stash-objeto-menu" aria-autocomplete="list" autocomplete="off" spellcheck="false" value="${escHtml(conocido)}" placeholder="${!editar && posibles?.length > 1 ? tx`¿Cuál de estos es?` : tx`¿Qué objeto es?`}" aria-label="${tx`Objeto`}" required><span class="desp-chev" aria-hidden="true">˅</span></span>`
              : `<strong>${escHtml(it.nombre)}</strong>`}
            ${pideCantidad
              ? `<input type="number" name="cantidad" min="1" step="1" placeholder="${tx`Cantidad`}" aria-label="${tx`Cantidad`}" required>`
              : `<span class="num">× ${it.cantidad.toLocaleString(LOCAL)}</span>`}
            <button type="submit">${pideNombre && conocido && !editar ? tx("Confirmar") : tx("Guardar")}</button>
            ${editar ? `<button type="button" class="btn-link" data-editar-stash="" title="${tx`Cancelar`}" aria-label="${tx`Cancelar`}">✕</button>` : ""}
            ${vista || editar ? "" : `<span class="stash-item-base">${escHtml(lugar)}</span>`}
          </form>
        </td>
      </tr>`;
  }

  /** El total de Patrimonio, abreviado, junto a su nombre en el menú lateral; el completo sale al apuntar. */
  function ponerTotalEnMenu(total) {
    const el = document.getElementById("nav-badge-stash");
    el.hidden = total === undefined;
    if (total === undefined) {
      el.textContent = "";
      el.removeAttribute("title");
      return;
    }
    const prim = divisaPrimariaActual();
    const nombre = DIVISA_NOMBRE[abreviar(prim)] || prim;
    el.innerHTML = cantidadHtml(redondearCorto(total), abreviar(prim), nombre, urlDivisa(nombre));
    el.querySelector("img")?.removeAttribute("title"); // manda el de la etiqueta, con la cifra entera
    el.title = tx`Valor total: ${formatearEnPrimaria(total)}`;
  }

  function renderStashReal() {
    if (!esTauri) return;
    const $ = (id) => document.getElementById(id);
    const st = realStash || { estado: "reposo", ligaTrade: "", cuentaPoe: "", historico: [] };
    const historico = st.historico || [];
    const ultimo = historico[historico.length - 1];
    const val = st.valoracion;
    const leyendo = st.estado === "leyendo";
    const divisas = controladorReal?.obtenerNinja()?.divisas;

    $("stash-view-sub").textContent = st.ligaTrade ? tx`Liga ${st.ligaTrade}` : tx("Sin liga");

    const inputEl = $("stash-account-input");
    if (document.activeElement !== inputEl && inputEl.value !== (st.cuentaPoe || "")) inputEl.value = st.cuentaPoe || "";
    inputEl.disabled = leyendo;

    const btnEl = $("btn-refresh-stash");
    btnEl.disabled = leyendo;
    if (leyendo) {
      const { leidos = 0, total = 0 } = st.progreso ?? {};
      const label = total > 0 ? tx`Leyendo ${leidos}/${total}…` : tx("Buscando listados…");
      btnEl.innerHTML = `<span class="trade-spinner" aria-hidden="true"></span><span>${escHtml(label)}</span>`;
    } else {
      btnEl.textContent = tx("Actualizar");
    }

    // Total, equivalente, cambio y lo que se queda fuera de la suma.
    const total = val ? val.total : ultimo?.total;
    $("stash-real-total").innerHTML = total === undefined ? "—" : precioConIcono(formatearEnPrimaria(total));
    ponerTotalEnMenu(ultimo || val?.pestañas.length ? total : undefined);
    const tasaSec = divisas?.tasas?.get(divisas.menor);
    $("stash-real-secondary").innerHTML = total !== undefined && tasaSec > 0 && divisas.menor !== divisas.primaria
      ? precioConIcono(`≈ ${redondear(total * tasaSec)} ${abreviar(divisas.menor)}`)
      : "";
    const deltaEl = $("stash-real-delta");
    deltaEl.hidden = historico.length < 2;
    if (historico.length >= 2) pintarCambioStash(deltaEl, historico);
    const dudosos = val ? val.pestañas.reduce((s, p) => s + (p.captura?.dudosos ?? 0), 0) : 0;
    $("stash-real-dudosos").hidden = !dudosos;
    $("stash-real-dudosos").textContent = `? ${dudosos}`;
    const sinPrecio = val?.sinValorar ?? 0;
    $("stash-real-sin-precio").hidden = !sinPrecio;
    $("stash-real-sin-precio").textContent = `— ${sinPrecio}`;
    $("stash-real-status").textContent = val
      ? (st.actualizado ? tx`Actualizado a las ${st.actualizado}` : tx("Últimas lecturas guardadas"))
      : (ultimo ? tx`Último total guardado: ${formatearFechaLargaStash(ultimo.fecha)}` : "");

    const alertsEl = $("stash-real-alerts");
    alertsEl.innerHTML = [
      st.error ? `<div class="stash-alert is-error">${escHtml(st.error)}</div>` : "",
      st.avisoLimite ? `<div class="stash-alert is-warn">${escHtml(st.avisoLimite)}</div>` : "",
    ].join("");
    alertsEl.hidden = !alertsEl.innerHTML;

    // Evolución: con un solo día no hay nada que comparar y el total ya está arriba.
    const serie = historico.length >= 2 ? serieHistoricoStash(historico) : undefined;
    $("stash-real-chart").hidden = !serie;
    if (serie) {
      $("stash-real-chart-readout").textContent = tx`Desde el ${formatearFechaCortaStash(historico[0].fecha)}: ${formatearCambio(serie.cambio)}`;
      $("stash-real-spark").innerHTML = graficoDiasHtml(historico, tendencia(serie.cambio));
    }

    // Tabla por pestaña y lista de items de la pestaña seleccionada
    const hayPestanas = Boolean(val?.pestañas.length);
    $("stash-real-grid").hidden = !hayPestanas;
    $("stash-real-vacio").hidden = hayPestanas;
    if (!hayPestanas) {
      $("stash-real-vacio").textContent = val && st.fechaPublicas
        ? tx`No se encontraron items con precio en pestañas públicas para «${st.cuentaPoe}» en ${st.ligaTrade}.`
        : tx("Abre una pestaña del stash en el juego, o introduce tu cuenta (Nombre#1234) y pulsa «Actualizar».");
      return;
    }

    // Una pestaña pública y una leída en el juego pueden llamarse igual.
    const claveTab = (p) => (p.captura ? `captura:${p.captura.id}` : `publica:${p.nombre}`);
    const pestanaActiva = val.pestañas.find((p) => claveTab(p) === selectedRealStashTab) || val.pestañas[0];
    selectedRealStashTab = claveTab(pestanaActiva);

    const tabsBodyEl = $("stash-real-tabs-body");
    const conFoco = tabsBodyEl.contains(document.activeElement);
    tabsBodyEl.innerHTML = val.pestañas
      .map((p, idx) => {
        const fecha = p.captura?.fecha ?? st.fechaPublicas;
        const faltan = p.captura?.dudosos
          ? ` <span class="c-warn" title="${tx`Huecos sin contar: complétalos en su pestaña`}">? ${p.captura.dudosos}</span>`
          : "";
        return `
          <tr class="${p === pestanaActiva ? "is-selected" : ""}" data-real-stash-idx="${idx}" tabindex="0" aria-current="${p === pestanaActiva}" style="cursor: pointer;">
            <td style="color: var(--text-strong); font-weight: 600;">${escHtml(p.nombre)}
              <div class="stash-item-base num">${origenStash(p)}${fecha ? escHtml(haceTiempoStash(fecha)) : ""}${faltan}</div></td>
            <td class="ta-r num c-muted">${p.items.length}</td>
            <td class="ta-r num c-rare" style="font-weight: 600;">${p.valor > 0 ? precioConIcono(formatearStash(p.valor)) : '<span class="c-muted">—</span>'}</td>
          </tr>
        `;
      })
      .join("");
    if (conFoco) tabsBodyEl.querySelector("tr.is-selected")?.focus();

    $("stash-real-items-title").textContent = pestanaActiva.nombre;
    $("btn-quitar-captura").hidden = !pestanaActiva.captura;

    // No se repinta la lista mientras se está escribiendo en ella.
    const itemsBodyEl = $("stash-real-items-body");
    if (itemsBodyEl.contains(document.activeElement) && document.activeElement?.tagName === "INPUT") return;

    // Los huecos por completar van recogidos tras un botón para que la lista empiece por lo que ya se conoce.
    const faltantes = pestanaActiva.items.filter((it) => it.casilla?.falta.length);
    const abiertos = faltantesStashAbiertos === selectedRealStashTab;
    const filasFaltantes = faltantes.length
      ? `<tr><td colspan="4"><button type="button" data-faltantes-stash aria-expanded="${abiertos}">${abiertos ? tx`Ocultar los que faltan (${faltantes.length})` : tx`Añadir los que faltan (${faltantes.length})`}</button></td></tr>${abiertos ? faltantes.map((it) => filaDudosaStash(it)).join("") : ""}`
      : "";
    const sinPrecioHtml = `<span class="c-muted" title="${tx`Sin precio en poe.ninja`}">—</span>`;

    itemsBodyEl.innerHTML = filasFaltantes + pestanaActiva.items
      .filter((it) => !it.casilla?.falta.length)
      .map((it) => {
        if (it.casilla && stashEditando === `${selectedRealStashTab}|${it.casilla.id}`) return filaDudosaStash(it, true);
        const rCls = it.rareza ? rarityColorClass(it.rareza) : "";
        const baseVisible = it.base && it.base !== it.nombre
          ? `<div class="stash-item-base">${escHtml(it.base)}</div>`
          : "";
        const editar = it.casilla?.nombrePuesto
          ? ` <button type="button" class="btn-link" data-editar-stash="${escHtml(it.casilla.id)}" title="${tx`No es este objeto: cambiar`}" aria-label="${tx`No es este objeto: cambiar`}">✎</button>`
          : "";
        // Lo que está a la venta conserva la divisa que le pusiste; lo leído en el juego va a precio de poe.ninja.
        const unidad = !it.casilla
          ? precioListadoHtml(it.precio)
          : it.valorPrimaria === undefined ? sinPrecioHtml : precioConIcono(formatearStash(it.precio.cantidad));
        const totalHtml = it.valorPrimaria === undefined ? sinPrecioHtml : precioConIcono(formatearStash(it.valorPrimaria));
        const varias = it.cantidad > 1;
        const publicado = !it.casilla && it.indexado ? ` title="${tx`A la venta ${escHtml(haceTiempoStash(it.indexado))}`}"` : "";
        return `
          <tr${publicado}>
            <td>
              <span class="item-cell">
                ${iconoListadoStash(it, 32)}
                <span style="min-width: 0;">
                  <div class="stash-item-name ${rCls}">${escHtml(it.nombre)}${editar}</div>
                  ${baseVisible}
                </span>
              </span>
            </td>
            <td class="ta-r num">${it.casilla?.aproximada ? "≈ " : ""}${it.cantidad.toLocaleString(LOCAL)}</td>
            <td class="ta-r num c-muted">${varias ? unidad : ""}</td>
            <td class="ta-r num c-rare" style="font-weight: 600;">${varias ? totalHtml : unidad}</td>
          </tr>
        `;
      })
      .join("");
  }

  function elegirPestanaStash(e) {
    const fila = e.target.closest("tr[data-real-stash-idx]");
    const tab = fila && realStash?.valoracion?.pestañas[Number(fila.dataset.realStashIdx)];
    if (!tab) return;
    selectedRealStashTab = tab.captura ? `captura:${tab.captura.id}` : `publica:${tab.nombre}`;
    stashEditando = "";
    renderStashReal();
    document.getElementById("stash-real-items-body").closest(".table-wrap").scrollTop = 0;
  }
  document.getElementById("stash-real-tabs-body")?.addEventListener("click", elegirPestanaStash);
  document.getElementById("stash-real-tabs-body")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    elegirPestanaStash(e);
  });

  document.getElementById("btn-quitar-captura")?.addEventListener("click", () => {
    if (selectedRealStashTab.startsWith("captura:")) controladorReal?.quitarCapturaStash(selectedRealStashTab.slice("captura:".length));
  });

  const itemsStash = document.getElementById("stash-real-items-body");
  if (itemsStash) {
    iniciarCampoObjeto(itemsStash, {
      todos: () => controladorReal?.obtenerNinja()?.todosLosExchange() ?? [],
      pestana: () => selectedRealStashTab.slice("captura:".length),
      posibles: (casilla) => realStash?.valoracion?.pestañas
        .find((p) => p.captura && `captura:${p.captura.id}` === selectedRealStashTab)?.items
        .find((it) => it.casilla?.id === casilla)?.casilla.posibles ?? [],
      icono: (o) => iconoListadoStash(o, 26),
    });
  }
  itemsStash?.addEventListener("click", (e) => {
    const editar = e.target.closest("[data-editar-stash]");
    if (editar) {
      const id = editar.dataset.editarStash;
      stashEditando = id ? `${selectedRealStashTab}|${id}` : "";
      renderStashReal();
      if (id) document.querySelector(`.stash-corregir[data-casilla="${CSS.escape(id)}"] input`)?.select();
      return;
    }
    if (!e.target.closest("[data-faltantes-stash]")) return;
    faltantesStashAbiertos = faltantesStashAbiertos === selectedRealStashTab ? "" : selectedRealStashTab;
    renderStashReal();
    document.querySelector("[data-faltantes-stash]")?.focus();
  });

  document.getElementById("stash-real-items-body")?.addEventListener("submit", (e) => {
    const form = e.target.closest(".stash-corregir");
    if (!form || !selectedRealStashTab.startsWith("captura:")) return;
    e.preventDefault();
    const datosForm = new FormData(form);
    const nombre = String(datosForm.get("nombre") ?? "").trim();
    const cantidad = Number(datosForm.get("cantidad") ?? 0);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    stashEditando = "";
    const guardada = controladorReal?.corregirCasillaStash(selectedRealStashTab.slice("captura:".length), form.dataset.casilla, {
      ...(nombre ? { nombre } : {}),
      ...(cantidad > 0 ? { cantidad } : {}),
    });
    if (guardada === false) showToast(tx("No se ha podido guardar: vuelve a leer la pestaña del stash y prueba otra vez."));
  });

  // «Tu tienda»: los precios de poe.ninja se cargan al abrirla; al trade solo se va con sus botones.
  let tiendaVista = null;
  let tiendaAbierta = false;
  /** Los precios con los que se compara. Al cambiar de liga o refrescarlos son otros y hay que esperar a que estén. */
  let ninjaTienda;
  let cargandoTienda = false;
  function pintarTienda() {
    if (!tiendaAbierta) return;
    tiendaVista?.pintar();
    if (!cargandoTienda && controladorReal?.obtenerNinja() !== ninjaTienda) void cargarTienda();
  }
  async function cargarTienda() {
    cargandoTienda = true;
    try {
      await controladorReal?.cargarPrecios();
    } catch (e) {
      console.warn(e);
    } finally {
      ninjaTienda = controladorReal?.obtenerNinja();
      cargandoTienda = false;
      pintarTienda();
    }
  }
  const raizTienda = document.getElementById("stash-tienda");
  if (esTauri && raizTienda) {
    tiendaVista = crearTiendaVista({
      raiz: raizTienda,
      estado: () => controladorReal?.tienda.estado() ?? { anuncios: [], buscando: [], errores: {} },
      hayLectura: () => Boolean(realStash?.fechaPublicas),
      leyendo: () => {
        if (realStash?.estado !== "leyendo") return undefined;
        const { leidos = 0, total = 0 } = realStash.progreso ?? {};
        return total > 0 ? tx`Leyendo ${leidos}/${total}…` : tx("Buscando listados…");
      },
      fecha: () => (realStash?.fechaPublicas ? haceTiempoStash(realStash.fechaPublicas) : ""),
      aviso: () => (realStash?.estado === "error" ? realStash.error : realStash?.avisoLimite),
      divisas: () => (ninjaTienda && controladorReal?.obtenerNinja() === ninjaTienda ? ninjaTienda.divisas : undefined),
      actualizar: () => void controladorReal?.actualizarStash(),
      tasar: (clave) => void controladorReal?.tienda.tasar(clave),
      tasarCaros: () => void controladorReal?.tienda.tasarCaros(),
      parar: () => controladorReal?.tienda.parar(),
      abrirUrl: (url) => controladorReal?.abrirUrl(url),
      icono: iconoListadoStash,
      colorNombre: (it) => (it.rareza ? rarityColorClass(it.rareza) : ""),
      precioHtml: precioConIcono,
      hace: haceTiempoStash,
    });
    document.getElementById("stash-subtabs")?.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-stash-tab]")?.dataset.stashTab;
      if (!tab) return;
      document.querySelectorAll("[data-stash-tab]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.stashTab === tab);
        b.setAttribute("aria-selected", String(b.dataset.stashTab === tab));
      });
      document.querySelectorAll("[data-stash-panel]").forEach((p) => p.classList.toggle("is-subtab-hidden", p.dataset.stashPanel !== tab));
      tiendaAbierta = tab === "tienda";
      pintarTienda();
    });
  }

  document.getElementById("stash-account-input")?.addEventListener("change", (e) => {
    if (!esTauri) return;
    controladorReal?.guardarCuentaPoe(e.target.value);
  });

  document.getElementById("stash-account-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!esTauri) return;
    const input = document.getElementById("stash-account-input");
    void controladorReal?.actualizarStash(input ? input.value : undefined);
  });

  /* =======================================================================
     VISTA 5: MAPAS (CHEQUEO REAL DE WAYSTONES / TABLETS + REGISTRO DE EJEMPLO)
     ======================================================================= */
  function actualizarMapasPeligroUi(nuevosIds) {
    mapasPeligroActual = nuevosIds;
    if (esTauri && controladorReal) {
      controladorReal.guardarMapasPeligro(nuevosIds);
    } else {
      guardarMapasPeligroOverlay(nuevosIds);
      renderChequeoMapa();
      renderAjustesMapas();
    }
  }

  function renderChecklistMapas(containerId, countId) {
    const container = document.getElementById(containerId);
    const countEl = document.getElementById(countId);
    if (!container) return;
    const lista = patronesEvitables();
    const activos = new Set(mapasPeligroActual);
    if (countEl) countEl.textContent = tx`${activos.size}/${lista.length} activos`;

    const vistos = buscarModsMapa(document.getElementById("mapas-evitar-buscar")?.value ?? "");
    container.innerHTML = vistos
      .map(({ patron: p, lineas }) => {
        const checked = activos.has(p.id);
        return `
          <label class="mapas-evitar-item${checked ? " is-checked" : ""}" title="${escHtml(modsDePatron(p).join("\n"))}">
            <span class="mapas-evitar-izq">
              <input type="checkbox" data-mapa-peligro-id="${escHtml(p.id)}" ${checked ? "checked" : ""}>
              <span>${escHtml(p.etiqueta)}${lineas.map((l) => `<small class="mapas-evitar-linea">${escHtml(l)}</small>`).join("")}</span>
            </span>
            <span class="mapas-evitar-cat">${escHtml(p.categoria)}</span>
          </label>
        `;
      })
      .join("") || `<div class="c-muted">${tx`Ningún mod coincide.`}</div>`;

    container.querySelectorAll("input[data-mapa-peligro-id]").forEach((input) => {
      input.addEventListener("change", (e) => {
        const id = e.target.dataset.mapaPeligroId;
        const set = new Set(mapasPeligroActual);
        if (e.target.checked) set.add(id);
        else set.delete(id);
        actualizarMapasPeligroUi([...set]);
      });
    });
  }

  document.getElementById("btn-ninguno-mapas-vista")?.addEventListener("click", () => actualizarMapasPeligroUi([]));
  document.getElementById("mapas-evitar-buscar")?.addEventListener("input", () => renderChecklistMapas("mapas-evitar-list", "mapas-evitar-count"));

  function renderBuscadorStash() {
    const caja = document.getElementById("mapas-buscador-textos");
    if (!caja) return;
    const limite = leerLimiteBuscador(leerAjustesOverlay().limiteBuscadorStash);
    document.getElementById("mapas-buscador-limite").value = String(limite);
    const textos = textosBuscadorStash(mapasPeligroActual, limite);
    caja.innerHTML = textos.length
      ? textos.map((t, i) => `<div class="mapas-buscador-texto">
          <code>${escHtml(t)}</code>
          ${textos.length > 1 ? `<span class="c-muted num">${i + 1}/${textos.length}</span>` : ""}
          <button type="button" class="btn-link" data-copiar-stash="${escHtml(t)}">${tx`Copiar`}</button>
        </div>`).join("")
      : `<div class="c-muted">${tx`Marca algún mod para crear el texto.`}</div>`;
  }

  document.getElementById("mapas-buscador-textos")?.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-copiar-stash]") : null;
    if (!b) return;
    navigator.clipboard.writeText(b.getAttribute("data-copiar-stash")).then(
      () => showToast(tx("Texto copiado: pégalo en el buscador del stash.")),
      () => showToast(tx("No se ha podido copiar.")),
    );
  });

  document.getElementById("mapas-buscador-limite")?.addEventListener("change", (e) => {
    const a = leerAjustesOverlay();
    a.limiteBuscadorStash = leerLimiteBuscador(e.target.value);
    localStorage.setItem("ajustes", JSON.stringify(a));
    renderBuscadorStash();
  });

  function renderAjustesMapas() {
    renderChecklistMapas("mapas-evitar-list", "mapas-evitar-count");
    renderBuscadorStash();
  }

  function renderChequeoMapa() {
    const bodyEl = document.getElementById("mapas-check-body");
    if (!bodyEl) return;

    let itemMapa = null;
    let horaMapa = "";
    let infoMapa = null;
    let evMapa = null;

    if (esTauri) {
      if (realMapa && realMapa.item && realMapa.mapa && realMapa.evaluacion) {
        itemMapa = realMapa.item;
        horaMapa = realMapa.hora || "";
        infoMapa = realMapa.mapa;
        evMapa = realMapa.evaluacion;
      }
    } else if (demoWaystoneItem) {
      itemMapa = demoWaystoneItem;
      infoMapa = leerMapa(demoWaystoneItem);
      evMapa = evaluarMapa(infoMapa, PATRONES_MAPA_DEFECTO, mapasPeligroActual);
    }

    if (!itemMapa || !infoMapa || !evMapa) {
      bodyEl.innerHTML = `
        <div class="empty-item-box" style="padding: 20px 14px;">
          <div style="color: var(--text-strong); font-weight: 600; margin-bottom: 4px;">${tx`Aún no has copiado ningún waystone ni tablet`}</div>
          <div>${tx`Pasa el ratón por un Waystone o Precursor Tablet en Path of Exile 2 y pulsa`} <span class="kbd">${teclaAnalizar()}</span> ${tx`para evaluar sus mods aquí y en el overlay.`}</div>
        </div>
      `;
      return;
    }

    // El símbolo del veredicto va dentro de la ficha; el menú lo lee de `data-veredicto` (ui-moderna.ts).
    const v = evMapa.veredicto;
    const palabra = escHtml(etiquetaVeredictoMapa(v));
    const detalle = [
      resumenEvaluacionMapa(evMapa) || (v !== "sin-identificar" && evMapa.mods.length ? tx("Sin mods destacados") : ""),
      horaMapa ? tx`Copiado a las ${horaMapa}` : "",
    ].filter(Boolean).join(" · ");
    const linea = `<span id="mapas-check-verdict" class="${veredictoMapaTagCls(v)} mejora-simbolo" data-veredicto="${v}" role="img" title="${palabra}" aria-label="${palabra}">${simboloVeredictoMapa(v)}</span>${detalle ? `<span class="c-muted num">${escHtml(detalle)}</span>` : ""}`;

    const cifras = formatearPropiedadesMapa(infoMapa);
    const cifrasHtml = cifras.length
      ? `<div class="mapas-cifras-row num">${cifras.map((c) =>
          `<span class="mapas-cifra-pill"><span class="c-muted">${escHtml(c.etiqueta)}</span><strong>${escHtml(c.valor)}</strong></span>`
        ).join("")}</div>`
      : "";

    const modsHtml = evMapa.mods.length
      ? `<div class="mapas-mods-list">${evMapa.mods.map((m) => {
          const ayuda = m.patrones.map((p) => p.etiqueta).join(" · ");
          return `<div class="mapas-mod-item is-${m.nivel}"${ayuda ? ` title="${escHtml(ayuda)}"` : ""}>${escHtml(m.texto)}</div>`;
        }).join("")}</div>`
      : `<div class="empty-item-box" style="padding: 12px;">${itemMapa.sinIdentificar ? tx("Identifica el mapa para ver sus mods.") : tx("Sin mods de mapa.")}</div>`;

    bodyEl.innerHTML = `
      <article class="item-card mapas-ficha" data-arte="${arteDeFicha(itemMapa)}"${attrsAdornosArte(adornosDeArte(itemMapa))}>${fichaMejoraHtml(itemMapa, linea)}</article>
      ${cifrasHtml}
      ${modsHtml}
    `;
  }

  document.getElementById("btn-reset-mapas-vista")?.addEventListener("click", () => {
    actualizarMapasPeligroUi(idsPeligroPorDefecto());
    showToast(tx("Mods de mapa a evitar restablecidos por defecto."));
  });

  /* Vista Mapas con datos reales: Client.txt (mapas, tiempos, muertes) + Patrimonio (beneficio). */
  let filtroMapasReal = "all";
  /** Mapa con el detalle del loot desplegado. */
  let lootAbierto = null;
  let inventarioTapado = false;
  function renderEstadoLoot(loot) {
    const barra = document.getElementById("mapas-loot-barra");
    const estado = document.getElementById("mapas-loot-estado");
    if (!barra || !estado) return;
    barra.hidden = false;
    const modo = leerModoLoot(leerAjustesOverlay().lecturaInventario);
    const combo = leerAtajos(leerAjustesOverlay()).atajoCaptura;
    const tecla = combo ? formatearAtajo(combo) : tx("el atajo de captura");
    if (modo === "no") estado.textContent = tx("Compara tu inventario antes y después de cada mapa.");
    else if (inventarioTapado) estado.textContent = tx("El ratón tapaba el inventario: apártalo de los objetos y repite.");
    else if (loot?.ultimaLectura) {
      const hora = new Date(loot.ultimaLectura).toLocaleTimeString(LOCAL, { hour: "2-digit", minute: "2-digit" });
      estado.textContent = tx`Última lectura a las ${hora}.`;
    } else {
      estado.textContent = modo === "auto"
        ? tx("Abre el inventario en el escondite antes de salir al mapa y al volver.")
        : tx`Abre el inventario en el escondite y pulsa ${tecla} antes de salir al mapa y al volver.`;
    }
  }
  /** Importe en la primaria con signo, pasando a exalted por debajo de 1 como el loot. */
  function conSignoLoot(v) {
    const n = Math.abs(v) < 1e-9 ? 0 : v;
    return `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatearLoot(Math.abs(n))}`;
  }
  const horaCorta = (ms) => new Date(ms).toLocaleTimeString(LOCAL, { hour: "2-digit", minute: "2-digit" });

  function renderBarraCoste(deSesion) {
    const barra = document.getElementById("mapas-coste-barra");
    if (!barra) return;
    barra.hidden = false;
    const config = leerConfigCoste();
    const poner = (id, v) => {
      const campo = document.getElementById(id);
      if (campo !== document.activeElement) campo.value = v === null ? "" : String(v);
    };
    poner("mapas-coste-waystone", config.waystone);
    poner("mapas-coste-tablets", config.tablets);
    poner("mapas-coste-usos", config.usos);
    poner("mapas-coste-moneda", config.moneda);
    document.getElementById("mapas-coste-usos-texto").textContent = config.usos === 1 ? tx("mapa") : tx("mapas");
    const porMapa = costePorMapa(config);
    document.getElementById("mapas-coste-resultado").textContent = porMapa === null
      ? tx("Sin coste: el neto no se puede calcular")
      : tx`= ${redondear(porMapa)} ${abreviar(config.moneda)} por mapa`;
    const { coste, origenCoste } = costeActualMapas();
    if (porMapa !== null && coste === null) document.getElementById("mapas-coste-resultado").textContent += ` · ${tx("Aún no hay cambio de divisas.")}`;
    const distintos = coste === null ? 0 : deSesion.filter((m) => !m.manual && m.coste !== null && m.origen !== origenCoste).length;
    const aplicar = document.getElementById("mapas-coste-aplicar");
    aplicar.hidden = !distintos;
    const n = deSesion.filter((m) => !m.manual).length;
    aplicar.textContent = n === 1 ? tx("Aplicar al mapa de la sesión") : tx`Aplicar a los ${n} mapas de la sesión`;
  }

  /** «Coste de este mapa» en el detalle: vacío es el automático. */
  function campoCosteMapa(clave, guardado) {
    if (!guardado) return `<span class="c-muted">${tx`Sin liga todavía: no se puede apuntar el coste.`}</span>`;
    const config = leerConfigCoste();
    const divisas = divisasMapas();
    const tasa = divisas ? (config.moneda === divisas.primaria ? 1 : divisas.tasas.get(config.moneda)) : undefined;
    const enMoneda = guardado.coste !== null && tasa ? Number((guardado.coste * tasa).toFixed(2)) : null;
    const valor = guardado.manual && enMoneda !== null ? enMoneda : "";
    const automatico = !guardado.manual && enMoneda !== null ? tx`automático: ${redondear(enMoneda)}` : tx("automático");
    const sinCambio = tasa ? "" : ` disabled title="${escHtml(tx("Aún no hay cambio de divisas."))}"`;
    return `<label>${tx`Coste de este mapa`}<input type="number" min="0" step="any" data-coste-mapa="${escHtml(clave)}" value="${valor}" placeholder="${escHtml(automatico)}"${sinCambio}>${abreviar(config.moneda)}</label>`;
  }

  let historicoPor = "nombre";
  function renderHistorico() {
    const cuerpo = document.getElementById("mapas-historico-body");
    if (!cuerpo) return;
    const liga = esTauri ? ligaMapas() : "";
    document.getElementById("mapas-historico-liga").textContent = liga;
    const { grupos, agrupados, sinCoste } = compararMapas(leerHistorico(), liga, esTauri ? primariaMapas() : "divine", historicoPor);
    const notas = [
      agrupados ? (agrupados === 1 ? tx("1 mapa fuera: falta la lectura que separa su loot del de otro.") : tx`${agrupados} mapas fuera: faltan las lecturas que separan el loot de cada uno.`) : "",
      sinCoste ? (sinCoste === 1 ? tx("1 mapa sin coste: no cuenta en las medias de coste y neto.") : tx`${sinCoste} mapas sin coste: no cuentan en las medias de coste y neto.`) : "",
      grupos.some((g) => g.sinSumar) ? tx("Hay loot sin precio que no se ha sumado (equipo raro, waystones): el neto real puede ser mayor.") : "",
    ].filter(Boolean).map((n) => `<div class="c-muted" style="margin-top: 6px; font-size: var(--fs-sm);">${escHtml(n)}</div>`).join("");
    const th = (texto, cls = "ta-r", ayuda = "") => `<th class="${cls}"${ayuda ? ` title="${escHtml(ayuda)}"` : ""}>${texto}</th>`;
    const importe = (v) => (v === null ? "—" : precioConIcono(formatearLoot(v)));
    const neto = (v, sufijo = "") => `<td class="ta-r num ${v === null ? "c-muted" : claseSigno(v)}">${v === null ? "—" : precioConIcono(`${conSignoLoot(v)}${sufijo}`)}</td>`;
    cuerpo.innerHTML = (grupos.length
      ? `<div class="table-wrap"><table class="poe-table"><thead><tr>${th(historicoPor === "nivel" ? tx("Nivel") : tx("Mapa"), "")}${th(tx("Medidos"))}${th(tx("Tiempo"))}${th(tx("Loot medio"))}${th(tx("Coste medio"))}${th(tx("Neto medio"))}${th(tx("Neto/h"), "ta-r", tx("Por hora dentro del mapa"))}</tr></thead><tbody>${grupos.map((g) => `<tr${g.fiable ? "" : ` class="mapas-pocos-datos" title="${escHtml(tx("Pocos datos: hacen falta 3 mapas medidos y con coste para fiarse."))}"`}>
          <td>${escHtml(g.grupo)}</td>
          <td class="ta-r num">${g.medidos}</td>
          <td class="ta-r num">${minutosSegundos(g.segundos)}</td>
          <td class="ta-r num">${importe(g.loot)}</td>
          <td class="ta-r num">${importe(g.coste)}</td>
          ${neto(g.neto)}
          ${neto(g.netoHora, "/h")}
        </tr>`).join("")}</tbody></table></div>`
      : `<div class="empty-item-box" style="padding: 14px;">${tx`Aún no hay mapas medidos en esta liga. Activa «Registrar el loot» en Sesión del Atlas y pon el coste por mapa.`}</div>`) + notas;
  }

  function renderVistaMapasReal() {
    if (!esTauri) return;
    for (const id of ["mapas-demo-tag", "mapas-tabla-demo-tag"]) document.getElementById(id)?.remove();
    const resumen = sesionRust ? resumirSesion(sesionRust) : null;
    const mapas = sesionRust ? mapasDeSesion(sesionRust) : [];
    const lectura = lecturaPatrimonioActual();
    const ben = resumen
      ? calcularBeneficio(leerBase(localStorage), sesionRust.sesion.inicio, realStash?.ligaTrade || "", lectura?.total, lectura ? Date.parse(lectura.fecha) : Date.now())
      : { valor: null, porHora: null };
    const loot = lootActual();
    renderEstadoLoot(loot);
    const liga = ligaMapas();
    const porClave = new Map(leerHistorico().filter((m) => m.liga === liga).map((m) => [m.clave, m]));
    const costeDe = (clave) => porClave.get(clave)?.coste;
    renderBarraCoste(mapas.map((m) => porClave.get(m.clave)).filter(Boolean));
    renderHistorico();
    const fuente = document.getElementById("mapas-fuente");
    if (fuente) {
      fuente.textContent = sesionRust?.archivo ? "" : tx("No se encontró logs/Client.txt de Path of Exile 2.");
      // Sin aviso que dar, la franja sobra (el título ya está en la pestaña).
      fuente.parentElement.hidden = !fuente.textContent;
    }

    const kpis = document.getElementById("mapas-kpis");
    if (kpis) {
      const panel = (label, valor, cls, sub, estilo = "") =>
        `<div class="panel"><div class="kpi-label">${label}</div><div class="kpi-val num ${cls}" style="${estilo}">${valor}</div><div class="c-muted num" style="font-size: var(--fs-sm);">${sub}</div></div>`;
      // El mismo ritmo que en Inicio: desde la primera lectura de Patrimonio, no desde el inicio de la sesión.
      const porHora = ben.porHora;
      const sinRitmo = ben.valor === null ? tx("Actualiza Patrimonio al empezar y al acabar") : tx("Hace falta más tiempo desde la primera lectura");
      const rapido = mapas.filter((m) => m.segundos >= 30).sort((a, b) => a.segundos - b.segundos)[0];
      const paneles = [
        panel(tx("Beneficio por hora"), porHora !== null ? precioConIcono(`${conSigno(porHora)}/h`) : "—", claseSigno(porHora ?? 0),
          porHora !== null ? tx("Desde la primera lectura de Patrimonio") : sinRitmo),
        panel(tx("Beneficio de la sesión"), ben.valor !== null ? precioConIcono(conSigno(ben.valor)) : "—", claseSigno(ben.valor ?? 0),
          resumen ? tx`${formatearDuracion(resumen.totalS)} · ${resumen.muertes} muerte${resumen.muertes === 1 ? "" : "s"}${resumen.enCurso ? tx(" · en curso") : ""}` : tx("Sin sesión en el registro")),
        panel(tx("Mapa más rápido"), rapido ? escHtml(rapido.nombre) : "—", "c-good",
          rapido ? tx`${minutosSegundos(rapido.segundos)} · nivel ${rapido.nivel}${rapido.muertes ? ` ${tx`· ${rapido.muertes} muerte${rapido.muertes === 1 ? "" : "s"}`}` : ""}` : tx("Aún sin mapas en esta sesión"),
          "font-size: var(--fs-md); margin-top: 8px;"),
      ];
      const conNeto = [...(loot?.porMapa.values() ?? [])].filter((l) => netoDeLoot(l, costeDe) !== null);
      if (conNeto.length) {
        const claves = new Set(conNeto.flatMap((l) => l.mapas));
        const sumaLoot = conNeto.reduce((s, l) => s + l.valor, 0);
        const sumaCoste = [...claves].reduce((s, c) => s + costeDe(c), 0);
        const medidos = claves.size === 1 && mapas.length === 1
          ? tx("1 de 1 mapa")
          : tx`${claves.size} de ${mapas.length} mapas`;
        paneles.push(panel(tx("Neto de los mapas"), precioConIcono(conSignoLoot(sumaLoot - sumaCoste)), claseSigno(sumaLoot - sumaCoste),
          `${tx`loot ${formatearLoot(sumaLoot)} − coste ${formatearLoot(sumaCoste)}`} · ${medidos}`));
      } else if (loot?.cubiertos.size) {
        const ritmo = lootPorHora(loot, mapas);
        paneles.push(panel(tx("Loot de los mapas"), precioConIcono(formatearLoot(loot.total)), "c-rare",
          `${ritmo !== null ? tx`${formatearLoot(ritmo)}/h dentro del mapa · ` : ""}${tx`${loot.cubiertos.size} de ${mapas.length} mapas medidos`}`));
      }
      kpis.classList.toggle("con-loot", paneles.length > 3);
      kpis.innerHTML = paneles.join("");
    }

    // En lugar de Tablets (el registro no las recoge), reparto del tiempo de la sesión por tipo de zona.
    const titulo = document.getElementById("mapas-reparto-titulo");
    if (titulo) titulo.textContent = tx("En qué se fue el tiempo de la sesión");
    const der = document.getElementById("mapas-reparto-derecha");
    if (der) der.innerHTML = "";
    const reparto = document.getElementById("mapas-reparto");
    if (reparto) {
      const tipos = [["mapas", tx("Mapas")], ["escondite", tx("Escondite")], ["ciudad", tx("Ciudades")], ["campana", tx("Campaña")], ["otros", tx("Otros")]];
      const total = resumen ? Math.max(1, resumen.totalS) : 1;
      const filas = resumen ? tipos.filter(([k]) => (resumen.porTipo[k] ?? 0) > 0) : [];
      const mayor = filas.length ? filas.reduce((a, b) => (resumen.porTipo[b[0]] > resumen.porTipo[a[0]] ? b : a))[0] : "";
      reparto.innerHTML = filas.length
        ? filas.map(([k, nombre]) => {
            const s = resumen.porTipo[k];
            return `<div class="tablet-card ${k === mayor ? "is-best" : ""}">
                <strong style="color: var(--text-strong);">${nombre}</strong>
                <div class="num" style="margin-top: 4px; font-weight: 600;">${escHtml(formatearDuracion(s))}</div>
                <div class="c-muted num">${tx`${Math.round((s / total) * 100)} % de la sesión`}</div>
              </div>`;
          }).join("")
        : `<div class="c-muted" style="padding: 8px 0;">${tx`Sin actividad registrada en esta sesión.`}</div>`;
    }

    const head = document.getElementById("maps-table-head");
    if (head) head.innerHTML = `<tr><th>${tx`Mapa`}</th><th>${tx`Nivel`}</th><th>${tx`Entrada`}</th><th class="ta-r">${tx`Tiempo`}</th><th class="ta-c">${tx`Muertes`}</th><th class="ta-r">${tx`Loot`}</th><th class="ta-r">${tx`Coste`}</th><th class="ta-r">${tx`Neto`}</th></tr>`;
    const filtros = document.getElementById("mapas-filtros");
    if (filtros) {
      const conMuertes = mapas.filter((m) => m.muertes > 0).length;
      const boton = (k, txt) => `<button type="button" class="${filtroMapasReal === k ? "is-active" : ""}" data-map-filter="${k}">${txt}</button>`;
      filtros.innerHTML = boton("all", tx`Todos (${mapas.length})`) + boton("limpios", tx`Sin muertes (${mapas.length - conMuertes})`) + boton("muertes", tx`Con muertes (${conMuertes})`);
    }
    const lista = mapas
      .filter((m) => (filtroMapasReal === "limpios" ? m.muertes === 0 : filtroMapasReal === "muertes" ? m.muertes > 0 : true))
      .reverse();
    const body = document.getElementById("maps-table-body");
    // Mientras se escribe un coste no se repinta: se perdería lo escrito.
    if (body && !body.querySelector("input:focus")) {
      body.innerHTML = lista.length
        ? lista.map((m) => {
            const l = loot?.porMapa.get(m.clave);
            const abierto = lootAbierto === m.clave;
            const guardado = porClave.get(m.clave);
            const coste = guardado?.coste ?? null;
            const celdaCoste = `<button type="button" class="btn-link num" data-loot-mapa="${escHtml(m.clave)}" aria-expanded="${abierto}"${coste === null ? ` title="${escHtml(tx("Sin coste: ponlo arriba o despliega este mapa."))}"` : ""}>${coste === null ? "—" : precioConIcono(formatearLoot(coste))}</button>`;
            const neto = l ? netoDeLoot(l, costeDe) : null;
            const ayudaNeto = !l ? tx("Sin loot medido") : neto === null ? tx("Falta el coste de algún mapa") : l.mapas.length > 1 ? tx`Resta el coste de los ${l.mapas.length} mapas que cubre este loot` : "";
            const celdaNeto = `<td class="ta-r num ${neto === null ? "c-muted" : claseSigno(neto)}" title="${escHtml(ayudaNeto)}">${neto === null ? "—" : precioConIcono(conSignoLoot(neto))}</td>`;
            const celda = l
              ? `<button type="button" class="btn-link num" data-loot-mapa="${escHtml(m.clave)}" aria-expanded="${abierto}">${precioConIcono(formatearLoot(l.valor))}</button>`
              : `<span class="c-muted" title="${loot?.cubiertos.has(m.clave) ? tx("Sumado en el mapa siguiente") : tx("Falta la lectura de antes o la de después")}">—</span>`;
            const detalle = abierto
              ? `<tr><td colspan="8"><div class="loot-detalle">${
                  l
                    ? (l.objetos.map((o) => `<span>${o.cantidad} × ${escHtml(o.nombre)} <span class="num c-muted">${precioConIcono(formatearLoot(o.valor * o.cantidad))}</span></span>`).join("")
                      || tx("Nada con precio."))
                      + notasLoot(l).map((n) => `<span class="c-muted">${escHtml(n)}</span>`).join("")
                    : `<span class="c-muted">${tx`Sin loot medido`}</span>`
                }${campoCosteMapa(m.clave, guardado)}</div></td></tr>`
              : "";
            return `<tr>
            <td><strong style="color: var(--text-strong);">${escHtml(m.nombre)}</strong></td>
            <td><span class="tag num">${m.nivel}</span></td>
            <td class="c-muted num">${horaCorta(m.inicioMs)}</td>
            <td class="ta-r num">${minutosSegundos(m.segundos)}</td>
            <td class="ta-c num ${m.muertes ? "c-bad" : "c-muted"}">${m.muertes}</td>
            <td class="ta-r">${celda}</td>
            <td class="ta-r">${celdaCoste}</td>
            ${celdaNeto}
          </tr>${detalle}`;
          }).join("")
        : `<tr><td colspan="8" class="ta-c c-muted" style="padding: 12px;">${sesionRust?.archivo ? tx("Aún no has entrado en ningún mapa en esta sesión.") : tx("No se encontró logs/Client.txt.")}</td></tr>`;
    }
  }

  document.getElementById("mapas-filtros")?.addEventListener("click", (e) => {
    if (!esTauri || !(e.target instanceof Element)) return;
    const b = e.target.closest("[data-map-filter]");
    if (!b) return;
    filtroMapasReal = b.getAttribute("data-map-filter");
    renderVistaMapasReal();
  });

  document.getElementById("maps-table-body")?.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-loot-mapa]") : null;
    if (!b) return;
    const clave = b.getAttribute("data-loot-mapa");
    lootAbierto = lootAbierto === clave ? null : clave;
    // El foco de un coste a medio escribir impediría repintar.
    document.activeElement?.blur();
    renderVistaMapasReal();
    document.querySelector(`[data-loot-mapa="${CSS.escape(clave)}"]`)?.focus();
  });

  document.getElementById("maps-table-body")?.addEventListener("change", (e) => {
    const campo = e.target instanceof HTMLInputElement && e.target.dataset.costeMapa ? e.target : null;
    if (!campo) return;
    const config = leerConfigCoste();
    const escrito = campo.value === "" ? NaN : Number(campo.value);
    const valor = escrito >= 0 ? divisasMapas()?.aPrimaria(escrito, config.moneda) ?? null : null;
    cambiarHistorico((h) => ponerCosteManual(h, ligaMapas(), campo.dataset.costeMapa, valor));
    registrarHistorico(); // si vuelve a automático, se le pone el coste actual
    campo.blur();
    renderVistaMapasReal();
  });

  document.getElementById("mapas-coste-barra")?.addEventListener("change", () => {
    const numero = (id) => {
      const v = document.getElementById(id).value;
      return v !== "" && Number(v) >= 0 ? Number(v) : null;
    };
    guardarConfigCoste({
      waystone: numero("mapas-coste-waystone"),
      tablets: numero("mapas-coste-tablets"),
      usos: Math.max(1, numero("mapas-coste-usos") ?? 10),
      moneda: document.getElementById("mapas-coste-moneda").value,
    });
    registrarHistorico();
    renderVistaMapasReal();
  });

  document.getElementById("mapas-coste-aplicar")?.addEventListener("click", () => {
    const { coste, origenCoste } = costeActualMapas();
    const inicioSesion = sesionRust?.sesion?.inicio;
    if (coste === null || !inicioSesion) return;
    cambiarHistorico((h) => aplicarCosteASesion(h, { liga: ligaMapas(), inicioSesion, coste, origenCoste }));
    renderVistaMapasReal();
  });

  document.getElementById("mapas-historico-por")?.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-historico-por]") : null;
    if (!b) return;
    historicoPor = b.getAttribute("data-historico-por");
    for (const otro of b.parentElement.children) otro.classList.toggle("is-active", otro === b);
    renderHistorico();
  });
  renderHistorico();

  function renderMaps(filterMode) {
    if (esTauri) { renderVistaMapasReal(); return; }
    const list = MAPS_LOG.filter((m) => {
      if (filterMode === "t16") return m.tier === "T16";
      if (filterMode === "breach") return m.tablet === "Breach";
      return true;
    });

    document.getElementById("maps-table-body").innerHTML = list
      .map((m) => {
        const netSign = m.net >= 0 ? "+" : "";
        const netCls = m.net >= 0 ? "c-good" : "c-bad";
        return `
          <tr>
            <td><span class="item-cell">${icono(m.map, 28)}<strong style="color: var(--text-strong);">${escHtml(m.map)}</strong></span></td>
            <td><span class="tag">${escHtml(m.tier)}</span></td>
            <td class="c-muted">${escHtml(m.tablet)}</td>
            <td class="ta-r num">${escHtml(m.time)}</td>
            <td class="ta-c num ${m.deaths > 0 ? "c-bad" : "c-muted"}">${m.deaths}</td>
            <td class="ta-r num c-currency">${precioConIcono(`${fmtComma(m.loot, 2)} div`)}</td>
            <td class="ta-r num ${netCls}" style="font-weight: 600;">${precioConIcono(`${netSign}${fmtComma(m.net, 2)} div`)}</td>
          </tr>
        `;
      })
      .join("");
  }

  document.querySelectorAll("[data-map-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (esTauri) return;
      document.querySelectorAll("[data-map-filter]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderMaps(btn.dataset.mapFilter);
    });
  });

  /* =======================================================================
     VISTA 6: HISTORIAL
     ======================================================================= */
  let historyVerdictFilter = "all";
  let historyTradeTimer = null;

  const HISTORY_TRADE_RESULTS = {
    doom_grip: {
      min: 2.0, max: 2.6, unit: "div", count: 19, conf: tx("Media"), confCls: "tag tag-warn",
      reason: tx("19 anuncios comparables; se relajó 1 filtro: resistencia al frío.")
    },
    sol_band: {
      min: 3.7, max: 4.5, unit: "div", count: 16, conf: tx("Alta"), confCls: "tag tag-good",
      reason: tx("16 anuncios comparables con Vida T1, Daño de Rayo T1 y Res. Caos implícita.")
    },
    whispering_edge: {
      min: 6.1, max: 7.3, unit: "div", count: 11, conf: tx("Media"), confCls: "tag tag-warn",
      reason: tx("11 arcos Dualstring comparables (~350+ DPS, Vel. Ataque T1 y Crítico).")
    },
    dread_treads: {
      min: 30, max: 40, unit: "ex", count: 54, conf: tx("Alta"), confCls: "tag tag-good",
      reason: tx("54 botas comparables con 20% Vel. Movimiento y doble resistencia.")
    },
    mire_loop: {
      min: 1.1, max: 1.5, unit: "div", count: 28, conf: tx("Alta"), confCls: "tag tag-good",
      reason: tx("28 anillos prismáticos comparables con Daño Elemental T2 y ES T2.")
    },
    ingenuity: {
      min: 19.2, max: 22.0, unit: "div", count: 14, conf: tx("Alta"), confCls: "tag tag-good",
      reason: tx("14 anuncios de Ingenuity con bonificación de anillos entre 66% y 70%.")
    },
    lightning_arrow: {
      min: 2.6, max: 3.0, unit: "div", count: 37, conf: tx("Alta"), confCls: "tag tag-good",
      reason: tx("37 gemas Lightning Arrow nivel 20, calidad 20% y 5 huecos.")
    },
    omen_whittling: {
      min: 1.0, max: 1.1, unit: "div", count: 62, conf: tx("Alta"), confCls: "tag tag-good",
      reason: tx("62 ofertas activas de Omen of Whittling en la liga actual.")
    }
  };

  function renderPriceItemCard(item) {
    const card = document.querySelector("#view-precio .item-card");
    if (!card) return;
    const implicitHtml = item.implicit
      ? `<div class="c-mod" style="font-size: var(--fs-md); text-align: center;">${escHtml(item.implicit)}</div>
         <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>`
      : "";
    const modsHtml = item.mods
      .map((m) => {
        const tierCls = m.tier === 1 ? "tier-badge tier-1" : m.tier >= 6 ? "tier-badge tier-low" : "tier-badge";
        const meta = m.kind === "P" || m.kind === "S"
          ? `<span class="affix-kind" title="${m.kind === "P" ? tx("Prefijo") : tx("Sufijo")}">${m.kind}</span><span class="${tierCls}">T${m.tier}</span>`
          : "";
        return `<li class="mod-row"><span>${escHtml(m.text)}</span><span class="mod-meta">${meta}</span></li>`;
      })
      .join("");

    const arte = rarezaDeArte(item.rarity);
    card.dataset.arte = arte;
    card.innerHTML = `
      ${renderCabeceraItem(item.name, item.base, item.ilvl, item.rarity, arte, false, true)}
      <div class="item-body">
        <div class="item-top-row">
          ${icono(itemIconName(item), 64)}
          <div class="item-props">${item.props.map((p) => `<div>${escHtml(p)}</div>`).join("")}</div>
        </div>
        <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
        ${implicitHtml}
        <ul class="mod-list">${modsHtml}</ul>
      </div>
    `;
  }

  function buildSimulatedListings(item, res) {
    const sellers = [
      { seller: "Vex_Wraeclast", online: true, age: tx("hace 4 min"), frac: 0 },
      { seller: "Kaelen_PoE2", online: true, age: tx("hace 16 min"), frac: 0.25 },
      { seller: "SeraDeadeye", online: true, age: tx("hace 38 min"), frac: 0.5 },
      { seller: "Nox_Sanctum", online: false, age: tx("hace 1 h"), frac: 0.75 },
      { seller: "TalanCraft", online: true, age: tx("hace 2 h"), frac: 1 }
    ];
    const modTags = item.mods.slice(0, 4).map((m) => (m.text.length > 34 ? m.text.slice(0, 33) + "…" : m.text));
    return sellers.map((s) => {
      const val = res.min + (res.max - res.min) * s.frac;
      const priceStr = res.unit === "div" ? `${fmtComma(val)} div` : `${Math.round(val)} ex`;
      return `
        <tr>
          <td class="c-rare num" style="font-weight: 600;">${precioConIcono(priceStr)}</td>
          <td>
            <span class="status-dot ${s.online ? "dot-ok" : "dot-muted"}" style="display: inline-block; margin-right: 6px;"></span>
            <span>${escHtml(s.seller)}</span>
            <span class="c-muted" style="margin-left: 4px;">${s.online ? "online" : "AFK"}</span>
          </td>
          <td class="c-muted">${escHtml(s.age)}</td>
          <td>${modTags.map((t) => `<span class="tag" style="margin: 1px 3px 1px 0; color: var(--mod-color);">${escHtml(t)}</span>`).join("")}</td>
        </tr>
      `;
    }).join("");
  }

  function searchHistoryItemInTrade(idx) {
    const item = SAMPLE_ITEMS[idx];
    if (!item) return;

    clearTimeout(historyTradeTimer);
    currentItemIndex = idx;
    renderRightRail(item);
    renderHistory();
    renderPriceItemCard(item);
    switchView("precio");

    tradeUsedRequests = tradeUsedRequests >= 20 ? 1 : tradeUsedRequests + 1;
    syncTradeRateUi();

    const confBadge = document.getElementById("price-conf-badge");
    confBadge.textContent = tx("Consultando…");
    confBadge.className = "tag";

    document.getElementById("price-range-val").innerHTML =
      `<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando en el trade…`}</span></span>`;
    document.getElementById("price-exalt-val").textContent = tx("Consultando anuncios comparables…");
    document.getElementById("price-median-val").textContent = "—";
    document.getElementById("price-count-val").textContent = "—";
    document.getElementById("price-conf-explain").innerHTML =
      `<span class="trade-loading-state" style="font-size: var(--fs-sm);"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando en el trade…`}</span></span><span class="c-muted">${tx`1 petición`}</span>`;
    document.getElementById("strat-fast").textContent = "—";
    document.getElementById("strat-list").textContent = "—";
    document.getElementById("strat-wait").textContent = "—";
    document.getElementById("price-rec-heading").textContent = tx("Recomendación: calculando…");
    document.getElementById("price-rec-detail").textContent = tx("Esperando respuesta del mercado");
    document.getElementById("trade-listings-body").innerHTML =
      `<tr><td colspan="4" class="ta-c c-muted" style="padding: 18px;"><span class="trade-loading-state" style="font-size: var(--fs-sm);"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando en el trade…`}</span></span></td></tr>`;

    historyTradeTimer = setTimeout(() => {
      const res = HISTORY_TRADE_RESULTS[item.id] || {
        min: 1.5, max: 2.0, unit: "div", count: 15, conf: tx("Media"), confCls: "tag tag-warn",
        reason: tx("15 anuncios comparables en la liga actual.")
      };
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");

      const newCompact = res.unit === "div"
        ? `${fmtComma(res.min)} – ${fmtComma(res.max)} div`
        : `${Math.round(res.min)} – ${Math.round(res.max)} ex`;
      const priceChanged = newCompact !== item.price;
      const prevNoteHtml = priceChanged
        ? `<span class="price-prev-note">${tx`Antes: ${escHtml(item.price)}`}</span>`
        : "";

      let rangeText, exaltText, medianText, fastText, listText, waitText;
      if (res.unit === "div") {
        const median = (res.min + res.max) / 2;
        const listPrice = Math.round((median + 0.1) * 10) / 10;
        const waitPrice = Math.round((res.max + 0.1) * 10) / 10;
        rangeText = `${fmtComma(res.min)} – ${fmtComma(res.max)} divine`;
        exaltText = tx`≈ ${fmtIntDots(res.min * DIV_TO_EX)} – ${fmtIntDots(res.max * DIV_TO_EX)} exaltados`;
        medianText = `${fmtComma(median)} div`;
        fastText = `${fmtComma(res.min)} div`;
        listText = `${fmtComma(listPrice)} div`;
        waitText = `${fmtComma(waitPrice)} div`;
      } else {
        const median = Math.round((res.min + res.max) / 2);
        const listPrice = median + 2;
        const waitPrice = Math.round(res.max) + 3;
        rangeText = tx`${Math.round(res.min)} – ${Math.round(res.max)} exaltados`;
        exaltText = `≈ ${fmtComma(res.min / DIV_TO_EX, 2)} – ${fmtComma(res.max / DIV_TO_EX, 2)} divine`;
        medianText = `${median} ex`;
        fastText = `${Math.round(res.min)} ex`;
        listText = `${listPrice} ex`;
        waitText = `${waitPrice} ex`;
      }

      document.getElementById("price-range-val").innerHTML = precioConIcono(rangeText);
      document.getElementById("price-exalt-val").innerHTML = `${precioConIcono(exaltText)}${prevNoteHtml}`;
      document.getElementById("price-median-val").innerHTML = precioConIcono(medianText);
      document.getElementById("price-count-val").textContent = String(res.count);

      confBadge.textContent = tx("Confianza: ") + res.conf;
      confBadge.className = res.confCls;

      document.getElementById("price-conf-explain").innerHTML =
        `<span><strong>${tx`Motivo:`}</strong> ${escHtml(res.reason)}</span><span class="c-muted num">${tx`Actualizado ahora (${hh}:${mm})`}</span>`;

      document.getElementById("strat-fast").innerHTML = precioConIcono(fastText);
      document.getElementById("strat-list").innerHTML = precioConIcono(listText);
      document.getElementById("strat-wait").innerHTML = precioConIcono(waitText);

      const activeStrat = document.querySelector(".strategy-btn.is-active")?.dataset.strategy || "listar";
      updateStrategyHeading(activeStrat);

      document.getElementById("trade-listings-body").innerHTML = buildSimulatedListings(item, res);
    }, 750);
  }

  /** Fila del historial, igual con datos reales y de ejemplo. */
  function filaHistorialHtml({ atributos, activa, hora, iconoHtml, claseNombre, nombre, base, nivel, precio, fuente, veredictoHtml, botonHtml }) {
    // En divisas, gemas y bases normales la base es el propio nombre: no se repite.
    const detalle = [base && base !== nombre ? escHtml(base) : "", nivel ? `<span class="hist-ilvl">ilvl ${nivel}</span>` : ""].filter(Boolean).join(" · ");
    return `
      <tr class="hist-fila ${activa ? "is-selected" : ""}" ${atributos} tabindex="0" ${activa ? 'aria-current="true"' : ""}>
        <td class="num c-muted">${escHtml(hora)}</td>
        <td>
          <span class="item-cell">
            ${iconoHtml}
            <span class="hist-item">
              <span class="hist-nombre ${claseNombre}">${escHtml(nombre)}</span>
              ${detalle ? `<span class="c-muted">${detalle}</span>` : ""}
            </span>
          </span>
        </td>
        <td class="ta-r num c-rare hist-precio" ${fuente ? `title="${escHtml(fuente)}"` : ""}>${precio ? precioConIcono(precio) : '<span class="c-muted">—</span>'}</td>
        <td class="ta-c">${veredictoHtml || '<span class="c-muted">—</span>'}</td>
        <td class="ta-r">${botonHtml}</td>
      </tr>
    `;
  }

  function botonTradeHistorialHtml(atributos, nombre) {
    return `<button type="button" class="btn-trade-row btn-trade" ${atributos} title="${tx`Buscar en el trade`}" aria-label="${tx`Buscar ${escHtml(nombre)} en el trade`}">${ICO_BALANZA}</button>`;
  }

  /** Cuántas entradas hay de cada veredicto en los filtros; sin historial, ni filtros ni cabecera. */
  function ponerCuentasHistorial(total, veredictos) {
    document.getElementById("history-toolbar").hidden = total === 0;
    document.getElementById("history-table-head").hidden = total === 0;
    document.querySelectorAll("[data-hist-filter]").forEach((btn) => {
      const cuenta = btn.querySelector("[data-hist-cuenta]");
      if (cuenta) cuenta.textContent = String(veredictos.filter((v) => v === btn.dataset.histFilter).length);
    });
  }

  function filaAvisoHistorial(html) {
    return `<tr class="hist-aviso"><td colspan="5" class="ta-c c-muted">${html}</td></tr>`;
  }

  function tituloDiaHistorial(dia) {
    if (dia === "hoy") return tx("Hoy");
    if (dia === "ayer") return tx("Ayer");
    return dia ? fechaLarga(dia) : tx("Sin fecha");
  }

  function renderRealHistory() {
    const tbody = document.getElementById("history-table-body");
    if (!tbody) return;

    const encontradas = buscarEnHistorial(realHistory, document.getElementById("history-search").value);
    ponerCuentasHistorial(realHistory.length, encontradas.map(({ entrada }) => entrada.veredicto));

    if (realHistory.length === 0) {
      tbody.innerHTML = filaAvisoHistorial(`${tx`Aún no has copiado ningún item.`} ${tx`Copia un item con`} <span class="kbd">${escHtml(teclaAnalizar())}</span>`);
      return;
    }

    const visibles = encontradas.filter(({ entrada }) => historyVerdictFilter === "all" || entrada.veredicto === historyVerdictFilter);
    if (visibles.length === 0) {
      tbody.innerHTML = filaAvisoHistorial(tx`No hay coincidencias en el historial.`);
      return;
    }

    const buscando = estaBuscandoTrade();
    const conDias = realHistory.some((e) => e.cuando !== undefined);
    // Se repinta al llegar precios y filtros: la fila con el foco del teclado no debe perderlo.
    const conFoco = document.activeElement?.closest?.("#history-table-body tr.hist-fila")?.dataset.realHistIdx;
    let diaAnterior = null;
    tbody.innerHTML = visibles
      .map(({ entrada, indice }) => {
        const dia = diaDeEntrada(entrada);
        const cabecera = conDias && dia !== diaAnterior
          ? `<tr class="hist-dia"><th colspan="5" scope="rowgroup">${tituloDiaHistorial(dia)}</th></tr>`
          : "";
        diaAnterior = dia;
        return cabecera + filaHistorialHtml({
          atributos: `data-real-hist-idx="${indice}"`,
          activa: indice === selectedRealHistoryIndex && realCurrentItem?.texto === entrada.texto,
          hora: entrada.hora,
          iconoHtml: iconoItemReal(entrada, 32),
          claseNombre: rarityColorClass(rarezaACss(entrada.rareza)),
          nombre: entrada.nombre,
          base: entrada.base,
          nivel: entrada.nivelItem,
          precio: entrada.precio,
          fuente: entrada.precio ? (fuenteDePrecio(entrada) === "trade" ? tx("Trade oficial") : "poe.ninja") : "",
          veredictoHtml: entrada.veredicto
            ? veredictoSimboloHtml(verdictTagClassReal(entrada.veredicto), etiquetaVeredicto(entrada.veredicto), simboloVeredictoOverlay(entrada.veredicto))
            : "",
          // Las divisas no se buscan en el trade (igual que en Price Check).
          botonHtml: entrada.rareza === "Currency"
            ? ""
            : botonTradeHistorialHtml(`data-real-trade-idx="${indice}" ${buscando ? "disabled" : ""}`, entrada.nombre),
        });
      })
      .join("");

    if (conFoco !== undefined) tbody.querySelector(`tr[data-real-hist-idx="${conFoco}"]`)?.focus({ preventScroll: true });

    tbody.querySelectorAll("tr[data-real-hist-idx]").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = Number(row.dataset.realHistIdx);
        selectedRealHistoryIndex = idx;
        controladorReal?.seleccionarEntradaHistorial(idx);
        renderRealHistory();
      });
    });

    tbody.querySelectorAll("button[data-real-trade-idx]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.realTradeIdx);
        if (!Number.isFinite(idx)) return;
        selectedRealHistoryIndex = idx;
        renderRealHistory();
        switchView("precio");
        void controladorReal?.buscarHistorialEnTrade(idx);
      });
    });
  }

  function renderHistory() {
    if (esTauri) {
      renderRealHistory();
      return;
    }

    const q = document.getElementById("history-search").value.trim().toLowerCase();
    const veredictoDe = (item) => ({ Lateral: "mixto", Incierto: "igual" }[item.verdict] ?? item.verdict.toLowerCase());
    const encontrados = SAMPLE_ITEMS.filter((item) =>
      (item.name + " " + item.base + " " + item.mods.map((m) => m.text).join(" ")).toLowerCase().includes(q));
    ponerCuentasHistorial(SAMPLE_ITEMS.length, encontrados.map(veredictoDe));

    const tbody = document.getElementById("history-table-body");
    const visibles = encontrados.filter((item) => historyVerdictFilter === "all" || veredictoDe(item) === historyVerdictFilter);
    if (visibles.length === 0) {
      tbody.innerHTML = filaAvisoHistorial(tx`No hay coincidencias en el historial.`);
      return;
    }

    tbody.innerHTML = visibles
      .map((item) => filaHistorialHtml({
        atributos: `data-item-id="${item.id}"`,
        activa: SAMPLE_ITEMS[currentItemIndex].id === item.id,
        hora: item.time,
        iconoHtml: icono(itemIconName(item), 32),
        claseNombre: rarityColorClass(item.rarity),
        nombre: item.name,
        base: item.base,
        nivel: item.ilvl,
        precio: item.price,
        fuente: "",
        veredictoHtml: veredictoSimboloHtml(verdictTagClass(item.verdict), tx(item.verdict), simboloVeredicto(item.verdict)?.simbolo ?? "="),
        botonHtml: botonTradeHistorialHtml(`data-trade-search="${item.id}"`, item.name),
      }))
      .join("");

    tbody.querySelectorAll("tr[data-item-id]").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = SAMPLE_ITEMS.findIndex((i) => i.id === row.dataset.itemId);
        if (idx >= 0) {
          currentItemIndex = idx;
          renderRightRail(SAMPLE_ITEMS[idx]);
          renderHistory();
        }
      });
    });

    tbody.querySelectorAll("button[data-trade-search]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = SAMPLE_ITEMS.findIndex((i) => i.id === btn.dataset.tradeSearch);
        if (idx >= 0) {
          searchHistoryItemInTrade(idx);
        }
      });
    });
  }

  // Con el teclado, Intro o espacio sobre una fila hacen lo mismo que el clic.
  document.getElementById("history-table-body").addEventListener("keydown", (e) => {
    if ((e.key !== "Enter" && e.key !== " ") || !e.target.matches("tr.hist-fila")) return;
    e.preventDefault();
    e.target.click();
  });
  document.getElementById("history-search").addEventListener("input", renderHistory);
  document.querySelectorAll("[data-hist-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-hist-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      historyVerdictFilter = btn.dataset.histFilter;
      renderHistory();
    });
  });

  /* =======================================================================
     VISTA 7: AJUSTES Y SINCRONIZACIÓN DE LIGA / BUILD
     ======================================================================= */
  function asegurarOpcionSelect(selectEl, valor) {
    if (!selectEl || !valor) return;
    const existe = Array.from(selectEl.options).some((o) => o.value === valor);
    if (!existe) {
      const opt = document.createElement("option");
      opt.value = valor;
      opt.textContent = valor;
      selectEl.prepend(opt);
    }
    selectEl.value = valor;
  }

  function syncLeague(value) {
    if (!value) return;
    asegurarOpcionSelect(document.getElementById("setting-league"), value);
    document.querySelectorAll("[data-bind-league]").forEach((el) => {
      el.textContent = value;
    });
  }

  // En la app las ligas salen de poe.ninja y del trade; en la vista previa web, las de ejemplo del HTML.
  let ligasApp = [];
  let cargandoLigas = false;
  const selLiga = document.getElementById("setting-league");

  function pintarSelectorLiga(titulo) {
    const actual = leerLigaOverlay() || selLiga.value;
    const nombres = ligasApp.length ? ligasApp.map((l) => l.ligaNinja) : actual ? [actual] : [];
    selLiga.replaceChildren(...nombres.map((n) => new Option(n, n)));
    selLiga.disabled = !ligasApp.length;
    selLiga.title = titulo;
    syncLeague(actual);
  }

  /** Si falla, se reintenta al volver a abrir Ajustes o al actualizarse las divisas. */
  async function cargarLigas() {
    if (!controladorReal || cargandoLigas || ligasApp.length) return;
    cargandoLigas = true;
    ligasApp = await controladorReal.listarLigas().catch(() => []);
    cargandoLigas = false;
    pintarSelectorLiga(ligasApp.length ? "" : tx("No se pudo cargar la lista de ligas"));
  }

  selLiga.addEventListener("change", () => {
    if (esTauri) {
      const elegida = ligasApp.find((l) => l.ligaNinja === selLiga.value);
      if (!elegida) return;
      controladorReal?.elegirLiga(elegida);
    }
    syncLeague(selLiga.value);
    showToast(tx("Liga cambiada a ") + selLiga.value);
  });

  // Divisa por defecto de los price check (compartida con el overlay).
  const selDivisa = document.getElementById("setting-divisa");
  const selEstado = document.getElementById("setting-estado");
  const selTolerancia = document.getElementById("setting-tolerancia");
  selEstado.innerHTML = ESTADOS_TRADE.map(([v, t]) => `<option value="${v}">${escHtml(t)}</option>`).join("");
  selTolerancia.innerHTML = opcionesMargen();
  const pintarDivisaDefecto = () => {
    const a = leerAjustesTrade();
    selDivisa.value = a.divisa;
    selEstado.value = a.estado;
    selTolerancia.value = String(a.tolerancia);
  };
  const selBusqueda = document.getElementById("setting-busqueda-precios");
  selBusqueda.innerHTML = opcionesBusquedaPrecios();
  selBusqueda.addEventListener("change", () => localStorage.setItem(CLAVE_BUSQUEDA_PRECIOS, selBusqueda.value));
  window.addEventListener("storage", (ev) => {
    if (ev.key === CLAVE_BUSQUEDA_PRECIOS) selBusqueda.value = leerBusquedaPrecios();
    if (ev.key === CLAVE_NIVEL_BASE) nivelBase.value = String(leerNivelBase());
  });
  const nivelBase = document.getElementById("setting-nivel-base");
  nivelBase.value = String(leerNivelBase());
  nivelBase.addEventListener("change", () => { nivelBase.value = String(guardarNivelBase(nivelBase.value)); });
  // Mismos ajustes que en el overlay (se guardan en el mismo sitio).
  const guardarAjusteTradeApp = (parcial) => {
    guardarAjustesTrade(parcial);
    controladorReal?.actualizarAjusteTrade({});
  };
  selEstado.addEventListener("change", () => guardarAjusteTradeApp({ estado: selEstado.value }));
  selTolerancia.addEventListener("change", () => guardarAjusteTradeApp({ tolerancia: Number(selTolerancia.value) }));
  selDivisa.innerHTML = DIVISAS_TRADE.map(([v, , largo]) => `<option value="${v}">${escHtml(largo)}</option>`).join("");
  pintarDivisaDefecto();
  selDivisa.addEventListener("change", () => {
    if (controladorReal) controladorReal.fijarDivisaPorDefecto(selDivisa.value);
    else guardarAjustesTrade({ divisa: selDivisa.value });
  });
  window.addEventListener("storage", (ev) => {
    if (ev.key !== "ajustes") return;
    pintarDivisaDefecto();
    leerOpacidad();
    pintarModoRendimiento();
    hydrateStaticCurrencyIcons();
    pintarLecturaLibro();
    pintarLecturaRitual();
    pintarLecturaVendedor();
    pintarLecturaPozo();
    pintarLecturaStash();
  });

  const opacitySlider = document.getElementById("setting-opacity");
  const pintarOpacidad = (val) => {
    document.getElementById("setting-opacity-val").textContent = val + PCT;
    document.getElementById("overlay-preview").style.backgroundColor = `rgba(20, 15, 10, ${(val / 100).toFixed(2)})`;
  };
  // Opacidad real del overlay: se guarda en sus ajustes («ajustes».opacidad, 0,4–1) y el overlay la aplica al momento.
  // Declaración (no constante): también la usa el buscador del stash, que puede pintarse antes de llegar aquí.
  function leerAjustesOverlay() {
    try { return JSON.parse(localStorage.getItem("ajustes") || "{}") || {}; } catch { return {}; }
  }
  // También al cambiarla allí (con Ctrl+rueda o en sus ajustes).
  const leerOpacidad = () => {
    const op = Number(leerAjustesOverlay().opacidad);
    const val = Math.round((Number.isFinite(op) && op > 0 ? op : 0.94) * 100);
    opacitySlider.value = String(val);
    pintarOpacidad(val);
  };
  leerOpacidad();
  opacitySlider.addEventListener("input", () => {
    const val = Number(opacitySlider.value);
    pintarOpacidad(val);
    if (esTauri) {
      const a = leerAjustesOverlay();
      a.opacidad = Math.round(val) / 100;
      localStorage.setItem("ajustes", JSON.stringify(a));
    }
  });

  // Modo rendimiento: sustituye iconos de divisa por abreviaturas (ex, ch, div) en app y overlay.
  const chkModoRendimiento = document.getElementById("setting-modo-rendimiento");
  const pintarModoRendimiento = () => {
    if (chkModoRendimiento) chkModoRendimiento.checked = leerAjustesOverlay().modoRendimiento === true;
    aplicarModoRendimiento();
  };
  pintarModoRendimiento();
  chkModoRendimiento?.addEventListener("change", () => {
    const raw = leerAjustesOverlay();
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    a.modoRendimiento = chkModoRendimiento.checked;
    localStorage.setItem("ajustes", JSON.stringify(a));
    aplicarModoRendimiento();
    hydrateStaticCurrencyIcons();
    renderHistorico();
    renderVistaMapasReal();
  });

  // Lectura automática del libro de runas (compartida con el overlay en localStorage 'ajustes').
  const chkLecturaLibro = document.getElementById("setting-lectura-libro");
  const pintarLecturaLibro = () => {
    if (chkLecturaLibro) chkLecturaLibro.checked = leerAjustesOverlay().lecturaLibroAutomatica === true;
  };
  pintarLecturaLibro();
  chkLecturaLibro?.addEventListener("change", () => {
    const automatica = chkLecturaLibro.checked;
    const raw = leerAjustesOverlay();
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    a.lecturaLibroAutomatica = automatica;
    localStorage.setItem("ajustes", JSON.stringify(a));
    if (esTauri) void invoke("configurar_lectura_libro", { automatica }).catch(() => {});
  });
  document.getElementById("ajustes-subnav")?.addEventListener("click", () => {
    pintarLecturaLibro();
    pintarLecturaRitual();
    pintarLecturaVendedor();
    pintarLecturaPozo();
    pintarLecturaTemplo();
    pintarLecturaStash();
  });

  // Lectura automática del altar de Ritual (compartida con el overlay en localStorage 'ajustes').
  const chkLecturaRitual = document.getElementById("setting-lectura-ritual");
  const pintarLecturaRitual = () => {
    if (chkLecturaRitual) chkLecturaRitual.checked = leerAjustesOverlay().lecturaRitualAutomatica === true;
  };
  pintarLecturaRitual();
  chkLecturaRitual?.addEventListener("change", () => {
    const automatica = chkLecturaRitual.checked;
    const raw = leerAjustesOverlay();
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    a.lecturaRitualAutomatica = automatica;
    localStorage.setItem("ajustes", JSON.stringify(a));
    if (esTauri) void invoke("configurar_lectura_ritual", { automatica }).catch(() => {});
  });

  // Lectura automática del vendedor de Moment of Zen (Nameless Seer, compartida con el overlay en localStorage 'ajustes').
  const chkLecturaVendedor = document.getElementById("setting-lectura-vendedor");
  const pintarLecturaVendedor = () => {
    if (chkLecturaVendedor) chkLecturaVendedor.checked = leerAjustesOverlay().lecturaVendedorAutomatica === true;
  };
  pintarLecturaVendedor();
  chkLecturaVendedor?.addEventListener("change", () => {
    const automatica = chkLecturaVendedor.checked;
    const raw = leerAjustesOverlay();
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    a.lecturaVendedorAutomatica = automatica;
    localStorage.setItem("ajustes", JSON.stringify(a));
    if (esTauri) void invoke("configurar_lectura_vendedor", { automatica }).catch(() => {});
  });

  // Lectura automática del Well of Souls (compartida con el overlay en localStorage 'ajustes').
  const chkLecturaPozo = document.getElementById("setting-lectura-pozo");
  const pintarLecturaPozo = () => {
    if (chkLecturaPozo) chkLecturaPozo.checked = leerAjustesOverlay().lecturaPozoAutomatica === true;
  };
  pintarLecturaPozo();
  chkLecturaPozo?.addEventListener("change", () => {
    const automatica = chkLecturaPozo.checked;
    const raw = leerAjustesOverlay();
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    a.lecturaPozoAutomatica = automatica;
    localStorage.setItem("ajustes", JSON.stringify(a));
    if (esTauri) void invoke("configurar_lectura_pozo", { automatica }).catch(() => {});
  });

  // Lectura automática de la consola del templo (compartida con el overlay en localStorage 'ajustes').
  const chkLecturaTemplo = document.getElementById("setting-lectura-templo");
  const pintarLecturaTemplo = () => {
    if (chkLecturaTemplo) chkLecturaTemplo.checked = leerAjustesOverlay().lecturaTemploAutomatica === true;
  };
  pintarLecturaTemplo();
  chkLecturaTemplo?.addEventListener("change", () => {
    const automatica = chkLecturaTemplo.checked;
    const raw = leerAjustesOverlay();
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    a.lecturaTemploAutomatica = automatica;
    localStorage.setItem("ajustes", JSON.stringify(a));
    if (esTauri) void invoke("configurar_lectura_templo", { automatica }).catch(() => {});
  });

  // Lectura automática de las pestañas del stash: la misma casilla en Ajustes y en Patrimonio.
  const chksLecturaStash = ["setting-lectura-stash", "stash-lectura-auto"].map((id) => document.getElementById(id)).filter(Boolean);
  const pintarLecturaStash = () => {
    const guardados = leerAjustesOverlay();
    const comboCaptura = leerAtajos(guardados).atajoCaptura;
    const teclaCaptura = comboCaptura ? formatearAtajo(comboCaptura) : tx("el atajo de captura");
    for (const chk of chksLecturaStash) chk.checked = guardados.lecturaStashAutomatica === true;
    document.querySelectorAll("[data-tecla-captura]").forEach((el) => { el.textContent = teclaCaptura; });
  };
  pintarLecturaStash();
  for (const chk of chksLecturaStash) {
    chk.addEventListener("change", () => {
      const automatica = chk.checked;
      const raw = leerAjustesOverlay();
      const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      a.lecturaStashAutomatica = automatica;
      localStorage.setItem("ajustes", JSON.stringify(a));
      if (esTauri) void invoke("configurar_lectura_stash", { automatica }).catch(() => {});
      pintarLecturaStash();
    });
  }

  // Lectura del inventario para el loot: el mismo desplegable en Ajustes y en Mapas. El overlay aplica el cambio al núcleo.
  const selsInventario = ["setting-lectura-inventario", "mapas-lectura-inventario"].map((id) => document.getElementById(id)).filter(Boolean);
  function pintarLecturaInventario() {
    const modo = leerModoLoot(leerAjustesOverlay().lecturaInventario);
    for (const sel of selsInventario) sel.value = modo;
    if (esTauri) renderVistaMapasReal();
  }
  pintarLecturaInventario();
  for (const sel of selsInventario) {
    sel.addEventListener("change", () => {
      const raw = leerAjustesOverlay();
      const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      a.lecturaInventario = leerModoLoot(sel.value);
      localStorage.setItem("ajustes", JSON.stringify(a));
      inventarioTapado = false;
      pintarLecturaInventario();
    });
  }
  window.addEventListener("storage", (ev) => {
    if (ev.key === "ajustes") pintarLecturaInventario();
    if (ev.key === CLAVE_LOOT) {
      inventarioTapado = false;
      void refrescarSesion(true);
    }
  });

  // Fondo de la cabecera: la ilustración de la ascendencia, recortada de la misma lámina que el retrato.
  function aplicarFondoClase(ascendencia, clase) {
    const banner = document.querySelector(".char-banner");
    const arte = banner?.querySelector(".char-arte");
    if (!arte) return;
    const celda = retratosClase[nombreConArte(ascendencia, clase)];
    const url = celda ? urlArte(`background-${celda[0]}`) : null;
    banner.classList.toggle("con-arte-clase", !!url);
    if (!url) return;
    const [, x, y, lado, ancho, alto, , caraY = 0.29] = celda;
    arte.style.backgroundImage = `url("${url}")`;
    // Medidas en lados de ilustración: el CSS las multiplica por el ancho que tenga el hueco.
    arte.style.setProperty("--arte-ancho", String(ancho / lado));
    arte.style.setProperty("--arte-alto", String(alto / lado));
    arte.style.setProperty("--arte-x", String(x / lado));
    arte.style.setProperty("--arte-cara", String(y / lado + caraY));
  }

  function iniciarArte() {
    aplicarArteRarezas();
    document.documentElement.style.setProperty("--bg-principal", `url("${urlArte("background")}")`);
    document.documentElement.classList.add("con-fondo");
    // En Tauri, si la clase real ya se conoce, la ha puesto antes el pintado de la cabecera.
    if (!document.querySelector(".char-banner.con-arte-clase")) aplicarFondoClase("Deadeye");
  }

  document.getElementById("pob-cargadas-lista").addEventListener("change", (e) => {
    if (esTauri) {
      const ruta = e.target.value;
      void controladorReal?.seleccionarBuildPob(ruta);
      const nombre = nombreBuildDesdeRuta(ruta, realEstadoPob?.builds) || tx("Ninguna");
      showToast(ruta ? tx`Build de PoB2: ${nombre}` : tx("Build de PoB2 desactivada."));
      return;
    }
    document.getElementById("pob-build-note").textContent = e.target.value;
    document.querySelectorAll("[data-bind-pob-build]").forEach((el) => {
      el.textContent = e.target.value;
    });
    const palabras = String(e.target.value).replace(/\(.*$/, "").trim().split(/\s+/);
    const detectada = palabras.find((p) => claseDeAscendencia(p)) || "Deadeye";
    aplicarFondoClase(detectada);
    showToast(tx("Build activa de PoB2 actualizada."));
  });

  // Código de PoB2 (poe.ninja o cualquier otro). Con el nombre de una build cargada, se actualiza esa.
  let xmlPegado = "";
  /** Qué piezas cambian respecto a la build de antes: si ninguna, el código es de antes de cambiar de equipo. */
  function textoPiezasCambiadas(build) {
    const cambian = build.anterior ? huecosCambiados(build.anterior, build.xml).map(traducirHueco) : null;
    if (!cambian) return "";
    if (!cambian.length) return tx("Lleva los mismos items que la build anterior. Si has cambiado de equipo, poe.ninja aún no lo ha leído: recarga allí tu personaje y copia el código otra vez.");
    return cambian.length > 6 ? tx`Cambian ${cambian.length} piezas.` : tx`Cambian: ${cambian.join(", ")}.`;
  }
  function guardarCodigo() {
    const boton = document.getElementById("btn-pegar-codigo");
    const nombre = document.getElementById("pob-codigo-nombre");
    const codigo = document.getElementById("pob-codigo");
    const fila = document.getElementById("pob-codigo-resultado");
    const texto = document.getElementById("pob-codigo-texto");
    const equipar = document.getElementById("btn-codigo-equipo");
    if (!esTauri || !controladorReal) {
      showToast(tx("Solo funciona en la app instalada."));
      return;
    }
    if (boton.disabled) return;
    if (!codigo.value.trim()) {
      codigo.focus();
      showToast(tx("Falta el código: cópialo en poe.ninja o en PoB2 y pégalo en su casilla."));
      return;
    }
    boton.disabled = true;
    equipar.hidden = true;
    controladorReal.pegarCodigoPob(nombre.value, codigo.value).then((build) => {
      const conPob = Boolean(realEstadoPob?.instalado);
      xmlPegado = build.xml;
      nombre.value = "";
      codigo.value = "";
      renderBotonCodigo();
      texto.textContent = conPob
        ? `${tx`«${build.nombre}» guardada y elegida. «Upgrade» ya compara con ella.`} ${textoPiezasCambiadas(build)}`.trim()
        : tx`«${build.nombre}» guardada. Para ver el cambio de DPS y defensas hace falta PoB2: descárgalo aquí (unos 40 MB) o compara solo con las piezas que lleva puestas.`;
      equipar.hidden = conPob;
      document.getElementById("btn-codigo-motor").hidden = conPob;
    }).catch((err) => { texto.textContent = String(err); }).finally(() => {
      fila.hidden = false;
      boton.disabled = false;
    });
  }
  document.getElementById("pob-codigo-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    guardarCodigo();
  });
  document.getElementById("pob-codigo-nombre")?.addEventListener("input", renderBotonCodigo);
  document.getElementById("pob-codigo-nombre")?.addEventListener("paste", (e) => {
    const pegado = e.clipboardData?.getData("text") ?? "";
    if (!pareceCodigo(pegado)) return; // un nombre
    // El código pegado por error en el nombre pasa a su casilla.
    e.preventDefault();
    const codigo = document.getElementById("pob-codigo");
    codigo.value = pegado;
    codigo.focus();
  });

  // Un .build del planificador del juego: pasivas y skills. Los items y los niveles siguen saliendo de la build elegida.
  const archivoBuild = document.getElementById("pob-planificador-archivo");
  document.getElementById("btn-cargar-planificador")?.addEventListener("click", () => {
    if (!esTauri || !controladorReal) return showToast(tx("Solo funciona en la app instalada."));
    archivoBuild.click();
  });
  archivoBuild?.addEventListener("change", async () => {
    const archivo = archivoBuild.files?.[0];
    archivoBuild.value = ""; // para poder elegir otra vez el mismo
    if (!archivo || !controladorReal) return;
    const boton = document.getElementById("btn-cargar-planificador");
    const texto = document.getElementById("pob-planificador-texto");
    const base = nombreBuildDesdeRuta(realBuildPob, realEstadoPob?.builds);
    boton.disabled = true;
    texto.textContent = tx("Cargando con PoB2…");
    document.getElementById("pob-planificador-resultado").hidden = false;
    try {
      const { nombre, resumen: r } = await controladorReal.cargarPlanificador(await archivo.text(), archivo.name);
      texto.textContent = [
        tx`«${nombre}» guardada y elegida. Del .build: ${r.pasivas} pasivas y ${r.skills} skills. De «${base}»: items, nivel y niveles de las gemas.`,
        r.desconocidas + r.sueltas ? tx`Sin cargar: ${r.desconocidas + r.sueltas} pasivas o gemas que PoB2 no reconoce o no puede conectar.` : "",
        r.gemas ? tx`${r.gemas} skills no estaban en «${base}»: su nivel es el que pone PoB2, no el tuyo.` : "",
        r.atributos ? tx`${r.atributos} nodos de atributo sin elegir en el archivo: PoB2 los cuenta como Fuerza.` : "",
      ].filter(Boolean).join(" ");
    } catch (err) {
      texto.textContent = String(err);
    } finally {
      boton.disabled = false;
    }
  });

  document.getElementById("btn-motor-descargar")?.addEventListener("click", () => descargarMotor());
  document.getElementById("btn-motor-volver")?.addEventListener("click", volverPobAnterior);
  document.getElementById("btn-codigo-motor")?.addEventListener("click", () => descargarMotor());
  document.getElementById("btn-motor-borrar")?.addEventListener("click", () => {
    if (!controladorReal || motorPob.ocupado) return;
    motorPob.ocupado = true;
    motorPob.texto = "";
    motorPob.novedad = null;
    controladorReal.borrarMotorPob().then(() => {
      document.getElementById("pob-codigo-resultado").hidden = true;
      showToast(tx("Motor de PoB2 borrado."));
    })
      .catch((err) => { motorPob.texto = String(err); })
      .finally(() => {
        motorPob.ocupado = false;
        renderMotorPob();
      });
  });

  document.getElementById("btn-codigo-equipo")?.addEventListener("click", (e) => {
    const boton = e.currentTarget;
    const texto = document.getElementById("pob-codigo-texto");
    equipoDeBuild(xmlPegado).then(({ equipado, omitidas }) => {
      const n = Object.keys(equipado).length;
      if (!n) {
        texto.textContent = tx("Esa build no lleva ninguna pieza equipada que la app reconozca.");
        return;
      }
      guardarEquipado(equipado);
      renderEquipoGuardado();
      boton.hidden = true;
      texto.textContent = omitidas.length
        ? tx`Equipo guardado: ${n} piezas. Sin reconocer: ${omitidas.map(traducirHueco).join(", ")}.`
        : tx`Equipo guardado: ${n} piezas.`;
    }).catch((err) => { texto.textContent = String(err); });
  });

  // Borrar no tiene vuelta atrás: la primera pulsación pregunta y la segunda borra.
  document.getElementById("pob-cargadas-lista")?.addEventListener("click", (e) => {
    const actualizar = e.target.closest("[data-actualizar-build]");
    if (actualizar) {
      document.getElementById("pob-codigo-nombre").value = actualizar.dataset.actualizarBuild;
      renderBotonCodigo();
      document.getElementById("pob-codigo").focus();
      return;
    }
    const ruta = e.target.closest("[data-borrar-build]")?.dataset.borrarBuild;
    if (!esTauri || !ruta) return;
    clearTimeout(borrarPendienteTimer);
    const confirmada = borrarPendiente === ruta;
    borrarPendiente = confirmada ? "" : ruta;
    renderBuildsCargadas();
    const boton = [...document.querySelectorAll("[data-borrar-build]")].find((b) => b.dataset.borrarBuild === ruta);
    boton?.focus();
    if (!confirmada) {
      borrarPendienteTimer = window.setTimeout(() => { borrarPendiente = ""; renderBuildsCargadas(); }, 4000);
      return;
    }
    const nombre = nombreBuildDesdeRuta(ruta, realEstadoPob?.builds);
    controladorReal?.borrarBuildPegada(ruta).then(() => {
      document.getElementById("pob-codigo-resultado").hidden = true;
      document.getElementById("pob-planificador-resultado").hidden = true;
      showToast(tx`Build borrada: ${nombre}`);
    }).catch((err) => showToast(String(err)));
  });

  document.getElementById("btn-rescan-pob").addEventListener("click", () => {
    if (esTauri) {
      const boton = document.getElementById("btn-rescan-pob");
      if (!controladorReal || boton.disabled) return;
      boton.disabled = true;
      boton.classList.add("is-girando");
      controladorReal.actualizarPob().then((est) => {
        if (!est.instalado) {
          showToast(tx("No se encontró Path of Building PoE2 instalado."));
        } else {
          const n = est.builds.length;
          showToast(tx`Datos de PoB2 actualizados: ${n} ${n === 1 ? "build" : "builds"}.`);
        }
      }).catch((e) => showToast(tx`No se pudo actualizar PoB2: ${e}`)).finally(() => {
        boton.disabled = false;
        boton.classList.remove("is-girando");
      });
      return;
    }
    showToast(tx("Integración con Path of Building 2 prevista en una fase posterior."));
  });

  // Atajo F8 solo en vista previa web
  window.addEventListener("keydown", (e) => {
    if (!esTauri && e.key === "F8") {
      e.preventDefault();
      triggerStashCapture();
    }
  });

  /* =======================================================================
     INICIALIZACIÓN
     ======================================================================= */
  hydrateStaticCurrencyIcons();
  hydratePresetIcons();
  renderHomeMiniChart();
  renderHomeMaps();
  if (esTauri) DIVISAS_TASAS = []; // en la app nunca se enseñan los precios de ejemplo
  if (esTauri) mostrarMercadoSinDatos(tx("Cargando precios…"));
  else {
    renderHomeRates();
    renderHomeMovers();
  }
  renderHomeFavorites();
  renderPriceView();
  renderCompare("ring_upgrade");
  renderCraftCurrency();
  renderCraftPlanner();
  renderStashChart();
  renderStashTabs();
  renderMaps("all");
  syncTradeRateUi();

  const ajustesAtajosPanel = document.getElementById("ajustes-atajos-panel");
  if (ajustesAtajosPanel) {
    iniciarEditorAtajos({
      panelEl: ajustesAtajosPanel,
      sidebarEl: document.getElementById("sidebar-shortcuts"),
      invocar: esTauri ? invoke : undefined,
      alAvisar: showToast,
      alGuardar: pintarLecturaStash, // la tecla de captura sale en las explicaciones de la lectura
    });
  }

  const ajustesChatPanel = document.getElementById("ajustes-chat-panel");
  if (ajustesChatPanel) {
    iniciarChatVista({
      panelEl: ajustesChatPanel,
      invocar: esTauri ? invoke : undefined,
      pedirEjemplo: () => { if (esTauri) void emit("tarjetas-ejemplo"); },
    });
  }

  iniciarArte();

  if (esTauri) {
    iniciarBarraTitulo();
    // Modo real en Tauri: liga compartida con el overlay, historial real, eventos y divisas reales.
    pintarSelectorLiga(tx("Cargando las ligas…"));

    const simBtn = document.getElementById("btn-sim-ctrlc");
    if (simBtn) simBtn.style.display = "none";

    document.getElementById("btn-abrir-capturas")?.addEventListener("click", () => {
      void invoke("abrir_capturas").catch((e) => showToast(String(e)));
    });
    void listen("inventario-tapado", () => { inventarioTapado = true; renderVistaMapasReal(); });
    void listen("captura-guardada", (ev) => {
      showToast(tx("Captura guardada"));
      // La misma captura sirve para el templo: si se ve el tablero, se abre el planificador con él.
      void temploEnCaptura(ev.payload).then((cap) => {
        if (!cap) return;
        // Vigila cambios en vivo en Xipocado o cuando no hay cartas normales (p. ej. al cerrar y desestabilizar el templo).
        void invoke("esperar_resaltado_templo", { activar: cap.recompensas.length > 0 || !cap.tieneCartas }).catch(() => {});
        void invoke("abrir_principal");
        uiModerna?.leerTemplo(cap.png, {
          siguienteTurno: cap.siguienteTurno,
          recompensas: cap.recompensas,
          resaltadas: cap.resaltadas,
          tablero: cap.tablero,
        });
      }).catch(() => {});
    });
    void listen("templo-captura-auto", (ev) => {
      // En lectura automática se actualiza el planificador en segundo plano, sin robar el foco al juego.
      void temploEnCapturaAuto(ev.payload).then((cap) => {
        if (!cap) return;
        void invoke("esperar_resaltado_templo", { activar: cap.recompensas.length > 0 || !cap.tieneCartas }).catch(() => {});
        uiModerna?.leerTemplo(cap.png, {
          siguienteTurno: cap.siguienteTurno,
          recompensas: cap.recompensas,
          resaltadas: cap.resaltadas,
          tablero: cap.tablero,
        });
        showToast(tx("Templo actualizado"));
      }).catch(() => {});
    });
    void listen("captura-error", (ev) => showToast(tx`No se pudo capturar: ${ev.payload}`));

    // Quitar etiquetas «Datos de ejemplo» y controles de ejemplo donde ya hay datos reales de PoB2 y Stash.
    document.getElementById("mejora-demo-tag")?.remove();
    document.getElementById("mejora-preset-bar")?.remove();
    document.getElementById("ajustes-pob-demo-tag")?.remove();
    document.getElementById("crafteo-demo-tag")?.remove();
    document.getElementById("stash-demo-tag")?.remove();
    document.getElementById("home-wealth-demo-tag")?.remove();
    document.getElementById("mapas-demo-header-tag")?.remove();
    document.getElementById("mapas-check-demo-tag")?.remove();
    const stashDemoWrap = document.getElementById("stash-demo-wrap");
    if (stashDemoWrap) stashDemoWrap.hidden = true;
    const stashRealWrap = document.getElementById("stash-real-wrap");
    if (stashRealWrap) stashRealWrap.hidden = false;
    const btnToggleAffix = document.getElementById("btn-toggle-open-affix");
    if (btnToggleAffix) btnToggleAffix.style.display = "none";
    document.getElementById("topbar-item-clear")?.addEventListener("click", (e) => {
      e.stopPropagation();
      realTradeUltimoTexto = "";
      realCraftUltimoTexto = "";
      controladorReal?.limpiarItemActual();
      uiModerna?.cerrarInspector();
    });
    document.getElementById("consultas-favoritas")?.addEventListener("click", () => {
      const st = realTrade;
      const url = controladorReal?.calcularEnlaceWebTrade();
      const actual = st?.item && url && !st.cargandoStats
        ? { nombre: st.item.nombre || st.item.base, url }
        : undefined;
      abrirConsultas(url => controladorReal?.abrirUrl(url), actual);
    });
    document.getElementById("btn-limpiar-precio")?.addEventListener("click", () => {
      realTradeUltimoTexto = "";
      controladorReal?.limpiarPrecio();
      renderPriceReal(null);
    });
    document.getElementById("mejora-ficha")?.addEventListener("click", (ev) => {
      if (!(ev.target as Element).closest("[data-upg-trade]")) return;
      const p = huecoPedido;
      if (p?.oferta.enlace && p.texto === realMejora?.item?.texto) void abrirOfertaTrade(p.oferta, p.similares);
      else void controladorReal?.abrirItemEnTrade().then((bien) => { if (!bien) showToast(tx("No se ha podido preparar la búsqueda en el trade.")); });
    });
    document.getElementById("btn-limpiar-mejora")?.addEventListener("click", () => {
      controladorReal?.limpiarMejora();
    });
    document.getElementById("btn-limpiar-crafteo")?.addEventListener("click", () => {
      guardarPlan(null);
      realCraftUltimoTexto = "";
      controladorReal?.limpiarCrafteo();
    });
    const huecoBase = document.getElementById("craft-base");
    if (huecoBase) selectorBase = crearSelectorBase(huecoBase, (texto) => controladorReal?.usarBase(texto));
    huecoEmulador = document.getElementById("craft-emulador");
    if (huecoEmulador) emulador = crearEmulador(huecoEmulador, {
      icono: (moneda) => iconoDeNinja(controladorReal?.obtenerNinja())(moneda),
      precio: (moneda) => precioMoneda(moneda, controladorReal?.obtenerNinja()),
      formatear: (v) => controladorReal?.obtenerNinja()?.divisas.formatear(v) ?? String(v),
      calcular: async (craft) => (await controladorReal?.calcularCraft(craft)) ?? null,
    });
    recetas = crearRecetas({ instilling: document.getElementById("craft-instilling"), forja: document.getElementById("craft-forja") }, {
      icono: (moneda) => iconoDeNinja(controladorReal?.obtenerNinja())(moneda),
      precio: (nombre) => precioMoneda(nombre, controladorReal?.obtenerNinja()),
      formatear: (v) => controladorReal?.obtenerNinja()?.divisas.formatear(v) ?? String(v),
      preparar: async () => { await controladorReal?.asegurarPreciosCrafteo(); },
    });
    guardados = crearGuardados(document.getElementById("craft-guardados"), {
      actual: () => {
        const plan = leerPlan();
        if (!plan) return null;
        const c = realCrafteo?.estado === "listo" ? realCrafteo.crafteo : null;
        return { plan, nivel: c && coincidePlan(plan, c) ? c.item.nivelItem : undefined };
      },
      abrir: ({ plan, nivel }) => {
        guardarPlan(plan);
        // Con un item de esa base delante el plan va sobre él; si no, sobre la base limpia.
        const c = realCrafteo?.estado === "listo" ? realCrafteo.crafteo : null;
        if (c && coincidePlan(plan, c)) planPrincipal?.mostrar(c);
        else controladorReal?.usarBase(textoDeBase(plan.clase, plan.base, nivel));
        document.querySelector('#craft-subtabs [data-craft-tab="planificador"]')?.click();
        const panelGuardados = document.getElementById("craft-guardados");
        if (panelGuardados) panelGuardados.hidden = true;
        document.getElementById("btn-craft-guardados-toggle")?.setAttribute("aria-expanded", "false");
      },
    });
    document.getElementById("btn-craft-guardados-toggle")?.addEventListener("click", () => {
      const panel = document.getElementById("craft-guardados");
      const btn = document.getElementById("btn-craft-guardados-toggle");
      if (!panel) return;
      const abrir = panel.hidden;
      panel.hidden = !abrir;
      btn?.setAttribute("aria-expanded", String(abrir));
      if (abrir) {
        document.querySelector<HTMLElement>('#craft-subtabs [data-craft-tab="planificador"]')?.click();
        guardados.pintar();
      }
    });
    document.getElementById("craft-recetas-toggle")?.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-receta-tab]") : null;
      const tipo = btn?.dataset.recetaTab;
      if (!tipo) return;
      document.querySelectorAll<HTMLElement>("#craft-recetas-toggle [data-receta-tab]").forEach((b) => {
        const activo = b.dataset.recetaTab === tipo;
        b.classList.toggle("is-active", activo);
        b.setAttribute("aria-selected", String(activo));
      });
      const inst = document.getElementById("craft-instilling");
      const forja = document.getElementById("craft-forja");
      if (inst) inst.hidden = tipo !== "instilling";
      if (forja) forja.hidden = tipo !== "forja";
    });
    document.getElementById("craft-subtabs")?.addEventListener("click", (e) => {
      const tab = e.target instanceof Element ? e.target.closest("[data-craft-tab]")?.getAttribute("data-craft-tab") : null;
      if (tab === "recetas") void recetas.abrir();
    });
    exchange = crearExchange(document.getElementById("price-exchange-panel"), {
      entradas: () => controladorReal.entradasExchange(),
      buscar: (b) => controladorReal.buscarExchange(b),
      formatear: (v) => controladorReal?.obtenerNinja()?.divisas.formatear(v) ?? String(v),
      abrirEnlace: (url) => void controladorReal?.abrirUrl(url),
    });
    buscarMejora = crearBuscarMejora(document.getElementById("buscar-mejora"), {
      ficha: document.getElementById("mejora-puesta"),
      selectorExterno: true,
      alElegirHueco: (hueco) => personajeVista?.marcarHueco(hueco),
      huecos: async () => {
        void controladorReal?.obtenerNinja()?.cargarUnicos().catch(() => {});
        return (await controladorReal?.huecosMejora()) ?? null;
      },
      mods: (todas) => controladorReal.modsTrade(todas),
      pseudos: () => controladorReal.pseudosTrade(),
      modsBase: async (base) => {
        const r = await modsDeBase({ base, nivelItem: 82, rareza: "Rare" });
        return r ? [...r.pool, ...r.esencias.map((e) => e.mod), ...(r.abyss ?? []), ...(r.sangre ?? [])].flatMap((m) => m.lineas) : [];
      },
      buscar: async (o, alAvanzar) => {
        const r = await controladorReal.buscarMejora(o, alAvanzar);
        if (r.sesionCaducada) void leerPoesessid();
        return r;
      },
      abrirOferta: abrirOfertaTrade,
      divisas: () => controladorReal?.obtenerNinja()?.divisas,
      icono: (nombre, base) => controladorReal?.obtenerNinja()?.icono({ rareza: 'Unique', nombre, base }),
      abrirEnlace: (url) => void controladorReal?.abrirUrl(url),
      craftear: craftearOferta,
      copiar: async (o, hueco, similares) => {
        const texto = await textoCopiado(o).catch(() => undefined);
        const item = texto ? parsearItem(texto) : null;
        if (!texto || !item) {
          showToast(tx("No se puede copiar este item."));
          return false;
        }
        void navigator.clipboard?.writeText(texto).catch(() => {});
        huecoPedido = { texto: item.texto, hueco, oferta: o, similares };
        itemEnBuscarMejora = ""; // aunque sea el mismo item, se vuelve a la pieza que se buscaba
        controladorReal.procesarItemCopiado(texto);
        document.getElementById("main-stage").scrollTo({ top: 0, behavior: "smooth" });
        return true;
      },
    });
    calculoBuild = crearCalculo(document.getElementById("calculo-panel"), document.getElementById("calculo-cuerpo"), {
      leer: async () => (await controladorReal?.leerCalculo()) ?? null,
      guardar: (ajustes) => controladorReal.guardarCalculo(ajustes),
    });
    personajeVista = crearPersonaje(
      document.getElementById("personaje-cabecera"),
      document.getElementById("personaje-stats"),
      document.getElementById("personaje-equipo"),
      document.getElementById("personaje-skills"),
      document.getElementById("personaje-arbol"),
      document.getElementById("personaje-guia"),
      {
        estadoBuilds: () => ({
          instalado: Boolean(realEstadoPob?.instalado),
          builds: realEstadoPob?.builds ?? [],
          buildActiva: realBuildPob,
          infoBuild: realInfoBuild,
          cuenta: String(realStash?.cuentaPoe || ""),
          liga: String(realStash?.ligaTrade || ""),
        }),
        leer: async () => {
          const ninja = controladorReal?.obtenerNinja();
          if (ninja) {
            void Promise.all([ninja.cargarUnicos(), ninja.cargarExchange()])
              .then(() => personajeVista?.refrescarIconos())
              .catch(() => {});
          }
          return (await controladorReal?.leerPersonaje()) ?? null;
        },
        seleccionarBuild: (ruta) => controladorReal.seleccionarBuildPob(ruta),
        borrarBuild: (ruta) => controladorReal.borrarBuildPegada(ruta),
        pegarCodigo: async (nombre, codigo, mantenerCalculo) => {
          const build = await controladorReal.pegarCodigoPob(nombre, codigo, mantenerCalculo);
          return `${tx`«${build.nombre}» guardada y activa.`} ${textoPiezasCambiadas(build)}`.trim();
        },
        cargarPlanificador: async (contenido, archivo) => {
          const base = nombreBuildDesdeRuta(realBuildPob, realEstadoPob?.builds);
          const { nombre, resumen: r } = await controladorReal.cargarPlanificador(contenido, archivo);
          return [
            tx`«${nombre}» guardada y elegida. Del .build: ${r.pasivas} pasivas y ${r.skills} skills. De «${base}»: items, nivel y niveles de las gemas.`,
            r.desconocidas + r.sueltas ? tx`Sin cargar: ${r.desconocidas + r.sueltas} pasivas o gemas que PoB2 no reconoce o no puede conectar.` : "",
            r.gemas ? tx`${r.gemas} skills no estaban en «${base}»: su nivel es el que pone PoB2, no el tuyo.` : "",
            r.atributos ? tx`${r.atributos} nodos de atributo sin elegir en el archivo: PoB2 los cuenta como Fuerza.` : "",
          ].filter(Boolean).join(" ");
        },
        releer: async () => {
          const fecha = () => realEstadoPob?.builds.find((b) => b.ruta === realBuildPob)?.modificada;
          const antes = fecha();
          await controladorReal.actualizarPob();
          return fecha() === antes ? tx`Leída de nuevo, sin cambios. Si la acabas de cambiar en PoB2, guárdala allí primero.` : tx`Build actualizada.`;
        },
        guias: async () => {
          void controladorReal?.obtenerNinja()?.cargarUnicos().catch(() => {});
          return (await controladorReal?.guias()) ?? null;
        },
        importarGuia: (contenido, archivo) => controladorReal.importarGuia(contenido, archivo),
        importarGuiaCodigo: (nombre, codigo) => controladorReal.importarGuiaCodigo(nombre, codigo),
        borrarGuia: (archivo) => controladorReal.borrarGuia(archivo),
        compararGuia: (archivo) => controladorReal.compararConGuia(archivo),
        calcularCambiosGuia: (cambios) => controladorReal.calcularCambiosGuia(cambios),
        buscarPiezaGuia: (pieza, opciones) => controladorReal.buscarPiezaGuia(pieza, opciones).catch((e) => showToast(e instanceof Error ? e.message : String(e))),
        craftearPiezaGuia: (pieza) => craftearPiezaGuia(pieza).catch((e) => showToast(e instanceof Error ? e.message : String(e))),
        leerImpactoEquipo: async () => (await controladorReal?.leerImpactoEquipo()) ?? null,
        leerImpactoGema: async (grupo, gema) => (await controladorReal?.leerImpactoGema(grupo, gema)) ?? null,
        leerOptimizador: async (prioridad) => (await controladorReal?.leerOptimizador(prioridad)) ?? null,
        cambiarHabilidadRapida: async (habilidad, nombre, parte) => {
          await controladorReal.cambiarHabilidadRapida(habilidad, nombre, parte);
          void vistaCalculo?.actualizar();
        },
        irASubtab: (tab) => uiModerna?.activarSubtabPersonaje(tab),
        buscarMejoraEnHueco: (hueco) => {
          buscarMejora?.elegirHueco(hueco, true);
        },
        elegirHuecoComparado: (hueco) => {
          huecoMejora = hueco;
          renderMejoraReal();
        },
        icono: (nombre, rareza) => controladorReal?.obtenerIcono({ rareza, nombre, base: nombre }),
      },
    );
    const depCraft = {
      ninja: async () => {
        await controladorReal?.asegurarPreciosCrafteo();
        return controladorReal?.obtenerNinja();
      },
      buscarHecho: (objetivo) => controladorReal.buscarHecho(objetivo),
      existencias: () => controladorReal?.existenciasStash(),
      comprarMaterial: (moneda, cantidad) => {
        switchView("precio");
        exchange?.comprar(moneda, cantidad);
        document.getElementById("price-exchange-panel")?.scrollIntoView({ block: "start" });
      },
      abrirEnlace: (url) => void controladorReal?.abrirUrl(url),
    };
    copia = crearCopia(document.getElementById("craft-copiar"), depCraft);
    // El planificador real sustituye al de ejemplo y queda oculto hasta que haya un item crafteable.
    const plannerGrid = document.getElementById("craft-planner-grid");
    if (plannerGrid) {
      plannerGrid.hidden = true;
      planPrincipal = crearPlanPrincipal(plannerGrid, {
        ...depCraft,
        alCambiar: () => renderRightRailReal(realCurrentItem),
      });
    }
    // El veredicto grande es del ejemplo: con datos reales el resultado va en la ficha del item.
    document.querySelector("#view-mejora .verdict-banner")?.remove();

    const ratesStatus = document.getElementById("home-rates-status");
    if (ratesStatus) ratesStatus.textContent = tx("poe.ninja · cargando…");

    renderCharBannerReal();
    renderRightRailReal(null);
    renderPriceReal(null);
    renderTradeReal();
    renderRealHistory();
    renderAjustesPobReal();
    renderMejoraReal();
    renderCrafteoReal();
    renderHomeWealthReal();
    renderStashReal();
    renderChequeoMapa();
    renderAjustesMapas();

    // Delegación de eventos del trade oficial en la vista Precio (solo Tauri).
    // Los mismos manejadores sirven para el panel de búsqueda y para los filtros dentro de la tarjeta del item.
    const panelesFiltros = [document.getElementById("price-filters-panel"), document.querySelector("#view-precio .item-card")];
    panelesFiltros.forEach((el) => el && iniciarLimites(el));
    const priceFiltersPanel = {
      addEventListener: (tipo, fn) => panelesFiltros.forEach((el) => el?.addEventListener(tipo, fn)),
    };
    const priceListingsPanel = document.getElementById("price-listings-panel");

    priceFiltersPanel?.addEventListener("click", (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      const menuBtn = el.closest("[data-trade-menu]");
      if (menuBtn) {
        e.stopPropagation();
        const id = menuBtn.getAttribute("data-trade-menu");
        realTradeMenuAbierto = realTradeMenuAbierto === id ? null : id;
        renderTradeReal();
        return;
      }
      const opcion = el.closest("[data-trade-opcion]");
      if (opcion) {
        e.stopPropagation();
        const cual = opcion.getAttribute("data-trade-opcion");
        const valor = opcion.getAttribute("data-trade-valor") ?? "";
        realTradeMenuAbierto = null;
        if (cual === "divisa" || cual === "estado" || cual === "tiempo") {
          controladorReal?.actualizarAjusteTrade({ [cual]: valor });
        }
        return;
      }
      if (realTradeMenuAbierto && !el.closest(".barra-trade")) {
        cerrarMenuTradeReal();
      }
      const urlEl = el.closest("[data-trade-url]");
      if (urlEl) {
        const url = urlEl.getAttribute("data-trade-url");
        if (url) controladorReal?.abrirUrl(url);
        return;
      }
      const botonAccion = el.closest("[data-trade-accion]");
      const accion = botonAccion?.getAttribute("data-trade-accion");
      if (accion === "propiedades") {
        realTradeVerPropiedades = !realTradeVerPropiedades;
        renderTradeReal();
      } else if (accion === "derivados") {
        realTradeVerDerivados = !realTradeVerDerivados;
        renderTradeReal();
      } else if (accion === "alternar-base") {
        controladorReal?.elegirBaseTrade(!realTrade?.ajustes?.mismaBase);
      } else if (accion === "alternar-categoria") {
        controladorReal?.alternarCategoriaTrade();
      } else if (accion === "alternar-rareza") {
        controladorReal?.alternarRarezaTrade();
      } else if (accion === "alternar-filtro") {
        const idx = Number(botonAccion.getAttribute("data-idx"));
        controladorReal?.alternarFiltroTrade(idx, !realTrade?.filtros?.[idx]?.activo);
      } else if (accion === "buscar") {
        realTradeMenuAbierto = null;
        realTradeWhisperCopiado = null;
        void (realTrade?.comoBase?.ver ? controladorReal?.buscarBase() : controladorReal?.buscarEnTrade());
      }
    });

    priceFiltersPanel?.addEventListener("change", (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement)) return;
      if (el.dataset.tradeModo) {
        realTradeWhisperCopiado = null;
        controladorReal?.elegirModoBase(el.dataset.tradeModo === "base");
      }
      if (el.dataset.tradeModo === "rapido" || el.dataset.tradeModo === "amplio") {
        controladorReal?.actualizarAjusteTrade({ modoPrecio: el.dataset.tradeModo });
        return;
      }
      if (el.dataset.tradeMismaBase !== undefined) {
        controladorReal?.elegirBaseTrade(el.checked);
        return;
      }
      if (el.dataset.tradeFiltro !== undefined) {
        controladorReal?.alternarFiltroTrade(Number(el.dataset.tradeFiltro), el.checked);
        return;
      }
      if (el.dataset.tradeMin !== undefined) {
        const f = controladorReal?.actualizarMinFiltroTrade(Number(el.dataset.tradeMin), el.value);
        if (f) {
          el.classList.toggle("editado", Boolean(f.editado));
          marcarLimitesTradeDom(el, f);
        }
        return;
      }
      if (el.dataset.tradeMax !== undefined) {
        const f = controladorReal?.actualizarMaxFiltroTrade(Number(el.dataset.tradeMax), el.value);
        if (f) marcarLimitesTradeDom(el, f);
      }
    });

    priceFiltersPanel?.addEventListener("input", (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement)) return;
      if (el.dataset.tradeMin !== undefined) {
        const f = controladorReal?.actualizarMinFiltroTrade(Number(el.dataset.tradeMin), el.value);
        if (f) {
          el.classList.toggle("editado", Boolean(f.editado));
          marcarLimitesTradeDom(el, f);
        }
        return;
      }
      if (el.dataset.tradeMax !== undefined) {
        const f = controladorReal?.actualizarMaxFiltroTrade(Number(el.dataset.tradeMax), el.value);
        if (f) marcarLimitesTradeDom(el, f);
      }
    });

    priceListingsPanel?.addEventListener("click", (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      const urlEl = el.closest("[data-trade-url]");
      if (urlEl) {
        e.stopPropagation();
        const url = urlEl.getAttribute("data-trade-url");
        if (url) controladorReal?.abrirUrl(url);
        return;
      }
      const orden = el.closest("[data-orden-ofertas]")?.getAttribute("data-orden-ofertas");
      if (esOrdenOfertas(orden)) {
        guardarOrdenOfertas(orden);
        renderTradeReal();
        return;
      }
      const ofertaEl = el.closest("[data-trade-oferta]");
      if (ofertaEl) {
        const b = busquedaVisible(realTrade?.busqueda, realTrade?.comoBase);
        const o = b && typeof b === "object" && "ofertas" in b ? b.ofertas[Number(ofertaEl.getAttribute("data-trade-oferta"))] : null;
        if (o) void abrirOfertaTrade(o, b.enlace).then((vendida) => { if (vendida) renderTradeReal(); });
        return;
      }
      const craftearEl = el.closest("[data-trade-craftear]");
      if (craftearEl) {
        const b = busquedaVisible(realTrade?.busqueda, realTrade?.comoBase);
        if (b && typeof b === "object" && "ofertas" in b) craftearOferta(b.ofertas[Number(craftearEl.getAttribute("data-trade-craftear"))]);
        return;
      }
      const whisperEl = el.closest("[data-trade-whisper]");
      if (whisperEl) {
        e.stopPropagation();
        const idx = Number(whisperEl.getAttribute("data-trade-whisper"));
        const b = busquedaVisible(realTrade?.busqueda, realTrade?.comoBase);
        const ofertas = b && typeof b === "object" && "ofertas" in b ? b.ofertas : null;
        const w = ofertas?.[idx]?.whisper;
        if (w && navigator.clipboard) {
          void navigator.clipboard.writeText(w).then(() => {
            realTradeWhisperCopiado = idx;
            renderTradeReal();
            showToast(tx("Whisper copiado al portapapeles"));
            setTimeout(() => {
              if (realTradeWhisperCopiado === idx) {
                realTradeWhisperCopiado = null;
                renderTradeReal();
              }
            }, 1500);
          });
        }
        return;
      }
    });

    document.addEventListener("click", (e) => {
      if (realTradeMenuAbierto && !(e.target instanceof Element && e.target.closest(".barra-trade"))) {
        cerrarMenuTradeReal();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && realTradeMenuAbierto) {
        cerrarMenuTradeReal();
      }
    });

    void iniciarDatosReales({
      alCambiarLiga(liga) {
        syncLeague(liga);
      },
      alCambiarItem(item) {
        realCurrentItem = item;
        copia?.ponerUltimo(item);
        // El aviso de Mapas en el menú solo se enseña mientras el item activo es un waystone o una tablet.
        document.body.dataset.itemMapa = esMapa(item) ? "1" : "";
        renderRightRailReal(item);
        renderPriceReal(item);
        renderRealHistory(); // marca la fila del item activo, o ninguna si se ha quitado
        recetas?.mostrar(item);
        if (item?.rareza === "Currency") exchange?.proponer(item.nombre);
      },
      alCambiarEstadoPob(estado, buildPob, infoBuild) {
        realEstadoPob = estado;
        realBuildPob = buildPob;
        realInfoBuild = infoBuild || null;
        renderCharBannerReal();
        renderAvisosPob();
        renderAjustesPobReal();
        renderMejoraReal();
        const clave = JSON.stringify([buildPob, estado.instalado, estado.version, estado.builds.find((b) => b.ruta === buildPob)?.modificada, estado.calculo]);
        if (clave !== buscarMejoraPob) {
          buscarMejoraPob = clave;
          void calculoBuild?.actualizar();
          void buscarMejora?.actualizar();
          personajeVista?.refrescarCabecera();
        }
      },
      alCambiarMejora(mejora) {
        realMejora = mejora;
        renderMejoraReal();
        renderRightRailReal(realCurrentItem);
        if (mejora.estado === "basica") renderPriceReal(realCurrentItem);
        if ((mejora.estado === "listo" || mejora.estado === "basica") && realCrafteo?.estado === "listo") renderCrafteoReal(); // diferencias con lo equipado en sus mods
      },
      alCambiarCrafteo(crafteo) {
        realCrafteo = crafteo;
        planPrincipal?.mostrar(crafteo.estado === "listo" ? crafteo.crafteo : null);
        copia?.mostrar(crafteo.estado === "listo" ? crafteo.crafteo : null);
        const modsEmulador = crafteo.estado === "listo" ? crafteo.crafteo.modsPob : null;
        if (huecoEmulador) huecoEmulador.hidden = !modsEmulador;
        emulador?.mostrar(modsEmulador);
        if (crafteo.estado === "listo" && crafteo.item.texto !== realCraftUltimoTexto) {
          realCraftUltimoTexto = crafteo.item.texto;
          const grupos = gruposDisponibles(crafteo.crafteo);
          const primero = grupos[0];
          realCraftGrupo = primero ? claveGrupo(primero) : "";
          realCraftTierMin = primero ? Math.min(2, primero.totalTiers) : 1;
        }
        renderCrafteoReal();
        renderRightRailReal(realCurrentItem);
        renderPriceReal(realCurrentItem);
        renderTradeReal();
      },
      alCambiarEquipadoCraft(piezas) {
        emulador?.ponerEquipado(piezas);
      },
      alCambiarTrade(estado) {
        const cambioItem = estado.itemTexto !== realTradeUltimoTexto;
        realTrade = estado;
        if (cambioItem) {
          realTradeUltimoTexto = estado.itemTexto;
          realTradeMenuAbierto = null;
          realTradeVerDerivados = false;
          realTradeVerPropiedades = false;
          realTradeWhisperCopiado = null;
        } else if (estado.busqueda === "buscando" || estado.busqueda === null) {
          realTradeWhisperCopiado = null;
        }
        renderTradeReal();
        renderPriceReal(realCurrentItem);
        renderRightRailReal(realCurrentItem);
        renderRealHistory();
      },
      alCambiarStash(stash) {
        realStash = stash;
        fijarBaseSesion();
        renderSesionReal();
        renderCharBannerReal();
        renderHomeWealthReal();
        renderStashReal();
        pintarTienda();
        planPrincipal?.actualizarStash();
        copia?.actualizarStash();
      },
      alCambiarTienda: pintarTienda,
      alCambiarMapa(estado) {
        realMapa = estado;
        mapasPeligroActual = estado.mapasPeligro;
        renderChequeoMapa();
        renderAjustesMapas();
        if (realCurrentItem) renderRightRailReal(realCurrentItem);
      },
      alCambiarHistorial(lista) {
        if (hayCopiaNueva(realHistory, lista) || selectedRealHistoryIndex >= lista.length) selectedRealHistoryIndex = 0;
        realHistory = lista;
        renderRealHistory();
      },
      alCambiarDivisas(tasas) {
        void cargarLigas();
        if (tasas.liga) syncLeague(tasas.liga);
        if (tasas.divAEx) {
          DIV_TO_EX = tasas.divAEx;
          tasaExLista = true;
        }
        if (tasas.divAChaos) {
          DIV_TO_CHAOS = tasas.divAChaos;
          tasaChaosLista = true;
        }
        if (tasas.divAEx || tasas.divAChaos) {
          renderTasaBarra();
          void refrescarSesion(); // el coste de los mapas necesita el cambio
        }
        if (tasas.filas.length) {
          DIVISAS_TASAS = tasas.filas;
        }
        renderHomeRates();
        const rs = document.getElementById("home-rates-status");
        if (rs) rs.textContent = tasas.actualizado;
        if (realCrafteo?.estado === "listo") renderCrafteoReal();
        renderHomeWealthReal();
        renderStashReal();
        void renderHomeMoversReal().then(() => { renderHomeFavoritesReal(); mercado?.pintar(); });
      },
      alFallarDivisas() {
        mostrarMercadoSinDatos(tx("No se pudieron cargar los precios."));
        const rs = document.getElementById("home-rates-status");
        if (rs) rs.textContent = tx("poe.ninja · sin conexión");
      }
    }).then((ctrl) => {
      controladorReal = ctrl;
      void cargarLigas();
      // Si los precios llegaron antes que el controlador, el mercado aún no se ha pintado.
      void renderHomeMoversReal().then(() => renderHomeFavoritesReal());
      if (activeView === "mercado") void mercado?.mostrar();
      if (vistoPendiente) void craftearVisto(vistoPendiente);
      void calculoBuild?.actualizar();
      void buscarMejora?.actualizar(); // el estado de PoB2 pudo llegar antes que el controlador
      personajeVista?.refrescarCabecera();
    }).catch((err) => {
      console.error(tx("Error al iniciar datos reales:"), err);
      const rs = document.getElementById("home-rates-status");
      if (rs) rs.textContent = tx("poe.ninja · sin conexión");
    });
  } else {
    // Modo vista previa web (npm run web:dev abriendo /principal.html): solo datos de ejemplo.
    renderPriceItemCard(SAMPLE_ITEMS[0]);
    renderRightRail(SAMPLE_ITEMS[0]);
    renderHistory();
    renderChequeoMapa();
    renderAjustesMapas();
  }
})();
