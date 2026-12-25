# RE4 Save Editor v1.2.1

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.2.1

- **Unlock all files & documents**:
  - New **Files** tab on every save slot (Main Story and Separate Ways) showing live progress across **Story files** (Village / Castle / Island), **Radio logs**, and **Merchant request notes**.
  - One-click **Unlock all story files**, **Unlock all (+ radio & notes)**, **Reset all**, category & status filters, and individual per-document toggles.
  - Safe in-place bitfield patching (`ScenarioFlagManager.SaveData` + `AdditionalFileManager`) driven directly by each slot's valid `FileManager.GameSaveData.FileStatusData` list — with full **Undo / Redo**, pre-save change summary, and cleared `_IsNew` badges so unlocked documents display cleanly in-game.
- Full English and Russian (`EN` / `RU`) localization for the new Files tab and automated tests covering both Main Story and Separate Ways slots.

## Download

**`RE4SaveEditor-1.2.1-windows-allinone.zip`** (39.68 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
61c3494ea5e80eb7f248eaddca81881cc4b3e512f481f3f8c05d14683afd609e  RE4SaveEditor-1.2.1-windows-allinone.zip
```

A smaller script-only package (needs [Node.js](https://nodejs.org) 20+ installed) is published on Nexus Mods. To build from source: `git clone`, run `build.bat` once, then `start.bat`.

## Quick start

1. Close the game: if the game has saved a slot since it was started, it refuses that slot after an edit ("incompatible save data") until it is restarted.
2. Start the editor, pick a slot (or your **Profile `data00-1.bin`**) on the start screen, edit, press **Save to game**. A summary of the changes is shown first.
3. **More > Restore from backup...** undoes a write at any time (or save named checkpoints with **More > Save checkpoint…**).

The save folder (`<Steam>/userdata/<account>/2050650/remote/win64_save`) is found automatically; use the gear button if you have several Steam accounts.

## Feedback

Please open an issue and describe what happened (the editor's **Copy diagnostics** button gives a report without personal data). Please **do not attach your save files** to an issue: a save is tied to your Steam account number (not your password or e-mail), which would become public.

Full list of changes: [CHANGELOG.md](https://github.com/distrix11/RE4-Remake-Save-Editor/blob/main/CHANGELOG.md).
