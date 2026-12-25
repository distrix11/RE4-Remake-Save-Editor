# RE4 Save Editor v1.1.0

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.1.0

- **Dark RE4 Remake & automatic Winter themes**: new obsidian/crimson **RE4 Remake** look plus an automatic **Winter** theme (Dec–Feb in `Auto` mode, or selectable anytime) with gentle falling snowflakes and frosted snow caps on buttons and cards, alongside **Classic Herb (Olive)** in Settings > Theme.
- **Upgraded 3D icons**: improved studio rim-lighting and procedural brushed gunmetal, oiled walnut wood, and polymer textures for all 33 weapons; multi-faceted round/square gemstones matching socket shapes; and a rebuilt tactical Body Armor vest.
- **Case view upgrades**:
  - Floating RE4 hover tooltips with item stats, upgrades, quick slot, equipped badge, and linked attachments.
  - Press **R** while dragging to rotate items in flight; drag onto a matching ammo/gunpowder stack to **merge**, or onto another item to **swap** places.
  - `EQ` badges on equipped weapons/knives, dashed-gold highlighting between weapons and their fitted attachments, loaded ammo numbers on guns, knife durability bars, exclusive `★` stars, and a case occupancy counter.
  - Always-visible `+ Add weapon…` and `+ Add item` buttons next to `Sort`, click empty space to deselect, fast in-place selection updates, and a clean 2-row inspector panel.
- **Overview tab & S+ Rank Tracker**: expanded the first tab with slot stats and an S+ time/save limit tracker (main campaign and Separate Ways, with NG+ notice), plus **Redo** (`Ctrl+Y` / `Ctrl+Shift+Z`) and clicking the header title to return to the start screen.
- **Treasures & Merchant requests**: exact RE4R Merchant sell price calculator (`×1.1`–`×2.0` color bonuses) with **Best value** and **Best gems for all treasures**, 3D icons on the Treasures tab, request filters, remaining Spinel count, and one-click **Add item** buttons for item hand-ins.
- **Checkpoints, Merge stacks, Audio & Localization**: **More > Save checkpoint…** (named snapshots kept during backup cleanup), slot filtering in Backup Manager, drag-and-drop `.bin` restore, **Merge partial stacks**, rotation fallback in **Sort**, optional subtle WebAudio UI sounds (Settings > Sounds), and **English / Russian** UI language switcher (Settings > Language).
- **Bug fixes & hardening**: pre-save diff now includes case look, treasure gems, and Storage edits; fixed rapid-click money race condition and `Ctrl+S` flush; replaced native `prompt()` with a custom dialog; added `Assisted` / `Hardcore` labels in Achievements; hardened local server checks.

## Download

**`RE4SaveEditor-1.1.0-windows-allinone.zip`** (39.7 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
68fa72d1a94867a9e7b9f496ac06b57b7d852f2569cc90731f70481777ea15fc  RE4SaveEditor-1.1.0-windows-allinone.zip
```

A smaller script-only package (needs [Node.js](https://nodejs.org) 20+ installed) is published on Nexus Mods. To build from source: `git clone`, run `build.bat` once, then `start.bat`.

## Quick start

1. Close the game: if the game has saved a slot since it was started, it refuses that slot after an edit ("incompatible save data") until it is restarted.
2. Start the editor, pick a slot on the start screen, edit, press **Save to game**. A summary of the changes is shown first.
3. **More > Restore from backup...** undoes a write at any time (or save named checkpoints with **More > Save checkpoint…**).

The save folder (`<Steam>/userdata/<account>/2050650/remote/win64_save`) is found automatically; use the gear button if you have several Steam accounts.

## Feedback

Please open an issue and describe what happened (the editor's **Copy diagnostics** button gives a report without personal data). Please **do not attach your save files** to an issue: a save is tied to your Steam account number (not your password or e-mail), which would become public.

Full list of changes: [CHANGELOG.md](https://github.com/distrix11/RE4-Remake-Save-Editor/blob/main/CHANGELOG.md).
