# RE4 Save Editor v1.2.3

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.2.3

- **True fix for Comms Log: Hunnigan #1 (`#10001`) + Chapter 1 safety guard**:
  - Verified in-game that `#10001` (*"Roost, this is Condor One"*) is actually controlled by `EventTimelineEnd00` bit `155` (the Hunter's Lodge upstairs cutscene completion flag), not `IsEscapeHouseEventFlag`.
  - Removed the incorrect `IsEscapeHouseEventFlag` write from `1.2.2` and added an automatic Chapter 1 guard: on early Chapter 1 saves before leaving the Hunter's Lodge, **Unlock all** skips `#10001` so it won't skip the basement enemy or jump your objective to the lake — while still allowing you to unlock `#10001` manually with a clear confirmation warning if you want it early (or play ~2 minutes past the Hunter's Lodge to unlock it naturally).
- **Clearer service-file labels**:
  - Renamed `data00-1.bin` to **Profile & settings** and `data000.bin` to **Autosave (service)** in the slot selector (EN / RU).

## Download

**`RE4SaveEditor-1.2.3-windows-allinone.zip`** (39.68 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
f4b4eb03edae1a2d264e871288abce5803ebd4b72729b246e570af04a9897a0a  RE4SaveEditor-1.2.3-windows-allinone.zip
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
