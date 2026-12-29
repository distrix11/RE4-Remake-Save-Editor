# RE4 Save Editor 1.8.0

Choose your outfits, and Clockwork Castellans done properly.

> **Correction:** the first version of these notes said that the game forgets your outfits after a restart. That was our mistake, the game keeps them by itself. Some outfit names in 1.8.0 are wrong too: please use [1.8.1](https://github.com/distrix11/RE4-Remake-Save-Editor/releases/tag/v1.8.1).

### What's New
- **Outfits**: a new block on the profile page (`data00-1.bin`) to choose the costumes and accessories of Leon, Ashley, Ada, Luis and Wesker. Only items unlocked in your profile are offered.
- **Clockwork Castellans in the levels**: the figures themselves can now be brought back after you broke them, for all slots at once, and 13 of the 16 can be broken from the editor. The figures of Chapters 5, 6 and 8 are not known to the editor yet.
- **Fixed: Castellan progress marks** were shifted by one chapter, so **Mark all 16** missed Chapter 16. The note next to them now says clearly what the marks do and what they do not.

### Good to know
- Both new blocks are on the profile page: open **Profile & settings** (`data00-1.bin`) on the start screen. They apply to all slots.
- **Close the game before you save**, then start it again.
- **If you used "Mark all 16" in an older version**: open the slot, press it once more on the **Playthrough** tab and save. The old version missed Chapter 16.
- The marks on the **Playthrough** tab are the progress of a slot; the game adds them to its shared progress when you load the slot. We have not checked whether the game gives the reward for all 16 this way.
- A broken figure leaves its stand with the feet, as in the game.
- Paid DLC outfits are not unlocked by the editor.

### Download
- **Windows All-in-One (`RE4SaveEditor-1.8.0-windows-allinone.zip`)**: Node.js is bundled inside. Extract anywhere and double-click `Start RE4 Save Editor.js`, or press **Update now** in an all-in-one version you already have.
- **Nexus Mods (script-only, requires Node.js 20+ LTS)**: available on [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173).

### Verification
- Automated suite: **221 passed, 0 failed**, on copies of real saves.
- Checked in the game: outfits chosen in the editor appear there; a broken figure comes back.

### SHA-256 Checksums
- `RE4SaveEditor-1.8.0-windows-allinone.zip`: `41da44d666c36c2d1ab706484594298b20eeb64a13f9807407b7791bbd72d6ce`
- `RE4SaveEditor-1.8.0-nexus.zip`: `66d7345b45f0211e305a69bbc4acab3a3e0f1a74d7c611f09f92a9ff4a9c8a60`
