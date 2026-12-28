# RE4 Save Editor 1.6.1 (Hotfix)

### What's Fixed
- **Run stats**: pressing **Apply** moved the deaths, damage and kills of all chapters into the current one. Totals you did not change are now left alone, and a changed total keeps the history of the chapters.
- **Merge stacks**: ammo stacks above the normal maximum were cut down to it, and the ammo was lost.
- **Files › Reset all** no longer touches radio logs `#10001` and `#10002`: they are flags of the story itself.
- **Batch re-signer**: whole save packs work now (the old limit was about 18 MB of saves), and a pack that is too big gets a clear message.
- **Installing a re-signed or uploaded save**: a Separate Ways save can no longer be put into a main game slot (or the other way round), nor the profile into a slot. The editor asks before it drops unsaved edits of an open slot.
- **Compare saves**: the chapter and the Clockwork Castellans are shown correctly.
- Missing texts in the "game is running" question of the re-signer, the count of the Extra Content Shop on the start screen, and more time for the in-app update on slow connections.

### What's New
- **Equip / Unequip in the right-click menu** of a weapon, knife or grenade in the Case view.
- **Translations**: about 170 hints, questions and messages that were always in English are now translated into all 14 languages. Item names and error messages are still in English.

If you pressed **Apply** in Run Stats with 1.6.0 or older and the chapter history of a slot was lost, **More › Restore from backup…** brings the slot back to the state before that write.

### Download
- **Windows All-in-One (`RE4SaveEditor-1.6.1-windows-allinone.zip`)**: Node.js is bundled inside. Extract anywhere and double-click `Start RE4 Save Editor.js`, or press **Update now** in an all-in-one version you already have.
- **Nexus Mods (script-only, requires Node.js 20+ LTS)**: available on [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173).

### Verification
- Automated suite: **200 passed, 0 failed**, on copies of real saves. The fixes were also checked in the editor window; they were not checked separately in the game.

### SHA-256 Checksums
- `RE4SaveEditor-1.6.1-windows-allinone.zip`: `37926ade09368ad7a0b8510b8526933796555594147ba48004f94c80796ade44`
- `RE4SaveEditor-1.6.1-nexus.zip`: `095966ff288d53fcc51ab1d15e070c13393f514649b8fa419106dcb5135e9505`
