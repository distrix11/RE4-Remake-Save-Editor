# RE4 Save Editor v1.2.4

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.2.4

- **Fixed Chapter 1 forest/house bug**:
  - In `1.2.3`, the Chapter 1 safety check looked at `FileManager.GameSaveData.IsEscapeHouseEventFlag`, which `1.2.2` had previously set to `1` on Chapter 1 saves — causing `1.2.3` to bypass the guard and flip `EventTimelineEnd00` bit `155` early while still in the forest.
  - The guard now checks only genuine game flags (`System00` bit `2` and `EventTimelineStart00` bit `155`) and completely blocks unlocking `#10001` (*Comms Log: Hunnigan #1*) on early Chapter 1 saves before leaving the Hunter's Lodge (it unlocks naturally ~2 minutes into Chapter 1).
- **1-click Chapter 1 repair**:
  - If a Chapter 1 save was already affected by `1.2.3`, the **Files** tab now shows a prominent **Fix Ch. 1 (Lock)** banner/button that clears both `EventTimelineEnd00` bit `155` and any leftover `IsEscapeHouseEventFlag` back to `0`.

## Download

**`RE4SaveEditor-1.2.4-windows-allinone.zip`** (39.68 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
b5238b8baca4c27cc931d40689171b7663baa272fc8d9b82b45188b4121a4d8d  RE4SaveEditor-1.2.4-windows-allinone.zip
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
