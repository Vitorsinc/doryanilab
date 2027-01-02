New in 0.14.0:
### Character
- Test items without touching your build: “Equip” recalculates with PoB2 and shows the difference in your stats.
- Upgrade cart: gather several items and calculate the change from all of them at once.
- Item inventory to save items copied from the game and test them whenever you want.
- Loadouts: switch between gear, skill and tree combinations, and save them with a name.
- Warnings when testing an item: requirements, Spirit, resistances and incompatible slots.
- Guide items are searched the same way as in “Find upgrade”, with editable mods.

### Price Check
- “Similar” mode for rares and magic items: compares with items slightly better and worse than yours, and gives a price, a likely range and a confidence level.
- Search box to add compatible mods to the search, to include or exclude, in the app and the overlay.
- Notice when few trade searches are left: in that case copying an item no longer searches automatically.
- Warning if an item makes you lose a resistance cap.
- If the trade rejects a search as too complex, it is repeated with your POESESSID, if you have saved one.
- Fixed: you can now type in the mod search box and the other overlay fields.
- Fixed: overlay prices no longer overflow their column and every currency has its icon.

### Craft
- Forgemarks, in Recipes: compare normal, Greater and Perfect by chance, attempts and average cost.
- On bases with variants you choose which one you want, with a tooltip for each skill.
- Greater and Perfect materials now count mods that don't reach their minimum level, at their highest tier.
- Fixed: Recipes is no longer empty, and Instilling and Runeforging are back.

### Maps
- Regex generator for Waystones, Tablets, vendors, stash and relics.
- History by session: duration, maps, deaths, loot and profit.

### Market
- Interactive chart with price and volume, date range and 7-day average.
- Market pulse and quick filters: rising, falling, liquid only and with alert.
- Price alerts can now also warn you when a price rises.
- Best mods for each Tablet type, with a regex to copy.
- 24-hour change and liquidity from POE 2 Economy, which also works as a backup if poe.ninja doesn't respond.

### Your shop
- Uses the new pricing and shows similar offers from other sellers.
- Reads your listings with your POESESSID, if you have saved one: the trade site may require a session to search by account.

### Expedition
- A gem price you look up is kept for one hour, even if you close the app.
- Fixed: gems with long names no longer show “?”.

### Settings
- New optional capture backend (WGC), which reads the game without the overlay and improves HDR.
- It is clearer whether your POESESSID is saved or has expired.

### General
- Fixed: the close button no longer goes off-screen in narrow windows and Character looks right without a build.
- Fixed: the app uses fewer resources when idle.

New in 0.13.0:
### Craft
- Simplified menu to Planner and Recipes, with a visual Blueprint tree and step-by-step mode.
- “Craft one like this” unified inside the Planner and also accessible from Guide.
- Base selector always visible with icons, base properties and implicits, plus live mod search.
- Craft menu now only shows craftable items and removes the old “How to get a mod” panel.

### Maps
- Saved presets for mods to avoid, danger/warning filters, separate curses and ground effects, and a notice when the stash search splits into blocks.
- Revamped History with summary metrics (measured maps, time, loot, avg net/h and map pace), “Reliable only (≥3)” filter, removing individual maps and CSV export.

### Temple
- Updated planner with improved Snake and Rush routes, clearer capture warnings and better Architect reward handling.

### Price Check
- Favorite queries to save and reuse trade searches.
- Fixed: pricing with secondary currencies, minimums with tolerance and poe.ninja retries.

### Home
- Currency and uniques search in Favorites with icons.
- Fixed: session profit no longer breaks when switching the primary currency.

### Ritual
- Fixed: better detection of frameless multi-cell items and partial corners.

### Settings
- Performance mode: shows abbreviations (`ex`, `ch`, `div`) instead of currency icons across the app and overlay.

### General
- Revamped tray menu with icons, quick access to the last item, “More views”, automatic reading toggles and update notification.
- App identifier updated to `com.doryanilab.app`, with automatic migration of previous data on startup.

New in 0.12.3:
### Character
- Import another character (PoB2, poe.ninja, pobb.in or pastebin) or a `.build` file as a guide to compare gear, skills and passives from a single two-tab panel (My character and Guide to compare).
- On Guide item cards, click any mod or property to strike it through and exclude it from the trade search.
- The “Gear & Upgrade” subtab is renamed to “My Gear”, with more compact titles and “Losing from equipped” collapsed by default in Guide.

### Temple
- Optional automatic reading of the temple console (off by default in Settings > Reading), including Xipocado cards and highlighted tiles.
- Header, submenus and dialogs matched to the panel style, with direct access to Quick guide and Settings.

### Ritual
- Fixed: golden multi-cell armors no longer trigger false inner corners or stray tags.

### Expedition
- Fixed: books with a single combination no longer show stray “?” tags outside the border when a tooltip is open.

### Home
- Fixed: session profit no longer drifted down on each automatic refresh or when returning to the window.

New in 0.12.2:
### History
- Items you check on the trade site (opening an offer or finishing a search in Price Check and the overlay) are saved with their price.

### Settings
- Shortcuts: “Analyze item” accepts Shift + key.

### Expedition
- Book price tags fit on a single row, larger and with the abbreviated decimal.

New in 0.12.1:
### Price Check
- State filters: “Modifiable” (on by default for clean items), “Fractured” and “Vaal-cultivated Unique” / “Non-Vaal-cultivated Unique”.
- “Twice corrupted” and “Sanctified” chips in the item header.
- Matches more mods with the trade site: negative values (such as Deflection on Atziri's Step) and “increased/reduced” or “more/less” inversions.

### Stash
- Hover (or press Ctrl+C) over a “?” slot in Currency to read its tooltip and learn what it is.
- Fixed: currency shards are no longer inflated by anomalous poe.ninja prices.

### Character
- Compact header with avatar, level, ascendancy and your build details.

### Ritual
- Fixed: thin 1×4 weapons and multi-cell items on a red background (such as Screamcatcher) are recognized correctly.

### Settings
- System > Diagnostics: detailed log, “Copy report” and “Open folder” to help troubleshoot issues.

New in 0.12.0:
### Character
- New menu with live Stats on the left, a real PoE2 inventory grid with sockets and runes, Skills, Tree, Guide and Calculation in one place.
- List view in Gear showing each piece's DPS/EHP share and highlighting your weakest piece.
- Automatic Optimizer (no guide needed) suggesting your next passive nodes and best supports.
- Skills shows your available Spirit and what happens if you disable a gem; Tree shows jewel radius rings.
- Find upgrade now supports passive tree jewels too, and you can import builds from `pobb.in` and `pastebin.com` links.

### Nameless Seer
- On-screen price reading (`F8` or optional automatic) for the Moment of Zen vendor.

### Temple
- Updated with Custom strategy and a layout builder.

### Price Check
- Matches mods that omit “100% chance to …” in the item text.

### Expedition
- Fixed: reading books with few rows and cleaning stray characters from the border.

### Ritual
- Fixed: large items next to brown weapon art no longer split their frame.

### Stash
- Fixed: price alignment on the Essences tab and centering of cell tags.

### General
- Official PoE2 art on cards and gems (Abyss, Vaal, Fractured, Runeforged) and currency colors on screen readings.

New in 0.11.3:
- Price Check: filter by granted skill level (`Grants Skill: Level …`) on sceptres, staves and wands.
- Price Check: capitalized and clickable “Corrupted” badge in the header to filter corrupted items only.
- Price Check: the trade eye tooltip now matches the item card style, centered, with a collapsible upgrade breakdown.
- Price Check: mods symmetrically centered in both the overlay and the main window, and updated footer icons in the overlay.
- Price Check: fixed: Relics now match their mods against the trade site’s `sanctum` group instead of appearing crossed out.
- Price Check: fixed: usage descriptions on charms, relics, logbooks and other items no longer appear as mods, and `Twice Corrupted` marks the item as corrupted.
- Price Check: fixed: magic logbooks, trial coins and inscribed ultimatums now filter by their trade category.
- Price Check: fixed: matching mods with `+#` mid-sentence (`Bonded` runes, etc.) and `slower`/`shorter` antonyms.
- Upgrade: fixed: the item itself no longer shows up in “Compare with” or in the Upgrade tab.

New in 0.11.2:
- Expedition: in the Runeshape Combinations book, gems show a trade button to check their price in one click and recalculate the best row.
- Expedition: book price tags fill the space up to the right edge and stay visible even when the tooltip opens.
- Price Check: full support for gems (skill, spirit, meta, support, uncut and lineage) with level, sockets and quality filters.
- New app icon and updated banner.
- Fixed: in Ritual, multi-cell items are no longer split into multiple false prices and can be checked from any of their cells.
- Fixed: mods with negative values (such as on Ventor's Gamble) can now be selected and filtered in Price Check.
- Fixed: `{ Enhancement }` mods (such as `Allocates …` on instilled amulets) are shown and searched as `enchant`.
- Fixed: for items without instant buyout on the trade site (uncut gems, currency, omens…), searches automatically fall back to “Instant and in person”.
- Fixed: stash cell price tags are better centered vertically.

New in 0.11.1:
- Maps: search the mods to avoid by name or by the in-game text, also in the overlay settings.
- Maps: “Clear all” unchecks every mod to avoid at once.
- Fixed: the app could not find the game log (Client.txt) when the game or Steam was on another drive or folder.
- Fixed: builds and filters were missing when the Documents folder was on another drive.
- Fixed: a portable Path of Building 2, or one in another folder, was not found. If it is portable, open it once while DoryaniLab is running.
- Fixed: when playing with WASD, a shortcut with a movement key (Alt+D…) moved the character and did not open Price Check.
- Fixed: Price Check crossed out mods that the trade site does have, such as uses and rare chests on tablets.

New in 0.11.0:
- Maps: copy a text for the stash search that highlights waystones with the mods you avoid.
- Maps: enter what the waystone and tablets cost you and see the real profit of each map.
- Maps > History: average profit by map or by level across the whole league.
- Price Check: rares are searched by totals (resistances, defences and DPS); you can go back to single mods in Settings.
- Price Check: uniques are searched by your best rolls, also when checking prices in Your shop.
- Price Check: “Base”, next to Quick and Wide, searches the item as a crafting base; change the minimum item level in Settings.
- Price Check: a “?” explains how the market estimate is worked out.
- Favorites: a notice over the game when one reaches your target price; turn it off in Settings.
- Market: the change over the last few days is measured in the currency of the price.
- Market: the search no longer looks at the lore of uniques.
- Each mod is shown in the color of its type (fractured, desecrated, crafted…) throughout the app.
- Hover hints now match the look of the app.
- Settings > Automatic reading: clearer explanation of what each option reads.
- What's new inside the app: it shows once after updating and stays in Settings > System.
- Link to support the project on Ko-fi, in the footer.
- Fixed: Ritual showed prices in divines until you copied an item.

New in 0.10.0:
- Wealth > Your shop, a new view: your listings against the market price, with advice to raise, lower or keep the price.
- Your shop: rares are priced on the trade site only when you press the button, one at a time or the 10 most expensive.
- Wealth: if you have many listings, the most expensive ones are now read too.
- Fixed: huge icons and misplaced gaps on Home and other views since 0.9.0.

New in 0.9.1:
- Guide > Gear: each piece is compared with the one you're wearing, as in Upgrade: what goes up, what goes down and the mods you lose.
- Guide > Gear: DPS and EHP are those of swapping the whole piece, with your runes.

New in 0.9.0:
- Market, a new menu: prices for everything by category, with search, tooltips and a chart since the start of the league.
- Market: favorites and price alerts, shared with Home.
- Guide, a new menu: compare your build with one from the in-game planner: tree, skills and gear.
- Guide: the DPS and EHP you gain or lose with each change, and a button to find each piece on the trade site.
- PoB2: update it from the app, with a copy to go back to the previous version.
- Settings > Builds > How it is calculated: pick the skill, the enemy and the conditions for each build.
- Stash: an eye next to the total hides that tab's prices.
- Overlay: the price has its own section, with its confidence.
- Overlay: uniques are no longer searched on the trade site by themselves; press “Search” if you want listings.
- Craft: the button only shows on items that can be crafted.
- Maps: the session uses each map's real name and counts logbooks, castles and others that were missing.
- Buttons that lead to the trade site look the same throughout the app.
- The main window goes back to the monitor where you left it.
- Ritual, Well of Souls, Stash and per-map loot scans are out of beta.

New in 0.8.2:
- Find upgrade: require or avoid totals (pseudo) too, such as resistances, depending on the piece.
- Find upgrade: copy a listing and compare it above with what you're wearing.
- Find upgrade: the trash can removes all chosen mods at once.
- Upgrade: a button opens the copied item on the trade site.
- Trade: the app slows down before reaching GGG's search limit, to avoid being blocked.
- Settings > Builds: pick the active build by clicking it in the list.
- Settings > Builds: what DPS, EHP and the upgrade symbols mean.
- Craft: bases, mods and recipes from patch 1.0.1.
- Temple: revamped Snake path; it can be turned off in the Temple settings.
- Prices covered by the game's tooltip are now hidden in Expedition, Ritual and Well of Souls too.
- Prices over the game no longer have a shadow.
- Fixed: Craft didn't list all the materials for shields and quarterstaves with Path of Building 2 0.28.
- Fixed: the stash didn't read some quantities when the icon art touched the number.
- Fixed: the overlay jumped when hovering over the listings' eyes.

New in 0.8.1:
- Stash: Currency and Essence tabs are read with the patch 1.0.1 layout.
- Stash: empty Currency slots are recognized by their icon; if one isn't, you pick it from a list with icons.
- Stash: prices covered by the game's tooltip are hidden while it's open.
- Ring and amulet mods with the ranges and odds from patch 1.0.1.
- Find upgrade: a single selector with Add and Avoid, and a minimum and maximum for each mod.
- Find upgrade: the + and − on your piece add the mod straight to the search.
- Upgrade: “Copied item” and “Equipped piece” titles, and a warning if they're the same piece.
- Settings > Builds: add your character with the poe.ninja code, and update or delete saved builds.
- Settings > Builds: load a `.build` from the in-game planner with your build's items.
- Settings > Builds: “My builds” also shows the PoB2 ones and marks the active one.
- Settings > System: steps to find your POESESSID.
- Craft: the “Avoid” button explains why it's disabled.
- The same upgrade and downgrade symbols throughout the app, and item names in their rarity color.
- Menu: Wealth shows its total value and History no longer has a number.
- Fixed: prices over empty Currency slots flickered.
- Fixed: pieces from poe.ninja builds showed the mod's range instead of its value.

New in 0.8.0:
- Temple: Vaal temple planner; F8 in game reads your board and opens it in the app (Beta).
- New “Doryani” theme, now the default; if you had already picked another, it's kept.
- New app icon, and the same symbols in the menu and the overlay tabs.
- Upgrade on a single page: copied item, equipped piece and changes side by side, with every slot in one table.
- Find upgrade: choose which mods to require and which to avoid, from a list of those the piece can have.
- Find upgrade: uses the same currencies as Price Check.
- Price Check: the estimated price counts one listing per seller and sets aside suspiciously cheap ones.
- The league can also be picked in the app, in Settings > General, and applies to the overlay.
- Craft: a single header with the item, and Affixes and Planner in columns.
- Maps: a warning when the map is unidentified, and profit per hour as on Home.
- Wealth: chart with each day's value, and unit and total columns.
- Wealth: you can correct a name you typed by hand.
- History: items grouped by day, and filters with their counts.
- Settings: five clearer tabs, with search, and a “Reading” tab in the overlay.
- The loaded PoB2 build shows in the top bar.
- A notice when there's a new version of Path of Building 2.
- Prices over the stash, Ritual and Expedition with the currency icon.
- Fixed: the Wealth history switched days at the wrong time.
- Fixed: a stash reading could be saved under another league or account if you switched halfway.
- Fixed: the History number didn't show in the menu.
- Fixed: unidentified maps showed as safe.

New in 0.7.0:
- The app is now called DoryaniLab. Updating replaces On my Path and keeps your settings, your history and start with Windows. If you had it pinned to the taskbar, pin it again.
- Price Check: item card like the overlay's, with base, rarity, class and levels you can click to filter.
- Trade listings: the price sits next to the item, each property in its column, and what you'd lose in a dropdown.
- Price Check: minimum DPS and defences are calculated at quality 20.
- Price Check: Rune Sockets filter, and each listing shows its empty sockets and socketed runes.
- Price Check: unidentified uniques are searched by their base.
- Upgrade: comparing an item also shows what you lose from your equipped one.
- Home: header with your ascendancy, a clearer today's session, and favorites with an optional target price.
- Prices with the currency icon instead of the abbreviation.
- New menu icons, dropdowns with a common style and your font throughout the app.
- Opening the app shows the main window; starting with Windows keeps it in the tray.
- POESESSID is only sent with the “Find upgrade” searches that need it, and you're told if it has expired.
- Market no longer shows sample prices while loading.
- Chat: warns if a command wasn't sent, and keeps the images and files you had copied.
- Fixed: “Show the last item” didn't open the overlay.
- Fixed: Ritual could learn the wrong icon.

New in 0.6.0:
- The app is also in English: pick it in Settings > Language.
- Stash: F8 on a currency or special tab shows the price over each slot and adds the total to Wealth.
- “Read stash automatically” in Settings (off by default).
- Maps (Beta): loot from each map by comparing your inventory before and after; turn it on in Maps or in Settings.
- Craft: all essences, alloys, liquids, Abyss bones, Fracturing Orb, forge, catalysts and flux.
- Ritual: fewer “?”; doubtful objects show a price range.
- Craft: odds using the weights published by poe2db.
- Craft: amulet instilling and Runeforging recipes, with their cost.
- Craft: save several named crafts.
- Craft: compare the emulator item, and the one you copy, with what you have equipped; with PoB2, your DPS and defences too.
- Price Check: bulk buying on the trade site.
- Craft › Copy an item: ⚒ on a listing (or pasting an item) shows, in phases, how to craft one like it, the next orb and whether buying it is better.
- Craft: which materials in the plan you have in your stash and which you're missing, with a button to buy them.
- Fixed: some Craft plans gave a lower cost than the real one and didn't pick the best route.
- Well of Souls (Beta): tier of each option, with F8 or automatically.
- Chat: F5 to go to your hideout and hotkeys for other commands, in Settings > Chat.
- Cards (Beta) to manage whisper purchases and sales.
- Paste your character's code from poe.ninja, or any PoB2 code, to use it as a build.
- Price Check: how much each trade listing improves your build, sorted by upgrade or upgrade per price (with PoB2).
- Overlay Price Check: more listings fit at once and the poe.ninja reference sits below “Search”.
- Upgrade: “Find upgrade” finds on the trade site what raises your build the most on the piece you choose (with PoB2).
- “Find upgrade” works without signing in; with your POESESSID (optional, stored encrypted) it uses exact weights.
- Price Check in two columns, Upgrade with tabs and a button to clear each view.
- Trade listings: base properties, an item view that stays when you click the eye, and a button to open each listing (if already sold, it opens similar ones).
- Quick converter with Chaos and a button to remove the active item.
- Settings: tabs on top, search and a new “Screen reading” section.
- Weapons are compared with those of the same set (the Master at Arms third one too); “Compare with” picks another.
- A two-handed weapon is compared with the two pieces it replaces.
- Upgrade without installing PoB2: the app downloads its engine with one button, in Settings > Path of Building 2.

New in 0.5.2:
- Ritual (Beta): value of Omens, currency and uniques on the altar, with F8 or automatically.
- Redesigned Home panel.
- Overlay: filter by base, rarity, type, iLvl and required level from the header.
- Settings: separate automatic reading for Expedition and Ritual, and a theme selector.
- PoB2: the comparison also includes properties and implicits.
- Fixed: clipped bottom edge and double border in some themes.

New in 0.5.1:
- Expedition: labels are removed when you close or switch books or windows.
- Expedition: “no price” if poe.ninja doesn't have it; “?” only if it couldn't be read.
- Expedition: labels in a column and all the same size.
- Fixed: gem books, “Verisium Pile” books and single-combination ones showed nothing.
- Fixed: Esc closes the book on the first press.
- Fixed: automatic reading runs again when you switch books.

New in 0.5.0:
- Expedition: value of each reward in the rune book, with F8 or automatically (uniques are an estimate).
- Crafting: up to 3 “mods to avoid” and plans you can share with a code.
- Price check: “Mod margin” applies again, now 0% by default.
- “Open on the trade site” carries all the item's mods.
- Visual themes for the overlay and the main window.
- Fixed: the planner found no route if the item already had a mod to avoid.
- Fixed: mods increased by quality show their real value.

New in 0.4.1:
- Traps: comparison, trade and crafting.
- Jewels in Craft and in the price check.
- Price check: “Base” button to search only the same base.
- The trade search uses “Instant buyout” by default.
- History: filters by result and details for each item.
- Comparison without PoB2: includes properties and implicits.
- More compact price check in the main window.
- Same names in the overlay and the app: Price Check, Upgrade and Craft.
- Small prices in Exalted, and more icons.
- Trade settings in the app too.
- Fixed: comparison of repeated mods.
- Fixed: flasks, charms, relics and magic maps are searched in their category.
- Fixed: some mods returned 0 listings.
- Fixed: real value of mods increased by catalysts.

New in 0.4.0:
- New design for the overlay and the main window.
- Command palette (Ctrl+K) and Divine ↔ Exalted converter.
- The overlay searches the trade site when it analyzes an item.
- Only the 2–4 mods that matter most are selected.
- Filters by sockets, quality, DPS and defences.
- Editable minimums and maximums.
- Price check currency, chosen in Settings.
- PoB2: the comparison updates by itself when you save the build.
- Fixed: missing images and rarity frames.

New in 0.3.0:
- Crafting planner: next step, route and average cost.
- Crafting emulator: apply orbs and omens one by one.
- Crafting from a base, without copying an item.
- “Buy it finished”: compare with the trade price.
- More omens in the planner.
- “Start with Windows” option.
- Game capture with F8 (it doesn't read it yet).
- The tray opens the window and each view.
- Fixed: essences are no longer offered on normal bases.

New in 0.2.2:
- The overlay stays open when you move the mouse; ⚲ changes it.
- Configurable analyze hotkey.
- Window bar built into the app.
- Floating trade dropdowns.
- Without PoB2, your equipped pieces are saved when you copy them.
- PoB2, trade and version status in the window footer.
- Fixed: the panel disappeared before the mouse reached it.
- Fixed: Ctrl+C while moving with WASD.
- Fixed: lists in settings that were hard to read.

New in 0.2.1:
- Frames, background and portraits included, with no need for PoB2.
- Basic comparison without PoB2 with “I'm wearing it”.
- Map mods to avoid: only real PoE2 mods.
- Updates from inside the app.
- Fixed: reading corrupted uniques.
- Fixed: links to poe.ninja.
