# RE4 Save Editor v1.0.2

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.0.2

- **Quick slots (keys 1-8).** The Case view shows the quick slot of every weapon in its corner, as the game does. Select a weapon or a grenade and choose its quick slot (or none); what was on that key moves off it, and the weapon leaves the key it had, as in the game. Knives keep their own key. Mapped from saves where the game had all eight set, for Leon and Ada, and checked in the game. The summary before writing lists the changed quick slots.
- **A save that cannot be read** (a damaged file, or a game update that changed the format) now says so clearly: nothing was changed, and how to report it (Settings > Copy diagnostics). Before, the message was a technical "resync failed".
- The search of the **Advanced** tab says when only the first 150 results are shown.

## What was new in 1.0.1

- Weapon upgrades that the game reset (the M1903 of Separate Ways, the Broken Butterfly, the shotguns, the Bolt Thrower) are fixed; Reset upgrades in the Case view.

## What you can do

- **Money**: Pesetas and Spinel.
- **Attaché case**: add, copy and delete items from a catalogue of ~220, change counts, ammo and durability, change the **case size** and the **case look** (Silver, Black, Leather, Gold, Classic).
- **Case view**: your case lying down like in the game, with original 3D-rendered icons for every item and weapon. Drag items to move them, rotate them, or press **Sort** to tidy the case; click or right-click an item to edit it, right-click an empty place to add something there, choose the quick slot (keys 1-8) of a weapon.
- **Weapons**: add a new one or copy one from another slot; upgrade levels 0-4, **Full upgrade**, **Upgrade all weapons** and a switch for the exclusive upgrade.
- **Merchant requests**, **treasures**, **achievements** (read-only hints) and an **Advanced** raw field view (asks for a one-time confirmation).
- **Safety**: a "game is running" warning, a summary of every change before writing, writes that are decrypted back and compared before they replace the file, a backup manager and restore, copying one slot into another.

## Download

**`RE4SaveEditor-1.0.2-windows-allinone.zip`** (38.7 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
92653d89f9c41179dbd0f506ad294bedd14b38c3e65640cfd6c8e0d4325c7c40  RE4SaveEditor-1.0.2-windows-allinone.zip
```

A smaller script-only package (needs [Node.js](https://nodejs.org) 20+ installed) is published on Nexus Mods. To build from source: `git clone`, run `build.bat` once, then `start.bat`.

**VirusTotal:** [1 engine](https://www.virustotal.com/gui/file/92653d89f9c41179dbd0f506ad294bedd14b38c3e65640cfd6c8e0d4325c7c40) flags this archive (a generic heuristic for scripts, as in earlier versions; a false positive in our opinion); the other engines report it clean. The number can change when the file is re-scanned: the link shows the current result.

## Quick start

1. Close the game: if the game has saved a slot since it was started, it refuses that slot after an edit ("incompatible save data") until it is restarted.
2. Start the editor, pick a slot on the start screen, edit, press **Save to game**. A summary of the changes is shown first.
3. **More > Restore from backup...** undoes a write at any time.

The save folder (`<Steam>/userdata/<account>/2050650/remote/win64_save`) is found automatically; use the gear button if you have several Steam accounts.

## Known limitations

- Item sizes in the case are taken from real layouts and checked in the game; a few rare items (for example the large Black Bass) are not checked yet.
- Weapon upgrade levels go from 0 to 4 (every fully upgraded weapon of the tested saves has 4 in each upgrade).
- A few weapons cannot be added as new: the Minecart Red9, Krauser's Bow and the Kitchen Knife of Separate Ways.
- Checked in the game on one game version; a game patch may change the save format (the editor then disables structural edits and says so).
- Windows and the Steam version only.

## Feedback

Please open an issue and describe what happened (the editor's **Copy diagnostics** button gives a report without personal data). Please **do not attach your save files** to an issue: a save is tied to your Steam account number (not your password or e-mail), which would become public.

Full list of changes: [CHANGELOG.md](https://github.com/distrix11/RE4-Remake-Save-Editor/blob/main/CHANGELOG.md).
