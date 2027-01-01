<p align="center"><img src="docs/banner.png" alt="RE4 Save Editor" width="100%"></p>

<p align="center"><a href="https://github.com/distrix11/RE4-Remake-Save-Editor/releases"><img src="docs/btn-github.png" alt="Download from GitHub Releases" height="56"></a>&nbsp;&nbsp;<a href="https://www.nexusmods.com/residentevil42023/mods/8173?tab=files"><img src="docs/btn-nexus.png" alt="Download from Nexus Mods" height="56"></a></p>
<p align="center"><b>GitHub:</b> nothing to install, extract the zip and double-click <code>Start RE4 Save Editor.js</code>.<br><b>Nexus Mods:</b> script package, needs <a href="https://nodejs.org">Node.js</a> 20+, double-click <code>Start RE4 Save Editor.js</code>.</p>
<p align="center"><a href="https://distrix11.github.io/RE4-Remake-Save-Editor/"><b>Website</b></a>: what the editor can do, in pictures</p>

# RE4 Remake Save Editor

An unofficial, local web-based save editor for **Resident Evil 4 (2023 remake) on Steam** (Windows).
It runs on your own computer, opens in your browser or its own window and never sends your data anywhere.

> [!WARNING]
> **Not affiliated with Capcom or Valve. Use at your own risk.**
> Editing saves can corrupt them. The editor makes a backup before every write, but keep your own copies too.

> [!NOTE]
> Version 1.0: every feature was checked in the game (see `docs/TESTING.md`). Please report what you find.

**New in 1.8:** choose the **outfits** of Leon, Ashley, Ada, Luis and Wesker; break or bring back the **Clockwork Castellans**. **Hotfix 1.8.1** corrects the names of outfits, adds the missing accessories and fixes "Unlock all" for accessories and costumes. **1.8.2** adds the last three Castellans and one gear button for Settings and About. [Release notes](https://github.com/distrix11/RE4-Remake-Save-Editor/releases/tag/v1.8.2)

**New in 1.7.1:** protection for **The Mercenaries** scores: a score limit, a question before scores are changed and a clear advice for the online leaderboards. [Release notes](https://github.com/distrix11/RE4-Remake-Save-Editor/releases/tag/v1.7.1)

**New in 1.7.0:** choose the three **charms on the attaché case** and see what each one does; a **body armor** bar with repair and adding; a new **Playthrough** tab and a shorter Overview; the inventory opens with the **Case view**; story files by region; 33 new charm pictures. [Release notes](https://github.com/distrix11/RE4-Remake-Save-Editor/releases/tag/v1.7.0)

## Features

- <img src="icons/items/gold_bar.png" height="26" align="top"> **Overview & Playthrough**: Pesetas and Spinel, **Player Health (HP / Max HP)** and **Body armor** (repair, exact value, add), **Difficulty switcher**; on the **Playthrough** tab the **Challenge Run Tracker & Fixer** (Frugalist / Minimalist / Silent Stranger / Professional Agent + Separate Ways), **Run Stats Editor** (Deaths, Damage, Kills, Accuracy %), **Dynamic Difficulty (DA)**, **Clockwork Castellans (16/16)**, **Merchant Lv. 5 upgrade caps**, and an **S+ Rank Tracker** with inline **Play time**, **Save count**, and **New Game ↔ New Game+** conversion.
- <img src="icons/items/token_gold.png" height="26" align="top"> **Profile, Mercenaries & Extra Content (`data00-1.bin`)**: dedicated start-screen Profile card, **CP** editor, **Selective Rewards Unlocker** (individually unlock Cat Ears, Ashley Armor, Chicken Hat, Gas Mask, bonus weapons, etc.) + bulk **Profile Unlocker**, **The Mercenaries Editor** (4 stages × 8 characters ranks/scores/combos for Handcannon & R.P.D. Leon), **Outfits** of Leon, Ashley, Ada, Luis and Wesker, all 16 **Clockwork Castellans** broken or brought back, and **Unlock all tutorial lessons**.
- <img src="icons/items/case_gold.png" height="26" align="top"> **Inventory** (attaché case, key items, treasures, recipes/charms, storage):
  search, category filter, sorting; edit counts, ammo, durability and item IDs;
  **add** items from a catalog of ~220 items (grenades and eggs included, gems in the sockets of treasures), **duplicate**, **delete** (equipped weapons too);
  **case size**, **case look**, and **Equipped weapon & knife** selectors; **Case tools** (**Repair knives**, **Repair body armor**, **Upgrade all weapons**, **Max all weapons + Exclusive (Case & Storage)**, **Full restock (HP + Armor + Knives + Ammo)**, **Unlock all crafting recipes**, **Clear slot orange dots**, **Fill ammo stacks**, **Merge partial stacks**); a **Case view** (the case lying down, like in the game) where items are dragged to move, **swap**, or **merge** stacks, and rotated with **R** even while dragging; **weapon upgrades** (levels 0-4, **Full upgrade**, **Reset upgrades**, exclusive upgrade switch), **Add weapon…** (new from built-in list or copied from another slot) and **Sort** (with rotation fallback for dense cases); a **Storage** tab (move weapons with their fitted attachments and upgrade them there); **Undo / Redo** (`Ctrl+Z` / `Ctrl+Y`), **Ctrl+S** to save, and a start screen with a card for every slot.
- <img src="icons/items/charm_merchant.png" height="26" align="top"> **Charms & Shooting Gallery**: choose the **three charms on the case**, see the bonus of each, add missing charms and tokens, and set all 12 Shooting Gallery stages.
- <img src="icons/items/recipe.png" height="26" align="top"> **Merchant requests & Files**: filter requests by status, see remaining Spinel, mark flag goals as completed, and add required items for item hand-in requests in one click; dedicated **Files** tab to unlock all **Story files & documents**, **Radio logs**, and **Merchant request notes** (Main Story and Separate Ways), story files grouped by region, with filters and individual toggles.
- <img src="icons/items/crown.png" height="26" align="top"> **Treasures**: exact Merchant sell price calculator with RE4R gemstone color multipliers (`×1.1`–`×2.0`), **Best value** / **Best gems for all treasures** auto-fill, 3D treasure icons, obtained types, and approximate world pickups per area.
- <img src="icons/items/token_gold.png" height="26" align="top"> **Achievements**: reads your local Steam achievement cache (read-only) and shows progress hints computed from the save.
  It cannot unlock achievements.
- <img src="icons/items/first_aid_spray.png" height="26" align="top"> **Safety**: a "game is running" warning, external file change detection (with reload), unsaved-changes indicator, full pre-write change summary,
  automatic backups, **named checkpoints** (`More > Save checkpoint…`, kept during cleanup), Backup Manager with slot filtering, drag-and-drop `.bin` restore, and copying one slot into another.
- <img src="icons/items/wrench.png" height="26" align="top"> **Settings & Navigation**: **Command Palette (`Ctrl+K`)** for instant fuzzy search across tabs, slots, items, themes, languages, and quick actions, **Compare Two Save Slots** side-by-side diff modal, **Custom Slot Notes** on start-screen cards, **Single & Batch SteamID Save Re-signer** (multi-file `.bin` packs → `.zip` or batch install), **1-Click Full Save Folder Backup (`.zip`)**, **Theme** (`Auto (Winter Dec–Feb)` / `RE4 Remake (Dark)` / `Merchant Flame (Purple)` / `Winter (Snow)` / `Classic Herb (Olive)`), **14 Languages** (`Auto`, `EN`, `RU`, `HU`, `UK`, `ES`, `PT-BR`, `DE`, `FR`, `PL`, `IT`, `ZH-CN`, `JA`, `KO`, `TR`), **Animations**, optional WebAudio **Sounds**, backup manager, "Copy diagnostics", and **Create desktop shortcut**.
- <img src="icons/items/key_gold.png" height="26" align="top"> **Safe writes**: the file is written under a temporary name, decrypted back and compared before it replaces the original.
  The first time the editor runs it keeps a protected copy of every slot. If a game update changes the save layout,
  adding, moving and removing items is disabled and a banner explains why.
- <img src="icons/items/herb_green.png" height="26" align="top"> **Case view**: a dark RE4 Remake palette (with Classic Herb option) and a static perspective view of your attaché case with upgraded 3D-rendered item icons (brushed gunmetal, walnut wood grain, faceted round/square gems, tactical armor).
  The case takes the look (Silver, Black, Leather, Gold, Classic) of the skin selected in your save. Every catalogue item has its own icon (`scripts/icon-render`); you can add your own pictures in `icons/user/<item id>.png`. Drag items to move, **swap**, or **merge** stacks, press **R** while dragging to rotate, hover for a rich RE4 tooltip and linked attachment highlighting, see `EQ` / quick slots 1-8 / loaded ammo / knife durability bars / exclusive `★` badges right on the cells, and use right-click menus on items or empty cells.
- <img src="icons/items/crown.png" height="26" align="top"> **Motion**: a start screen, the attaché case opens, items slide and settle into their cells, soft transitions between tabs and windows. If animation effects are turned off in Windows, choose Settings > Animations > On to see them.
- <img src="icons/items/compass.png" height="26" align="top"> **Updates and About**: the first start of a new version shows what changed (**What's new**, also under the gear button, **About** tab); once a day (can be turned off there) the editor asks GitHub for the latest release number and offers to open the download page. Nothing is downloaded or installed automatically, and no personal data is sent.
- <img src="icons/items/cog.png" height="26" align="top"> **Advanced**: a raw tree view of every field in the save file with search.

## Item icons

<p align="center"><img src="docs/icon-gallery.png" alt="Item icons" width="100%"></p>

Every item of the catalogue has its own icon. They are rendered from original 3D models written for this project (`scripts/icon-render`), so there is nothing from the game in the repository.

## Screenshots

| | |
|---|---|
| ![Overview and S+ Tracker](docs/screenshots/01-money.png) | ![Inventory list (Classic Herb theme)](docs/screenshots/02-inventory.png) |
| ![Case view (Winter theme)](docs/screenshots/03-case-drag.png) | ![Merchant requests (Winter theme)](docs/screenshots/04-merchant-requests.png) |
| ![Treasures and gem calculator](docs/screenshots/05-treasures.png) | ![Change summary](docs/screenshots/07-change-summary.png) |
| ![Case view (RE4 Remake Dark theme)](docs/screenshots/08-case-view.png) | ![Settings](docs/screenshots/09-settings.png) |
| ![Case view: RE4 tooltip](docs/screenshots/06-case-menu.png) | ![Charms on the attaché case](docs/screenshots/10-charms.png) |
| ![Playthrough tab: S+ rank and challenges](docs/screenshots/11-playthrough.png) | |

## Requirements

- Windows 10 / 11, Steam version of Resident Evil 4 (2023)
- GitHub archive: nothing else, it bundles Node.js. The Nexus Mods package (`Start RE4 Save Editor.js`) needs [Node.js](https://nodejs.org) 20 or newer installed.
- Building from source: [Node.js](https://nodejs.org) 20 or newer, [git](https://git-scm.com) and internet access for the first build

## Quick start

### Option A: release archive (no build)

Download from [GitHub Releases](https://github.com/distrix11/RE4-Remake-Save-Editor/releases) or from [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173?tab=files), extract anywhere (into a new folder when updating) and start it:

- GitHub, `...-windows-allinone.zip` (nothing to install and nothing to download): double-click `Start RE4 Save Editor.js`.
  The editor opens in its own app-style window (Edge or Chrome in `--app` mode; the default browser is used if neither is found). Closing the window stops the editor.
  The only program in the archive is `runtime/node.exe`, the unmodified official Node.js signed by the OpenJS Foundation; everything else is readable JavaScript.
  Windows may ask once whether to run the script; if it opens in a text editor, use "Open with > Microsoft Windows Based Script Host".
  SHA-256 sums and a VirusTotal link are in the notes of each release.
- Nexus Mods, script-only package (it has no `.exe`, `.dll` or `.bat` because Nexus does not accept them): double-click `Start RE4 Save Editor.js`. It needs [Node.js](https://nodejs.org) 20 or newer (install the LTS version once); if it is missing, a message offers to open the download page. Windows may ask once whether to run the script; if it opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

If you prefer a terminal: `node app/server.js` opens the editor in your browser at http://localhost:4784 (close the black window to stop it).
`scripts/make-dist.js` builds the archives (`--allinone yes` adds the all-in-one one); a GitHub Actions workflow does it for tags.

### Option B: build from source

```text
git clone https://github.com/distrix11/RE4-Remake-Save-Editor.git
cd RE4-Remake-Save-Editor
build.bat     (one time: downloads the field name templates and builds the name dictionary)
start.bat     (opens the editor in its own window)
```

> [!IMPORTANT]
> It is best to **close the game** before saving, and consider turning off Steam Cloud for RE4 (otherwise Steam may restore the old file).
>
> If the game is running and has already saved a slot since it was started, it refuses that slot after the editor changes it ("incompatible save data") until you restart the game; the slot itself is fine and loads after a restart. If the game saves over the file afterwards (autosave), your edit is lost too. Closing the game is the safe way.

1. Start the editor (see above).
2. Pick a slot in the drop-down list at the top, edit, then press **Save to game**. A summary of the changes is shown first.
3. Use **More > Restore from backup...** to undo a write at any time.

The save folder (`<Steam>/userdata/<account>/2050650/remote/win64_save`) is detected automatically.

> [!TIP]
> If detection fails (or you have several Steam accounts), use the gear button in the editor.
> See `docs/TESTING.md` for an in-game test checklist.

## How it works

Steam save files are encrypted with the account's SteamID. Decryption and encryption are done in JavaScript (`app/lime.js`),
a port of [LimebrellaSharp](https://github.com/mi5hmash/LimebrellaSharp) that was checked byte for byte against the original. The decrypted data is a reflection-style
binary format; field names are hashed and are resolved with the class templates from
[RE_RSZ](https://github.com/alphazolam/RE_RSZ). See [FORMAT.md](FORMAT.md) for what is known about the format.
Edits are applied in place, and structural changes (adding or removing items) re-emit the file with the
alignment recomputed. Nothing is written to the game folder without a backup.

## Known limitations

- Item sizes in the case are **estimates** inferred from real layouts; items may look different in game.
- Weapon upgrade levels go from 0 to 4: every fully upgraded weapon of the tested saves has 4 in each of its upgrades. Each weapon shows only the upgrades it has (a knife: firepower and durability).
- **Add weapon…** offers new weapons (no upgrades, empty magazine) only for the weapons in its built-in list (28 for the main game, 13 for Separate Ways): not for the Minecart Red9, Krauser's Bow and the Kitchen Knife of Separate Ways. The Elite Knife of Separate Ways goes into the storage: the game keeps it only there. A weapon from another of your slots of the same campaign can be copied too. The game deletes weapons of the other campaign, bonus or DLC weapons you have not unlocked (for example the Chicago Sweeper), weapons that do not fit the case, and may delete a second copy of one you already carry. The exclusive upgrade is a 0/1 switch and needs every other upgrade at 4.
- Names of merchant requests are not stored in the save: the editor knows them by their IDs. All 26 (19 of the main game, 7 of Separate Ways) are matched by their goals and by the order in which test slots completed them, which follows the chapters.
- The item catalog is community-compiled and may contain mistakes.
- Checked in the game with the checklist in `docs/TESTING.md`, on one game version. Game patches may change the save format (the editor then disables structural edits and says so).
- Windows and the Steam version only.

## Contributing

Issues and pull requests are welcome. Please **do not attach your save files** to an issue: a save file is tied to your Steam account number
(the number that identifies your Steam profile; it is not your password, e-mail or payment data), and that number can be worked out from the file,
so an attached save would make it public. The **Copy diagnostics** button (Settings) makes a report without it: describe the problem and paste that report instead.

## License

[MIT](LICENSE). Third-party components and data sources: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
