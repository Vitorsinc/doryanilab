// @ts-nocheck
import './principal.css';
import { aplicarArteRarezas, cargarArte, claseDeAscendencia, rarezaDeArte } from '../arte';
import { esTauri, iniciarDatosReales, rarezaACss } from './datos';

(function () {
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

  const TITULO_ICONO_TRADE = "Icono disponible al buscar en el trade";

  function urlIconoPermitida(url) {
    return typeof url === "string" && (
      url.startsWith("https://web.poecdn.com/") ||
      url.startsWith("https://assets.poe.ninja/") ||
      url.startsWith("data:image/")
    ) ? url : undefined;
  }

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
      (base && ICONOS[base])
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
      const contenido = lineas
        .map((l) => {
          if (l.tipo === "separador") {
            return '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>';
          }
          if (l.tipo === "secundario") {
            return `<div class="item-prop-line is-secondary"><span class="prop-label">${escHtml(l.etiqueta)}: </span><span class="prop-val num">${escHtml(l.valor)}</span></div>`;
          }
          const valCls = l.tipo === "mod" ? "prop-val is-mod num" : "prop-val num";
          return `<div class="item-prop-line"><span class="prop-label">${escHtml(l.etiqueta)}: </span><span class="${valCls}">${escHtml(l.valor)}</span></div>`;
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

  function renderModsYAmbientacionReal(item, sinModsTexto, mostrarKind = false) {
    const tieneMods = Boolean(item.mods && item.mods.length);
    const tieneAmb = Boolean(item.ambientacion && item.ambientacion.length);
    let html = "";
    if (tieneMods) {
      const modsHtml = item.mods
        .map((m) => {
          const tierCls = m.tier === 1 ? "tier-badge tier-1" : m.tier >= 6 ? "tier-badge tier-low" : "tier-badge";
          const kindHtml = mostrarKind && (m.kind === "P" || m.kind === "S")
            ? `<span class="affix-kind" title="${m.kind === "P" ? "Prefijo" : "Sufijo"}">${m.kind}</span>`
            : "";
          const badge = m.tier ? `<span class="${tierCls}">T${m.tier}</span>` : "";
          return `<li class="mod-row"><span>${escHtml(m.text)}</span><span class="mod-meta">${kindHtml}${badge}</span></li>`;
        })
        .join("");
      html += `<ul class="mod-list">${modsHtml}</ul>`;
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

  function precioConIcono(texto, tamano = 17) {
    const str = escHtml(texto);
    if (/\bdiv(ine)?(\/h|\/mapa)?\b/i.test(str)) {
      return `<span class="price-inline"><span>${str}</span>${iconoDivisa("div", tamano)}</span>`;
    }
    if (/\bex(alt(ados)?)?(\/h)?\b/i.test(str)) {
      return `<span class="price-inline"><span>${str}</span>${iconoDivisa("ex", tamano)}</span>`;
    }
    if (/\bchaos\b/i.test(str)) {
      return `<span class="price-inline"><span>${str}</span>${iconoDivisa("chaos", tamano)}</span>`;
    }
    return str;
  }

  function hydrateStaticCurrencyIcons() {
    document.querySelectorAll("[data-currency-text]").forEach((el) => {
      el.innerHTML = precioConIcono(el.dataset.currencyText, 17);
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
    { from: "Divine Orb", to: "Exalted Orb", label: "1 div = 277,5 ex", sub: "Exalted Orb", delta: "+4,2%", dir: "good" },
    { from: "Divine Orb", to: "Chaos Orb", label: "1 div = 19,2 chaos", sub: "Chaos Orb", delta: "-1,8%", dir: "bad" },
    { from: "Mirror of Kalandra", to: "Divine Orb", label: "1 mirror = 1.303 div", sub: "Referencia liga", delta: "-6,4%", dir: "bad" }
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
    { name: "Omen of Whittling", icon: "Omen of Whittling", rarity: "currency", current: "0,92 div", target: "≤ 1,0 div", hit: true, status: "Por debajo del objetivo" },
    { name: "Ingenuity", icon: "Ingenuity", rarity: "unique", current: "19,8 div", target: "≤ 18,0 div", hit: false, status: "A +1,8 div del objetivo" },
    { name: "Greater Essence of Haste", icon: "Greater Essence of Haste", rarity: "currency", current: "18 ex", target: "≤ 20 ex", hit: true, status: "Por debajo del objetivo" }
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
        "Guantes · Calidad: +20%",
        "Escudo de Energía: 68",
        "Requiere Nivel 65, 58 Int · ilvl 79"
      ],
      implicit: null,
      mods: [
        { text: "+54 al Escudo de Energía máximo", tier: 1, kind: "P" },
        { text: "+82 a la Vida máxima", tier: 2, kind: "P" },
        { text: "Añade 12 a 21 de Daño Físico a los Ataques", tier: 3, kind: "P" },
        { text: "+12% de Velocidad de Ataque", tier: 2, kind: "S" },
        { text: "+41% a la Resistencia al Rayo", tier: 2, kind: "S" },
        { text: "+19% a la Resistencia al Frío", tier: 7, kind: "S" }
      ],
      price: "1,8 – 2,4 div",
      confidence: "Media",
      confCls: "tag tag-warn",
      verdict: "Lateral",
      verdictNote: "+3,1% DPS · +88 ES · -410 Evasión",
      craftHint: "3/3 P · 3/3 S · T7 Frío objetivo de Whittling",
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
        "Anillo · Requiere Nivel 64 · ilvl 81"
      ],
      implicit: "+23% a la Resistencia al Caos",
      mods: [
        { text: "+74 a la Vida máxima", tier: 1, kind: "P" },
        { text: "Añade 18 a 34 de Daño de Rayo a los Ataques", tier: 1, kind: "P" },
        { text: "+52 al Maná máximo", tier: 3, kind: "P" },
        { text: "+145 a la Puntuación de Evasión", tier: 2, kind: "S" },
        { text: "+38% a la Resistencia al Frío", tier: 2, kind: "S" },
        { text: "+24% a la Resistencia al Fuego", tier: 5, kind: "S" }
      ],
      price: "3,4 – 4,2 div",
      confidence: "Alta",
      confCls: "tag tag-good",
      verdict: "Mejora",
      verdictNote: "+8,4% DPS · +64 Vida · cap Caos 75%",
      craftHint: "3/3 P · 3/3 S · base lista para equipar",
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
        "Arco · Calidad: +20%",
        "Daño Físico: 142–296 · DPS: 368",
        "Dispara 1 flecha adicional · ilvl 82"
      ],
      implicit: "Los ataques de arco disparan 1 flecha adicional",
      mods: [
        { text: "156% de Daño Físico aumentado", tier: 2, kind: "P" },
        { text: "Añade 24 a 45 de Daño Físico", tier: 2, kind: "P" },
        { text: "+21% de Velocidad de Ataque", tier: 1, kind: "S" },
        { text: "+3,8% a la Probabilidad de Golpe Crítico", tier: 2, kind: "S" },
        { text: "+28 a la Destreza", tier: 4, kind: "S" }
      ],
      price: "6,5 – 7,8 div",
      confidence: "Media",
      confCls: "tag tag-warn",
      verdict: "Mejora",
      verdictNote: "+14,2% DPS · 1 prefijo libre para Exalted",
      craftHint: "2/3 P · 3/3 S · admite 1 Exalted Orb seguro",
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
        "Botas · Escudo de Energía: 54",
        "Requiere Nivel 62 · ilvl 77"
      ],
      implicit: null,
      mods: [
        { text: "+20% de Velocidad de Movimiento", tier: 4, kind: "P" },
        { text: "+48 a la Vida máxima", tier: 5, kind: "P" },
        { text: "+31% a la Resistencia al Fuego", tier: 3, kind: "S" },
        { text: "+19% a la Resistencia al Rayo", tier: 6, kind: "S" }
      ],
      price: "35 – 45 ex",
      confidence: "Alta",
      confCls: "tag tag-good",
      verdict: "Empeora",
      verdictNote: "-10% Vel. Mov. · -62 Vida · -1.180 Evasión",
      craftHint: "2/3 P · 2/3 S · no compensa invertir currency",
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
        "Anillo · Requiere Nivel 60 · ilvl 80"
      ],
      implicit: "+10% a todas las Resistencias Elementales",
      mods: [
        { text: "+28% de Daño Elemental con Ataques", tier: 2, kind: "P" },
        { text: "+44 al Escudo de Energía máximo", tier: 2, kind: "P" },
        { text: "+32 a la Inteligencia", tier: 2, kind: "S" },
        { text: "+16% de Rareza de Objetos encontrados", tier: 3, kind: "S" }
      ],
      price: "1,1 – 1,5 div",
      confidence: "Alta",
      confCls: "tag tag-good",
      verdict: "Incierto",
      verdictNote: "+4,6% DPS · -42 Vida · Res. Rayo bajo cap",
      craftHint: "2/3 P · 2/3 S · 2 huecos abiertos",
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
        "Cinturón · Requiere Nivel 56 · ilvl 82"
      ],
      implicit: "El 20% de la recuperación de Frascos se aplica al instante",
      mods: [
        { text: "+68% de bonificación ganada de los Anillos equipados", tier: 1, kind: "U" }
      ],
      price: "18,5 – 21,0 div",
      confidence: "Alta",
      confCls: "tag tag-good",
      verdict: "Mejora",
      verdictNote: "+19,4% DPS al potenciar ambos anillos",
      craftHint: "Único · Divine Orb re-rollea rango 40–80%",
      comparePreset: null
    },
    {
      id: "lightning_arrow",
      time: "18:27",
      name: "Lightning Arrow (Niv. 20 · 20%)",
      base: "Gema de habilidad",
      rarity: "gem",
      ilvl: 80,
      props: [
        "Gema · Nivel 20 · Calidad +20% · 5 huecos"
      ],
      implicit: null,
      mods: [
        { text: "Dispara un rayo encadenado a 3 objetivos cercanos", tier: 1, kind: "G" }
      ],
      price: "2,6 – 3,0 div",
      confidence: "Alta",
      confCls: "tag tag-good",
      verdict: "Lateral",
      verdictNote: "Mismo nivel y calidad que tu gema equipada",
      craftHint: "Gema · solo corruptible con Vaal Orb",
      comparePreset: null
    },
    {
      id: "omen_whittling",
      time: "18:15",
      name: "Omen of Whittling",
      base: "Presagio de Ritual",
      rarity: "currency",
      ilvl: 80,
      props: [
        "Currency / Omen · Se consume al usar Chaos Orb"
      ],
      implicit: null,
      mods: [
        { text: "Tu próximo Chaos Orb elimina el modificador de menor nivel", tier: 1, kind: "C" }
      ],
      price: "0,9 – 1,0 div",
      confidence: "Alta",
      confCls: "tag tag-good",
      verdict: "—",
      verdictNote: "Consumible de crafteo (no equipable)",
      craftHint: "Ideal sobre Doom Grip para quitar T7 Frío",
      comparePreset: null
    }
  ];

  const TRADE_LISTINGS = [
    { price: "1,8 div", seller: "Vex_Wraeclast", online: true, age: "hace 8 min", mods: ["ES 52", "Vida 78", "Vel. Atq 11%", "Res. Rayo 38%"], needsCold: false },
    { price: "2,0 div", seller: "Kaelen_PoE2", online: true, age: "hace 19 min", mods: ["ES 56", "Vida 81", "Fís 11–19", "Vel. Atq 12%", "Res. Rayo 36%"], needsCold: false },
    { price: "2,0 div", seller: "MorvathTrade", online: false, age: "hace 42 min", mods: ["ES 51", "Vida 84", "Vel. Atq 10%", "Res. Rayo 40%"], needsCold: false },
    { price: "2,2 div", seller: "SeraDeadeye", online: true, age: "hace 1 h", mods: ["ES 55", "Vida 80", "Fís 12–20", "Vel. Atq 12%", "Res. Rayo 39%", "Res. Frío 18%"], needsCold: true },
    { price: "2,3 div", seller: "Nox_Sanctum", online: true, age: "hace 2 h", mods: ["ES 58", "Vida 76", "Fís 10–19", "Vel. Atq 13%", "Res. Rayo 41%"], needsCold: false },
    { price: "2,4 div", seller: "TalanCraft", online: true, age: "hace 3 h", mods: ["ES 54", "Vida 83", "Fís 13–21", "Vel. Atq 11%", "Res. Rayo 42%", "Res. Frío 22%"], needsCold: true },
    { price: "2,5 div", seller: "Aurelia_ES", online: true, age: "hace 5 h", mods: ["ES 60", "Vida 79", "Fís 12–22", "Vel. Atq 12%", "Res. Rayo 40%", "Res. Frío 27%"], needsCold: true }
  ];

  const COMPARE_PRESETS = {
    ring_upgrade: {
      icon: "Amethyst Ring",
      verdict: "Mejora",
      verdictClass: "v-mejora",
      headline: "Sol Band / Amethyst Ring — sustituye al Anillo derecho",
      summary: "Aumenta el DPS efectivo en +8,4%, suma +64 de vida y cierra la resistencia al caos sin perder el cap de fuego ni rayo.",
      columns: [
        {
          title: "vs Anillo izquierdo",
          equipped: "Dread Coil · Ruby Ring",
          equippedBase: "Ruby Ring",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "+1,2% (+2.040)", dir: "good" },
            { stat: "Vida", delta: "-18 (2.342)", dir: "bad" },
            { stat: "ES", delta: "0 (1.120)", dir: "flat" },
            { stat: "Maná", delta: "-12 (688)", dir: "bad" },
            { stat: "Res. Fuego", delta: "-32% (62% bajo cap)", dir: "bad" },
            { stat: "Res. Frío", delta: "+12% (75% cap)", dir: "good" },
            { stat: "Res. Rayo", delta: "0% (75% cap)", dir: "flat" },
            { stat: "Res. Caos", delta: "+23% (75% cap)", dir: "good" },
            { stat: "Armadura", delta: "-110 (1.420)", dir: "bad" },
            { stat: "Evasión", delta: "+40 (14.280)", dir: "good" }
          ]
        },
        {
          title: "vs Anillo derecho",
          equipped: "Bramble Eye · Topaz Ring",
          equippedBase: "Topaz Ring",
          recommended: true,
          rows: [
            { stat: "DPS", delta: "+8,4% (+14.280)", dir: "good" },
            { stat: "Vida", delta: "+64 (2.424)", dir: "good" },
            { stat: "ES", delta: "+22 (1.142)", dir: "good" },
            { stat: "Maná", delta: "+38 (738)", dir: "good" },
            { stat: "Res. Fuego", delta: "+14% (75% cap)", dir: "good" },
            { stat: "Res. Frío", delta: "+28% (75% cap)", dir: "good" },
            { stat: "Res. Rayo", delta: "-18% (75% cap)", dir: "flat" },
            { stat: "Res. Caos", delta: "+23% (75% cap)", dir: "good" },
            { stat: "Armadura", delta: "0 (1.530)", dir: "flat" },
            { stat: "Evasión", delta: "+145 (14.385)", dir: "good" }
          ]
        }
      ]
    },
    gloves_sidegrade: {
      icon: "Vaal Mitts",
      verdict: "Lateral",
      verdictClass: "v-lateral",
      headline: "Doom Grip / Vaal Mitts — intercambio equilibrado",
      summary: "Gana +3,1% de DPS y +88 de ES, pero reduce tu evasión y baja 11% la resistencia al frío (aún en cap).",
      columns: [
        {
          title: "vs Guantes equipados",
          equipped: "Gale Knuckle · Siphoning Mitts",
          equippedBase: "Siphoning Mitts",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "+3,1% (+5.270)", dir: "good" },
            { stat: "Vida", delta: "+14 (2.374)", dir: "good" },
            { stat: "ES", delta: "+88 (1.208)", dir: "good" },
            { stat: "Maná", delta: "-24 (676)", dir: "bad" },
            { stat: "Res. Fuego", delta: "0% (75% cap)", dir: "flat" },
            { stat: "Res. Frío", delta: "-11% (75% cap)", dir: "bad" },
            { stat: "Res. Rayo", delta: "+19% (75% cap)", dir: "good" },
            { stat: "Res. Caos", delta: "0% (52%)", dir: "flat" },
            { stat: "Armadura", delta: "0 (1.530)", dir: "flat" },
            { stat: "Evasión", delta: "-410 (13.830)", dir: "bad" }
          ]
        }
      ]
    },
    boots_downgrade: {
      icon: "Sekhema Sandals",
      verdict: "Empeora",
      verdictClass: "v-empeora",
      headline: "Dread Treads / Sekhema Sandals — pérdida clara de supervivencia",
      summary: "Pierdes 10% de velocidad de movimiento, -62 de vida y -1.180 de evasión sin aporte ofensivo.",
      columns: [
        {
          title: "vs Botas equipadas",
          equipped: "Storm Stride · Hunting Shoes",
          equippedBase: "Hunting Shoes",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "-1,8% (-3.060)", dir: "bad" },
            { stat: "Vida", delta: "-62 (2.298)", dir: "bad" },
            { stat: "ES", delta: "+54 (1.174)", dir: "good" },
            { stat: "Maná", delta: "0 (700)", dir: "flat" },
            { stat: "Res. Fuego", delta: "+6% (75% cap)", dir: "good" },
            { stat: "Res. Frío", delta: "-26% (64% bajo cap)", dir: "bad" },
            { stat: "Res. Rayo", delta: "-14% (75% cap)", dir: "bad" },
            { stat: "Res. Caos", delta: "-19% (33%)", dir: "bad" },
            { stat: "Armadura", delta: "0 (1.530)", dir: "flat" },
            { stat: "Evasión", delta: "-1.180 (13.060)", dir: "bad" }
          ]
        }
      ]
    },
    ring_uncertain: {
      icon: "Prismatic Ring",
      verdict: "Incierto",
      verdictClass: "v-incierto",
      headline: "Mire Loop / Prismatic Ring — depende de reajustar resistencias",
      summary: "Sube el DPS +4,6% y añade rareza de loot, pero quita vida plana y deja el atributo Destreza justo al límite del arco.",
      columns: [
        {
          title: "vs Anillo izquierdo",
          equipped: "Dread Coil · Ruby Ring",
          equippedBase: "Ruby Ring",
          recommended: false,
          rows: [
            { stat: "DPS", delta: "+2,1% (+3.570)", dir: "good" },
            { stat: "Vida", delta: "-58 (2.302)", dir: "bad" },
            { stat: "ES", delta: "+66 (1.186)", dir: "good" },
            { stat: "Maná", delta: "+16 (716)", dir: "good" },
            { stat: "Res. Fuego", delta: "-24% (70% bajo cap)", dir: "bad" },
            { stat: "Res. Frío", delta: "+10% (75% cap)", dir: "good" },
            { stat: "Res. Rayo", delta: "+10% (75% cap)", dir: "good" },
            { stat: "Res. Caos", delta: "0% (52%)", dir: "flat" },
            { stat: "Armadura", delta: "-110 (1.420)", dir: "bad" },
            { stat: "Evasión", delta: "-85 (14.155)", dir: "bad" }
          ]
        },
        {
          title: "vs Anillo derecho",
          equipped: "Bramble Eye · Topaz Ring",
          equippedBase: "Topaz Ring",
          recommended: true,
          rows: [
            { stat: "DPS", delta: "+4,6% (+7.820)", dir: "good" },
            { stat: "Vida", delta: "-42 (2.318)", dir: "bad" },
            { stat: "ES", delta: "+66 (1.186)", dir: "good" },
            { stat: "Maná", delta: "+22 (722)", dir: "good" },
            { stat: "Res. Fuego", delta: "+10% (75% cap)", dir: "good" },
            { stat: "Res. Frío", delta: "+10% (75% cap)", dir: "good" },
            { stat: "Res. Rayo", delta: "-22% (72% bajo cap)", dir: "bad" },
            { stat: "Res. Caos", delta: "0% (52%)", dir: "flat" },
            { stat: "Armadura", delta: "0 (1.530)", dir: "flat" },
            { stat: "Evasión", delta: "-30 (14.210)", dir: "bad" }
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
    { id: "currency", name: "Currency", type: "Currency", value: 74.2, delta: "+6,4 div", captured: "hace 11 min" },
    { id: "venta", name: "Venta — Raros", type: "Premium (comercio)", value: 38.5, delta: "+3,1 div", captured: "hace 18 min" },
    { id: "mapas", name: "Waystones y Tablets", type: "Mapas", value: 24.8, delta: "+1,8 div", captured: "hace 25 min" },
    { id: "esencias", name: "Esencias y Omens", type: "Esencia / Ritual", value: 19.4, delta: "+1,2 div", captured: "hace 41 min" },
    { id: "breach", name: "Brecha y Delirium", type: "Fragmentos", value: 16.1, delta: "+2,1 div", captured: "hace 1 h" },
    { id: "dump", name: "Quad — Dump", type: "Quad", value: 11.5, delta: "-0,4 div", captured: "hace 2 h" }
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

  function verdictTagClass(v) {
    if (v === "Mejora") return "tag tag-good";
    if (v === "Empeora") return "tag tag-bad";
    if (v === "Incierto") return "tag tag-warn";
    return "tag";
  }

  function rarityColorClass(r) {
    return "c-" + (r || "normal");
  }

  function fmtComma(num, decimals = 1) {
    return num.toFixed(decimals).replace(".", ",");
  }

  function fmtIntDots(num) {
    return String(Math.round(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function syncTradeRateUi() {
    const txt = `${tradeUsedRequests}/20 peticiones`;
    const topEl = document.getElementById("trade-rate");
    const homeEl = document.getElementById("home-trade-rate");
    if (topEl) topEl.textContent = txt;
    if (homeEl) homeEl.textContent = txt;
  }

  /* =======================================================================
     NAVEGACIÓN ENTRE VISTAS
     ======================================================================= */
  const navButtons = document.querySelectorAll(".nav-btn[data-view]");
  const viewSections = document.querySelectorAll(".view-section");
  const workspaceEl = document.getElementById("workspace");

  function switchView(viewName) {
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
    // El panel derecho se muestra en todas las vistas salvo Inicio y Ajustes
    workspaceEl.classList.toggle("hide-inspector", viewName === "ajustes" || viewName === "inicio");
    document.getElementById("main-stage").scrollTop = 0;
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  /* =======================================================================
     RENDERIZADO DE ITEM REAL (INICIO, PANEL DERECHO Y PRECIO)
     ======================================================================= */
  function renderRealPriceInline(item, tamano = 18) {
    if (item.estadoPrecio === "cargando") {
      return '<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>Buscando precio…</span></span>';
    }
    if (item.estadoPrecio === "listo") {
      return precioConIcono(item.precioTexto, tamano);
    }
    if (item.estadoPrecio === "trade-raro") {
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
            <div style="color: var(--text-strong); font-weight: 600; margin-bottom: 4px;">Aún no has copiado ningún item</div>
            <div>Pasa el ratón por un objeto en Path of Exile 2 y pulsa <span class="kbd">Ctrl+C</span> para verlo aquí y valorar su precio.</div>
          </div>
          <div class="home-btn-row">
            <button type="button" class="btn-primary" id="home-btn-view-price">Ver precio</button>
            <button type="button" disabled title="Próximamente">Buscar en el trade</button>
          </div>
        </div>
      `;
      document.getElementById("home-btn-view-price").addEventListener("click", () => switchView("precio"));
      return;
    }

    const arte = rarezaDeArte(item.rareza);
    box.dataset.arte = arte;
    const headerHtml = renderCabeceraItem(item.nombre, item.base, item.ilvl, item.rarityCss, arte, true, false);
    const iconHtml = iconoItemReal(item, 64);
    const modsPreview = item.mods.length
      ? item.mods.slice(0, 3).map((m) => `<div class="c-mod" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escHtml(m.text)}</div>`).join("")
      : item.ambientacion && item.ambientacion.length
        ? `<div class="item-flavour" style="text-align: left; padding: 0;">${escHtml(item.ambientacion.join(" "))}</div>`
        : '<div class="c-muted">Sin mods equipables detectados.</div>';
    const linkHtml = item.enlaceNinja
      ? `<a class="ninja-link" id="home-ninja-link">Ver en poe.ninja</a>`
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
                <span class="${escHtml(item.confCls)}">${escHtml(item.confianza)}</span>
                ${linkHtml}
              </div>
            </div>
          </div>
          <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
        </div>

        <div class="home-diff-box">
          <div class="home-diff-row">
            <span class="c-muted">Resumen</span>
            <span class="c-muted">${escHtml(item.precioDetalle)}</span>
          </div>
          ${modsPreview}
        </div>

        <div class="home-btn-row">
          <button type="button" class="btn-primary" id="home-btn-view-price">Ver precio</button>
          <button type="button" id="home-btn-search-trade" disabled title="Próximamente">Buscar en el trade</button>
        </div>
      </div>
    `;

    document.getElementById("home-btn-view-price").addEventListener("click", () => {
      renderPriceReal(realCurrentItem);
      switchView("precio");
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
      verdictEl.textContent = "—";
      verdictEl.className = "tag";
      cardEl.innerHTML = `<div class="empty-item-box">Aún no has copiado ningún item.<br>Pulsa <span class="kbd">Ctrl+C</span> sobre un item en PoE2.</div>`;
      renderHomeLastItemReal(null);
      return;
    }

    priceEl.innerHTML = renderRealPriceInline(item, 16);
    verdictEl.textContent = "Próximamente";
    verdictEl.className = "tag tag-est";

    const propsHtml = renderPropiedadesReal(item);
    const propsSep = propsHtml ? '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>' : "";

    const implicitHtml = item.implicitos.length
      ? `${item.implicitos.map((imp) => `<div class="c-mod" style="font-size: var(--fs-sm); text-align: center;">${escHtml(imp)}</div>`).join("")}
         <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>`
      : "";

    const bodyModsHtml = renderModsYAmbientacionReal(item, "Sin mods", false);
    const statusHtml = renderEstadoFinalReal(item);
    const arte = rarezaDeArte(item.rareza);

    cardEl.dataset.arte = arte;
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

  function renderPriceReal(item) {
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
    const btnRefresh = document.getElementById("btn-refresh-price");

    if (stratWrap) stratWrap.style.display = "none";
    if (sideMetrics) sideMetrics.style.display = "none";
    if (btnRefresh) btnRefresh.textContent = "Volver a valorar";

    if (!item) {
      if (card) {
        delete card.dataset.arte;
        card.innerHTML = `<div class="empty-item-box" style="padding: 36px 16px;">Aún no has copiado ningún item.<br>Pulsa <span class="kbd">Ctrl+C</span> sobre un item en PoE2 para valorarlo.</div>`;
      }
      confBadge.textContent = "Sin item";
      confBadge.className = "tag";
      rangeVal.textContent = "—";
      exaltVal.textContent = "Copia un item con Ctrl+C para consultar su precio en poe.ninja.";
      explainEl.innerHTML = `<span><strong>Estado:</strong> esperando item copiado desde el juego.</span><span class="c-muted">Solo lectura</span>`;
      variantsWrap.style.display = "none";
      variantsWrap.innerHTML = "";
      btnOpen.disabled = true;
      btnOpen.title = "Próximamente";
      btnOpenLabel.textContent = "Abrir búsqueda en el trade";
      return;
    }

    const propsHtml = renderPropiedadesReal(item);
    const propsSep = propsHtml ? '<div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>' : "";

    const implicitHtml = item.implicitos.length
      ? `${item.implicitos.map((imp) => `<div class="c-mod" style="font-size: var(--fs-md); text-align: center;">${escHtml(imp)}</div>`).join("")}
         <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>`
      : "";

    const bodyModsHtml = renderModsYAmbientacionReal(item, "Sin mods equipables", true);
    const statusHtml = renderEstadoFinalReal(item);
    const arte = rarezaDeArte(item.rareza);

    if (card) {
      card.dataset.arte = arte;
      card.innerHTML = `
        ${renderCabeceraItem(item.nombre, item.base, item.ilvl, item.rarityCss, arte, false, true)}
        <div class="item-body">
          <div class="item-icon-row">${iconoItemReal(item, 64)}</div>
          ${propsHtml}
          ${propsSep}
          ${implicitHtml}
          ${bodyModsHtml}
          ${statusHtml}
        </div>
      `;
    }

    confBadge.textContent = item.confianza;
    confBadge.className = item.confCls;
    rangeVal.innerHTML = renderRealPriceInline(item, 18);
    exaltVal.textContent = item.precioTotal || item.precioDetalle;
    explainEl.innerHTML = `<span><strong>Fuente:</strong> ${escHtml(item.precioDetalle)}</span><span class="c-muted num">Copiado a las ${escHtml(item.hora)}</span>`;

    if (item.variantes && item.variantes.length) {
      variantsWrap.style.display = "block";
      variantsWrap.innerHTML = `
        <div class="panel-title" style="margin-bottom: 6px;"><span>Otras variantes en poe.ninja</span></div>
        <table class="poe-table">
          <tbody>
            ${item.variantes.map((v) => `<tr><td class="c-muted">${escHtml(v.etiqueta)}</td><td class="ta-r num c-rare">${precioConIcono(v.precio, 15)}</td></tr>`).join("")}
          </tbody>
        </table>
      `;
    } else {
      variantsWrap.style.display = "none";
      variantsWrap.innerHTML = "";
    }

    if (item.enlaceNinja) {
      btnOpen.disabled = false;
      btnOpen.title = "Abrir en poe.ninja";
      btnOpenLabel.textContent = "Ver en poe.ninja";
    } else {
      btnOpen.disabled = true;
      btnOpen.title = "Próximamente";
      btnOpenLabel.textContent = "Abrir búsqueda en el trade";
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
    const priceHtml = precioConIcono(item.price, 18);
    const confText = item.confidence || "Media";
    const confCls = item.confCls || "tag tag-warn";

    box.innerHTML = `
      ${headerHtml}
      <div class="home-card-body">
        <div>
          <div class="home-item-preview">
            ${iconHtml}
            <div style="min-width: 0; flex: 1;">
              <div class="home-item-price num">${priceHtml}</div>
              <div style="margin-top: 4px;"><span class="${confCls}">Confianza: ${escHtml(confText)}</span></div>
            </div>
          </div>
          <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
        </div>

        <div class="home-diff-box">
          <div class="home-diff-row">
            <span class="c-muted">¿Me mejora? (PoB2)</span>
            <span class="${verdictTagClass(item.verdict)}">${escHtml(item.verdict)}</span>
          </div>
          <div style="color: var(--text-main);">${escHtml(item.verdictNote || "Simulación local lista con tu build activa.")}</div>
          <div class="c-muted">Crafteo: ${escHtml(item.craftHint || "Abre Crafteo para ver afijos y ruta.")}</div>
        </div>

        <div class="home-btn-row">
          <button type="button" class="btn-primary" id="home-btn-view-price">Ver precio</button>
          <button type="button" id="home-btn-search-trade">Buscar en el trade</button>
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
        readout.textContent = `Día ${p.day} · ${fmtComma(p.val)} div`;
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
            <td class="ta-r num ${netCls}" style="font-weight: 600;">${precioConIcono(`${netSign}${fmtComma(m.net, 2)} div`, 16)}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderHomeRates() {
    const container = document.getElementById("home-rates-list");
    if (!container) return;
    if (!DIVISAS_TASAS.length) {
      container.innerHTML = '<div class="empty-item-box">Sin datos de divisas disponibles.</div>';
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
              <div class="home-list-name num">${escHtml(r.label)}</div>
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
              <div class="c-muted num">${precioConIcono(`${fmtComma(m.valueDiv, m.valueDiv >= 100 ? 0 : 2)} div`, 16)}</div>
            </div>
          </div>
          <div class="home-list-right num ${dirCls}" style="font-weight: 700;">${escHtml(m.change7d)}</div>
        </div>
      `).join("");
    };
    renderList("home-movers-up", MERCADO_SUBIDAS, "c-good");
    renderList("home-movers-down", MERCADO_BAJADAS, "c-bad");
  }

  function renderHomeFavorites() {
    const container = document.getElementById("home-fav-list");
    if (!container) return;
    container.innerHTML = FAVORITOS.map((f) => `
      <div class="home-list-row ${f.hit ? "is-hit" : ""}">
        <div class="home-list-main">
          ${icono(f.icon, 32)}
          <div style="min-width: 0;">
            <div class="home-list-name ${rarityColorClass(f.rarity)}">${escHtml(f.name)}</div>
            <div class="c-muted num">Actual ${precioConIcono(f.current, 15)} · Obj. ${escHtml(f.target)}</div>
          </div>
        </div>
        <div class="home-list-right">
          <span class="tag ${f.hit ? "tag-good" : ""}">${escHtml(f.status)}</span>
        </div>
      </div>
    `).join("");
  }

  document.getElementById("btn-add-fav").addEventListener("click", () => {
    const form = document.getElementById("fav-add-form");
    const isOpen = form.classList.toggle("is-open");
    if (isOpen) {
      document.getElementById("fav-target-input").focus();
    }
  });

  document.getElementById("fav-add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const itemName = document.getElementById("fav-item-select").value;
    const targetRaw = document.getElementById("fav-target-input").value.trim() || "1,0 div";
    const refPrices = {
      "Omen of Dextral Erasure": { cur: "0,68 div", rarity: "currency" },
      "Orb of Annulment": { cur: "22 ex", rarity: "currency" },
      "Dualstring Bow": { cur: "2,1 div", rarity: "rare" },
      "Mirror of Kalandra": { cur: "685 div", rarity: "currency" }
    };
    const ref = refPrices[itemName] || { cur: "1,0 div", rarity: "currency" };
    FAVORITOS.unshift({
      name: itemName,
      icon: itemName,
      rarity: ref.rarity,
      current: ref.cur,
      target: "≤ " + targetRaw,
      hit: false,
      status: "Vigilando precio"
    });
    if (FAVORITOS.length > 4) FAVORITOS.pop();
    renderHomeFavorites();
    document.getElementById("fav-add-form").classList.remove("is-open");
    showToast("Favorito añadido: " + itemName + " (≤ " + targetRaw + ")");
  });

  document.getElementById("btn-check-update").addEventListener("click", () => {
    showToast("Las actualizaciones se gestionan desde los ajustes del overlay.");
  });

  /* =======================================================================
     PANEL DERECHO: ÚLTIMO ITEM COPIADO (MODO DEMO)
     ======================================================================= */
  function renderRightRail(item) {
    document.getElementById("rail-price").innerHTML = precioConIcono(item.price, 16);

    const verdictEl = document.getElementById("rail-verdict");
    verdictEl.textContent = item.verdict;
    verdictEl.className = verdictTagClass(item.verdict);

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
    showToast("Ctrl+C simulado: " + item.name + " (" + item.base + ")");
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.jump;
      if (esTauri) {
        if (target === "precio") renderPriceReal(realCurrentItem);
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
      es: "escudo de energía",
      life: "vida máxima",
      phys: "daño físico",
      as: "velocidad de ataque",
      lres: "resistencia al rayo",
      cres: "resistencia al frío",
      ilvl: "nivel de objeto"
    };
    chips.forEach((c) => {
      const pressed = c.getAttribute("aria-pressed") === "true";
      c.classList.toggle("is-relaxed", !pressed);
      if (!pressed) relaxedNames.push(labelMap[c.dataset.filter]);
    });

    const strictness = activeKeys.length;
    const coldActive = activeKeys.includes("cres");
    let minDiv = 1.8, maxDiv = 2.4, count = 23, conf = "Media", confCls = "tag tag-warn";

    if (strictness >= 7) {
      minDiv = 2.1; maxDiv = 2.7; count = 7; conf = "Baja"; confCls = "tag tag-bad";
    } else if (strictness === 6 && !coldActive) {
      minDiv = 1.8; maxDiv = 2.4; count = 23; conf = "Media"; confCls = "tag tag-warn";
    } else if (strictness >= 4) {
      minDiv = 1.5; maxDiv = 2.1; count = 41; conf = "Alta"; confCls = "tag tag-good";
    } else {
      minDiv = 1.0; maxDiv = 1.7; count = 86; conf = "Alta"; confCls = "tag tag-good";
    }

    const median = (minDiv + maxDiv) / 2;
    const listPrice = Math.round((median + 0.1) * 10) / 10;
    const waitPrice = Math.round((maxDiv + 0.1) * 10) / 10;

    if (!esTauri) {
      document.getElementById("price-range-val").innerHTML = precioConIcono(`${fmtComma(minDiv)} – ${fmtComma(maxDiv)} divine`, 18);
      document.getElementById("price-exalt-val").innerHTML = precioConIcono(`≈ ${fmtIntDots(minDiv * DIV_TO_EX)} – ${fmtIntDots(maxDiv * DIV_TO_EX)} exaltados`, 16);
      document.getElementById("price-median-val").innerHTML = precioConIcono(`${fmtComma(median)} div`, 16);
      document.getElementById("price-count-val").textContent = String(count);

      const confBadge = document.getElementById("price-conf-badge");
      confBadge.textContent = "Confianza: " + conf;
      confBadge.className = confCls;

      const relaxedText = relaxedNames.length === 0
        ? "sin filtros relajados (búsqueda exacta)"
        : `se relajó ${relaxedNames.length} ${relaxedNames.length === 1 ? "filtro" : "filtros"}: ${relaxedNames.join(", ")}`;
      document.getElementById("price-conf-explain").innerHTML =
        `<span><strong>Motivo:</strong> ${count} anuncios comparables; ${relaxedText}.</span><span class="c-muted">Actualizado hace 12 s</span>`;

      document.getElementById("strat-fast").innerHTML = precioConIcono(`${fmtComma(minDiv)} div`, 16);
      document.getElementById("strat-list").innerHTML = precioConIcono(`${fmtComma(listPrice)} div`, 16);
      document.getElementById("strat-wait").innerHTML = precioConIcono(`${fmtComma(waitPrice)} div`, 16);

      const activeStrat = document.querySelector(".strategy-btn.is-active")?.dataset.strategy || "listar";
      updateStrategyHeading(activeStrat);
    }

    const rows = coldActive ? TRADE_LISTINGS.filter((l) => l.needsCold) : TRADE_LISTINGS;
    document.getElementById("trade-listings-body").innerHTML = rows
      .map((l) => `
        <tr>
          <td class="c-rare num" style="font-weight: 600;">${precioConIcono(l.price, 16)}</td>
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
    const fast = document.getElementById("strat-fast").textContent.trim();
    const list = document.getElementById("strat-list").textContent.trim();
    const wait = document.getElementById("strat-wait").textContent.trim();
    const map = {
      vender: { h: `Recomendación: Vender ya a ${precioConIcono(fast, 16)}`, d: "Prioriza liquidez inmediata por debajo de la mediana" },
      listar: { h: `Recomendación: Listar a ${precioConIcono(list, 16)}`, d: "Equilibrio entre liquidez y margen de beneficio" },
      esperar: { h: `Recomendación: Esperar a ${precioConIcono(wait, 16)}`, d: "Para jugadores sin prisa; menor rotación" }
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
      if (realCurrentItem?.enlaceNinja) {
        controladorReal?.abrirUrl(realCurrentItem.enlaceNinja);
      }
      return;
    }
    showToast("En el programa real abre pathofexile.com/trade2 con los filtros activos.");
  });

  document.getElementById("btn-refresh-price").addEventListener("click", () => {
    if (esTauri) {
      void controladorReal?.revalorarActual();
      return;
    }
    tradeUsedRequests = tradeUsedRequests >= 20 ? 1 : tradeUsedRequests + 1;
    syncTradeRateUi();
    showToast("Consulta refrescada (simulado · " + tradeUsedRequests + "/20 peticiones).");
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
    badge.textContent = data.verdict;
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
              ${col.recommended ? '<span class="tag tag-good">Conviene sustituir</span>' : `<span class="c-muted" style="font-family: var(--font-body); font-variant: normal; font-size: var(--fs-sm);">${eqChip}</span>`}
            </div>
            ${col.recommended ? `<div class="c-muted" style="font-size: var(--fs-sm); margin: -4px 0 8px 0;">Equipado: ${eqChip}</div>` : ""}
            <table class="poe-table">
              <thead>
                <tr>
                  <th>Estadística</th>
                  <th class="ta-r">Cambio estimado</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
      })
      .join("");
  }

  document.querySelectorAll("[data-compare-preset]").forEach((btn) => {
    btn.addEventListener("click", () => renderCompare(btn.dataset.comparePreset));
  });

  /* =======================================================================
     VISTA 3: CRAFTEO
     ======================================================================= */
  function renderCraftCurrency() {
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
      note.textContent = "Simulación con 1 sufijo libre (2/3): puedes aplicar Exalted Orb directamente sin arriesgar mods existentes.";
      t7Row.style.opacity = "0.4";
      toggleBtn.textContent = "Volver a estado actual (3/3)";
    } else {
      sufCount.textContent = "3/3";
      sufPips.innerHTML = '<span class="slot-pip is-filled"></span><span class="slot-pip is-filled"></span><span class="slot-pip is-filled"></span>';
      note.textContent = "Item completo (3/3): sin huecos libres para Exalted Orb. Requiere abrir hueco o usar Omen of Whittling + Chaos.";
      t7Row.style.opacity = "1";
      toggleBtn.textContent = "Simular 1 sufijo libre (3/3 → 2/3)";
    }

    const rows = [
      {
        icons: ["Exalted Orb"],
        name: "Exalted Orb",
        effect: craftOpenAffix ? "Añade 1 sufijo aleatorio al hueco libre" : "Bloqueado (3/3 afijos llenos · requiere hueco libre)",
        prob: craftOpenAffix ? '21,5% resistencia T1–T3 <span class="tag tag-est">estimado</span>' : '— <span class="c-muted">(0% en 3/3)</span>',
        risk: craftOpenAffix ? '<span class="c-good">Ninguno</span>' : '<span class="c-muted">No aplicable</span>',
        cost: "1 ex"
      },
      {
        icons: ["Chaos Orb"],
        name: "Chaos Orb",
        effect: "Elimina 1 mod aleatorio y añade 1 mod nuevo",
        prob: '9,4% mejorar sufijo <span class="tag tag-est">estimado</span>',
        risk: '<span class="c-bad">Alto (83% borrar T1–T3)</span>',
        cost: "4 ex"
      },
      {
        icons: ["Greater Essence of Haste"],
        name: "Greater Essence of Haste",
        effect: "Sobre base mágica: garantiza Velocidad de Ataque al subir a raro",
        prob: '100% Vel. Atq · 24% buen prefijo <span class="tag tag-est">estimado</span>',
        risk: '<span class="c-good">Bajo (requiere base nueva)</span>',
        cost: "18 ex"
      },
      {
        icons: ["Omen of Whittling", "Chaos Orb"],
        name: "Omen of Whittling + Chaos",
        effect: "Elimina siempre el mod de menor nivel (T7 Res. Frío) y añade otro",
        prob: '31,0% sufijo útil T1–T3 <span class="tag tag-est">estimado</span>',
        risk: '<span class="c-good">Muy bajo (protege T1–T3)</span>',
        cost: "0,93 div"
      },
      {
        icons: ["Omen of Dextral Erasure", "Orb of Annulment"],
        name: "Omen of Dextral Erasure + Annul",
        effect: "Elimina únicamente 1 sufijo aleatorio (1/3 quitar T7)",
        prob: '33,3% abrir hueco seguro',
        risk: '<span class="c-bad">Alto (66,7% borrar Vel. Atq o Rayo)</span>',
        cost: "0,68 div"
      }
    ];

    document.getElementById("craft-currency-body").innerHTML = rows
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
            <td class="ta-r num" style="color: var(--text-strong);">${precioConIcono(r.cost, 16)}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderCraftPlanner() {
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

    document.getElementById("craft-expected-cost").innerHTML = precioConIcono(`${fmtComma(c.exp)} div`, 18);
    document.getElementById("craft-cost-range").innerHTML = precioConIcono(`${fmtComma(c.low)} – ${fmtComma(c.high)} div`, 16);
    document.getElementById("craft-buy-cost").innerHTML = precioConIcono(`${fmtComma(c.buy)} div`, 18);

    const deltaEl = document.getElementById("craft-delta-cost");
    if (diff >= 0) {
      deltaEl.innerHTML = precioConIcono(`Ahorro de ~${fmtComma(diff)} div`, 16);
      deltaEl.className = "c-good num";
      document.getElementById("craft-verdict-note").textContent =
        "Con los objetivos elegidos compensa craftear paso a paso. Pesos de afijos marcados como «estimado».";
    } else {
      deltaEl.innerHTML = precioConIcono(`Más caro por ~${fmtComma(Math.abs(diff))} div`, 16);
      deltaEl.className = "c-bad num";
      document.getElementById("craft-verdict-note").textContent =
        "Con 4 mods estrictos la varianza dispara el coste: sale mejor comprarlo hecho por ~3,9 div en el trade.";
    }

    const steps = [
      "Parte de una base mágica Vaal Mitts ilvl 79+ con T1–T2 Escudo de Energía (Transmutation + Augmentation).",
      "Aplica Greater Essence of Haste → sube a raro garantizando Velocidad de Ataque sin perder el prefijo.",
      "Si sale un afijo de bajo tier (T6–T8) usa Omen of Whittling + Chaos Orb; si sale buen roll, rellena con Exalted Orb (hasta 2 veces).",
      count >= 4
        ? "Para forzar un 4.º mod (Vida T1–T2) sería necesario encadenar Omen of Sinistral Erasure; valora parar y vender el resultado intermedio."
        : "Detente en cuanto consigas 1 resistencia T2+ útil o vende la pieza intermedia por 1,5–2,0 div para recuperar inversión."
    ];

    document.getElementById("craft-steps-list").innerHTML = steps
      .map((s, idx) => `<li class="step-item"><span class="step-num">${idx + 1}</span><span>${escHtml(s)}</span></li>`)
      .join("");
  }

  document.getElementById("btn-toggle-open-affix").addEventListener("click", () => {
    craftOpenAffix = !craftOpenAffix;
    renderCraftCurrency();
  });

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
        readout.textContent = `Día ${p.day} · ${fmtComma(p.val)} div (+${fmtComma(p.delta)} div)`;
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
          <td class="ta-r c-rare num" style="font-weight: 600;">${precioConIcono(`${fmtComma(t.value)} div`, 16)}</td>
          <td class="ta-r num ${isNeg ? "c-bad" : "c-good"}">${precioConIcono(t.delta, 16)}</td>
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
    const tab = STASH_TABS.find((t) => t.id === selectedStashId) || STASH_TABS[0];
    tab.captured = "hace unos segundos";
    renderStashTabs();
    showToast(`Pestaña «${tab.name}» (datos de ejemplo).`);
  }

  document.getElementById("btn-capture-stash").addEventListener("click", triggerStashCapture);

  /* =======================================================================
     VISTA 5: MAPAS
     ======================================================================= */
  function renderMaps(filterMode) {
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
            <td class="ta-r num c-currency">${precioConIcono(`${fmtComma(m.loot, 2)} div`, 16)}</td>
            <td class="ta-r num ${netCls}" style="font-weight: 600;">${precioConIcono(`${netSign}${fmtComma(m.net, 2)} div`, 16)}</td>
          </tr>
        `;
      })
      .join("");
  }

  document.querySelectorAll("[data-map-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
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
      min: 2.0, max: 2.6, unit: "div", count: 19, conf: "Media", confCls: "tag tag-warn",
      reason: "19 anuncios comparables; se relajó 1 filtro: resistencia al frío."
    },
    sol_band: {
      min: 3.7, max: 4.5, unit: "div", count: 16, conf: "Alta", confCls: "tag tag-good",
      reason: "16 anuncios comparables con Vida T1, Daño de Rayo T1 y Res. Caos implícita."
    },
    whispering_edge: {
      min: 6.1, max: 7.3, unit: "div", count: 11, conf: "Media", confCls: "tag tag-warn",
      reason: "11 arcos Dualstring comparables (~350+ DPS, Vel. Ataque T1 y Crítico)."
    },
    dread_treads: {
      min: 30, max: 40, unit: "ex", count: 54, conf: "Alta", confCls: "tag tag-good",
      reason: "54 botas comparables con 20% Vel. Movimiento y doble resistencia."
    },
    mire_loop: {
      min: 1.1, max: 1.5, unit: "div", count: 28, conf: "Alta", confCls: "tag tag-good",
      reason: "28 anillos prismáticos comparables con Daño Elemental T2 y ES T2."
    },
    ingenuity: {
      min: 19.2, max: 22.0, unit: "div", count: 14, conf: "Alta", confCls: "tag tag-good",
      reason: "14 anuncios de Ingenuity con bonificación de anillos entre 66% y 70%."
    },
    lightning_arrow: {
      min: 2.6, max: 3.0, unit: "div", count: 37, conf: "Alta", confCls: "tag tag-good",
      reason: "37 gemas Lightning Arrow nivel 20, calidad 20% y 5 huecos."
    },
    omen_whittling: {
      min: 1.0, max: 1.1, unit: "div", count: 62, conf: "Alta", confCls: "tag tag-good",
      reason: "62 ofertas activas de Omen of Whittling en la liga actual."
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
          ? `<span class="affix-kind" title="${m.kind === "P" ? "Prefijo" : "Sufijo"}">${m.kind}</span><span class="${tierCls}">T${m.tier}</span>`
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
      { seller: "Vex_Wraeclast", online: true, age: "hace 4 min", frac: 0 },
      { seller: "Kaelen_PoE2", online: true, age: "hace 16 min", frac: 0.25 },
      { seller: "SeraDeadeye", online: true, age: "hace 38 min", frac: 0.5 },
      { seller: "Nox_Sanctum", online: false, age: "hace 1 h", frac: 0.75 },
      { seller: "TalanCraft", online: true, age: "hace 2 h", frac: 1 }
    ];
    const modTags = item.mods.slice(0, 4).map((m) => (m.text.length > 34 ? m.text.slice(0, 33) + "…" : m.text));
    return sellers.map((s) => {
      const val = res.min + (res.max - res.min) * s.frac;
      const priceStr = res.unit === "div" ? `${fmtComma(val)} div` : `${Math.round(val)} ex`;
      return `
        <tr>
          <td class="c-rare num" style="font-weight: 600;">${precioConIcono(priceStr, 16)}</td>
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
    confBadge.textContent = "Consultando…";
    confBadge.className = "tag";

    document.getElementById("price-range-val").innerHTML =
      '<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>Buscando en el trade…</span></span>';
    document.getElementById("price-exalt-val").textContent = "Consultando anuncios comparables…";
    document.getElementById("price-median-val").textContent = "—";
    document.getElementById("price-count-val").textContent = "—";
    document.getElementById("price-conf-explain").innerHTML =
      '<span class="trade-loading-state" style="font-size: var(--fs-sm);"><span class="trade-spinner" aria-hidden="true"></span><span>Buscando en el trade…</span></span><span class="c-muted">1 petición</span>';
    document.getElementById("strat-fast").textContent = "—";
    document.getElementById("strat-list").textContent = "—";
    document.getElementById("strat-wait").textContent = "—";
    document.getElementById("price-rec-heading").textContent = "Recomendación: calculando…";
    document.getElementById("price-rec-detail").textContent = "Esperando respuesta del mercado";
    document.getElementById("trade-listings-body").innerHTML =
      '<tr><td colspan="4" class="ta-c c-muted" style="padding: 18px;"><span class="trade-loading-state" style="font-size: var(--fs-sm);"><span class="trade-spinner" aria-hidden="true"></span><span>Buscando en el trade…</span></span></td></tr>';

    historyTradeTimer = setTimeout(() => {
      const res = HISTORY_TRADE_RESULTS[item.id] || {
        min: 1.5, max: 2.0, unit: "div", count: 15, conf: "Media", confCls: "tag tag-warn",
        reason: "15 anuncios comparables en la liga actual."
      };
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");

      const newCompact = res.unit === "div"
        ? `${fmtComma(res.min)} – ${fmtComma(res.max)} div`
        : `${Math.round(res.min)} – ${Math.round(res.max)} ex`;
      const priceChanged = newCompact !== item.price;
      const prevNoteHtml = priceChanged
        ? `<span class="price-prev-note">Antes: ${escHtml(item.price)}</span>`
        : "";

      let rangeText, exaltText, medianText, fastText, listText, waitText;
      if (res.unit === "div") {
        const median = (res.min + res.max) / 2;
        const listPrice = Math.round((median + 0.1) * 10) / 10;
        const waitPrice = Math.round((res.max + 0.1) * 10) / 10;
        rangeText = `${fmtComma(res.min)} – ${fmtComma(res.max)} divine`;
        exaltText = `≈ ${fmtIntDots(res.min * DIV_TO_EX)} – ${fmtIntDots(res.max * DIV_TO_EX)} exaltados`;
        medianText = `${fmtComma(median)} div`;
        fastText = `${fmtComma(res.min)} div`;
        listText = `${fmtComma(listPrice)} div`;
        waitText = `${fmtComma(waitPrice)} div`;
      } else {
        const median = Math.round((res.min + res.max) / 2);
        const listPrice = median + 2;
        const waitPrice = Math.round(res.max) + 3;
        rangeText = `${Math.round(res.min)} – ${Math.round(res.max)} exaltados`;
        exaltText = `≈ ${fmtComma(res.min / DIV_TO_EX, 2)} – ${fmtComma(res.max / DIV_TO_EX, 2)} divine`;
        medianText = `${median} ex`;
        fastText = `${Math.round(res.min)} ex`;
        listText = `${listPrice} ex`;
        waitText = `${waitPrice} ex`;
      }

      document.getElementById("price-range-val").innerHTML = precioConIcono(rangeText, 18);
      document.getElementById("price-exalt-val").innerHTML = `${precioConIcono(exaltText, 16)}${prevNoteHtml}`;
      document.getElementById("price-median-val").innerHTML = precioConIcono(medianText, 16);
      document.getElementById("price-count-val").textContent = String(res.count);

      confBadge.textContent = "Confianza: " + res.conf;
      confBadge.className = res.confCls;

      document.getElementById("price-conf-explain").innerHTML =
        `<span><strong>Motivo:</strong> ${escHtml(res.reason)}</span><span class="c-muted num">Actualizado ahora (${hh}:${mm})</span>`;

      document.getElementById("strat-fast").innerHTML = precioConIcono(fastText, 16);
      document.getElementById("strat-list").innerHTML = precioConIcono(listText, 16);
      document.getElementById("strat-wait").innerHTML = precioConIcono(waitText, 16);

      const activeStrat = document.querySelector(".strategy-btn.is-active")?.dataset.strategy || "listar";
      updateStrategyHeading(activeStrat);

      document.getElementById("trade-listings-body").innerHTML = buildSimulatedListings(item, res);
    }, 750);
  }

  function renderRealHistory() {
    const tbody = document.getElementById("history-table-body");
    if (!tbody) return;

    if (realHistory.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="ta-c c-muted" style="padding: 24px;">Aún no has copiado ningún item</td></tr>';
      return;
    }

    const q = document.getElementById("history-search").value.trim().toLowerCase();
    const filtered = realHistory
      .map((entry, idx) => ({ entry, idx }))
      .filter(({ entry }) => {
        if (historyVerdictFilter !== "all") return false;
        if (!q) return true;
        const haystack = `${entry.nombre} ${entry.base} ${entry.texto}`.toLowerCase();
        return haystack.includes(q);
      });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="ta-c c-muted" style="padding: 18px;">No hay coincidencias en el historial.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(({ entry, idx }) => {
        const isActive = idx === selectedRealHistoryIndex;
        const rCss = rarezaACss(entry.rareza);
        const baseMeta = [entry.base || "—", entry.nivelItem ? `ilvl ${entry.nivelItem}` : ""].filter(Boolean).join(" · ");
        const priceHtml = entry.precio ? precioConIcono(entry.precio, 16) : '<span class="c-muted">—</span>';
        return `
          <tr class="${isActive ? "is-selected" : ""}" data-real-hist-idx="${idx}" style="cursor: pointer;">
            <td class="num c-muted">${escHtml(entry.hora)}</td>
            <td>
              <span class="item-cell">
                ${iconoItemReal(entry, 32)}
                <span class="${rarityColorClass(rCss)}" style="font-family: var(--font-display); font-variant: small-caps; font-weight: 600;">${escHtml(entry.nombre)}</span>
              </span>
            </td>
            <td class="c-muted">${escHtml(baseMeta)}</td>
            <td class="ta-r num c-rare">${priceHtml}</td>
            <td class="ta-c"><span class="tag">—</span></td>
            <td class="ta-r">
              <button type="button" class="btn-trade-row" disabled title="Próximamente" aria-label="Buscar ${escHtml(entry.nombre)} en el trade (próximamente)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                  <circle cx="10.5" cy="10.5" r="6.5"/>
                  <path d="M15.5 15.5L20 20"/>
                </svg>
                <span>Buscar trade</span>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("tr[data-real-hist-idx]").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = Number(row.dataset.realHistIdx);
        selectedRealHistoryIndex = idx;
        controladorReal?.seleccionarEntradaHistorial(idx);
        renderRealHistory();
      });
    });
  }

  function renderHistory() {
    if (esTauri) {
      renderRealHistory();
      return;
    }

    const q = document.getElementById("history-search").value.trim().toLowerCase();
    const filtered = SAMPLE_ITEMS.filter((item) => {
      if (historyVerdictFilter !== "all" && item.verdict !== historyVerdictFilter) return false;
      if (!q) return true;
      const haystack = (item.name + " " + item.base + " " + item.mods.map((m) => m.text).join(" ")).toLowerCase();
      return haystack.includes(q);
    });

    const tbody = document.getElementById("history-table-body");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="ta-c c-muted" style="padding: 18px;">No hay coincidencias en el historial de ejemplo.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((item) => {
        const isActive = SAMPLE_ITEMS[currentItemIndex].id === item.id;
        const safeName = escHtml(item.name);
        return `
          <tr class="${isActive ? "is-selected" : ""}" data-item-id="${item.id}" style="cursor: pointer;">
            <td class="num c-muted">${escHtml(item.time)}</td>
            <td>
              <span class="item-cell">
                ${icono(itemIconName(item), 32)}
                <span class="${rarityColorClass(item.rarity)}" style="font-family: var(--font-display); font-variant: small-caps; font-weight: 600;">${safeName}</span>
              </span>
            </td>
            <td class="c-muted">${escHtml(item.base)} · ilvl ${item.ilvl}</td>
            <td class="ta-r num c-rare">${precioConIcono(item.price, 16)}</td>
            <td class="ta-c"><span class="${verdictTagClass(item.verdict)}">${escHtml(item.verdict)}</span></td>
            <td class="ta-r">
              <button type="button" class="btn-trade-row" data-trade-search="${item.id}" aria-label="Buscar ${safeName} en el trade" title="Buscar en el trade">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                  <circle cx="10.5" cy="10.5" r="6.5"/>
                  <path d="M15.5 15.5L20 20"/>
                </svg>
                <span>Buscar trade</span>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("tr[data-item-id]").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = SAMPLE_ITEMS.findIndex((i) => i.id === row.dataset.itemId);
        if (idx >= 0) {
          currentItemIndex = idx;
          renderRightRail(SAMPLE_ITEMS[idx]);
          renderHistory();
          showToast("Item cargado en el panel derecho: " + SAMPLE_ITEMS[idx].name);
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

  document.getElementById("history-search").addEventListener("input", renderHistory);
  document.querySelectorAll("[data-hist-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-hist-filter]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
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
    asegurarOpcionSelect(document.getElementById("topbar-league"), value);
    asegurarOpcionSelect(document.getElementById("setting-league"), value);
    document.querySelectorAll("[data-bind-league]").forEach((el) => {
      el.textContent = value;
    });
  }

  document.getElementById("topbar-league").addEventListener("change", (e) => {
    if (esTauri) return;
    syncLeague(e.target.value);
    showToast("Liga cambiada a " + e.target.value);
  });

  document.getElementById("setting-league").addEventListener("change", (e) => {
    if (esTauri) return;
    syncLeague(e.target.value);
    showToast("Liga cambiada a " + e.target.value);
  });

  const opacitySlider = document.getElementById("setting-opacity");
  opacitySlider.addEventListener("input", () => {
    const val = opacitySlider.value;
    document.getElementById("setting-opacity-val").textContent = val + " %";
    document.getElementById("preview-op-text").textContent = val + " %";
    document.getElementById("overlay-preview").style.backgroundColor = `rgba(20, 15, 10, ${(val / 100).toFixed(2)})`;
  });

  function mostrarAvisoArtePob2() {
    const pie = document.getElementById("footer-pob2-art");
    const ajustes = document.getElementById("ajustes-pob2-art");
    if (pie) pie.hidden = false;
    if (ajustes) ajustes.hidden = false;
  }

  async function aplicarFondoClase(ascendencia) {
    const banner = document.querySelector(".char-banner");
    if (!banner) return;
    const clase = claseDeAscendencia(ascendencia);
    if (!clase) {
      banner.classList.remove("con-arte-clase");
      banner.style.removeProperty("--bg-clase");
      return;
    }
    const url = await cargarArte(`background-${clase}`);
    if (!url) {
      banner.classList.remove("con-arte-clase");
      banner.style.removeProperty("--bg-clase");
      return;
    }
    banner.style.setProperty("--bg-clase", `url("${url}")`);
    banner.classList.add("con-arte-clase");
  }

  async function iniciarArtePob2() {
    if (!esTauri) return;
    const [, fondoUrl] = await Promise.all([
      aplicarArteRarezas(),
      cargarArte("background"),
      aplicarFondoClase("Deadeye"),
    ]);
    if (!document.documentElement.classList.contains("arte-pob2")) return;
    if (fondoUrl) {
      document.documentElement.style.setProperty("--bg-principal", `url("${fondoUrl}")`);
      document.documentElement.classList.add("con-fondo-pob2");
    }
    mostrarAvisoArtePob2();
  }

  document.getElementById("setting-pob-build").addEventListener("change", (e) => {
    document.getElementById("pob-build-note").textContent = e.target.value;
    document.querySelectorAll("[data-bind-pob-build]").forEach((el) => {
      el.textContent = e.target.value;
    });
    const palabras = String(e.target.value).replace(/\(.*$/, "").trim().split(/\s+/);
    const detectada = palabras.find((p) => claseDeAscendencia(p)) || "Deadeye";
    void aplicarFondoClase(detectada);
    showToast("Build activa de PoB2 actualizada.");
  });

  document.getElementById("btn-rescan-pob").addEventListener("click", () => {
    showToast("Integración con Path of Building 2 prevista en una fase posterior.");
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
  renderHomeRates();
  renderHomeMovers();
  renderHomeFavorites();
  renderPriceView();
  renderCompare("ring_upgrade");
  renderCraftCurrency();
  renderCraftPlanner();
  renderStashChart();
  renderStashTabs();
  renderMaps("all");
  syncTradeRateUi();

  if (esTauri) {
    // Modo real en Tauri: liga de solo lectura desde el overlay, historial real, eventos y divisas reales.
    const topLeague = document.getElementById("topbar-league");
    const setLeague = document.getElementById("setting-league");
    if (topLeague) {
      topLeague.disabled = true;
      topLeague.title = "La liga se configura desde los ajustes del overlay";
    }
    if (setLeague) {
      setLeague.disabled = true;
      setLeague.title = "La liga se configura desde los ajustes del overlay";
    }

    const simBtn = document.getElementById("btn-sim-ctrlc");
    if (simBtn) simBtn.style.display = "none";

    const footerStatus = document.getElementById("footer-status");
    if (footerStatus) {
      footerStatus.innerHTML = 'No afiliado con Grinding Gear Games · Iconos © GGG · Las secciones marcadas llevan «Datos de ejemplo»';
    }

    const ratesStatus = document.getElementById("home-rates-status");
    if (ratesStatus) ratesStatus.textContent = "poe.ninja · cargando…";

    renderRightRailReal(null);
    renderPriceReal(null);
    renderRealHistory();
    void iniciarArtePob2();

    void iniciarDatosReales({
      alCambiarLiga(liga) {
        syncLeague(liga);
      },
      alCambiarItem(item) {
        realCurrentItem = item;
        renderRightRailReal(item);
        renderPriceReal(item);
      },
      alCambiarHistorial(lista) {
        realHistory = lista;
        if (selectedRealHistoryIndex >= lista.length) selectedRealHistoryIndex = 0;
        renderRealHistory();
      },
      alCambiarDivisas(tasas) {
        if (tasas.liga) syncLeague(tasas.liga);
        if (tasas.divAEx) {
          DIV_TO_EX = tasas.divAEx;
          const rateSummary = document.getElementById("price-rate-summary");
          if (rateSummary) {
            rateSummary.innerHTML = `${precioConIcono("1 div", 16)} = ${precioConIcono(`${fmtComma(tasas.divAEx, 1)} ex`, 16)}`;
          }
        }
        if (tasas.filas.length) {
          DIVISAS_TASAS = tasas.filas;
          renderHomeRates();
        }
        const rs = document.getElementById("home-rates-status");
        if (rs) rs.textContent = tasas.actualizado;
        const topNinja = document.getElementById("topbar-ninja-status");
        if (topNinja) topNinja.innerHTML = `poe.ninja <strong>${escHtml(tasas.actualizado.replace(/^poe\.ninja\s*·\s*/, ""))}</strong>`;
      }
    }).then((ctrl) => {
      controladorReal = ctrl;
    }).catch((err) => {
      console.error("Error al iniciar datos reales:", err);
      const rs = document.getElementById("home-rates-status");
      if (rs) rs.textContent = "poe.ninja · sin conexión";
    });
  } else {
    // Modo vista previa web (npm run web:dev abriendo /principal.html): solo datos de ejemplo.
    renderPriceItemCard(SAMPLE_ITEMS[0]);
    renderRightRail(SAMPLE_ITEMS[0]);
    renderHistory();
  }
})();
