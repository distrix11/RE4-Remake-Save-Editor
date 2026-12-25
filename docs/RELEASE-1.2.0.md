# RE4 Save Editor v1.2.0

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.2.0

- **Profile & Extra Content editor (`data00-1.bin`)**:
  - Dedicated **Profile & Extra Content (`data00-1.bin`)** card on the start screen showing current CP balance, tutorial progress, Challenges, and Extra Content Shop counts.
  - New **Profile** tab to edit **Extra Content Shop Points (CP)** (`+1,000` / `+10,000` / `+50,000`, up to `9,999,999`) and view Main Story & Separate Ways Challenges, Extra Content Shop, and campaign clear progress.
- **Unlock all tutorial lessons**:
  - Dedicated **Tutorials** tab for `data00-1.bin` with **Unlock all tutorial lessons**, **Reset all**, status filters (`All / Locked / Unlocked`), and individual toggles.
  - Automatically skips and cleans up verified unused/cut placeholder dev entries (`0x7250A098`, `0xAA10AE5E`, `0xFE3B0F5B`) so blank placeholder rows never appear in-game.
  - Slot **Overview** tab now displays a split **Tutorials** card separating **Profile tutorial lessons (`data00-1.bin`)** from **Slot HUD popups (`TutorialDispSaveData`)**.
- **Slot QoL (Body Armor, Difficulty, Play Time & Saves)**:
  - **Case tools > Repair body armor**: restores `Body Armor` durability to full (`1000`).
  - **Difficulty switcher**: change slot difficulty (`Assisted` / `Standard` / `Hardcore` / `Professional`) directly from Overview.
  - **Play time & Save count editors**: inline controls inside the **S+ Rank Tracker** update `GameClock` and `_SaveCount` (and trim chapter history sums if needed so in-game results and the tracker stay in sync).
- **Complete English / Russian localization**: translated all remaining modals, dialogs, banners, Settings, About, Backups, Achievements, and Treasures views.
- **Safe service-file saving**: preserves DSSS header word 3 (`0x0C`) on `data00-1.bin` and `data000.bin`, with full Undo/Redo, pre-save diff, and automatic backups.

## Download

**`RE4SaveEditor-1.2.0-windows-allinone.zip`** (39.67 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
8792ed5837e306d9ae57c0f135c4439bf70a3d2b5fcde46b76dc1a7fc1c3180f  RE4SaveEditor-1.2.0-windows-allinone.zip
```

A smaller script-only package (needs [Node.js](https://nodejs.org) 20+ installed) is published on Nexus Mods. To build from source: `git clone`, run `build.bat` once, then `start.bat`.

## Quick start

1. Close the game: if the game has saved a slot since it was started, it refuses that slot after an edit ("incompatible save data") until it is restarted.
2. Start the editor, pick a slot or your **Profile (`data00-1.bin`)** on the start screen, edit, press **Save to game**. A summary of the changes is shown first.
3. **More > Restore from backup...** undoes a write at any time (or save named checkpoints with **More > Save checkpoint…**).

The save folder (`<Steam>/userdata/<account>/2050650/remote/win64_save`) is found automatically; use the gear button if you have several Steam accounts.

## Feedback

Please open an issue and describe what happened (the editor's **Copy diagnostics** button gives a report without personal data). Please **do not attach your save files** to an issue: a save is tied to your Steam account number (not your password or e-mail), which would become public.

Full list of changes: [CHANGELOG.md](https://github.com/distrix11/RE4-Remake-Save-Editor/blob/main/CHANGELOG.md).
