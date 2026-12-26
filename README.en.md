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
It combines a **quick in-game overlay** with a **full window for your second monitor**: instant price checks, a full **Character** sheet with _Path of Building 2_ and an automatic optimizer, your build compared with a guide, market prices, a crafting planner, Waystone checks, a Vaal temple planner, session tracking and the value of your stash. Available in English and Spanish.

<br />

[What sets it apart](#what-sets-doryanilab-apart) ·
[Features](#main-features) ·
[Screenshots](#screenshots) ·
[Installation](#quick-install) ·
[How to use it](#how-to-use-it) ·
[GGG rules](#ggg-rules-and-privacy) ·
[Development](#architecture-and-development)

</div>

---

## What is DoryaniLab?

When you play _Path of Exile 2_, pricing rare items, knowing whether a piece really improves your build, deciding if it is worth crafting or checking the dangerous mods on a Waystone usually means jumping between several apps and browser tabs.

**DoryaniLab** brings all of that into a single lightweight native app that runs on your PC, with a restrained look that matches the game and designed around Grinding Gear Games' third-party tool policy:

- **Keeps the game in focus and the fight visible:** the overlay appears on the side opposite your cursor when you press `Ctrl+C` over an item, and closes with `Esc`. If you prefer, it can also hide by itself when you move the mouse away.
- **Two synced views:** the compact overlay on top of the game and a main window for your second monitor (or for between maps) that remembers its position, size and screen.
- **Local, with no telemetry:** your data, history, favorites and settings stay on your PC.

---

## What sets DoryaniLab apart?

Most _Path of Exile 2_ tools focus only on price checking or a single mechanic. **DoryaniLab** connects the market, crafting, your real build and the game screen in one workflow:

- **PoB2 built into every item, every listing and your Character sheet:** pressing `Ctrl+C` on an item (without opening _Path of Building 2_) calculates the real change in **DPS, EHP, life, defences and resistances** for every compatible slot. It **scores each trade listing against your build** so you can sort by real upgrade or upgrade per price, includes **“Find upgrade”** (including passive tree jewel sockets) within your budget, and adds a full **Character** menu with live Stats, a real PoE2 inventory grid with sockets/runes, Skills, Passive Tree and an **automatic Optimizer** that suggests your next nodes (1–3 points) and best supports with no guide required.
- **Your build compared against a guide, with real DPS/EHP impact:** load a guide from the in-game planner (or import `pobb.in` and `pastebin.com` links) and see **what to upgrade first** —supports, passives and gear— ranked by how much DPS and EHP each change gives you, with the passive tree rendered using the game's art and one-click trade search.
- **Crafting planner that tells you whether to craft or buy:** goes beyond showing tiers and weights; it computes the cheapest route to your target mods, tells you if buying is cheaper, **walks you through how to craft an item matching any trade listing**, includes an emulator (orbs, essences, omens and Abyss bones) and checks which materials you already have in your stash.
- **On-screen reading for multiple mechanics with a single key (`F8`):** overlays prices directly in-game for **Expedition** (including Runeshape combinations and gem values), **Ritual**, **Nameless Seer** (Moment of Zen), **stash tabs**, and tiers in the **Well of Souls**, plus reads your **Vaal Temple** board to suggest room placements.
- **“Your shop” price advisor and real profit per map:** compares your own public listings against the market to suggest raising, lowering or keeping each price, and tracks net profit per map after subtracting map investment.
- **Overlay + second-monitor panel, 100% native and free:** built with **Tauri 2 + Rust** (lightweight, no Overwolf, no ads, no accounts or paywalls), in **English and Spanish**, with two synced views that never steal focus from the game.

---

## Main features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Price Check</h3>
      <ul>
        <li><strong>Instant prices (poe.ninja):</strong> currency, fragments, runes, essences, omens, soul cores, gems and uniques with all their variants, plus the 7-day trend.</li>
        <li><strong>Rares, magic items and bases (official trade):</strong> <code>min – max</code> filters, the tier of each mod, derived (<em>pseudo</em>) mods, DPS and defences at 20 quality, and Rune Sockets.</li>
        <li><strong>What it is really worth:</strong> rares are searched by totals (resistances, defences, DPS) or by single mods, uniques by your best rolls, and “Base” searches the item as a crafting base.</li>
        <li><strong>Reliable estimate:</strong> with its confidence level, a single listing per seller and without the suspiciously cheap ones.</li>
        <li><strong>Compared listings:</strong> each one mod by mod against your item and, with a build selected, how much your DPS and EHP change. Sort by price, upgrade or upgrade per price.</li>
        <li><strong>Bulk buying:</strong> search the trade for currency and materials from the app.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Character &amp; Upgrade (Path of Building 2)</h3>
      <ul>
        <li><strong>Full Character sheet, without opening PoB2:</strong> persistent <strong>live Stats</strong> sidebar (with favorites, breakdowns, requirements and reservations), real PoE2 inventory grid with sockets/runes or List view with <code>% DPS / % EHP</code> and <strong>“Weakest piece”</strong> detection.</li>
        <li><strong>Skills &amp; interactive Passive Tree:</strong> available/total Spirit, <strong>“If disabled”</strong> impact inside each gem tooltip with in-game art, and passive tree with jewel radius rings.</li>
        <li><strong>Automatic Optimizer (no guide needed):</strong> evaluates your next passive nodes (1–3 points) and alternative supports by priority (<em>Balanced / Damage / Survival</em>).</li>
        <li><strong>Upgrade &amp; Find upgrade:</strong> live deltas in the Stats sidebar when you copy an item, plus trade search (including tree jewel sockets) for the biggest upgrade in your budget.</li>
        <li><strong>Import &amp; live Calculation:</strong> load PoB2 builds, <code>pobb.in</code> / <code>pastebin.com</code> links, poe.ninja codes or <code>.build</code> files, keeping your Calculation settings if you choose.</li>
        <li><strong>PoB2 is optional:</strong> if you don't have it, download its engine with one button; if you do, update it from the app.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Guide (integrated in Character)</h3>
      <ul>
        <li><strong>Your build against a guide:</strong> pick one from the in-game planner in the Character header and see what you are missing across gear, skills and tree.</li>
        <li><strong>What to do now:</strong> the most important supports, passives and pieces, with the DPS and EHP each one changes.</li>
        <li><strong>Passive tree:</strong> drawn with the game's art and official frames, with differences marked and direct jump from the list.</li>
        <li><strong>Gear:</strong> which of the guide's mods each piece meets, inventory badges and a button to search for it on the trade.</li>
        <li><strong>Tooltips:</strong> for gems, supports, items and passives with official art, without leaving the app.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Craft</h3>
      <ul>
        <li><strong>Affixes:</strong> prefixes, suffixes, open slots, reachable tiers and which methods give the mod you want, with odds and cost.</li>
        <li><strong>Planner:</strong> pick the mods you want and it works out the cheapest route, the next step and whether buying the item is the better deal.</li>
        <li><strong>Copy an item:</strong> shows, in stages, how to craft one like the item in a listing.</li>
        <li><strong>Emulator:</strong> try orbs, essences, omens and Abyss bones without spending anything.</li>
        <li><strong>Instilling and Runeforging:</strong> recipes with their cost.</li>
        <li><strong>Your materials:</strong> shows which ones from the plan are in your stash and which are missing.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Market</h3>
      <ul>
        <li><strong>Prices by category:</strong> currency, runes, essences, omens, gems and uniques, with their change and volume.</li>
        <li><strong>Chart:</strong> since the start of the league for currency and materials; 7 days for uniques.</li>
        <li><strong>Search by effect:</strong> type a mod to find the items that have it, with their tooltip.</li>
        <li><strong>Favorites and alerts:</strong> target prices with alerts in the app and over the game, also on Home, next to the biggest rises and falls.</li>
        <li><strong>Trade button:</strong> opens the trade website with the item already filled in.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Wealth</h3>
      <ul>
        <li><strong>Stash reading:</strong> <code>F8</code> on a currency or special tab shows the price over each slot and adds the tab to your wealth. The eye next to the total hides those prices.</li>
        <li><strong>Public tabs:</strong> also valued through the official trade.</li>
        <li><strong>Your shop:</strong> compares your listings with the market and suggests raising, lowering or keeping each price.</li>
        <li><strong>History over time:</strong> a chart with the value for each day of the league.</li>
        <li><strong>History:</strong> everything you have checked, grouped by day.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Maps and Temple</h3>
      <ul>
        <li><strong>Waystone and Tablet check:</strong> when you copy one, it warns you about the dangerous mods you choose: <strong>Avoid / Caution / OK</strong>. It also gives you a text for the stash search that highlights the ones that have them.</li>
        <li><strong>Session:</strong> maps per hour, time per map, deaths and profit, based on <code>Client.txt</code>.</li>
        <li><strong>Loot per map:</strong> compares your inventory before and after. Off by default.</li>
        <li><strong>Real profit:</strong> subtracts what each map costs you and compares maps and levels in the history.</li>
        <li><strong>Vaal temple:</strong> <code>F8</code> reads your board in the game and the planner suggests which rooms to place (including Custom strategy and layout builder).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>On top of the game</h3>
      <ul>
        <li><strong>Expedition, Ritual and Nameless Seer prices:</strong> value of each reward on screen, color-coded by currency.</li>
        <li><strong>Well of Souls:</strong> the tier of each option.</li>
        <li><strong>Chat:</strong> <code>F5</code> takes you to your hideout; add hotkeys for other commands.</li>
        <li><strong>Trade cards (Beta):</strong> invite, trade and reply to whispers with a button.</li>
        <li><strong>Make it yours:</strong> editable hotkeys, themes, fonts and overlay opacity.</li>
        <li><strong>Signed updates:</strong> the app notifies you and updates in one click.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Screenshots

### In-game overlay

It opens next to the item when you press `Ctrl+C`, without taking focus away from the game:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/overlay-precio.png" alt="Price Check overlay with a rare ring" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> mods with their tier and the difference from what you wear, filters, and trade listings with how they change your build.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/overlay-mapa.png" alt="Overlay checking a Waystone" width="100%" />
      <br />
      <sub><strong>Map:</strong> verdict, Waystone numbers and mods by risk.</sub>
    </td>
  </tr>
</table>

### On-screen readings (`F8`)

Shows the value of each reward right on top of the game UI with a single keypress:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-stash.jpg" alt="Price overlay on a Currency stash tab" width="100%" />
      <br />
      <sub><strong>Stash:</strong> value over each slot and tab total in Divines (with an eye button to hide them).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-ritual.jpg" alt="Price overlay on the Ritual favours window" width="100%" />
      <br />
      <sub><strong>Ritual:</strong> estimated price over each favour reward, highlighting the highest-value picks in green.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-expedicion.jpg" alt="Price overlay on Expedition Runeshape Combinations" width="100%" />
      <br />
      <sub><strong>Expedition:</strong> value of each Runeshape combination aligned next to its reward.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-pozo.jpg" alt="Tier overlay in The Well of Souls" width="100%" />
      <br />
      <sub><strong>Well of Souls:</strong> exact tier next to each option so you can pick at a glance.</sub>
    </td>
  </tr>
</table>

### Main window

<div align="center">
  <img src="docs/imagenes/en/panel-inicio.png" alt="DoryaniLab Home view" width="100%" />
  <sub><strong>Home:</strong> character, session, last item checked, favorites and market.</sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-personaje.png" alt="Character view: Gear and Upgrade" width="100%" />
      <br />
      <sub><strong>Character · Gear &amp; Upgrade:</strong> live Stats, real PoE2 inventory with sockets and runes, tree jewels and Find upgrade side by side.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-optimizador.png" alt="Character view: Automatic Optimizer" width="100%" />
      <br />
      <sub><strong>Character · Optimizer:</strong> calculates your next passive nodes (1–3 points) and best supports with PoB2, no guide required.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-skills.png" alt="Character view: Skills" width="100%" />
      <br />
      <sub><strong>Character · Skills:</strong> active skills and supports colored by attribute, skill DPS and available/reserved Spirit.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-guia.png" alt="Guide view" width="100%" />
      <br />
      <sub><strong>Guide:</strong> what to change first, with the DPS and EHP of each change, and the compared tree.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-precio.png" alt="Price Check view" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> estimate, filters and listings compared with your item and your build.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-crafteo.png" alt="Craft view" width="100%" />
      <br />
      <sub><strong>Craft:</strong> current mods with their tier, and methods to get another one.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-mercado.png" alt="Market view" width="100%" />
      <br />
      <sub><strong>Market:</strong> prices by category, a chart since the start of the league, the tooltip and a price alert.</sub>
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
      <sub><strong>Temple:</strong> copy your board, or read it with <code>F8</code>, with Custom strategy and layout builder.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/en/panel-mapas.png" alt="Maps view" width="100%" />
      <br />
      <sub><strong>Maps:</strong> last copied map and mods to avoid.</sub>
    </td>
  </tr>
</table>

> _Screenshots of the interface with a sample build and sample listings (updated for 0.12.0)._

---

## Quick install

### Requirements

- **Operating system:** Windows 10 or 11 (64-bit).
- **Path of Exile 2 settings:**
  - **Display mode:** _Windowed Fullscreen_. In exclusive fullscreen, Windows does not allow overlays on top.
  - **Client language:** **English** _(needed to read the copied text and to query poe.ninja and the official trade)_.
- **Optional:** [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) to enable **Upgrade** and the search for upgrades: either your installed copy or its engine, downloaded with one button (about 40 MB) in **Settings > Builds**. You can update it from there too. Without PoB2, the app compares mods with the pieces you mark as equipped.

### Download and install (recommended)

1. Download the latest `DoryaniLab_<version>_x64-setup.exe` installer from [**GitHub Releases**](https://github.com/Vitorsinc/doryanilab/releases/latest).
2. Run it. It installs for your user only (no administrator rights).
3. If Windows SmartScreen warns you because the program does not have a commercial certificate yet, click **More info → Run anyway**.
4. From **v0.2** on, the app checks for signed updates automatically and installs them in one click.

The app follows your Windows language on first launch; you can switch between English and Spanish in **Settings**. For test builds and troubleshooting, see the full guide in [**docs/instalacion.md**](docs/instalacion.md) (in Spanish).

---

## How to use it

Opening **DoryaniLab** shows the main window. When you close it, the app keeps running in the background with a Doryani mask icon in the **system tray** (next to the clock). Click it to open the window again; right-click it to reopen the last item, jump to a view or quit. To launch it with your PC, turn on **Settings > System > Start with Windows**: it then starts without a window, only in the tray.

### Default controls and hotkeys

| Action | Hotkey | Notes |
| --- | --- | --- |
| Check an item / Waystone | `Ctrl + C` | With the mouse over the item in PoE2 |
| Check with exact tiers and prefixes/suffixes | `Ctrl + Alt + C` | The game's advanced copy |
| Read the screen: stash, temple, Ritual, Expedition… | `F8` | One reading per press |
| Go to your hideout | `F5` | Sends `/hideout`; change it in Settings > Chat |
| Close the overlay | `Esc` or the `✕` button | Can be changed in Settings |
| Pin / unpin the overlay | `⚲` button | Pinned by default; unpinned, it hides when you move the mouse away |
| Adjust background opacity | `Ctrl + wheel` | Over the overlay, or in Settings |
| Open the main window | `▣` button or tray | A global hotkey can also be set |

### Where the data comes from

| Data | Source | When it is requested |
| --- | --- | --- |
| Currency, fragments, runes, essences, omens, gems and uniques | **poe.ninja** (PoE2) | When you copy, in Market and every hour while the window is open (15-minute local cache) |
| Market chart since the start of the league | **poe2scout** | When you open an item in Market (3-hour local cache) |
| Rares, magic items and bases | **GGG's official trade** (`/api/trade2`) | One search when you check the item (maps, manually) and each time you press **Search** |
| Comparison with your build (Upgrade) | Local **Path of Building 2** | In the background on your PC (network only to download its engine or update your PoB2, from the official GitHub repository, with a new-version check once a day) |
| Guides to compare your build with | The in-game build planner (`Documents\My Games\Path of Exile 2\BuildPlanner`) | When you open Guide; read only |
| Craft bases, mods and recipes | Data included in the app, from **PoB2** and **poe2db** | Offline |
| Current zone and session / map log | Local `logs/Client.txt` | Read-only, just the end of the file |
| Stash tabs, temple, Ritual and Expedition | Screen reading on your PC | When you press `F8`, or by itself if you enable automatic reading |
| Stash value (public tabs) | **GGG's official trade** | Only when you press **Refresh** |
| Price of your rares in “Your shop” | **GGG's official trade** | One search per item, only when you press **Check price** |

---

## GGG rules and privacy

DoryaniLab is designed around Grinding Gear Games' rules:

- **One manual action = one reading:** it only reads the clipboard when you press `Ctrl+C` or your check hotkey, with the game active. It never polls the clipboard contents.
- **Screen reading:** by default, one per `F8` press. Automatic readings are off by default; GGG's rules ask for one manual action per reading, so enabling them is your own responsibility.
- **No in-game automation:** no macros and no clicks. By default, checks use the game's own `Ctrl+C`; if you choose another key, each press sends a single `Ctrl+C` to the game, like other pricing tools. In chat, each hotkey or button you press sends a single line. Nothing is sent by itself.
- **Not intrusive:** it does not read the game's process memory or modify any of its files.
- **Respects the APIs:** it follows the official trade's `X-Rate-Limit-*` and `Retry-After` headers, caches poe.ninja for 15 minutes and poe2scout for 3 hours, and sends an identifiable `User-Agent`.
- **Privacy:** no accounts of our own, no analytics and no telemetry.

> **Legal notice:** _DoryaniLab is an independent open-source project and is not affiliated with, endorsed by or sponsored by Grinding Gear Games in any way. Path of Exile and its assets are trademarks of Grinding Gear Games._

---

## Architecture and development

The app is built with **Tauri 2**, combining a lightweight native core in **Rust** with the game logic and interface in **TypeScript**.

### Repository layout

```text
doryanilab/
├── app/
│   ├── src-tauri/src/        # Rust core: overlay, clipboard, hotkeys, cached/limited network, PoB2, Client.txt, updater
│   ├── src/                  # PoE2 logic (parser, trade, PoB2, crafting, maps, stash) and overlay interface
│   ├── src/principal/        # Views and state of the main window (second monitor)
│   ├── public/templo/        # Temple planner (Temple Solver)
│   ├── icono/                # Original vector icon of the app (SVG)
│   ├── index.html            # Overlay entry point
│   └── principal.html        # Main window entry point
├── docs/                     # Installation guide, phase plan and images
├── spikes/                   # Early technical feasibility tests (phase 0)
└── .github/workflows/        # Build, tests and signed publishing for Windows
```

### Build and run locally

Requirements: **Visual Studio Build Tools 2022** (C++), **Rust** (`rustup`), **Node.js 22+** and **WebView2** (included in Windows 10/11).

```powershell
cd app
npm ci
npm run typecheck   # TypeScript type check
npm test            # Unit tests (Vitest)
npm run dev         # Starts the Tauri app in development mode
npm run web:dev     # Browser preview (overlay at / and panel at /principal.html)
npm run build       # Builds the NSIS installer in app/src-tauri/target/release/bundle/nsis/
```

To contribute, read [**CONTRIBUTING.md**](CONTRIBUTING.md): changes go into the `develop` branch. More on planning and architecture in [**docs/plan.md**](docs/plan.md), and release notes in [**docs/release.md**](docs/release.md). These documents are in Spanish.

---

## Support the project

DoryaniLab is free and will stay free, with no paid features. If you find it useful, you can buy me a coffee on [**Ko-fi**](https://ko-fi.com/vitorsinc).

---

## License and credits

Released under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for details. The images in `app/src/arte-poe/` (rarity frames, ornaments and art), `app/src/arte-gemas/` (gem icons and backgrounds) and `app/src/arte-arbol/` (passive tree) are _Path of Exile 2_ art, © Grinding Gear Games, and are not covered by that license.

Thanks to the community projects that make the Path of Exile 2 ecosystem possible: **Path of Building Community (PoE2)** (MIT, [notice](app/src-tauri/pob/LICENCIA-POB.md)), **poe.ninja**, **poe2scout** and **RePoE**.

The inventory reading used for loot per map (`app/src-tauri/src/inventario.rs`) adapts parts of [TrueDiv](https://github.com/NatanB4/truediv), by NatanB4 (GPL-3.0-or-later).

Mod weights, instilling and Runeforging recipes (`app/src/datos-pesos.json`, `datos-instilling.json` and `datos-runeforging.json`) come from [LazyPoe2](https://github.com/andyanthoine/LazyPoe2), by andyanthoine (GPL-3.0), with data from poe2db and GGG's passive tree. The Well of Souls reading (`app/src/pozo.ts`) adapts part of its code.

The temple planner (`app/public/templo/`) is [Temple Solver](https://github.com/HonorCodes/a-temple-solver), by HonorCodes (MPL-2.0), with the app's colours and Spanish text in `app/src/templo/`. Its icons are _Path of Exile 2_ art, © Grinding Gear Games.
