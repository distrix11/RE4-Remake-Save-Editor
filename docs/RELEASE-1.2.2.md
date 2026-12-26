# RE4 Save Editor v1.2.2

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.2.2

- **Fixed Comms Log: Hunnigan #1 (`#10001`)**:
  - Bound `#10001` directly to `FileManager.GameSaveData.IsEscapeHouseEventFlag` (where RE4 Remake actually stores it instead of `RadioStart00` bit 1) and also updates `RadioInitialVoiceStart00` / `AO_RadioInitialVoiceStart00` when unlocking radio logs.
  - All 15 Main Story radio comms (Hunnigan 1–10, Luis 1–2, Ada 1–3) now unlock reliably on any save, including early Chapter 1 saves.
- **Improved Files tab UX**:
  - Made **Unlock all files, radio & notes** the primary one-click button (unlocking Village/Castle/Island story files, all radio comms, and all Merchant request notes together), with **Unlock story files only** kept alongside it.
  - Added a clear note explaining that RE4 Remake displays the Castle tab from Chapter 7 and the Island tab from Chapter 13 — all unlocked files for those regions are already waiting inside as soon as you arrive.

## Download

**`RE4SaveEditor-1.2.2-windows-allinone.zip`** (39.68 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
1fb1fff95bc9c7cfc43cbed1a1db72b76080380d02ec99aa3d173b40e2707412  RE4SaveEditor-1.2.2-windows-allinone.zip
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
