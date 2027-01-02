<div align="center">

<img src="docs/imagenes/banner.jpg" alt="DoryaniLab — Overlay and desktop panel for Path of Exile 2" width="100%" />

<br />
<br />

[Español](README.md) · **English**

<br />

<a href="https://github.com/Vitorsinc/doryanilab/releases/latest">
  <img src="https://img.shields.io/github/v/release/Vitorsinc/doryanilab?include_prereleases&style=flat-square&label=Release&color=AF8A4B&labelColor=1A120B" alt="Latest release" />
</a>
<a href="https://github.com/Vitorsinc/doryanilab/actions/workflows/windows.yml">
  <img src="https://img.shields.io/github/actions/workflow/status/Vitorsinc/doryanilab/windows.yml?style=flat-square&label=Windows%20build&labelColor=1A120B" alt="Windows build status" />
</a>
<img src="https://img.shields.io/badge/Platform-Windows%2010%2F11-6E5532?style=flat-square&labelColor=1A120B" alt="Windows 10/11" />
<img src="https://img.shields.io/badge/Stack-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20TypeScript-6E5532?style=flat-square&labelColor=1A120B" alt="Tauri 2, Rust and TypeScript" />
<a href="LICENSE">
  <img src="https://img.shields.io/badge/License-GPL--3.0-AF8A4B?style=flat-square&labelColor=1A120B" alt="GPL-3.0 license" />
</a>
<a href="https://ko-fi.com/vitorsinc">
  <img src="https://img.shields.io/badge/Ko--fi-vitorsinc-AF8A4B?style=flat-square&logo=kofi&logoColor=white&labelColor=1A120B" alt="Support on Ko-fi" />
</a>

<br />
<br />

**All-in-one desktop tool for _Path of Exile 2_ (Windows 10/11).**
<br />
Quick in-game overlay + synced second-monitor panel. Native (**Tauri 2 + Rust**), 100% local, no Overwolf, no ads, in English and Spanish.

<br />

[What sets it apart](#what-sets-doryanilab-apart) ·
[Features](#features) ·
[Screenshots](#screenshots) ·
[Install](#quick-install) ·
[Controls](#controls-and-hotkeys) ·
[GGG rules](#ggg-rules-and-privacy) ·
[Development](#development)

</div>

---

## What sets DoryaniLab apart?

- **Real-time PoB2 integration:** calculates DPS and EHP on item copy (without opening PoB2), scores every trade listing against your build, and finds upgrades on trade (including tree jewels).
- **Character sheet + automatic Optimizer:** live Stats, real PoE2 inventory with runes, Skills, Tree, and a **no-guide Optimizer** suggesting next passive nodes and best supports.
- **Guide comparison:** load a `.build` guide and rank what to upgrade first by actual DPS and EHP impact.
- **Smart crafting:** finds the cheapest route, tells you whether to craft or buy, explains how to replicate any trade listing, and checks your stash materials.
- **In-game screen readings:** live prices and tiers over **Stash**, **Ritual**, **Expedition**, **Well of Souls**, **Nameless Seer**, and **Vaal Temple**.
- **Your shop & net profit:** advises on your own public trade listings and tracks net profit per map.

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Price Check</h3>
      <ul>
        <li><strong>Instant poe.ninja prices:</strong> currency, runes, essences, omens, gems and uniques with 7-day trends.</li>
        <li><strong>Official trade:</strong> <code>min – max</code> filters, mod tiers, <em>pseudo</em> totals, “Base” search and one listing per seller.</li>
        <li><strong>Scored listings:</strong> compared mod by mod and sortable by price, real upgrade or upgrade per price.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Character &amp; Upgrade (PoB2)</h3>
      <ul>
        <li><strong>Full sheet:</strong> live Stats, real PoE2 inventory with sockets/runes or List view with <code>% DPS / % EHP</code> and “Weakest piece”.</li>
        <li><strong>Skills, Tree &amp; Optimizer:</strong> available Spirit, “If disabled” tooltip impact, jewel radius rings and no-guide next nodes/supports.</li>
        <li><strong>Flexible import:</strong> PoB2, <code>pobb.in</code>, <code>pastebin.com</code>, poe.ninja or <code>.build</code>. PoB2 is optional (one-click engine download).</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Guide (in Character)</h3>
      <ul>
        <li><strong>Real progress:</strong> compares gear, skills and tree against an in-game planner guide.</li>
        <li><strong>What to do now:</strong> changes ranked by real DPS and EHP, with direct jump to the tree and trade search.</li>
        <li><strong>Official art:</strong> passive tree and tooltips for gems, passives and items matching the game.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Craft</h3>
      <ul>
        <li><strong>Affixes &amp; planner:</strong> reachable tiers, cheapest route and whether buying is cheaper.</li>
        <li><strong>Copy listing &amp; emulator:</strong> step-by-step guide to replicate a trade item, plus an orb/essence/omen/Abyss bone emulator.</li>
        <li><strong>Recipes &amp; stash:</strong> Instilling, Runeforging and which materials you already own.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Market &amp; Wealth</h3>
      <ul>
        <li><strong>Market:</strong> prices by category, chart since league start, search by effect and in-game price alerts.</li>
        <li><strong>Wealth &amp; stash:</strong> in-game reading of currency/special tabs, public tabs and daily history.</li>
        <li><strong>Your shop:</strong> compares your listings with the market and suggests raising, lowering or keeping prices.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Maps, Temple &amp; in-game</h3>
      <ul>
        <li><strong>Waystones &amp; session:</strong> dangerous mod alerts, stash search string, maps/hour, deaths and net profit.</li>
        <li><strong>Vaal Temple:</strong> in-game board reading, Custom strategy and layout builder.</li>
        <li><strong>In-game readings &amp; extras:</strong> Stash, Ritual, Expedition, Well of Souls, Nameless Seer, chat hotkeys and trade cards (Beta).</li>
      </ul>
    </td>
  </tr>
</table>

---

## Screenshots

### In-game overlay

Opens on `Ctrl+C` without taking focus away from the game:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/overlay-precio.png" alt="Price Check overlay with a rare ring" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> tiers, filters and listings scored against your build.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/overlay-mapa.png" alt="Overlay checking a Waystone" width="100%" />
      <br />
      <sub><strong>Map:</strong> verdict and Waystone mods by risk.</sub>
    </td>
  </tr>
</table>

### In-game readings

Live prices and tiers right on top of the game UI with your capture hotkey:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-stash.jpg" alt="Price overlay on a Currency stash tab" width="100%" />
      <br />
      <sub><strong>Stash:</strong> value per slot and tab total in Divines.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-ritual.jpg" alt="Price overlay on the Ritual favours window" width="100%" />
      <br />
      <sub><strong>Ritual:</strong> estimated price over each favour reward.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-expedicion.jpg" alt="Price overlay on Expedition Runeshape Combinations" width="100%" />
      <br />
      <sub><strong>Expedition:</strong> value of each Runeshape combination.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-pozo.jpg" alt="Tier overlay in The Well of Souls" width="100%" />
      <br />
      <sub><strong>Well of Souls:</strong> exact tier next to each option.</sub>
    </td>
  </tr>
</table>

### Main window

<div align="center">
  <img src="docs/imagenes/en/panel-inicio.png" alt="DoryaniLab Home view" width="100%" />
  <sub><strong>Home:</strong> character, session, last item, favorites and market.</sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-personaje.png" alt="Character view: Gear and Upgrade" width="100%" />
      <br />
      <sub><strong>Character · Gear &amp; Upgrade:</strong> live Stats, inventory with runes, tree jewels and Find upgrade.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-optimizador.png" alt="Character view: Automatic Optimizer" width="100%" />
      <br />
      <sub><strong>Character · Optimizer:</strong> next passive nodes (1–3 points) and best supports, no guide needed.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-skills.png" alt="Character view: Skills" width="100%" />
      <br />
      <sub><strong>Character · Skills:</strong> gems by attribute, DPS and available Spirit.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-guia.png" alt="Guide view" width="100%" />
      <br />
      <sub><strong>Guide:</strong> changes ranked by DPS/EHP and compared tree.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-precio.png" alt="Price Check view" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> estimate, filters and compared listings.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-crafteo.png" alt="Craft view" width="100%" />
      <br />
      <sub><strong>Craft:</strong> current mods, tiers and crafting methods.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-mercado.png" alt="Market view" width="100%" />
      <br />
      <sub><strong>Market:</strong> categories, league chart and price alerts.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-stash.png" alt="Wealth view" width="100%" />
      <br />
      <sub><strong>Wealth:</strong> total value, history and breakdown by tab.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-templo.png" alt="Temple view" width="100%" />
      <br />
      <sub><strong>Temple:</strong> board read in-game, Custom strategy and builder.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-mapas.png" alt="Maps view" width="100%" />
      <br />
      <sub><strong>Maps:</strong> last Waystone check and mods to avoid.</sub>
    </td>
  </tr>
</table>

> _Screenshots of the interface with a sample build and sample listings (v0.12.0)._

---

## Quick install

- **Requirements:** Windows 10/11 (64-bit) · PoE2 in **Windowed Fullscreen** with **English** client language · _Optional:_ [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) (or download its engine in **Settings > Builds**).
- **Install:** download `DoryaniLab_<version>_x64-setup.exe` from [**GitHub Releases**](https://github.com/Vitorsinc/doryanilab/releases/latest) and run it (no admin rights needed). If SmartScreen warns you: **More info → Run anyway**.
- **Updates:** signed and automatic in one click. Full guide in [**docs/instalacion.md**](docs/instalacion.md) (Spanish).

---

## Controls and hotkeys

Closing the main window keeps the app in the **system tray** (all hotkeys are customizable in **Settings**):

| Action | Default | Notes |
| --- | --- | --- |
| Check item / Waystone | `Ctrl + C` (`Ctrl + Alt + C` advanced) | Hover over the item in PoE2 |
| In-game reading (stash, Ritual, Expedition, Temple…) | `F8` | Customizable; one reading per press |
| Go to hideout | `F5` | Sends `/hideout`; customizable in Settings > Chat |
| Close / pin overlay / opacity | `Esc` · `⚲` button · `Ctrl + wheel` | Overlay never steals focus from the game |

---

## GGG rules and privacy

- **One manual action = one reading:** only reads clipboard or screen when you press your hotkey (automatic readings are off by default).
- **No automation or intrusion:** no macros or clicks, never reads game memory or modifies game files.
- **Respects APIs:** follows official trade `X-Rate-Limit-*` / `Retry-After`, caches locally (poe.ninja 15 min, poe2scout 3 h) and sends an identifiable `User-Agent`.
- **100% local:** no accounts, no analytics and no telemetry.

> **Legal notice:** _DoryaniLab is an independent open-source project and is not affiliated with, endorsed by or sponsored by Grinding Gear Games. Path of Exile and its assets are trademarks of Grinding Gear Games._

---

## Development

Stack: **Tauri 2** (Rust in `app/src-tauri/src/`, TypeScript in `app/src/`). Requirements: Visual Studio Build Tools 2022 (C++), Rust, Node.js 22+ and WebView2.

```powershell
cd app
npm ci
npm run typecheck   # TypeScript check
npm test            # Unit tests (Vitest)
npm run dev         # Tauri app in dev mode
npm run build       # NSIS installer in app/src-tauri/target/release/bundle/nsis/
```

Contributing guide in [**CONTRIBUTING.md**](CONTRIBUTING.md) (changes go to `develop`), plan in [**docs/plan.md**](docs/plan.md) and release notes in [**docs/release.md**](docs/release.md).

---

## Support, license and credits

DoryaniLab is free and open source under [**GPL-3.0**](LICENSE), with no paid features. If you find it useful, you can buy me a coffee on [**Ko-fi**](https://ko-fi.com/vitorsinc).

- Game art (`app/src/arte-poe/`, `app/src/arte-gemas/`, `app/src/arte-arbol/`): © Grinding Gear Games (outside GPL-3.0).
- PoE2 community: **Path of Building Community (PoE2)** (MIT, [notice](app/src-tauri/pob/LICENCIA-POB.md)), **poe.ninja**, **poe2scout** and **RePoE**.
- Adaptations: [TrueDiv](https://github.com/NatanB4/truediv) (GPL-3.0-or-later, inventory reading), [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) (GPL-3.0, weights/recipes and Well of Souls), [Temple Solver](https://github.com/HonorCodes/a-temple-solver) (MPL-2.0, temple planner) and [Almost](https://almost.trade/welcome) (MIT, the idea of searching for similar items).
