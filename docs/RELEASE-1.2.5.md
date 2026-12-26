# RE4 Save Editor v1.2.5

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.2.5

- **Fixed `"Head for the Lake"` objective bug at the start of Chapter 1 (`#10002` / Hunnigan #2)**:
  - Verified in-game on a Chapter 1 save that **`#10002` (*Comms Log: Hunnigan #2*, `RadioEnd00` bit `2`)** also immediately switches Chapter 1's objective to **"Head for the Lake"** even when `#10001` is locked — while all other 105 files (all 73 story files, 19 request notes, and `#10003`–`#10015` radio logs) keep Chapter 1's objective and Hunter's Lodge completely intact.
- **Cleaner radio unlocking & complete 1-click Chapter 1 repair**:
  - Main Story radio logs (`#10002`–`#10015`) now write only `RadioEnd00` (verified in-game as sufficient without touching `RadioStart00` / `RadioInitialVoiceStart00`).
  - Both `#10001` and `#10002` are protected on Chapter 1 saves (unlocking naturally as you play through Chapter 1), and the **Fix Ch. 1** button now resets both `#10001` and `#10002` (plus any leftover `RadioStart00` / `RadioInitialVoiceStart00` / `IsEscapeHouseEventFlag`) in one click.

## Download

**`RE4SaveEditor-1.2.5-windows-allinone.zip`** (39.68 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
7a414c1f6d300d066567fa8854d475fd2526e1392017c119771f20cb70ef2104  RE4SaveEditor-1.2.5-windows-allinone.zip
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
