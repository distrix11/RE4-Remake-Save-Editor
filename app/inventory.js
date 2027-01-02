'use strict';
// Inventory model + structural edits (add / remove / move / upgrade) for RE4 Remake slot files.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parse, readValue, writeValue, isEditable } = require('./parser');
const { serialize } = require('./serializer');

// ---- catalog --------------------------------------------------------------
const CATEGORIES = { // in the order of the filter, the sorting and the Add item window
  weapon: 'Weapons', ammo: 'Ammo and crafting', heal: 'Healing', throw: 'Throwables', acc: 'Accessories',
  treasure: 'Treasures', charm: 'Charms', special: 'Special (recipes, cases)', key: 'Key items', money: 'Money',
};
const CATALOG = {};
for (const line of fs.readFileSync(path.join(__dirname, 'catalog.txt'), 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [id, name, cat, flag] = line.split('|');
  CATALOG[id] = flag === 'noadd' ? { n: name, c: cat, x: 1 } : { n: name, c: cat };
}
// which inventory (index in InventorySaveDatas) holds which category in the Steam version of RE4R
const HOME = { ammo: 0, heal: 0, acc: 0, throw: 0, weapon: 0, key: 2, treasure: 3, special: 1, charm: 1 };
// attaché case size level -> columns x rows (levels verified against the layouts of real slots)
const CASE_DIMS = { 0: [7, 10], 1: [7, 12], 2: [8, 12], 3: [8, 13], 4: [9, 13] };
// Item footprints in cells [width, height]. ESTIMATES derived from layouts in real saves (see analysis/footprint.js).
const FOOT = JSON.parse(fs.readFileSync(path.join(__dirname, 'footprints.json'), 'utf8'));
function footprint(itemId, rotated) {
  const id = String(itemId);
  let fp = FOOT[id];
  if (!fp) fp = /^27[0-8]/.test(id) && !/^277/.test(id) ? [2, 3] : [1, 1];
  return rotated ? [fp[1], fp[0]] : [fp[0], fp[1]];
}
// weapon upgrade categories seen in saves: which fields carry the level
const UPG = [
  { key: 'fire', label: 'Firepower', arr: '_CommonLevelInWeapon', catField: '_CommonCustomCategory', cat: 0, fields: ['_DamageRateLevel', '_WinceRateLevel', '_BreakRateLevel', '_StoppingRateLevel'] },
  { key: 'ammo', label: 'Capacity', arr: '_CommonLevelInWeapon', catField: '_CommonCustomCategory', cat: 2, fields: ['_AmmoMaxLevel'] },
  { key: 'reload', label: 'Reload speed', arr: '_IndividualLevelInWeapon', catField: '_IndividualCustomCategory', cat: 7, fields: ['_ReloadSpeedRateLevel'] },
  { key: 'rapid', label: 'Rapid fire', arr: '_IndividualLevelInWeapon', catField: '_IndividualCustomCategory', cat: 8, fields: ['_RapidSpeedLevel'] },
  { key: 'dura', label: 'Durability', arr: '_IndividualLevelInWeapon', catField: '_IndividualCustomCategory', cat: 6, fields: ['_DurabilityMaxLevel'] },
];
// pieces per stack in the case (the highest counts seen in real saves, so the editor never goes above what the game made itself); resources do not stack
const STACK_CAP = { 'Handgun Ammo': 50, 'Rifle Ammo': 15, 'Shotgun Ammo': 12, 'Magnum Ammo': 4, 'Submachine Gun Ammo': 30, 'Gunpowder': 10, 'Resources (L)': 1, 'Resources (S)': 1 };
const MAX_UPG = 4; // the highest level seen on fully upgraded weapons in real saves; the game resets higher values

// ---- gems ------------------------------------------------------------------------
// A treasure with sockets keeps _TreasureCombineInfo._Datas: one entry per socket with its shape (0 round, 1 square) and the gem in it
// (-1 = empty). Shapes of the gems as the guides list them; in real saves a Sapphire sits in a shape-0 socket.
const GEM_SHAPE = { 120830400: 0, 120833600: 0, 120835200: 0, 120832000: 1, 120838400: 1, 120857600: 1 }; // Ruby, Sapphire, Yellow Diamond; Emerald, Alexandrite, Red Beryl
const GEM_NAMES = { '-1': 'empty', 120830400: 'Ruby', 120833600: 'Sapphire', 120835200: 'Yellow Diamond', 120832000: 'Emerald', 120838400: 'Alexandrite', 120857600: 'Red Beryl' };
// Sockets of every treasure, in the order of the save (crown, necklace and clock seen in real saves; the others from the guides, order not known)
const SOCKETS = {
  122404800: [1, 0, 1, 0, 1], 122412800: [1, 0, 0, 1], 122408000: [0, 1], // Elegant Crown, Ornate Necklace, Extravagant Clock (from saves)
  122406400: [0, 1, 0], 122403200: [0, 0, 0], 122400000: [0, 0, 0], // Golden Lynx, Butterfly Lamp, Elegant Mask (from a save)
  122411200: [1, 1, 1], 122409600: [1, 1], 122416000: [0, 0], 122401600: [0, 0], // Chalice, Splendid Bangle, Elegant Bangle, Flagon (from the guides; order not known)
};
function socketsOf(S, it) {
  const info = F(S, it, '_TreasureCombineInfo'); const datas = info && F(S, info, '_Datas'); if (!datas || !datas.items) return null;
  return datas.items.map((id) => { const d = S.parsed.nodes[id]; const g = F(S, d, '_CombinedItemId');
    return { pos: Number(readValue(S.buf, F(S, d, '_Position'))), shape: Number(readValue(S.buf, F(S, d, '_Shape'))), gem: Number(readValue(S.buf, g)), id: g.id }; });
}

// ---- tree helpers -----------------------------------------------------------
const F = (S, o, name) => { const f = o && o.f && o.f.find((x) => x[0] === name); return f ? S.parsed.nodes[f[1]] : null; };
function sections(S) {
  const nodes = S.parsed.nodes; const root = nodes[S.parsed.root];
  return nodes[root.f[0][1]].items.map((i) => nodes[i]);
}
function invManager(S) { return sections(S).find((o) => o.c.endsWith('InventoryManager.GameSaveData')); }
// The inventories in a fixed order: [0] case, [1] recipes/cases/charms, [2] key items, [3] treasures, then the rest as stored.
// The order inside the save is not the same in every save (some have the treasures first), and the rest of the editor counts on this order.
const INV_KINDS = ['chainsaw.InventorySaveData', 'chainsaw.UniqueInventorySaveData', 'chainsaw.KeyItemInventorySaveData', 'chainsaw.TreasureInventorySaveData'];
function inventories(S) {
  const m = invManager(S); if (!m) return [];
  const list = F(S, m, 'InventorySaveDatas').items.map((i) => S.parsed.nodes[i]);
  const head = INV_KINDS.map((k) => list.find((n) => n.c === k));
  if (head.some((n) => !n)) return list;
  return [...head, ...list.filter((n) => !head.includes(n))];
}
function itemList(S, inv) { return F(S, inv, 'InventoryItems') || F(S, inv, 'Items'); }
function itemObj(S, entry) { const item = F(S, entry, 'Item'); return item && item.k === 'o' ? item : entry; }
function guidOf(S, entry) {
  const g = F(S, itemObj(S, entry), '_ID'); return g && g.sz === 16 ? S.buf.subarray(g.off, g.off + 16) : null;
}
function scalar(S, n) {
  return n && n.k === 'v' ? { id: n.id, value: readValue(S.buf, n), editable: isEditable(n) } : null;
}
function slotOf(S, entry) {
  const si = F(S, entry, 'SlotIndex');
  return si && si.k === 'v' && si.sz === 8 ? { x: S.buf.readInt32LE(si.off), y: S.buf.readInt32LE(si.off + 4) } : null;
}
function upgradesOf(S, it) {
  const cl = F(S, it, '_CustomLevelInWeapon'); if (!cl) return null;
  const res = [];
  for (const u of UPG) {
    const arr = F(S, cl, u.arr); if (!arr || !arr.items) continue;
    for (const cid of arr.items) {
      const c = S.parsed.nodes[cid]; const catN = F(S, c, u.catField);
      if (catN && readValue(S.buf, catN) === u.cat) { const now = scalar(S, F(S, c, '_NowLevel')); if (now) res.push({ key: u.key, label: u.label, level: now, max: MAX_UPG }); }
    }
  }
  // the exclusive upgrade (bought with Spinel) is a separate block: 0 = not bought, 1 = bought
  const lb = F(S, cl, '_LimitBreakLevelInWeapon');
  if (lb && lb.items && lb.items.length) { const now = scalar(S, F(S, S.parsed.nodes[lb.items[0]], '_NowLevel')); if (now) res.push({ key: 'excl', label: 'Exclusive', level: now, max: 1 }); }
  return res.length ? res : null;
}
function entryModel(S, entry, idx) {
  const it = itemObj(S, entry);
  const id = scalar(S, F(S, it, '_ItemId'));
  if (!id) return null;
  const cat = CATALOG[id.value];
  const dirN = F(S, entry, 'CurrDirection');
  const dir = dirN ? Number(readValue(S.buf, dirN)) : 0;
  const g = guidOf(S, entry);
  const upg = it.c.endsWith('WeaponItem') ? upgradesOf(S, it) : null;
  let name = cat ? cat.n : null, kind = cat ? cat.c : null;
  if (!cat && upg) {
    // a weapon that is not in the catalogue (for example Ada's weapons of Separate Ways): show it instead of an empty cell
    kind = 'weapon';
    name = upg.some((u) => u.key === 'dura') ? `Knife (not in the catalogue, ID ${id.value})` : `Weapon (not in the catalogue, ID ${id.value})`;
  }
  const out = {
    idx, nodeId: entry.id, cls: it.c.split('.').pop(), name, cat: kind,
    itemId: id, count: scalar(S, F(S, it, '_CurrentItemCount')), ammo: scalar(S, F(S, it, '_CurrentAmmoCount')),
    durability: scalar(S, F(S, it, '_CurrentDurability')), slot: slotOf(S, entry), dir,
    fp: footprint(id.value, dir % 2 === 1), upg, sockets: it.c.endsWith('CombinableTreasureItem') ? socketsOf(S, it) : null,
    guid: g ? g.toString('hex') : null,
  };
  if (out.durability) { const maxD = knifeMax(out); if (maxD) out.maxDurability = maxD; }
  return out;
}
function model(S) {
  const invs = inventories(S);
  return invs.map((inv, index) => {
    const arr = itemList(S, inv);
    const items = arr ? arr.items.map((id, i) => entryModel(S, S.parsed.nodes[id], i)).filter(Boolean) : [];
    const size = F(S, inv, 'InventorySize');
    const sz = size ? scalar(S, F(S, size, 'CurrInventorySize')) : null;
    const grid = sz ? CASE_DIMS[sz.value] || null : null;
    if (index === 0) {
      const q = quickSlots(S);
      const eq = equippedGuids(S);
      const byGuid = new Map(items.filter((i) => i.guid).map((i) => [i.guid, i]));
      for (const it of items) {
        for (const [k, g] of Object.entries(q)) if (it.guid === g) it.quick = Number(k);
        if (it.guid && eq.has(it.guid)) it.equipped = true;
        if (it.cls === 'WeaponItem' && arr && arr.items[it.idx] !== undefined) {
          const parts = partGuids(S, itemObj(S, S.parsed.nodes[arr.items[it.idx]]).id).filter((g) => byGuid.has(g));
          if (parts.length) {
            it.parts = parts;
            for (const pg of parts) { const p = byGuid.get(pg); if (p && it.guid) p.fittedTo = it.guid; }
          }
        }
      }
    }
    return { index, kind: inv.c.split('.').pop(), size: sz, grid, sizes: sz ? Object.entries(CASE_DIMS).map(([level, [w, h]]) => ({ level: Number(level), w, h })) : null, hasSlots: items.some((i) => i.slot), items };
  });
}
// The description the game itself shows for a slot is stored after the data, in the language of the game:
//   "<slot> / <difficulty> / <chapter N>", mode, number of saves, time, chapter, zone, objective, runs, language.
const DIFFICULTY = { 10: 'Assisted', 20: 'Standard', 30: 'Hardcore', 40: 'Professional' }; // 20 and 40 confirmed from real saves
function slotInfo(S) {
  try {
    const text = S.buf.subarray(S.parsed.end).toString('utf16le');
    const parts = text.split(/[\u0000-\u001f\ufffd-\uffff]+/).map((x) => x.trim()).filter((x) => x.length > 2);
    const isTime = (x) => /^\d{1,2}:\d{2}:\d{2}$/.test(x);
    const ti = parts.findIndex((x, i) => x.includes(' / ') && parts.slice(i + 1, i + 5).some(isTime));
    if (ti < 0) return null;
    const clean = (x) => x.replace(/[\u2000-\u2bff\uac00-\ud7ff]+$/, '');
    const seg = parts[ti].split(' / ').map(clean);
    const tIdx = parts.findIndex((x, i) => i > ti && isTime(x));
    const num = (x) => { const m = /(\d+)\s*$/.exec(x || ''); return m ? Number(m[1]) : null; };
    const rest = parts.slice(tIdx + 2).map(clean); // after the chapter line: [zone, objective,] playthroughs, language
    const chapter = num(seg[2]) || num(parts[tIdx + 1]);
    const saves = num(parts[tIdx - 1]);
    const lines = parts.slice(ti + 1, ti + 9).map(clean);
    return { slotText: seg[0], difficultyText: seg[1] && seg[1].replace(/[«»"]/g, ''), chapter, saves, time: parts[tIdx], zone: rest.length >= 4 ? rest[0] : null, goal: rest.length >= 4 ? rest[1] : null, playthrough: num(rest[rest.length - 2]), lines };
  } catch (e) { return null; }
}
function overview(S) {
  const sec = (s) => sections(S).find((o) => o.c.endsWith(s));
  const clock = sec('GameClock.GameSaveData'), inv = sec('InventoryManager.GameSaveData'),
    shop = sec('InGameShopManager.GameSaveData'), camp = sec('CampaignManager.GameData');
  const o = {};
  if (clock) o.playTime = scalar(S, F(S, clock, '_GameElapsedTime'));
  if (inv) o.ptas = scalar(S, F(S, inv, 'PTAS'));
  if (shop) o.spinel = scalar(S, F(S, shop, 'SpinelCount'));
  if (camp) { o.difficulty = scalar(S, F(S, camp, '_CurrentDifficulty')); o.saveCount = scalar(S, F(S, camp, '_SaveCount')); }
  if (o.difficulty) o.difficultyName = DIFFICULTY[o.difficulty.value] || null;
  o.slotInfo = slotInfo(S);
  // look of the attaché case: the skin item selected for the character of this slot in the skin settings (Leon 100000; Ada 380000 in Separate Ways)
  try {
    const host = sections(S).find((x) => F(S, x, 'SkinSettingSaveData'));
    const arr = host && F(S, F(S, host, 'SkinSettingSaveData'), 'Settings');
    if (arr) for (const i of arr.items) {
      const e = S.parsed.nodes[i]; const cid = scalar(S, F(S, e, 'CharacterID')); const it = scalar(S, F(S, e, 'ItemId'));
      if (cid && it && Number(cid.value) === skinCharacter(S)) o.caseSkin = Number(it.value);
    }
  } catch (e) { /* optional */ }
  return o;
}

// ---- grid placement ------------------------------------------------------------
const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
function canPlace(m, x, y, w, h, exceptIdx) {
  if (!m.grid) return true;
  const [W, H] = m.grid;
  if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
  return !m.items.some((o) => o.slot && o.idx !== exceptIdx && overlap(x, y, w, h, o.slot.x, o.slot.y, o.fp[0], o.fp[1]));
}
function freeRect(m, w, h) {
  const [W, H] = m.grid;
  for (let y = 0; y + h <= H; y++) for (let x = 0; x + w <= W; x++) if (canPlace(m, x, y, w, h, -1)) return { x, y };
  return null;
}
// list-like inventories (keys, treasures, ...) have a tiny grid without real limits
function nextListCell(m) {
  const used = new Set(m.items.filter((i) => i.slot).map((i) => i.slot.x + ',' + i.slot.y));
  const width = Math.max(1, ...m.items.filter((i) => i.slot).map((i) => i.slot.x + 1));
  for (let y = 0; ; y++) for (let x = 0; x < width; x++) if (!used.has(x + ',' + y)) return { x, y };
}
function findSpot(m, fp) {
  if (m.index === 0 && m.grid) {
    const spot = freeRect(m, fp[0], fp[1]);
    if (!spot) throw new Error(`No free ${fp[0]}×${fp[1]} space in the case (item sizes are estimates). Increase the case size or free up some room.`);
    return spot;
  }
  return nextListCell(m);
}

// ---- structural edits -------------------------------------------------------
// Copies a subtree of the tree into S under `parent`. `from` is another open save to copy it from (default: S itself).
function cloneSubtree(S, id, parent, from) {
  const SRC = from || S;
  const nodes = S.parsed.nodes; const src = SRC.parsed.nodes[id];
  if (src.k === 'a' && src.blob) throw new Error('Physics blocks cannot be copied');
  const n = Object.assign({}, src, { p: parent, id: nodes.length });
  nodes.push(n);
  if (src.k === 'o') n.f = src.f.map(([name, cid, fh]) => [name, cloneSubtree(S, cid, n.id, from), fh]);
  else if (src.k === 'a') {
    if (src.et === 0x11) n.items = src.items.map((cid) => cloneSubtree(S, cid, n.id, from));
    else { n.data = Buffer.from(SRC.buf.subarray(src.off, src.off + src.cnt * src.esz)); n.items = []; }
  } else if (src.str === undefined) n.data = Buffer.from(SRC.buf.subarray(src.off, src.off + src.sz));
  return n.id;
}
// Re-emit the (modified) tree, then re-parse so every offset is valid again.
function rebuild(S) {
  const out = serialize(S.parsed, S.buf);
  const parsed = parse(out.buf);
  if (parsed.trailer !== S.parsed.trailer) throw new Error('Internal error: the file tail changed');
  S.buf = out.buf; S.parsed = parsed;
}
function pickTemplate(S, invIdx, wantedId) {
  const invs = inventories(S);
  const wantClass = (() => {
    // reuse the class of an existing item with the same ID anywhere in the save
    for (const inv of invs) { const arr = itemList(S, inv); if (!arr) continue;
      for (const id of arr.items) { const e = S.parsed.nodes[id]; const m = entryModel(S, e, 0); if (m && String(m.itemId.value) === String(wantedId)) return m.cls; } }
    const p = String(wantedId).slice(0, 3);
    if (p === '122') return 'CombinableTreasureItem';
    if (p === '124' || p === '127') return 'UniqueItem';
    return 'Item';
  })();
  const search = [invIdx, ...invs.map((_, i) => i).filter((i) => i !== invIdx)];
  for (const i of search) {
    const arr = itemList(S, invs[i]); if (!arr) continue;
    for (const id of arr.items) { const m = entryModel(S, S.parsed.nodes[id], 0); if (m && m.cls === wantClass) return { entryId: id, cls: wantClass, inv: i }; }
  }
  throw new Error(`No template entry of type ${wantClass} - this item cannot be added`);
}
function lastEntry(S, invIdx) {
  const arr = itemList(S, inventories(S)[invIdx]); return S.parsed.nodes[arr.items[arr.items.length - 1]];
}
function setEntry(S, entry, { itemId, count, slot, newGuid }) {
  const it = itemObj(S, entry);
  if (itemId !== undefined) writeValue(S.buf, F(S, it, '_ItemId'), String(itemId));
  if (count !== undefined) { const c = F(S, it, '_CurrentItemCount'); if (c) writeValue(S.buf, c, String(count)); }
  if (newGuid) { const g = F(S, it, '_ID'); if (g && g.sz === 16) crypto.randomBytes(16).copy(S.buf, g.off); }
  if (slot) { const si = F(S, entry, 'SlotIndex'); if (si && si.sz === 8) { S.buf.writeInt32LE(slot.x, si.off); S.buf.writeInt32LE(slot.y, si.off + 4); } }
}

// Grenades are weapon entries without upgrades, one per entry (the heavy and the flash grenade are two cells tall). A save may not hold any, so the entry comes from grenade.json.
// Grenades and eggs are weapon entries of the same kind (a real save: the game writes eggs like grenades, but with _CurrentAmmoCount 1)
const GRENADES = ['277075456', '277077056', '277078656', '277080256', '277081856', '277083456']; // hand, heavy, flash grenade; white, brown, golden egg
const EGGS = ['277080256', '277081856', '277083456'];
let GRENADE_TPL = null;
function addGrenades(S, itemId, count) {
  const m = model(S)[0]; if (!m || !m.grid) throw new Error('There is no attaché case in this slot');
  if (!GRENADE_TPL) GRENADE_TPL = JSON.parse(fs.readFileSync(path.join(__dirname, 'grenade.json'), 'utf8')).tree;
  const src = importTemplate(GRENADE_TPL);
  const want = Math.min(count, 30); let added = 0, last = null;
  try {
    for (; added < want; added++) {
      const dm = model(S)[0]; const place = weaponSpot(dm, itemId); // upright, or lying if only that fits
      if (!place) findSpot(dm, footprint(itemId, false)); // says that there is no room
      const { spot, dir } = place;
      const arrNode = itemList(S, inventories(S)[0]);
      const newId = cloneSubtree(S, src.root, arrNode.id, src);
      arrNode.items.push(newId); arrNode.cnt += 1;
      rebuild(S);
      setEntry(S, lastEntry(S, 0), { itemId, count: 1, slot: spot, newGuid: true });
      if (EGGS.includes(String(itemId))) { const a = F(S, itemObj(S, lastEntry(S, 0)), '_CurrentAmmoCount'); if (a) writeValue(S.buf, a, '1'); }
      const dn = F(S, lastEntry(S, 0), 'CurrDirection'); if (dn) writeValue(S.buf, dn, String(dir));
      last = spot;
    }
  } catch (e) { if (!added) throw e; throw new Error(`Added ${added} of ${want}: ${e.message}`); }
  markObtained(S, itemId);
  return { stacked: false, inv: 0, slot: last, added };
}

function addItem(S, { itemId, count }) {
  const r = addItemRaw(S, { itemId, count }); markObtained(S, itemId); return r;
}
function addItemRaw(S, { itemId, count }) {
  const info = CATALOG[String(itemId)];
  const cat = info ? info.c : null;
  if (GRENADES.includes(String(itemId))) return addGrenades(S, itemId, Math.max(1, Math.floor(Number(count) || 1)));
  if (cat === 'weapon') throw new Error('Weapons are added with "Add weapon…"');
  if (cat === 'money') throw new Error('Money is changed on the "Money" tab');
  const invIdx = cat ? HOME[cat] : 0;
  const m = model(S)[invIdx]; if (!m) throw new Error('There is no suitable inventory in this slot');
  count = Math.max(1, Math.floor(Number(count) || 1));
  // Ammo and treasures stack (one entry with a count). Herbs, sprays and accessories do NOT stack in the game: every piece is its own entry in the case.
  const existing = m.items.find((i) => String(i.itemId.value) === String(itemId));
  const stackable = cat === 'ammo' || cat === 'treasure';
  const separate = cat === 'heal' || cat === 'acc';
  const cap = cat === 'ammo' && info ? STACK_CAP[info.n] : undefined;
  if (stackable && cap) {
    // a stack holds at most "cap" pieces: top up the existing stacks first, the rest goes into new entries
    let left = count;
    for (const e of m.items.filter((i) => String(i.itemId.value) === String(itemId) && i.count && i.count.editable)) {
      const room = cap - Number(e.count.value); if (room <= 0 || left <= 0) continue;
      const put = Math.min(room, left); writeValue(S.buf, S.parsed.nodes[e.count.id], String(Number(e.count.value) + put)); left -= put;
    }
    let added = 0;
    try { while (left > 0 && added < 40) { const put = Math.min(cap, left); addEntry(S, invIdx, itemId, put); left -= put; added++; } }
    catch (e) { throw new Error(added || left < count ? `Added only part: ${e.message}` : e.message); }
    return { stacked: added === 0, inv: invIdx, added };
  }
  if (existing && stackable && existing.count && existing.count.editable) {
    writeValue(S.buf, S.parsed.nodes[existing.count.id], String(Number(existing.count.value) + count));
    return { stacked: true, inv: invIdx };
  }
  if (existing && !stackable && !separate) throw new Error('Such an item is already in the inventory');
  if (!separate) return { ...addEntry(S, invIdx, itemId, count), stacked: false };
  const want = Math.min(count, 30); let added = 0, last = null;
  try { for (; added < want; added++) last = addEntry(S, invIdx, itemId, 1); }
  catch (e) { if (!added) throw e; throw new Error(`Added ${added} of ${want}: ${e.message}`); }
  return { stacked: false, inv: invIdx, slot: last.slot, added };
}
// one new entry in its own free cell (clone of a template entry with a new GUID)
function addEntry(S, invIdx, itemId, count) {
  const m = model(S)[invIdx];
  const tpl = pickTemplate(S, invIdx, itemId);
  const spot = findSpot(m, footprint(itemId, false)); // throws if the case is full
  const arrNode = itemList(S, inventories(S)[invIdx]);
  const newId = cloneSubtree(S, tpl.entryId, arrNode.id);
  arrNode.items.push(newId); arrNode.cnt += 1;
  rebuild(S);
  setEntry(S, lastEntry(S, invIdx), { itemId, count, slot: spot, newGuid: true });
  // the clone may carry a rotation from its template
  const dn = F(S, lastEntry(S, invIdx), 'CurrDirection'); if (dn) writeValue(S.buf, dn, '0');
  if (SOCKETS[String(itemId)]) setSockets(S, lastEntry(S, invIdx), SOCKETS[String(itemId)]);
  return { inv: invIdx, slot: spot };
}
function setSockets(S, entry, shapes) {
  const it = itemObj(S, entry); const info = F(S, it, '_TreasureCombineInfo'); const datas = info && F(S, info, '_Datas'); if (!datas || !datas.items || !datas.items.length) return;
  const first = datas.items[0];
  while (datas.items.length < shapes.length) { datas.items.push(cloneSubtree(S, first, datas.id)); datas.cnt += 1; }
  if (datas.items.length > shapes.length) { datas.items.length = shapes.length; datas.cnt = shapes.length; }
  const entryId = entry.id; rebuild(S);
  const d2 = F(S, F(S, itemObj(S, S.parsed.nodes[entryId]), '_TreasureCombineInfo'), '_Datas');
  d2.items.forEach((id, i) => { const d = S.parsed.nodes[id]; writeValue(S.buf, F(S, d, '_Position'), String(i)); writeValue(S.buf, F(S, d, '_Shape'), String(shapes[i])); writeValue(S.buf, F(S, d, '_CombinedItemId'), '-1'); });
}
function removeItem(S, invIdx, idx) {
  const inv = inventories(S)[invIdx]; if (!inv) throw new Error('No such inventory');
  const arr = itemList(S, inv); const id = arr.items[idx]; if (id === undefined) throw new Error('No such item');
  const entry = S.parsed.nodes[id];
  const guid = guidOf(S, entry);
  if (guid) {
    // the equip slot and the quick slots point to the item by its GUID: they are emptied first, as the game does
    if (invIdx === 0) freeQuickSlots(S, guid);
    if (referredTo(S, inv, entry, guid)) throw new Error('Another item refers to this one (for example it is fitted to a weapon). Change that in the game first.');
  }
  if (invIdx === 1) freeCharmPlace(S, entry);
  arr.items.splice(idx, 1); arr.cnt -= 1;
  rebuild(S);
  return { ok: true };
}
// A deleted charm is taken off the case too: its place becomes empty (-1).
function freeCharmPlace(S, entry) {
  const idN = F(S, itemObj(S, entry), '_ItemId') || F(S, itemObj(S, entry), 'ItemId'); if (!idN) return;
  const id = String(readValue(S.buf, idN));
  const cm = sections(S).find((o) => o.c.endsWith('CharmManager.GameSaveData'));
  const rec = cm && F(S, cm, 'GameSaveRecordList');
  for (const nid of (rec && rec.items) || []) {
    const v = F(S, S.parsed.nodes[nid], 'SelectedCharmHashCode');
    if (v && String(readValue(S.buf, v)) === id) writeValue(S.buf, v, '-1');
  }
}
// Does anything else of this inventory point to the item of `entry` by its GUID (for example an attachment fitted to a weapon)? That is
// not ours to empty. Other places are left: the minecart keeps the weapon held before a ride (RailCarSaveData.PrevPlayerWeapon), and the
// starting inventory of the campaign (_InitialSettings) has its own copy of some items with the same GUID.
function referredTo(S, inv, entry, guid) {
  const own = F(S, itemObj(S, entry), '_ID'); let refs = false;
  const walk = (nid) => { const n = S.parsed.nodes[nid]; if (!n || refs) return;
    if (n.k === 'v') { if (n !== own && n.sz === 16 && S.buf.subarray(n.off, n.off + 16).equals(guid)) refs = true; return; }
    for (const x of n.f || []) walk(x[1]); for (const x of n.items || []) walk(x); };
  walk(inv.id);
  return refs;
}
function duplicateItem(S, invIdx, idx) {
  const m = model(S)[invIdx]; const it = m && m.items[idx]; if (!it) throw new Error('No such item');
  if (STORAGE_ONLY.has(String(it.itemId.value))) throw new Error(STORAGE_ONLY_MSG);
  const spot = findSpot(m, it.fp);
  const arr = itemList(S, inventories(S)[invIdx]);
  const newId = cloneSubtree(S, arr.items[idx], arr.id);
  arr.items.push(newId); arr.cnt += 1;
  rebuild(S);
  setEntry(S, lastEntry(S, invIdx), { slot: spot, newGuid: true });
  return { slot: spot };
}
// ---- weapons from another slot ---------------------------------------------------
// The weapons of the case of a save, for the "add weapon from another slot" list.
function listWeapons(S) {
  const m = model(S)[0]; if (!m) return [];
  return m.items.filter((i) => i.cls === 'WeaponItem' && i.upg).map((i) => ({
    idx: i.idx, itemId: String(i.itemId.value), name: i.name, fp: i.fp,
    ammo: i.ammo ? Number(i.ammo.value) : null, durability: i.durability ? Number(i.durability.value) : null,
    upg: i.upg.map((u) => ({ key: u.key, level: Number(u.level.value) })),
  }));
}
// Where a weapon would go: lying as it is, or turned if only that fits (null: no room). A weapon that sticks out of the case or covers
// another item is deleted by the game, so there is no other choice.
function weaponSpot(dm, itemId) {
  for (const dir of [0, 1]) { const spot = freeRect(dm, ...footprint(itemId, dir === 1)); if (spot) return { spot, dir }; }
  return null;
}
// For the "Add weapon" list: does it fit this case now ('ok', 'turn' = only turned, 'none'), and how many cells it takes (across × down).
function weaponFit(S, itemId) {
  const dm = model(S)[0]; const fp = footprint(itemId, false);
  const place = dm && dm.grid ? weaponSpot(dm, itemId) : null;
  return { fit: place ? (place.dir ? 'turn' : 'ok') : 'none', size: fp[1] + '×' + fp[0], cells: [fp[1], fp[0]] };
}
// Puts a copy of the weapon entry node `srcNodeId` of `srcS` into the case of `dstS`: same structure (upgrade blocks, ammo, durability), a new GUID and a free cell.
function placeWeapon(dstS, srcS, srcNodeId, itemId, name) {
  const dm = model(dstS)[0]; if (!dm || !dm.grid) throw new Error('There is no attaché case in this slot');
  const place = weaponSpot(dm, itemId);
  if (!place) { const fp = footprint(itemId, false); throw new Error(`No free ${fp[1]}×${fp[0]} space in the case (item sizes are estimates). Increase the case size or free up some room.`); }
  const { spot, dir } = place;
  const arrNode = itemList(dstS, inventories(dstS)[0]);
  const newId = cloneSubtree(dstS, srcNodeId, arrNode.id, srcS);
  arrNode.items.push(newId); arrNode.cnt += 1;
  rebuild(dstS);
  setEntry(dstS, lastEntry(dstS, 0), { slot: spot, newGuid: true });
  const dn = F(dstS, lastEntry(dstS, 0), 'CurrDirection'); if (dn) writeValue(dstS.buf, dn, String(dir));
  // a weapon taken from a slot that was edited wrongly must not spread the mistake: levels above the maximum are cut to it and the exclusive
  // upgrade (which needs every upgrade at the maximum) is taken away when one is lower
  const w = weaponUpgradeNodes(dstS, 0, itemList(dstS, inventories(dstS)[0]).items.length - 1);
  let allMax = true;
  for (const u of upgradesOf(dstS, w.it) || []) {
    if (u.key === 'excl') continue;
    const lv = Number(u.level.value);
    if (lv > MAX_UPG) writeLevel(dstS, w, u.key, MAX_UPG); else if (lv < MAX_UPG) allMax = false;
  }
  if (!allMax) dropExclusiveIfNeeded(dstS, w);
  matchExclusiveState(dstS, w);
  markObtained(dstS, itemId);
  return { slot: spot, name, itemId: String(itemId) };
}
// Real saves: a weapon with the exclusive upgrade has condition 2 and a pattern of 1 or 2; without it both are 0. Kept in step with the switch.
function matchExclusiveState(S, w) {
  const lb = F(S, w.cl, '_LimitBreakLevelInWeapon'); const e = lb && lb.items && lb.items.length ? S.parsed.nodes[lb.items[0]] : null;
  const lv = e && F(S, e, '_NowLevel'); if (!lv) return;
  const on = Number(readValue(S.buf, lv)) > 0;
  for (const name of ['_CurrentCondition', '_LimitBreakCustomPattern']) {
    const n = F(S, w.it, name); if (!n) continue;
    if (!on) writeValue(S.buf, n, '0'); else if (Number(readValue(S.buf, n)) === 0) writeValue(S.buf, n, '2');
  }
}
// The save keeps a list of every item with an "obtained" flag. Every weapon the game itself put into a case has it set.
function markObtained(S, itemId) {
  const mgr = invManager(S); const list = mgr && F(S, mgr, 'ItemGetDataList'); if (!list || !list.items) return;
  for (const i of list.items) {
    const o = S.parsed.nodes[i]; const id = F(S, o, 'ItemID'); const got = F(S, o, 'IsGet');
    if (id && got && String(readValue(S.buf, id)) === String(itemId)) writeValue(S.buf, got, '1');
  }
}
function addWeaponFrom(dstS, srcS, srcIdx) {
  const sm = model(srcS)[0]; const it = sm && sm.items[srcIdx];
  if (!it || it.cls !== 'WeaponItem') throw new Error('That is not a weapon');
  const srcArr = itemList(srcS, inventories(srcS)[0]);
  return placeWeapon(dstS, srcS, srcArr.items[srcIdx], it.itemId.value, it.name);
}

// ---- weapon library ------------------------------------------------------------
// A weapon entry written out as plain JSON (structure + raw bytes), so that it can be kept in a file and put into any save later.
function exportTemplate(S, nodeId) {
  const n = S.parsed.nodes[nodeId]; const hex = (off, len) => S.buf.subarray(off, off + len).toString('hex');
  if (n.k === 'o') return { k: 'o', n: n.n, ch: n.ch, c: n.c, f: n.f.map(([name, cid, fh]) => [name, exportTemplate(S, cid), fh]) };
  if (n.k === 'a') {
    if (n.blob) throw new Error('Physics blocks cannot be exported');
    const o = { k: 'a', n: n.n, fh: n.fh, et: n.et, esz: n.esz, cnt: n.cnt, fl: n.fl };
    if (n.et === 0x11) o.items = n.items.map((cid) => exportTemplate(S, cid)); else o.data = hex(n.off, n.cnt * n.esz);
    return o;
  }
  const o = { k: 'v', n: n.n, fh: n.fh, tag: n.tag, sz: n.sz };
  if (n.str !== undefined) o.str = n.str; else o.data = hex(n.off, n.sz);
  return o;
}
// the reverse: a small "save" (nodes + bytes) that cloneSubtree can copy from
function importTemplate(tpl) {
  const nodes = []; const parts = []; let size = 0;
  const put = (hex) => { const b = Buffer.from(hex, 'hex'); const off = size; parts.push(b); size += b.length; return off; };
  const walk = (t, parent) => {
    const n = { id: nodes.length, p: parent }; nodes.push(n);
    if (t.k === 'o') { Object.assign(n, { k: 'o', n: t.n, ch: t.ch, c: t.c }); n.f = t.f.map(([name, c, fh]) => [name, walk(c, n.id), fh]); }
    else if (t.k === 'a') { Object.assign(n, { k: 'a', n: t.n, fh: t.fh, et: t.et, esz: t.esz, cnt: t.cnt, fl: t.fl }); if (t.et === 0x11) n.items = t.items.map((c) => walk(c, n.id)); else { n.items = []; n.off = put(t.data); } }
    else { Object.assign(n, { k: 'v', n: t.n, fh: t.fh, tag: t.tag, sz: t.sz }); if (t.str !== undefined) n.str = t.str; else n.off = put(t.data); }
    return n.id;
  };
  const root = walk(tpl, -1);
  return { buf: Buffer.concat(parts), parsed: { nodes }, root };
}
// The ready-made weapons of weapons.json: { "<itemId>": { name?, sw: bool, tree } }. sw = a weapon of Separate Ways (the game drops weapons of the other campaign).
let LIB = null;
function weaponLibrary() {
  if (!LIB) { try { LIB = JSON.parse(fs.readFileSync(path.join(__dirname, 'weapons.json'), 'utf8')).weapons || {}; } catch { LIB = {}; } }
  return LIB;
}
function caseEntry(S, idx) { return S.parsed.nodes[itemList(S, inventories(S)[0]).items[idx]]; }
// The game deletes a weapon the profile has no right to; the editor cannot see that right in a save, so it warns.
const LOCKED_NOTE = {
  '275157056': 'Bonus weapon: the game deletes it unless you have unlocked it.',
  '275638656': 'Bonus weapon: the game may delete it unless you have unlocked it.',
  '278035456': 'Extra content (DLC): the game may delete it if you do not own it.',
  '278197056': 'Bonus weapon: the game may delete it unless you have unlocked it.',
};
// Weapons the game keeps only in the storage: put into the case by the editor they are gone when the slot loads, put into the storage
// they stay (checked in the game with the Elite Knife of Separate Ways, a reward of the Extra Content Shop).
const STORAGE_ONLY = new Set(['278208256']);
const STORAGE_ONLY_MSG = 'The game keeps this weapon only in the storage (put into the case by the editor, it is gone when the slot loads). Take it out at a typewriter in the game.';
function libraryList(separateWays) {
  return Object.entries(weaponLibrary()).filter(([, w]) => w.both || !!w.sw === !!separateWays).map(([id, w]) => {
    const cat = CATALOG[id];
    return { itemId: id, name: cat ? cat.n : (w.name || 'Weapon (ID ' + id + ')'), upg: w.upg || [], note: LOCKED_NOTE[id] || null, storageOnly: STORAGE_ONLY.has(id) };
  }).sort((x, y) => x.name.localeCompare(y.name));
}
// A fresh weapon from the library: no upgrades, no exclusive upgrade, nothing loaded.
function addWeaponFromLibrary(dstS, itemId, separateWays) {
  if (STORAGE_ONLY.has(String(itemId))) throw new Error(STORAGE_ONLY_MSG);
  const w = weaponLibrary()[String(itemId)];
  if (!w || (!w.both && !!w.sw !== !!separateWays)) throw new Error('This weapon is not available for this campaign');
  const src = importTemplate(w.tree);
  const cat = CATALOG[String(itemId)];
  const r = placeWeapon(dstS, src, src.root, itemId, cat ? cat.n : (w.name || 'Weapon ' + itemId));
  const idx = itemList(dstS, inventories(dstS)[0]).items.length - 1;
  try { setAllUpgrades(dstS, 0, idx, 0); } catch { /* a weapon without upgrades (rocket launcher) */ }
  // the template keeps the durability of the knife it was taken from: a new one gets the durability of an unupgraded knife
  const fresh = model(dstS)[0].items[idx]; const max = fresh && fresh.durability ? knifeMax(fresh) : null;
  if (max) writeValue(dstS.buf, dstS.parsed.nodes[fresh.durability.id], String(max));
  return r;
}
// Move / rotate an item inside the attaché case (position written in place).
function moveItem(S, invIdx, idx, x, y, dir) {
  const m = model(S)[invIdx]; const it = m && m.items[idx]; if (!it) throw new Error('No such item');
  if (!it.slot) throw new Error('This item has no cell');
  x = Math.trunc(Number(x)); y = Math.trunc(Number(y));
  const rot = dir === undefined ? it.dir : Number(dir);
  const fp = footprint(it.itemId.value, rot % 2 === 1);
  if (m.grid && !canPlace(m, x, y, fp[0], fp[1], idx)) throw new Error('The item does not fit here or overlaps another one (sizes are estimates)');
  const entry = S.parsed.nodes[itemList(S, inventories(S)[invIdx]).items[idx]];
  setEntry(S, entry, { slot: { x, y } });
  if (dir !== undefined) { const dn = F(S, entry, 'CurrDirection'); if (dn) writeValue(S.buf, dn, String(rot)); }
  return { ok: true };
}
// After an add: the first new item of the case (entries from index `from` on) goes onto the cell `at` {x, y}: with its corner there if it
// fits, else shifted (or turned) so that it still covers that cell. Returns false when no such place is free (it stays where the add put it).
function placeNewAt(S, from, at) {
  const m = model(S)[0]; if (!m || !at) return false;
  const idx = m.items.findIndex((i) => i.idx >= from && i.slot); if (idx < 0) return false;
  const it = m.items[idx];
  for (const dir of [it.dir, it.dir % 2 === 1 ? 0 : 1]) {
    const fp = footprint(it.itemId.value, dir % 2 === 1);
    for (let a = 0; a < fp[0]; a++) for (let c = 0; c < fp[1]; c++) {
      try { moveItem(S, 0, it.idx, at.x - a, at.y - c, dir); return true; } catch { /* the next place that covers the cell */ }
    }
  }
  return false;
}
// The look of the attaché case: the skin item chosen in the skin settings for the character of the slot (see skinCharacter). A skin the player does not own yet is added to the
// "recipes, cases, charms" inventory first, so the game lists it as unlocked.
// The skin settings hold one entry per character: Leon 100000, Ashley 110000, Ada 380000. A Separate Ways slot (chapter ids start with 3) is played
// with Ada, every other slot with Leon.
function skinCharacter(S) {
  // (not gameStats(): that calls overview(), which calls this function)
  try {
    const sec = sections(S).find((o) => o.c.endsWith('GameStatsManager.GameSaveData'));
    const hist = sec && F(S, sec, '_CurrentChapterStatsHistorySave');
    const first = hist && hist.items && hist.items.length ? S.parsed.nodes[hist.items[0]] : null;
    const ch = first && F(S, first, '_Chapter');
    return ch && ch.k === 'v' && String(readValue(S.buf, ch))[0] === '3' ? 380000 : 100000;
  } catch (e) { return 100000; }
}
const CASE_SKIN_IDS = [124176000, 124177600, 124179200, 124192000, 124193600];
const CASE_SKIN_NAMES = { 124176000: 'Silver', 124177600: 'Black', 124179200: 'Leather', 124192000: 'Gold', 124193600: 'Classic' };
function skinEntry(S) {
  const host = sections(S).find((x) => F(S, x, 'SkinSettingSaveData'));
  const arr = host && F(S, F(S, host, 'SkinSettingSaveData'), 'Settings');
  if (arr) for (const i of arr.items) {
    const e = S.parsed.nodes[i]; const cid = scalar(S, F(S, e, 'CharacterID'));
    if (cid && Number(cid.value) === skinCharacter(S)) return F(S, e, 'ItemId');
  }
  return null;
}
function setCaseSkin(S, skinId) {
  skinId = Number(skinId);
  if (!CASE_SKIN_IDS.includes(skinId)) throw new Error('Unknown case skin');
  if (!skinEntry(S)) throw new Error('This slot has no skin settings');
  const m = model(S)[HOME.special];
  const owned = !!(m && m.items.some((i) => String(i.itemId.value) === String(skinId)));
  if (!owned) addItem(S, { itemId: skinId, count: 1 }); // rebuilds the tree: look the skin node up again afterwards
  writeValue(S.buf, skinEntry(S), String(skinId));
  return { ok: true, added: !owned };
}
// Change the attaché case size level; every item must still fit.
function setCaseSize(S, level) {
  level = Number(level);
  if (!CASE_DIMS[level]) throw new Error('Unknown case size');
  const m = model(S)[0]; if (!m || !m.size) throw new Error('There is no case in this slot');
  const [W, H] = CASE_DIMS[level];
  for (const it of m.items) if (it.slot && (it.slot.x + it.fp[0] > W || it.slot.y + it.fp[1] > H)) {
    throw new Error(`Cannot shrink the case to ${W}×${H}: the item "${it.name || '#' + it.itemId.value}" does not fit. Move or remove items first.`);
  }
  writeValue(S.buf, S.parsed.nodes[m.size.id], String(level));
  return { ok: true };
}
// Swap two items in the attaché case (or merge them if both are partial stacks of the same stackable ammo/gunpowder).
function swapOrMerge(S, invIdx, idxA, idxB, dirA) {
  if (invIdx !== 0) throw new Error('Only items in the attaché case can be swapped or merged');
  idxA = Number(idxA); idxB = Number(idxB);
  if (idxA === idxB) return { action: 'none' };
  const m = model(S)[0];
  const a = m && m.items[idxA], b = m && m.items[idxB];
  if (!a || !b || !a.slot || !b.slot) throw new Error('No such item');

  // 1) Merge if same stackable ammo/gunpowder item
  const cap = a.cat === 'ammo' && String(a.itemId.value) === String(b.itemId.value) ? STACK_CAP[a.name] : undefined;
  if (cap && cap > 1 && a.count && b.count && a.count.editable && b.count.editable) {
    const ca = Number(a.count.value), cb = Number(b.count.value);
    const room = cap - cb;
    if (room > 0 && ca > 0) {
      const move = Math.min(ca, room);
      writeValue(S.buf, S.parsed.nodes[b.count.id], String(cb + move));
      if (ca - move <= 0) {
        removeItem(S, 0, idxA);
      } else {
        writeValue(S.buf, S.parsed.nodes[a.count.id], String(ca - move));
      }
      return { action: 'merged', moved: move, removed: ca - move <= 0 };
    }
  }

  // 2) Swap positions (ignoring each other for collision check)
  const [W, H] = m.grid;
  const others = m.items.filter((o) => o.slot && o.idx !== idxA && o.idx !== idxB);
  const free = (x, y, w, h) => x >= 0 && y >= 0 && x + w <= W && y + h <= H &&
    !others.some((o) => overlap(x, y, w, h, o.slot.x, o.slot.y, o.fp[0], o.fp[1]));
  const rA = dirA === undefined ? a.dir : Number(dirA);
  const fpA = footprint(a.itemId.value, rA % 2 === 1);
  // try placing A at B's cell (or shifted slightly to cover B's cell), and B at A's cell (or rotated if needed)
  let best = null;
  const candsA = [];
  for (let dx = 0; dx < fpA[0]; dx++) for (let dy = 0; dy < fpA[1]; dy++) {
    const ax = b.slot.x - dx, ay = b.slot.y - dy;
    if (free(ax, ay, fpA[0], fpA[1])) candsA.push([ax, ay]);
  }
  const dirsB = [b.dir, b.dir % 2 === 1 ? 0 : 1];
  for (const [ax, ay] of candsA) {
    for (const rB of dirsB) {
      const fpB = footprint(b.itemId.value, rB % 2 === 1);
      for (let dx = 0; dx < fpB[0]; dx++) for (let dy = 0; dy < fpB[1]; dy++) {
        const bx = a.slot.x - dx, by = a.slot.y - dy;
        if (free(bx, by, fpB[0], fpB[1]) && !overlap(ax, ay, fpA[0], fpA[1], bx, by, fpB[0], fpB[1])) {
          best = { ax, ay, rA, bx, by, rB }; break;
        }
      }
      if (best) break;
    }
    if (best) break;
  }
  if (!best) throw new Error('These two items cannot swap places cleanly here');
  const arr = itemList(S, inventories(S)[0]);
  const eA = S.parsed.nodes[arr.items[idxA]], eB = S.parsed.nodes[arr.items[idxB]];
  setEntry(S, eA, { slot: { x: best.ax, y: best.ay } });
  const dNA = F(S, eA, 'CurrDirection'); if (dNA) writeValue(S.buf, dNA, String(best.rA));
  setEntry(S, eB, { slot: { x: best.bx, y: best.by } });
  const dNB = F(S, eB, 'CurrDirection'); if (dNB) writeValue(S.buf, dNB, String(best.rB));
  return { action: 'swapped', rotatedB: best.rB !== b.dir };
}
// Merge all partial stacks of the same stackable ammo / gunpowder in the attaché case up to STACK_CAP.
function mergeStacks(S) {
  const m = model(S)[0]; if (!m) return { merged: 0, removed: 0 };
  const groups = new Map();
  for (const it of m.items) {
    const cap = it.cat === 'ammo' ? STACK_CAP[it.name] : undefined;
    if (!cap || cap <= 1 || !it.count || !it.count.editable) continue;
    if (Number(it.count.value) >= cap) continue; // full, or above the normal maximum (set by hand): nothing to add, and nothing may be lost
    const k = String(it.itemId.value);
    if (!groups.has(k)) groups.set(k, { cap, list: [] });
    groups.get(k).list.push(it);
  }
  let merged = 0; const toRemove = [];
  for (const { cap, list } of groups.values()) {
    if (list.length < 2) continue;
    const total = list.reduce((s, x) => s + Number(x.count.value), 0);
    const fullCount = Math.ceil(total / cap);
    if (fullCount === list.length && list.slice(0, -1).every((x) => Number(x.count.value) === cap)) continue;
    let rem = total;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (rem > 0) {
        const put = Math.min(cap, rem); rem -= put;
        if (Number(it.count.value) !== put) { writeValue(S.buf, S.parsed.nodes[it.count.id], String(put)); merged++; }
      } else {
        toRemove.push(it.idx);
      }
    }
  }
  if (toRemove.length) {
    const arr = itemList(S, inventories(S)[0]);
    for (const idx of toRemove.sort((a, b) => b - a)) { arr.items.splice(idx, 1); arr.cnt -= 1; }
    rebuild(S);
  }
  return { merged, removed: toRemove.length };
}
// Tidy up the attaché case: items are packed to the left, grouped by kind (weapons, throwables, healing, ammo, accessories, the rest), big ones first.
// First tries keeping every item's rotation; only if that cannot fit, falls back to allowing rotations so dense cases still pack cleanly.
const SORT_ORDER = ['weapon', 'throw', 'heal', 'ammo', 'acc'];
function sortCase(S, invIdx) {
  const m = model(S)[invIdx]; if (!m || !m.grid || invIdx !== 0) throw new Error('Only the attaché case can be sorted');
  const [W, H] = m.grid;
  const items = m.items.filter((i) => i.slot);
  const rank = (c) => { const k = SORT_ORDER.indexOf(c); return k < 0 ? SORT_ORDER.length : k; };
  const area = (i) => i.fp[0] * i.fp[1];
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.itemId.value).localeCompare(String(b.itemId.value));
  const passes = [
    { cmp: (a, b) => rank(a.cat) - rank(b.cat) || area(b) - area(a) || byName(a, b), allowRot: false },
    { cmp: (a, b) => area(b) - area(a) || Math.max(...b.fp) - Math.max(...a.fp) || rank(a.cat) - rank(b.cat) || byName(a, b), allowRot: false },
    { cmp: (a, b) => area(b) - area(a) || Math.max(...b.fp) - Math.max(...a.fp) || rank(a.cat) - rank(b.cat) || byName(a, b), allowRot: true },
  ];
  let plan = null;
  for (const { cmp, allowRot } of passes) {
    const used = Array.from({ length: W }, () => new Array(H).fill(false)); const out = [];
    const fits = (x, y, w, h) => { if (x + w > W || y + h > H) return false; for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) if (used[x + a][y + b]) return false; return true; };
    let ok = true;
    for (const it of [...items].sort(cmp)) {
      const tries = allowRot && it.fp[0] !== it.fp[1] ? [[it.fp, it.dir], [[it.fp[1], it.fp[0]], it.dir % 2 === 1 ? 0 : 1]] : [[it.fp, it.dir]];
      let spot = null, chosenDir = it.dir, chosenFp = it.fp;
      for (const [fp, dir] of tries) {
        const [w, h] = fp;
        for (let y = 0; y + h <= H && !spot; y++) for (let x = 0; x + w <= W && !spot; x++) if (fits(x, y, w, h)) { spot = { x, y }; chosenDir = dir; chosenFp = fp; }
        if (spot) break;
      }
      if (!spot) { ok = false; break; }
      for (let a = 0; a < chosenFp[0]; a++) for (let b = 0; b < chosenFp[1]; b++) used[spot.x + a][spot.y + b] = true;
      out.push([it, spot, chosenDir]);
    }
    if (ok) { plan = out; break; }
  }
  if (!plan) throw new Error('Cannot sort: the items do not all fit when packed (item sizes are estimates). Nothing was changed.');
  const arr = itemList(S, inventories(S)[invIdx]); let moved = 0, rotated = 0;
  for (const [it, spot, dir] of plan) {
    const entry = S.parsed.nodes[arr.items[it.idx]];
    if (it.slot.x !== spot.x || it.slot.y !== spot.y) { setEntry(S, entry, { slot: spot }); moved++; }
    if (dir !== it.dir) { const dn = F(S, entry, 'CurrDirection'); if (dn) writeValue(S.buf, dn, String(dir)); rotated++; }
  }
  return { moved, rotated };
}
// Weapon upgrade levels. Every normal upgrade category entry holds a _NowLevel plus the effect fields it drives (which fields differ by weapon:
// e.g. the Handcannon and the SR M1903 reload through _ReloadNumLevel, other guns through _ReloadSpeedRateLevel). The fields that are non-zero now are
// the effect fields of that entry, so they are all written together with _NowLevel; only an entry that is all zero falls back to the defaults.
// The level of some upgrades is kept in other fields than usual (seen on weapons the game upgraded itself). A weapon at level 0 has none
// of them set yet, so the editor must know them: writing the usual field instead makes the game reset all upgrades of that weapon.
// Seen in saves where the game itself bought the upgrades: Handcannon, both SR M1903, Broken Butterfly, Riot Gun, Striker, Skull Shaker
// and Bolt Thrower keep the reload level in _ReloadNumLevel. The W-870 and the Sawed-off W-870 of Separate Ways are not seen yet: they are
// pump-action shotguns like the Riot Gun, so they are given the same field.
const RELOAD_NUM = new Set(['275638656', '275475456', '278217856', '275635456', '274997056', '274998656', '278037056', '275795456', '274995456', '278195456']);
// a second fire-rate field: both SR M1903, Skull Shaker and Bolt Thrower (seen); not the Riot Gun or the Striker
const PUMP_RAPID = new Set(['275475456', '278217856', '278037056', '275795456']);
function effectFields(S, c) {
  return c.f.filter(([name, id]) => /Level$/.test(name) && name !== '_NowLevel' && S.parsed.nodes[id] && S.parsed.nodes[id].k === 'v' && Number(readValue(S.buf, S.parsed.nodes[id])) !== 0).map(([name]) => name);
}
function weaponUpgradeNodes(S, invIdx, idx) {
  // invIdx 'storage': a weapon in the storage (the same weapon object as in the case)
  const arrN = invIdx === 'storage' ? storageArr(S) : itemList(S, inventories(S)[invIdx]); const entry = arrN && S.parsed.nodes[arrN.items[idx]];
  if (!entry) throw new Error('No such item');
  const it = itemObj(S, entry); const cl = F(S, it, '_CustomLevelInWeapon');
  if (!cl) throw new Error('This item has no upgrades');
  return { it, cl, wid: String(readValue(S.buf, F(S, it, '_ItemId'))) };
}
function writeLevel(S, w, key, level) {
  if (key === 'excl') {
    const lb = F(S, w.cl, '_LimitBreakLevelInWeapon'); const e = lb && lb.items && lb.items.length ? S.parsed.nodes[lb.items[0]] : null;
    const n = e && F(S, e, '_NowLevel'); if (!n) throw new Error('This weapon has no exclusive upgrade');
    writeValue(S.buf, n, String(level)); matchExclusiveState(S, w); return 1;
  }
  const u = UPG.find((x) => x.key === key); if (!u) throw new Error('Unknown upgrade');
  const list = F(S, w.cl, u.arr); let done = 0;
  for (const cid of (list && list.items) || []) {
    const c = S.parsed.nodes[cid]; const catN = F(S, c, u.catField);
    if (!catN || readValue(S.buf, catN) !== u.cat) continue;
    let fields = effectFields(S, c);
    // the weapons whose fields are known always get exactly those (an older write may have set the usual field instead: it is cleared)
    const known = key === 'reload' && RELOAD_NUM.has(w.wid) ? ['_ReloadNumLevel'] : key === 'rapid' && PUMP_RAPID.has(w.wid) ? ['_RapidSpeedLevel', '_PumpActionRapidSpeedLevel'] : null;
    if (known) { for (const fld of fields) if (!known.includes(fld)) { const n = F(S, c, fld); if (n) writeValue(S.buf, n, '0'); } fields = known; }
    else if (!fields.length) fields = [...u.fields];
    for (const fld of [...fields, '_NowLevel']) { const n = F(S, c, fld); if (n) writeValue(S.buf, n, String(level)); }
    done++;
  }
  if (!done) throw new Error('This weapon has no such upgrade');
  return done;
}
// the exclusive upgrade needs every normal upgrade at the maximum: if one is lowered, it is taken away too
function dropExclusiveIfNeeded(S, w) {
  const lb = F(S, w.cl, '_LimitBreakLevelInWeapon'); const e = lb && lb.items && lb.items.length ? S.parsed.nodes[lb.items[0]] : null;
  const n = e && F(S, e, '_NowLevel');
  if (n && Number(readValue(S.buf, n)) > 0) { writeValue(S.buf, n, '0'); matchExclusiveState(S, w); return true; }
  return false;
}
function setGem(S, invIdx, idx, pos, gemId) {
  const it = model(S)[invIdx] && model(S)[invIdx].items[idx]; if (!it || !it.sockets) throw new Error('This treasure has no sockets');
  const sock = it.sockets.find((x) => x.pos === Number(pos)); if (!sock) throw new Error('No such socket');
  gemId = Number(gemId);
  if (gemId !== -1) { if (!(gemId in GEM_SHAPE)) throw new Error('That is not a gem'); if (GEM_SHAPE[gemId] !== sock.shape) throw new Error(sock.shape ? 'This socket takes a square gem (Emerald, Alexandrite, Red Beryl)' : 'This socket takes a round gem (Ruby, Sapphire, Yellow Diamond)'); }
  writeValue(S.buf, S.parsed.nodes[sock.id], String(gemId));
  return { ok: true };
}
function setGems(S, invIdx, idx, gems) {
  if (!Array.isArray(gems)) throw new Error('Invalid gem list');
  for (const g of gems) setGem(S, invIdx, idx, g.pos, g.gem);
  return { ok: true };
}
function setGemsAll(S, invIdx, entries) {
  if (!Array.isArray(entries)) throw new Error('Invalid treasure gem list');
  let changed = 0;
  for (const e of entries) { setGems(S, invIdx, Number(e.idx), e.gems); changed++; }
  return { ok: true, changed };
}
function setUpgrade(S, invIdx, idx, key, level) {
  level = Number(level);
  const max = key === 'excl' ? 1 : MAX_UPG;
  if (!Number.isInteger(level) || level < 0 || level > max) throw new Error(`Level must be between 0 and ${max}`);
  const w = weaponUpgradeNodes(S, invIdx, idx);
  writeLevel(S, w, key, level);
  const exclReset = key !== 'excl' && level < MAX_UPG && dropExclusiveIfNeeded(S, w);
  return { ok: true, exclReset };
}
// every normal upgrade the weapon has to the maximum (level = 4) or back to zero (level = 0, also takes the exclusive upgrade away)
function setAllUpgrades(S, invIdx, idx, level) {
  level = Number(level);
  if (level !== 0 && level !== MAX_UPG) throw new Error('Unsupported level');
  const w = weaponUpgradeNodes(S, invIdx, idx); let n = 0;
  for (const u of UPG) { try { writeLevel(S, w, u.key, level); n++; } catch (e) { /* this weapon has no such upgrade */ } }
  if (!n) throw new Error('This weapon has no upgrades');
  const exclReset = level === 0 && dropExclusiveIfNeeded(S, w);
  return { ok: true, changed: n, exclReset };
}

// ---- storage -----------------------------------------------------------------------
// The storage the game opens at the Merchant keeps ArmouryManager.ArmouryItems: one ArmouryItemSaveData per item, with the item itself
// (the same object as in the case) and two counters (1 and 1 for weapons in real saves). The editor moves weapons only.
function storageArr(S) { const h = sections(S).find((o) => o.c.endsWith('ArmouryManager.GameSaveData')); return h ? F(S, h, 'ArmouryItems') : null; }
function storage(S) { const a = storageArr(S); return a ? a.items.map((id, i) => entryModel(S, S.parsed.nodes[id], i)).filter(Boolean) : null; }
let ARMOURY_TPL = null;
// a new storage entry that holds a copy of the item node itemNodeId of srcS
function putInStorage(S, srcS, itemNodeId) {
  const arr = storageArr(S); if (!arr) throw new Error('This slot has no storage');
  if (!ARMOURY_TPL) ARMOURY_TPL = JSON.parse(fs.readFileSync(path.join(__dirname, 'armoury.json'), 'utf8')).tree;
  const src = importTemplate(ARMOURY_TPL);
  const wrapId = cloneSubtree(S, src.root, arr.id, src); const wrap = S.parsed.nodes[wrapId];
  const fi = wrap.f.findIndex((x) => x[0] === 'Item'); wrap.f[fi] = [wrap.f[fi][0], cloneSubtree(S, itemNodeId, wrapId, srcS), wrap.f[fi][2]];
  arr.items.push(wrapId); arr.cnt += 1;
  rebuild(S);
}
// The case keeps the equipped weapons (EquipInfos: the gun, the knife) and the quick slots (ShortcutInfos) by the GUID of the item. When the
// game stores a weapon it empties its quick slots (ID 0, ItemId -1, ItemCount 0xFFFFFFFF, seen in a real save). An empty equip slot is a
// GUID of zeros (seen in a real save with no knife equipped): an equipped weapon that is deleted or stored leaves its equip slot empty.
// Hex GUIDs currently equipped in EquipInfos (active gun, active knife).
const isKnifeItem = (it) => Boolean(it && (/Knife/.test(it.name || '') || (it.upg || []).some((u) => u.key === 'dura')));

function equippedGuids(S) {
  const out = new Set();
  const inv = inventories(S)[0]; const eq = inv && F(S, inv, 'EquipInfos');
  if (!eq || !eq.items) return out;
  for (const id of eq.items) {
    const g = F(S, S.parsed.nodes[id], 'ID');
    const h = g && g.sz === 16 ? S.buf.subarray(g.off, g.off + 16).toString('hex') : '';
    if (h && !/^0+$/.test(h)) out.add(h);
  }
  return out;
}
function equippedInfo(S) {
  const inv = inventories(S)[0];
  const eq = inv && F(S, inv, 'EquipInfos');
  const m0 = model(S)[0];
  if (!eq || !eq.items || !m0) return null;
  const readSlot = (slot) => {
    const id = eq.items[slot];
    if (id === undefined) return '';
    const g = F(S, S.parsed.nodes[id], 'ID');
    const h = g && g.sz === 16 ? S.buf.subarray(g.off, g.off + 16).toString('hex') : '';
    return h && !/^0+$/.test(h) ? h : '';
  };
  const g0 = readSlot(0), g1 = readSlot(1);
  const items = m0.items || [];
  const toCand = (it) => ({
    idx: it.idx,
    guid: it.guid,
    itemId: String(it.itemId.value),
    name: it.name || ('Item #' + it.itemId.value),
    cat: it.cat,
    quick: it.quick || 0,
    equipped: it.guid === g0 || it.guid === g1,
  });
  const weapons = items.filter((it) => it.cls === 'WeaponItem' && it.guid);
  const primaryCandidates = weapons.filter((it) => !isKnifeItem(it)).map(toCand);
  const knifeCandidates = weapons.filter((it) => isKnifeItem(it)).map(toCand);
  const primary = primaryCandidates.find((x) => x.guid === g0) || null;
  const knife = knifeCandidates.find((x) => x.guid === g1) || null;
  return { primary, knife, primaryCandidates, knifeCandidates, slots: eq.items.length };
}
// Set the equipped primary weapon/throwable (slot 0) or knife (slot 1) to case item idx, or unequip (idx < 0 / null).
// Syncs ActiveShortcutInfos[0] for primary weapons and ShortcutInfos[EquipType=1] for knives — fixed-size in-place write.
function setEquipped(S, slot, idx) {
  const inv = inventories(S)[0];
  const eq = inv && F(S, inv, 'EquipInfos');
  if (!eq || !eq.items || eq.items.length < 1) throw new Error('This slot has no EquipInfos');
  const m0 = model(S)[0];
  const unequip = idx === null || idx === undefined || idx === '' || Number(idx) < 0;
  let targetSlot = slot === 0 || slot === 1 || slot === '0' || slot === '1' ? Number(slot) : null;
  let it = null, guid = null;
  if (!unequip) {
    idx = Number(idx);
    it = m0 && m0.items[idx];
    if (!it) throw new Error('No such item in the case');
    if (it.cls !== 'WeaponItem') throw new Error('Only weapons, knives, and grenades can be equipped');
    const knife = isKnifeItem(it);
    if (targetSlot === null) targetSlot = knife ? 1 : 0;
    if (targetSlot === 1 && !knife) throw new Error('Only knives can be equipped in the knife slot');
    if (targetSlot === 0 && knife) throw new Error('Knives must be equipped in the knife slot');
    guid = guidOf(S, caseEntry(S, idx));
    if (!guid) throw new Error('This item has no ID');
  } else {
    if (targetSlot !== 0 && targetSlot !== 1) throw new Error('Specify slot 0 (weapon) or 1 (knife) to unequip');
  }
  if (targetSlot >= eq.items.length) throw new Error('Equip slot not available in this save');
  const eqNode = S.parsed.nodes[eq.items[targetSlot]];
  const idNode = eqNode && F(S, eqNode, 'ID');
  if (!idNode || idNode.sz !== 16) throw new Error('Invalid EquipInfo ID field');

  const prevHex = S.buf.subarray(idNode.off, idNode.off + 16).toString('hex');
  const nextHex = unequip ? '0'.repeat(32) : guid.toString('hex');
  const changed = prevHex !== nextHex;

  if (unequip) S.buf.fill(0, idNode.off, idNode.off + 16);
  else guid.copy(S.buf, idNode.off);

  // Sync ActiveShortcutInfos[0] for primary weapon (slot 0)
  const sc = F(S, inv, 'ShortcutInfos');
  if (targetSlot === 0) {
    const asi = F(S, inv, 'ActiveShortcutInfos');
    const a0 = asi && asi.items && asi.items.length ? S.parsed.nodes[asi.items[0]] : null;
    if (a0) {
      let matchedSt = null, matchedDir = null;
      if (!unequip && sc && sc.items) {
        for (const sid of sc.items) {
          const so = S.parsed.nodes[sid];
          const et = F(S, so, 'EquipType');
          const sg = F(S, so, 'ID');
          if (et && Number(readValue(S.buf, et)) === 0 && sg && sg.sz === 16 && S.buf.subarray(sg.off, sg.off + 16).equals(guid)) {
            const stN = F(S, so, 'ShortcutType'), dN = F(S, so, 'Direction');
            if (stN && dN) { matchedSt = readValue(S.buf, stN); matchedDir = readValue(S.buf, dN); break; }
          }
        }
      }
      const aSt = F(S, a0, 'ShortcutType'), aDir = F(S, a0, 'ActiveDirection');
      if (matchedSt !== null && matchedDir !== null) {
        if (aSt) writeValue(S.buf, aSt, String(matchedSt));
        if (aDir) writeValue(S.buf, aDir, String(matchedDir));
      } else if (aDir) {
        writeValue(S.buf, aDir, '4');
      }
    }
  }
  // Sync ShortcutInfos entry for knife (EquipType === 1)
  if (targetSlot === 1 && sc && sc.items) {
    for (const sid of sc.items) {
      const so = S.parsed.nodes[sid];
      const et = F(S, so, 'EquipType');
      if (!et || Number(readValue(S.buf, et)) !== 1) continue;
      const sg = F(S, so, 'ID');
      if (sg && sg.sz === 16) {
        if (unequip) S.buf.fill(0, sg.off, sg.off + 16);
        else guid.copy(S.buf, sg.off);
      }
      const itIdN = F(S, so, 'ItemId'), cntN = F(S, so, 'ItemCount');
      if (itIdN) writeValue(S.buf, itIdN, unequip ? '-1' : String(it.itemId.value));
      if (cntN) writeValue(S.buf, cntN, unequip ? '4294967295' : '1');
      break;
    }
  }
  return { ok: true, changed, slot: targetSlot, idx: unequip ? -1 : idx, name: it ? it.name : null, equipped: equippedInfo(S) };
}
function freeQuickSlots(S, guid) {
  const inv = inventories(S)[0]; const same = (n) => n && n.sz === 16 && S.buf.subarray(n.off, n.off + 16).equals(guid);
  const eq = F(S, inv, 'EquipInfos');
  if (eq && eq.items) for (const id of eq.items) { const g = F(S, S.parsed.nodes[id], 'ID'); if (same(g)) S.buf.fill(0, g.off, g.off + 16); }
  const sc = F(S, inv, 'ShortcutInfos'); if (!sc || !sc.items) return;
  for (const id of sc.items) {
    const o = S.parsed.nodes[id]; const g = F(S, o, 'ID'); if (!same(g)) continue;
    S.buf.fill(0, g.off, g.off + 16); writeValue(S.buf, F(S, o, 'ItemId'), '-1'); writeValue(S.buf, F(S, o, 'ItemCount'), '4294967295');
  }
}
// Quick slots 1-8 (keys 1-8 on PC, the two pages of the d-pad on a pad). Each is a record of ShortcutInfos with a fixed ShortcutType and
// Direction; seen in saves where the game itself had all eight set (Leon and Ada alike). Record 4 (type 0, direction 4) is not on a key,
// record 9 (EquipType 1) is the knife's.
const QUICK_KEYS = { 1: [0, 3], 2: [0, 0], 3: [0, 2], 4: [0, 1], 5: [2, 3], 6: [2, 0], 7: [2, 2], 8: [2, 1] }; // key -> [ShortcutType, Direction]
function quickRecords(S) {
  const inv = inventories(S)[0]; const sc = inv && F(S, inv, 'ShortcutInfos'); if (!sc || !sc.items) return {};
  const out = {};
  for (const id of sc.items) {
    const o = S.parsed.nodes[id]; const v = (k) => { const n = F(S, o, k); return n ? Number(readValue(S.buf, n)) : null; };
    if (v('EquipType') !== 0) continue;
    for (const [key, [t, d]] of Object.entries(QUICK_KEYS)) if (v('ShortcutType') === t && v('Direction') === d) out[key] = o;
  }
  return out;
}
// key -> GUID (hex) of the item on it, for the model
function quickSlots(S) {
  const out = {};
  for (const [key, o] of Object.entries(quickRecords(S))) { const g = F(S, o, 'ID'); const h = g && g.sz === 16 ? S.buf.subarray(g.off, g.off + 16).toString('hex') : ''; if (h && !/^0+$/.test(h)) out[key] = h; }
  return out;
}
// Put the weapon or grenade idx of the case on quick slot key (1-8), or take it off every quick slot (key 0). What was on that key before
// is taken off it, and the item leaves the key it had, as in the game (one key per item).
function setQuickSlot(S, idx, key) {
  const it = model(S)[0] && model(S)[0].items[idx]; if (!it) throw new Error('No such item');
  if (it.cls !== 'WeaponItem') throw new Error('Only weapons and grenades can be put on a quick slot');
  if (/Knife/.test(it.name || '') || (it.upg || []).some((u) => u.key === 'dura')) throw new Error('Knives are used with their own key, not with a quick slot');
  const guid = guidOf(S, caseEntry(S, idx)); if (!guid) throw new Error('This item has no ID');
  const recs = quickRecords(S); if (!Object.keys(recs).length) throw new Error('This slot has no quick slots');
  const clear = (o) => { const g = F(S, o, 'ID'); S.buf.fill(0, g.off, g.off + 16); writeValue(S.buf, F(S, o, 'ItemId'), '-1'); writeValue(S.buf, F(S, o, 'ItemCount'), '4294967295'); };
  for (const o of Object.values(recs)) { const g = F(S, o, 'ID'); if (S.buf.subarray(g.off, g.off + 16).equals(guid)) clear(o); }
  key = Number(key); if (!key) return { ok: true, key: 0 };
  const o = recs[key]; if (!o) throw new Error('No such quick slot');
  const g = F(S, o, 'ID'); guid.copy(S.buf, g.off);
  writeValue(S.buf, F(S, o, 'ItemId'), String(it.itemId.value)); writeValue(S.buf, F(S, o, 'ItemCount'), '1');
  return { ok: true, key };
}
// a weapon of the case goes into the storage (the same item: upgrades, ammo, its GUID)
// What the game lets the player put into the storage: weapons (not grenades or eggs) and weapon attachments. Other things are
// refused by the game (checked in the game); a few the game itself puts there (bonus first aid sprays) are left as they are.
const storable = (it) => (it.cls === 'WeaponItem' && it.cat !== 'throw') || it.cat === 'acc';
// The GUIDs of the attachments fitted to the weapon item node `itemNodeId` (_CurrentWeaponPartsCustom._Datas[]._ID). A fitted attachment is
// still an item of its own, with its own place in the case.
function partGuids(S, itemNodeId) {
  const pc = F(S, S.parsed.nodes[itemNodeId], '_CurrentWeaponPartsCustom'); const d = pc && F(S, pc, '_Datas');
  return ((d && d.items) || []).map((id) => { const g = F(S, S.parsed.nodes[id], '_ID'); return g && g.sz === 16 ? S.buf.subarray(g.off, g.off + 16).toString('hex') : null; })
    .filter((g) => g && !/^0+$/.test(g));
}
// A weapon of the case goes into the storage with the attachments fitted to it, as the game does (seen in a real save: a stored rifle and
// its scope, both in the storage). An attachment alone goes only if it is not fitted to a weapon.
function caseToStorage(S, idx) {
  const it = model(S)[0] && model(S)[0].items[idx]; if (!it) throw new Error('No such item');
  const parts = it.cls === 'WeaponItem' ? partGuids(S, itemObj(S, caseEntry(S, idx)).id) : [];
  const r = oneToStorage(S, idx);
  for (const g of parts) { const p = model(S)[0].items.find((x) => x.guid === g); if (p) oneToStorage(S, p.idx); }
  return r;
}
function oneToStorage(S, idx) {
  const it = model(S)[0] && model(S)[0].items[idx]; if (!it) throw new Error('No such item');
  if (!storable(it)) throw new Error('The game takes only weapons and their attachments (scopes, stocks, the laser sight) into the storage');
  const entry = caseEntry(S, idx); const guid = guidOf(S, entry);
  if (guid && it.cat === 'acc' && referredTo(S, inventories(S)[0], entry, guid)) throw new Error('This attachment is fitted to a weapon in the case: it goes into the storage with that weapon. Take it off in the game to store it alone.');
  if (guid) freeQuickSlots(S, guid); // as the game does when it stores a weapon: its quick slots are emptied (and its equip slot, if equipped)
  const itemId = itemObj(S, entry).id;
  // out of the case first (the GUID check of removeItem would see the copy in the storage), then into the storage in the same rebuild
  const arr = itemList(S, inventories(S)[0]); arr.items.splice(idx, 1); arr.cnt -= 1;
  putInStorage(S, S, itemId); // the storage entry of armoury.json counts 1 of 1, as the game keeps a weapon or a scope there
  return { ok: true, name: it.name };
}
// one item of the storage goes into the case, to a free place (lying or turned)
// anyPlace: only for building the weapon library (scripts/build-weapon-library.js): the weapon is put at the top left even if it overlaps
// Back into the case with its fitted attachments, each to a free place; if one of them has no room, nothing changes.
function storageToCase(S, sIdx, anyPlace) {
  const st = storage(S); const it = st && st[sIdx]; if (!it) throw new Error('No such item in the storage');
  const parts = it.cls === 'WeaponItem' && !anyPlace ? partGuids(S, F(S, S.parsed.nodes[storageArr(S).items[sIdx]], 'Item').id) : [];
  if (!parts.length) return oneToCase(S, sIdx, anyPlace);
  const T = { buf: Buffer.from(S.buf), parsed: parse(S.buf) }; // tried on a copy first
  const r = oneToCase(T, sIdx, false);
  for (const g of parts) {
    const k = (storage(T) || []).findIndex((x) => x.guid === g); if (k < 0) continue;
    const pn = storage(T)[k].name || 'its attachment';
    try { oneToCase(T, k, false); } catch (e) { throw new Error(`No room in the case for ${pn}, which is fitted to ${it.name}: they go together. Free up some room (or press Sort) first.`); }
  }
  S.buf = T.buf; S.parsed = T.parsed;
  return r;
}
function oneToCase(S, sIdx, anyPlace) {
  const st = storage(S); const it = st && st[sIdx]; if (!it) throw new Error('No such item in the storage');
  if (!anyPlace && STORAGE_ONLY.has(String(it.itemId.value))) throw new Error(STORAGE_ONLY_MSG);
  if (!storable(it)) throw new Error('The editor moves only weapons and attachments: take this one out at a typewriter in the game');
  const dm = model(S)[0]; if (!dm || !dm.grid) throw new Error('There is no attaché case in this slot');
  const place = weaponSpot(dm, it.itemId.value) || (anyPlace ? { spot: { x: 0, y: 0 }, dir: 0 } : null);
  if (!place) { const fp = footprint(it.itemId.value, false); throw new Error(`No free ${fp[1]}×${fp[0]} space in the case. Free up some room (or press Sort) first.`); }
  const tpl = pickTemplate(S, 0, it.itemId.value); // an entry of the case with a weapon: its frame (cell, direction) is used
  const arr = itemList(S, inventories(S)[0]);
  const newId = cloneSubtree(S, tpl.entryId, arr.id); const entry = S.parsed.nodes[newId];
  const fi = entry.f.findIndex((x) => x[0] === 'Item'); const wrapItem = F(S, S.parsed.nodes[storageArr(S).items[sIdx]], 'Item');
  entry.f[fi] = [entry.f[fi][0], cloneSubtree(S, wrapItem.id, newId), entry.f[fi][2]];
  arr.items.push(newId); arr.cnt += 1;
  const sa = storageArr(S); sa.items.splice(sIdx, 1); sa.cnt -= 1;
  rebuild(S);
  setEntry(S, lastEntry(S, 0), { slot: place.spot });
  const dn = F(S, lastEntry(S, 0), 'CurrDirection'); if (dn) writeValue(S.buf, dn, String(place.dir));
  return { ok: true, name: it.name, slot: place.spot };
}
// a new weapon of the library straight into the storage (when the case is full)
function libraryToStorage(S, itemId, separateWays) {
  const w = weaponLibrary()[String(itemId)];
  if (!w || (!w.both && !!w.sw !== !!separateWays)) throw new Error('This weapon is not available for this campaign');
  const src = importTemplate(w.tree); const item = F(src, src.parsed.nodes[src.root], 'Item');
  putInStorage(S, src, item.id);
  const sa = storageArr(S); const wrap = S.parsed.nodes[sa.items[sa.items.length - 1]]; const it = F(S, wrap, 'Item');
  const g = F(S, it, '_ID'); if (g && g.sz === 16) crypto.randomBytes(16).copy(S.buf, g.off);
  // no upgrades, as a new weapon of the case
  const cl = F(S, it, '_CustomLevelInWeapon');
  if (cl) for (const u of UPG) { const a = F(S, cl, u.arr); if (a && a.items) for (const cid of a.items) { const c = S.parsed.nodes[cid]; const cat = F(S, c, u.catField); if (cat && readValue(S.buf, cat) === u.cat) for (const fld of [...u.fields, '_NowLevel']) { const n = F(S, c, fld); if (n) writeValue(S.buf, n, '0'); } } }
  markObtained(S, itemId);
  const cat = CATALOG[String(itemId)]; return { ok: true, name: cat ? cat.n : (w.name || 'Weapon ' + itemId) };
}

// ---- quick actions --------------------------------------------------------------
// Full durability of a knife by its durability upgrade level (0-4). Combat 2200, Fighting 1500-1800 and Boot 500 agree with real saves, the other
// levels with the public upgrade tables. Knives that are not listed (and levels that are not known) are left alone.
const KNIFE_MAX = {
  '276435456': [1000, 1200, 1500, 1800, 2200], // Combat
  '276437056': [1400, 1500, 1600, 1700, 1800], // Fighting
  '276445056': [1600, 1800, 2000, 2200, 2400], // Primal
  '276440256': [500], // Boot (no upgrades)
  '276438656': [250], // Kitchen (no upgrades; as the game gave it)
  '278206656': { 4: 2200 }, // Tactical (Separate Ways): only the top level has been seen
};
function knifeMax(it) {
  const t = KNIFE_MAX[String(it.itemId.value)]; if (!t) return null;
  const u = (it.upg || []).find((x) => x.key === 'dura');
  return t[u ? Number(u.level.value) : 0] || null;
}
const BODY_ARMOR_MAX = 1000;
const BODY_ARMOR_ID = '124001600';
const armorItems = (S) => model(S).flatMap((v) => v.items.filter((it) => String(it.itemId.value) === BODY_ARMOR_ID && it.durability && it.durability.editable));
// The game marks armor and knives that are used up with condition 1 (seen in real saves: durability 0, condition 1). With durability again they are
// whole, so the mark goes too. Only 1 is touched: 2 means the exclusive upgrade of a weapon.
function clearBrokenMarks(S) {
  let n = 0;
  for (const v of model(S)) {
    const arr = itemList(S, inventories(S)[v.index]);
    for (const it of v.items) {
      if (!it.durability || !(Number(it.durability.value) > 0)) continue;
      if (String(it.itemId.value) !== BODY_ARMOR_ID && knifeMax(it) === null) continue;
      const c = F(S, itemObj(S, S.parsed.nodes[arr.items[it.idx]]), '_CurrentCondition');
      if (c && isEditable(c) && Number(readValue(S.buf, c)) === 1) { writeValue(S.buf, c, '0'); n++; }
    }
  }
  return n;
}
function armor(S) {
  if (!model(S)[1]) return null;
  const it = armorItems(S)[0];
  return { has: !!it, durability: it ? Number(it.durability.value) : 0, max: BODY_ARMOR_MAX };
}
function repairArmor(S) {
  const list = armorItems(S); let changed = 0;
  for (const it of list) if (Number(it.durability.value) < BODY_ARMOR_MAX) { writeValue(S.buf, S.parsed.nodes[it.durability.id], String(BODY_ARMOR_MAX)); changed++; }
  const marks = clearBrokenMarks(S);
  return { changed: changed || marks, had: list.length > 0, before: list.length ? Number(list[0].durability.value) : null, after: BODY_ARMOR_MAX };
}
// action 'add' puts new armor (full) into the save, 'set' writes a durability of 1..1000
function setArmor(S, action, value) {
  if (action === 'add') {
    if (armorItems(S).length) throw new Error('This slot already has Body Armor');
    addItem(S, { itemId: BODY_ARMOR_ID, count: 1 });
    repairArmor(S);
    return { changed: 1, armor: armor(S) };
  }
  if (action !== 'set') throw new Error('Unknown armor action');
  const v = Math.trunc(Number(value));
  if (!Number.isFinite(v) || v < 1 || v > BODY_ARMOR_MAX) throw new Error('Body Armor durability must be 1 to ' + BODY_ARMOR_MAX);
  const list = armorItems(S); if (!list.length) throw new Error('This slot does not have Body Armor');
  let changed = 0;
  for (const it of list) if (Number(it.durability.value) !== v) { writeValue(S.buf, S.parsed.nodes[it.durability.id], String(v)); changed++; }
  return { changed: changed + clearBrokenMarks(S), armor: armor(S) };
}
function setDifficulty(S, diff) {
  diff = Number(diff);
  if (!DIFFICULTY[diff]) throw new Error('Unknown difficulty');
  const camp = sections(S).find((o) => o.c.endsWith('CampaignManager.GameData'));
  const n = camp && F(S, camp, '_CurrentDifficulty');
  if (!n || !isEditable(n)) throw new Error('This slot has no editable difficulty field');
  const old = Number(readValue(S.buf, n));
  if (old === diff) return { changed: 0, difficulty: diff, difficultyName: DIFFICULTY[diff] };
  writeValue(S.buf, n, String(diff));
  return { changed: 1, difficulty: diff, difficultyName: DIFFICULTY[diff] };
}
function setPlayTime(S, hoursVal, minsVal) {
  const h = Math.trunc(Number(hoursVal)), m = Math.trunc(Number(minsVal));
  if (!Number.isInteger(h) || h < 0 || h > 999 || !Number.isInteger(m) || m < 0 || m > 59) {
    throw new Error('Play time must be between 0 h 0 min and 999 h 59 min');
  }
  const clk = sections(S).find((o) => o.c.endsWith('GameClock.GameSaveData'));
  const timeN = clk && F(S, clk, '_GameElapsedTime');
  if (!timeN || !isEditable(timeN)) throw new Error('This slot has no editable play time');
  const targetUs = BigInt(h * 3600 + m * 60) * 1000000n;
  const oldUs = BigInt(String(readValue(S.buf, timeN)));
  writeValue(S.buf, timeN, targetUs.toString());
  // Keep chapter lap time sum <= targetUs so both game clock and S+ chapter sum agree
  const gs = sections(S).find((o) => o.c.endsWith('GameStatsManager.GameSaveData'));
  const hist = gs && F(S, gs, '_CurrentChapterStatsHistorySave');
  if (hist && hist.items && hist.items.length) {
    const nodes = hist.items.map((id) => F(S, S.parsed.nodes[id], '_ChapterLapTime')).filter((n) => n && isEditable(n));
    const vals = nodes.map((n) => BigInt(String(readValue(S.buf, n))));
    const sum = vals.reduce((a, b) => a + b, 0n);
    if (sum > targetUs && sum > 0n) {
      let rem = targetUs;
      for (let i = 0; i < nodes.length; i++) {
        const v = i === nodes.length - 1 ? rem : (vals[i] * targetUs) / sum;
        rem -= v;
        writeValue(S.buf, nodes[i], (v < 0n ? 0n : v).toString());
      }
    }
  }
  const on = gs && F(S, gs, '_OngoingSave');
  const startN = on && F(S, on, '_ChapterStartTime');
  if (startN && isEditable(startN) && BigInt(String(readValue(S.buf, startN))) > targetUs) {
    writeValue(S.buf, startN, targetUs.toString());
  }
  return { changed: oldUs !== targetUs ? 1 : 0, us: targetUs.toString() };
}
function setSaveCount(S, count) {
  count = Math.trunc(Number(count));
  if (!Number.isInteger(count) || count < 0 || count > 9999) throw new Error('Save count must be a whole number from 0 to 9,999');
  const camp = sections(S).find((o) => o.c.endsWith('CampaignManager.GameData'));
  const n = camp && F(S, camp, '_SaveCount');
  if (!n || !isEditable(n)) throw new Error('This slot has no editable save count');
  const old = Number(readValue(S.buf, n));
  writeValue(S.buf, n, String(count));
  // Trim per-chapter save counts if their sum exceeds the new save count (leave >1e6 sentinels alone)
  const gs = sections(S).find((o) => o.c.endsWith('GameStatsManager.GameSaveData'));
  const hist = gs && F(S, gs, '_CurrentChapterStatsHistorySave');
  if (hist && hist.items && hist.items.length) {
    const entries = hist.items.map((id) => F(S, S.parsed.nodes[id], '_SaveCount'))
      .filter((sn) => sn && isEditable(sn))
      .map((sn) => ({ n: sn, v: Number(readValue(S.buf, sn)) }))
      .filter((x) => x.v <= 1000000);
    let excess = entries.reduce((a, x) => a + x.v, 0) - count;
    for (let i = entries.length - 1; i >= 0 && excess > 0; i--) {
      const cut = Math.min(entries[i].v, excess);
      if (cut > 0) { writeValue(S.buf, entries[i].n, String(entries[i].v - cut)); excess -= cut; }
    }
  }
  return { changed: old !== count ? 1 : 0, count };
}
function profile(S) {
  const gr = sections(S).find((o) => o.c.endsWith('GameRecordManager.SaveData'));
  if (!gr) return null;
  const countArr = (arrName, flagName) => {
    const arr = F(S, gr, arrName);
    if (!arr || !arr.items) return { total: 0, unlocked: 0 };
    let unlocked = 0;
    for (const id of arr.items) {
      const el = F(S, S.parsed.nodes[id], 'ElementData');
      const fl = el && F(S, el, flagName);
      if (fl && Number(readValue(S.buf, fl)) > 0) unlocked++;
    }
    return { total: arr.items.length, unlocked };
  };
  const exShop = (() => {
    const arr = F(S, gr, 'SaveRecordExShopList');
    if (!arr || !arr.items) return { total: 0, unlocked: 0, bought: 0 };
    let unlocked = 0, bought = 0;
    for (const id of arr.items) {
      const el = F(S, S.parsed.nodes[id], 'ElementData');
      const u = el && F(S, el, '_IsUnlock');
      const b = el && F(S, el, '_IsBuy');
      if (u && Number(readValue(S.buf, u)) > 0) unlocked++;
      if (b && Number(readValue(S.buf, b)) > 0) bought++;
    }
    return { total: arr.items.length, unlocked, bought };
  })();
  const cs = sections(S).find((o) => o.c.endsWith('CampaignManager.SystemData'));
  const clearCnt = (field) => {
    const info = cs && F(S, cs, field);
    const guids = info && F(S, info, '_ClearedCampaignGuids');
    return guids && guids.cnt ? guids.cnt : 0;
  };
  return {
    cp: scalar(S, F(S, gr, '_ExPoint')),
    challengesMain: countArr('SaveRecordList', '_IsUnlock'),
    challengesSw: countArr('SaveRecordList_Cp11', '_IsUnlock'),
    exShop,
    clears: { main: clearCnt('_MainCampaignSystemClearInfo'), sw: clearCnt('_Cp1011SystemClearInfo') },
  };
}
function repairKnives(S) {
  const m = model(S)[0]; let changed = 0, unknown = 0;
  for (const it of m ? m.items : []) {
    if (!it.durability || !it.durability.editable) continue;
    const max = knifeMax(it);
    if (max === null) { if (/Knife/.test(it.name || '')) unknown++; continue; }
    if (Number(it.durability.value) < max) { writeValue(S.buf, S.parsed.nodes[it.durability.id], String(max)); changed++; }
  }
  changed = Math.max(changed, clearBrokenMarks(S));
  return { changed, unknown };
}
// every weapon of the case (and optionally storage) to the maximum level of every normal upgrade; when opts.exclusive is true, also enables Exclusive Upgrade
function upgradeAllWeapons(S, opts = {}) {
  const exclusive = !!(opts && opts.exclusive);
  const includeStorage = !!(opts && opts.includeStorage);
  let changed = 0, caseChanged = 0, storageChanged = 0, exclChanged = 0;

  const processList = (items, invIdx, isStorage) => {
    for (const it of items || []) {
      if (it.cls !== 'WeaponItem' || !it.upg) continue;
      let did = false;
      const normalUpgs = it.upg.filter((u) => u.key !== 'excl');
      if (normalUpgs.length && !normalUpgs.every((u) => Number(u.level.value) >= MAX_UPG)) {
        try { setAllUpgrades(S, invIdx, it.idx, MAX_UPG); did = true; } catch { /* weapon has no normal upgrades */ }
      }
      if (exclusive) {
        const ex = it.upg.find((u) => u.key === 'excl');
        if (ex && Number(ex.level.value) < 1) {
          try { setUpgrade(S, invIdx, it.idx, 'excl', 1); did = true; exclChanged++; } catch { /* weapon has no exclusive upgrade */ }
        }
      }
      if (did) { changed++; if (isStorage) storageChanged++; else caseChanged++; }
    }
  };

  const m = model(S)[0];
  processList(m ? m.items : [], 0, false);
  if (includeStorage) processList(storage(S), 'storage', true);
  return { changed, caseChanged, storageChanged, exclChanged };
}
// every ammunition and gunpowder stack of the case up to its full size (the sizes of STACK_CAP; other kinds are left alone)
function fillStacks(S) {
  const m = model(S)[0]; let changed = 0;
  for (const it of m ? m.items : []) {
    const cap = it.cat === 'ammo' ? STACK_CAP[it.name] : undefined;
    if (!cap || !it.count || !it.count.editable || Number(it.count.value) >= cap) continue;
    writeValue(S.buf, S.parsed.nodes[it.count.id], String(cap)); changed++;
  }
  return { changed };
}

// ---- change summary (before writing) ------------------------------------------
function describeChanges(S, origBuf, questName) {
  const O = { buf: origBuf, parsed: parse(origBuf) };
  const out = [];
  const num = (n) => Number(n).toLocaleString('en-US');
  const ovO = overview(O), ovN = overview(S);
  for (const [k, label] of [['ptas', 'Pesetas'], ['spinel', 'Spinel']]) {
    if (ovO[k] && ovN[k] && String(ovO[k].value) !== String(ovN[k].value)) out.push({ icon: 'coin', text: `${label}: ${num(ovO[k].value)} → ${num(ovN[k].value)}` });
  }
  if (ovO.difficulty && ovN.difficulty && String(ovO.difficulty.value) !== String(ovN.difficulty.value)) {
    out.push({ icon: 'tools', text: `Difficulty: ${ovO.difficultyName || ovO.difficulty.value} → ${ovN.difficultyName || ovN.difficulty.value}` });
  }
  if (ovO.saveCount && ovN.saveCount && String(ovO.saveCount.value) !== String(ovN.saveCount.value)) {
    out.push({ icon: 'save', text: `Save count: ${num(ovO.saveCount.value)} → ${num(ovN.saveCount.value)}` });
  }
  if (ovO.playTime && ovN.playTime && String(ovO.playTime.value) !== String(ovN.playTime.value)) {
    const fmtT = (us) => { const s = Math.floor(Number(us) / 1e6); return `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min`; };
    out.push({ icon: 'clock', text: `Play time: ${fmtT(ovO.playTime.value)} → ${fmtT(ovN.playTime.value)}` });
  }
  const pO = profile(O), pN = profile(S);
  if (pO && pN && pO.cp && pN.cp && String(pO.cp.value) !== String(pN.cp.value)) {
    out.push({ icon: 'star', text: `Extra Content Points (CP): ${num(pO.cp.value)} → ${num(pN.cp.value)}` });
  }
  if (ovO.caseSkin && ovN.caseSkin && ovO.caseSkin !== ovN.caseSkin) {
    out.push({ icon: 'case', text: `Case look: ${CASE_SKIN_NAMES[ovO.caseSkin] || ovO.caseSkin} → ${CASE_SKIN_NAMES[ovN.caseSkin] || ovN.caseSkin}` });
  }
  const mO = model(O), mN = model(S);
  const label = (it) => it.name || '#' + it.itemId.value;
  const gemName = (id) => GEM_NAMES[String(id)] || '#' + id;
  mN.forEach((invN, i) => {
    const invO = mO[i]; if (!invO) return;
    if (invN.size && invO.size && invN.size.value !== invO.size.value) {
      const a = CASE_DIMS[invO.size.value], b = CASE_DIMS[invN.size.value];
      out.push({ icon: 'case', text: `Case size: ${a ? a.join('×') : invO.size.value} → ${b ? b.join('×') : invN.size.value}` });
    }
    const key = (it, i2, arr) => it.guid || `id${it.itemId.value}#${arr.slice(0, i2).filter((x) => x.itemId.value === it.itemId.value).length}`;
    const mapO = new Map(invO.items.map((it, i2, a) => [key(it, i2, a), it])), mapN = new Map(invN.items.map((it, i2, a) => [key(it, i2, a), it]));
    for (const [k, it] of mapN) if (!mapO.has(k)) out.push({ icon: 'plus', text: `Added: ${label(it)}${it.count ? ' ×' + it.count.value : ''}${it.slot ? ` (cell ${it.slot.x},${it.slot.y})` : ''}` });
    for (const [k, it] of mapO) if (!mapN.has(k)) out.push({ icon: 'trash', text: `Removed: ${label(it)}${it.count ? ' ×' + it.count.value : ''}` });
    for (const [k, n] of mapN) {
      const o = mapO.get(k); if (!o) continue;
      const parts = [];
      if (String(o.itemId.value) !== String(n.itemId.value)) parts.push(`ID ${o.itemId.value} → ${n.itemId.value}`);
      for (const [f, lb] of [['count', 'count'], ['ammo', 'ammo'], ['durability', 'durability']]) {
        if (o[f] && n[f] && String(o[f].value) !== String(n[f].value)) parts.push(`${lb} ${o[f].value} → ${n[f].value}`);
      }
      if (o.slot && n.slot && (o.slot.x !== n.slot.x || o.slot.y !== n.slot.y)) parts.push(`cell ${o.slot.x},${o.slot.y} → ${n.slot.x},${n.slot.y}`);
      if (o.dir !== n.dir) parts.push('rotated');
      if (o.upg && n.upg) for (const u of n.upg) { const ou = o.upg.find((x) => x.key === u.key); if (ou && String(ou.level.value) !== String(u.level.value)) parts.push(`${u.label.toLowerCase()} ${ou.level.value} → ${u.level.value}`); }
      if ((o.quick || 0) !== (n.quick || 0)) parts.push(`quick slot ${o.quick || 'none'} → ${n.quick || 'none'}`);
      if (o.sockets && n.sockets) {
        const sc = [];
        for (const s of n.sockets) { const os = o.sockets.find((x) => x.pos === s.pos); if (os && os.gem !== s.gem) sc.push(`socket ${s.pos + 1}: ${gemName(os.gem)} → ${gemName(s.gem)}`); }
        if (sc.length) parts.push(sc.join(', '));
      }
      if (parts.length) out.push({ icon: 'save', text: `${label(n)}: ${parts.join(', ')}` });
    }
  });
  const stO = storage(O), stN = storage(S);
  if (stO && stN) {
    const skey = (it, i2, arr) => it.guid || `st${it.itemId.value}#${arr.slice(0, i2).filter((x) => x.itemId.value === it.itemId.value).length}`;
    const smO = new Map(stO.map((it, i2, a) => [skey(it, i2, a), it])), smN = new Map(stN.map((it, i2, a) => [skey(it, i2, a), it]));
    for (const [k, it] of smN) if (!smO.has(k)) out.push({ icon: 'case', text: `Storage: added ${label(it)}` });
    for (const [k, it] of smO) if (!smN.has(k)) out.push({ icon: 'case', text: `Storage: took out ${label(it)}` });
    for (const [k, n] of smN) {
      const o = smO.get(k); if (!o || !o.upg || !n.upg) continue;
      const parts = [];
      for (const u of n.upg) { const ou = o.upg.find((x) => x.key === u.key); if (ou && String(ou.level.value) !== String(u.level.value)) parts.push(`${u.label.toLowerCase()} ${ou.level.value} → ${u.level.value}`); }
      if (parts.length) out.push({ icon: 'tools', text: `Storage · ${label(n)}: ${parts.join(', ')}` });
    }
  }
  const qO = quests(O), qN = quests(S);
  for (const q of qN) {
    const o = qO.find((x) => x.id === q.id); if (!o) continue;
    const d = (qq) => qq.subs.filter((s) => s.completed && Number(s.completed.value) === 1).length;
    if (d(q) !== d(o)) out.push({ icon: 'quest', text: `Request ${q.id}${questName ? ' · ' + questName(q.id) : ''}: goals completed ${d(o)} → ${d(q)} of ${q.subs.length}` });
  }
  const tO = tutorials(O), tN = tutorials(S);
  if (tO && tN) {
    const diffItems = tN.items.filter((x, i) => !tO.items[i] || Number(x.count && x.count.value) !== Number(tO.items[i].count && tO.items[i].count.value)).length;
    const cleaned = (tO.dirtyUnused || 0) - (tN.dirtyUnused || 0);
    if (diffItems || cleaned !== 0) {
      const lbl = tN.kind === 'profile' ? 'Tutorial lessons (profile)' : 'Slot HUD popups';
      const extra = cleaned > 0 ? `, cleaned ${cleaned} placeholder` : '';
      out.push({ icon: 'book', text: `${lbl}: ${tO.unlocked} → ${tN.unlocked} of ${tN.total} unlocked (${diffItems} changed${extra})` });
    }
  }
  const eqO = equippedInfo(O), eqN = equippedInfo(S);
  if (eqO && eqN) {
    const pO = eqO.primary ? eqO.primary.name : 'None', pN = eqN.primary ? eqN.primary.name : 'None';
    if ((eqO.primary ? eqO.primary.guid : '') !== (eqN.primary ? eqN.primary.guid : '')) {
      out.push({ icon: 'weapon', text: `Equipped weapon: ${pO} → ${pN}` });
    }
    const kO = eqO.knife ? eqO.knife.name : 'None', kN = eqN.knife ? eqN.knife.name : 'None';
    if ((eqO.knife ? eqO.knife.guid : '') !== (eqN.knife ? eqN.knife.guid : '')) {
      out.push({ icon: 'weapon', text: `Equipped knife: ${kO} → ${kN}` });
    }
  }
  const fO = files(O), fN = files(S);
  if (fO && fN) {
    const mapO = new Map(fO.items.map((x) => [x.id, x.unlocked]));
    const diffFiles = fN.items.filter((x) => mapO.get(x.id) !== x.unlocked).length;
    if (diffFiles) {
      out.push({ icon: 'file', text: `Files & documents: ${fO.unlocked} → ${fN.unlocked} of ${fN.total} unlocked (${diffFiles} changed)` });
    }
  }
  return out;
}

// ---- files & documents (FileManager + ScenarioFlagManager) -----------------
// Each slot lists its valid campaign DocumentIDs in FileManager.GameSaveData.FileStatusData:
//   Story files: 1..98 (File00 / FileRead00) and 601..627 in Separate Ways (AO_File00 / AO_FileRead00)
//   Radio logs:  10001 (Comms Log: Hunnigan #1 -> EventTimelineEnd00 bit 155, Hunter's Lodge cutscene),
//                10002 (Comms Log: Hunnigan #2 -> RadioEnd00 bit 2; advances Ch. 1 objective to "Head for the Lake"),
//                10003..10015 (RadioEnd00 bits 3..15; verified in-game that RadioEnd00 alone unlocks them cleanly),
//                10101..10117 (AO_RadioStart00 / AO_RadioEnd00),
//                and 10118..10125 in AdditionalFileManager.SaveData.FileSaveDatas
//   Quest notes: 20001..20019 (QuestFile00 / QuestFileRead00), 20101..20107 (AO_QuestFile00 / AO_QuestFileRead00)
const SKIP_FILE_IDS = new Set([]);
const HUNNIGAN1_TIMELINE_BIT = 155;
function flagGroupsMap(S) {
  const sf = sections(S).find((o) => o.c.endsWith('ScenarioFlagManager.SaveData'));
  const datas = sf && F(S, sf, 'Datas');
  if (!datas || !datas.items) return null;
  const map = new Map();
  for (const id of datas.items) {
    const o = S.parsed.nodes[id];
    const gn = F(S, o, 'GroupName');
    const fl = F(S, o, 'Flags');
    if (gn && fl && fl.k === 'a' && !fl.blob && fl.esz === 4) map.set(String(readValue(S.buf, gn)), fl);
  }
  return map;
}
function additionalFilesMap(S) {
  const map = new Map();
  const af = S.parsed.nodes.find((n) => n.c === 'chainsaw.AdditionalFileManager.SaveData');
  const arr = af && F(S, af, 'FileSaveDatas');
  if (!arr || !arr.items) return map;
  for (const id of arr.items) {
    const o = S.parsed.nodes[id];
    const idN = F(S, o, 'Id'), getN = F(S, o, 'bGet');
    if (idN && getN && isEditable(getN)) map.set(Number(readValue(S.buf, idN)), getN);
  }
  return map;
}
function getFlagBit(buf, fl, bit) {
  if (!fl || bit < 0) return false;
  const w = Math.floor(bit / 32), b = bit % 32;
  if (w >= fl.cnt) return false;
  return ((buf.readUInt32LE(fl.off + w * 4) >>> b) & 1) === 1;
}
function setFlagBit(buf, fl, bit, on) {
  if (!fl || bit < 0) return false;
  const w = Math.floor(bit / 32), b = bit % 32;
  if (w >= fl.cnt) return false;
  const off = fl.off + w * 4;
  const old = buf.readUInt32LE(off);
  const next = (on ? (old | (1 << b)) : (old & ~(1 << b))) >>> 0;
  if (next === old) return false;
  buf.writeUInt32LE(next, off);
  return true;
}
function chapter1Flags(S, groups) {
  // System00 bit 2 = Chapter 2+ (never modified by the editor).
  // EventTimelineStart00 bit 155 = Hunter's Lodge upstairs cutscene genuinely started in-game.
  // Never trust IsEscapeHouseEventFlag (v1.2.2 set it to 1) or RadioStart00 (v1.2.1-1.2.4 set it to 1).
  const sys = groups.get('System00');
  const inChapter1 = !(sys && getFlagBit(S.buf, sys, 2));
  const ets = groups.get('EventTimelineStart00');
  const beforeHouse = inChapter1 && !(ets && getFlagBit(S.buf, ets, HUNNIGAN1_TIMELINE_BIT));
  return { inChapter1, beforeHouse };
}
function fileEntrySpec(docId, groups, addMap) {
  if (docId <= 0 || docId === 10000 || docId === 20000 || SKIP_FILE_IDS.has(docId)) return null;
  if (docId < 600) {
    const fl = groups.get('File00'), rfl = groups.get('FileRead00');
    if (!fl || Math.floor(docId / 32) >= fl.cnt) return null;
    return { cat: 'story', getFl: fl, readFl: rfl, clearFl: null, voiceFl: null, bit: docId, addN: null, riskKind: null };
  }
  if (docId < 10000) {
    const bit = docId - 600;
    const fl = groups.get('AO_File00'), rfl = groups.get('AO_FileRead00');
    if (!fl || Math.floor(bit / 32) >= fl.cnt) return null;
    return { cat: 'story', getFl: fl, readFl: rfl, clearFl: null, voiceFl: null, bit, addN: null, riskKind: null };
  }
  if (docId === 10001) {
    // Verified in-game: Comms Log: Hunnigan #1 ("Roost, this is Condor One") is gated strictly by
    // EventTimelineEnd00 bit 155 (Hunter's Lodge upstairs cutscene), not RadioStart00 or IsEscapeHouseEventFlag.
    const fl = groups.get('EventTimelineEnd00');
    if (!fl || Math.floor(HUNNIGAN1_TIMELINE_BIT / 32) >= fl.cnt) return null;
    return { cat: 'radio', getFl: fl, readFl: null, clearFl: null, voiceFl: null, bit: HUNNIGAN1_TIMELINE_BIT, addN: null, riskKind: 'ch1-house' };
  }
  if (docId < 10100) {
    const bit = docId - 10000;
    // Verified in-game on Chapter 1: RadioEnd00 alone unlocks radio logs 10002..10015 in Documents -> Comms.
    // Leaving RadioStart00 / RadioInitialVoiceStart00 untouched avoids side effects; clear them only when locking.
    // #10002 (Hunnigan #2, RadioEnd00 bit 2) advances Chapter 1's objective straight to "Head for the Lake".
    const efl = groups.get('RadioEnd00'), sfl = groups.get('RadioStart00'), vfl = groups.get('RadioInitialVoiceStart00');
    if (!efl || Math.floor(bit / 32) >= efl.cnt) return null;
    return { cat: 'radio', getFl: efl, readFl: null, clearFl: sfl, voiceFl: vfl, bit, addN: null, riskKind: docId === 10002 ? 'ch1-radio2' : null };
  }
  if (docId < 20000) {
    const addN = addMap.get(docId) || null;
    const bit = docId - 10100;
    const fl = bit <= 17 ? groups.get('AO_RadioStart00') : null;
    const rfl = bit <= 17 ? groups.get('AO_RadioEnd00') : null;
    const vfl = bit <= 17 ? groups.get('AO_RadioInitialVoiceStart00') : null;
    if (!addN && (!fl || Math.floor(bit / 32) >= fl.cnt)) return null;
    return { cat: 'radio', getFl: fl, readFl: rfl, clearFl: null, voiceFl: vfl, bit, addN, riskKind: null };
  }
  if (docId < 20100) {
    const bit = docId - 20000;
    const fl = groups.get('QuestFile00'), rfl = groups.get('QuestFileRead00');
    if (!fl || Math.floor(bit / 32) >= fl.cnt) return null;
    return { cat: 'quest', getFl: fl, readFl: rfl, clearFl: null, voiceFl: null, bit, addN: null, riskKind: null };
  }
  if (docId < 30000) {
    const bit = docId - 20100;
    const fl = groups.get('AO_QuestFile00'), rfl = groups.get('AO_QuestFileRead00');
    if (!fl || Math.floor(bit / 32) >= fl.cnt) return null;
    return { cat: 'quest', getFl: fl, readFl: rfl, clearFl: null, voiceFl: null, bit, addN: null, riskKind: null };
  }
  return null;
}
function files(S) {
  const fm = sections(S).find((o) => o.c.endsWith('FileManager.GameSaveData'));
  const arr = fm && F(S, fm, 'FileStatusData');
  const groups = flagGroupsMap(S);
  if (!arr || !arr.items || !groups) return null;
  const { inChapter1, beforeHouse } = chapter1Flags(S, groups);
  const addMap = additionalFilesMap(S);
  const items = [];
  const counts = { story: { total: 0, unlocked: 0 }, radio: { total: 0, unlocked: 0 }, quest: { total: 0, unlocked: 0 } };
  const seen = new Set();
  for (const nid of arr.items) {
    const o = S.parsed.nodes[nid];
    const idN = F(S, o, '_ID');
    if (!idN) continue;
    const docId = Number(readValue(S.buf, idN));
    if (seen.has(docId)) continue;
    const spec = fileEntrySpec(docId, groups, addMap);
    if (!spec) continue;
    seen.add(docId);
    const unlocked = (spec.getFl ? getFlagBit(S.buf, spec.getFl, spec.bit) : false) || (spec.addN ? Number(readValue(S.buf, spec.addN)) > 0 : false);
    const read = spec.readFl ? getFlagBit(S.buf, spec.readFl, spec.bit) : unlocked;
    const storyRisk = (spec.riskKind === 'ch1-house' && beforeHouse) || (spec.riskKind === 'ch1-radio2' && inChapter1);
    const needsRepair = unlocked && ((spec.riskKind === 'ch1-house' && beforeHouse) || (spec.riskKind === 'ch1-radio2' && beforeHouse));
    counts[spec.cat].total++;
    if (unlocked) counts[spec.cat].unlocked++;
    items.push({ id: docId, cat: spec.cat, unlocked, read, storyRisk, needsRepair, storyLinked: !!spec.riskKind });
  }
  const unlocked = items.filter((x) => x.unlocked).length;
  const storyRiskLocked = items.filter((x) => x.storyRisk && !x.unlocked).length;
  const storyRiskUnlocked = items.filter((x) => x.needsRepair).length;
  const safeLocked = items.filter((x) => !x.unlocked && !x.storyRisk).length;
  return { total: items.length, unlocked, locked: items.length - unlocked, safeLocked, storyRiskLocked, storyRiskUnlocked, counts, items };
}
function setFiles(S, action, target) {
  const fm = sections(S).find((o) => o.c.endsWith('FileManager.GameSaveData'));
  const arr = fm && F(S, fm, 'FileStatusData');
  const groups = flagGroupsMap(S);
  if (!arr || !arr.items || !groups) throw new Error('This file has no files & documents data');
  const { beforeHouse } = chapter1Flags(S, groups);
  const addMap = additionalFilesMap(S);
  const statusById = new Map();
  for (const nid of arr.items) {
    const o = S.parsed.nodes[nid];
    const idN = F(S, o, '_ID');
    if (idN) statusById.set(Number(readValue(S.buf, idN)), o);
  }
  const clearLeftoverEscapeFlag = () => {
    const escN = fm && F(S, fm, 'IsEscapeHouseEventFlag');
    if (beforeHouse && escN && isEditable(escN) && Number(readValue(S.buf, escN)) !== 0) {
      writeValue(S.buf, escN, '0');
      return true;
    }
    return false;
  };
  const applyOne = (docId, on) => {
    const spec = fileEntrySpec(docId, groups, addMap);
    if (!spec) return false;
    let ch = false;
    if (spec.getFl && setFlagBit(S.buf, spec.getFl, spec.bit, on)) ch = true;
    if (spec.readFl && setFlagBit(S.buf, spec.readFl, spec.bit, on)) ch = true;
    if (!on && spec.clearFl && setFlagBit(S.buf, spec.clearFl, spec.bit, false)) ch = true;
    if (spec.voiceFl && (!on || !spec.clearFl) && setFlagBit(S.buf, spec.voiceFl, spec.bit, on)) ch = true;
    if (spec.addN) {
      const cur = Number(readValue(S.buf, spec.addN)) > 0;
      if (cur !== on) { writeValue(S.buf, spec.addN, on ? '1' : '0'); ch = true; }
    }
    if ((docId === 10001 || docId === 10002) && !on && clearLeftoverEscapeFlag()) ch = true;
    // Clear _IsNew when unlocking/locking so the Files menu does not spam NEW badges
    const stObj = statusById.get(docId);
    const newN = stObj && F(S, stObj, '_IsNew');
    if (ch && newN && isEditable(newN) && Number(readValue(S.buf, newN)) !== 0) writeValue(S.buf, newN, '0');
    return ch;
  };

  const list = files(S);
  let changed = 0, skippedStoryRisk = 0, keptStory = 0;
  if (action === 'unlock-story' || action === 'unlock-all') {
    const wantCat = action === 'unlock-story' ? 'story' : (['story', 'radio', 'quest'].includes(target) ? target : null);
    for (const it of list.items) {
      if (wantCat && it.cat !== wantCat) continue;
      if (!it.unlocked) {
        if (it.storyRisk) { skippedStoryRisk++; continue; }
        if (applyOne(it.id, true)) changed++;
      }
    }
  } else if (action === 'repair-ch1') {
    for (const it of list.items) {
      if (it.needsRepair && applyOne(it.id, false)) changed++;
    }
    if (clearLeftoverEscapeFlag() && !changed) changed = 1;
  } else if (action === 'reset-all') {
    const wantCat = ['story', 'radio', 'quest'].includes(target) ? target : null;
    for (const it of list.items) {
      if (wantCat && it.cat !== wantCat) continue;
      if (!it.unlocked) continue;
      // #10001 and #10002 are flags of the story itself: locking them would take back a scene the player has already passed
      if (it.storyLinked && !it.needsRepair) { keptStory++; continue; }
      if (applyOne(it.id, false)) changed++;
    }
  } else if (action === 'toggle') {
    const docId = Number(target);
    const it = list.items.find((x) => x.id === docId);
    if (!it) throw new Error('No such document');
    if (it.storyRisk && !it.unlocked) {
      throw new Error('This Chapter 1 radio log (#' + docId + ') is tied to Chapter 1 progression/objectives and cannot be unlocked early on Chapter 1. Play through Chapter 1 to unlock it naturally.');
    }
    if (it.unlocked && it.storyLinked && !it.needsRepair) {
      throw new Error('This radio log (#' + docId + ') is a flag of the story itself: locking it would take back a scene you have already passed, so it stays unlocked.');
    }
    if (applyOne(it.id, !it.unlocked)) changed = 1;
  } else {
    throw new Error('Unknown files action');
  }
  const after = files(S);
  return { ok: true, changed, skippedStoryRisk, keptStory, unlocked: after.unlocked, total: after.total };
}

// ---- tutorials (TutorialManager) -------------------------------------------
// Profile lessons (data00-1.bin): chainsaw.TutorialManager.SystemSaveData -> RichTutorialDispSaveData (78 entries).
// Slot HUD popups (dataXXXSlot.bin, data000.bin): chainsaw.TutorialManager.GameSaveData -> TutorialDispSaveData (185 entries).
// Unlocking/locking is pure in-place scalar patching of CurrDispCount (0 = locked, >=1 = unlocked).
// Verified in-game against RE4 Remake (Steam):
//   0x7250a098 (idx 0 in both arrays): system sentinel / Invalid entry
//   0xaa10ae5e (RichTutorial idx 22 / #23) and 0xfe3b0f5b (RichTutorial idx 25 / #26): cut dev tutorials
//   that appear as blank rows with a Japanese placeholder texture ("仮テクスチャー") if unlocked.
const SKIP_TUTORIAL_HASHES = new Set([0x7250a098, 0xaa10ae5e, 0xfe3b0f5b]);
function tutorialSection(S) {
  const sys = sections(S).find((o) => o.c.endsWith('TutorialManager.SystemSaveData'));
  if (sys) {
    const arr = F(S, sys, 'RichTutorialDispSaveData');
    if (arr && arr.items) return { kind: 'profile', field: 'RichTutorialDispSaveData', arr };
  }
  const game = sections(S).find((o) => o.c.endsWith('TutorialManager.GameSaveData'));
  if (game) {
    const arr = F(S, game, 'TutorialDispSaveData');
    if (arr && arr.items) return { kind: 'slot', field: 'TutorialDispSaveData', arr };
  }
  return null;
}
function tutorials(S) {
  const sec = tutorialSection(S);
  if (!sec) return null;
  const all = sec.arr.items.map((id, idx) => {
    const o = S.parsed.nodes[id];
    const hashN = F(S, o, 'Hash');
    const maxN = F(S, o, 'MaxDispCount');
    const curN = F(S, o, 'CurrDispCount');
    const hash = hashN ? (Number(readValue(S.buf, hashN)) >>> 0) : 0;
    const max = maxN ? Number(readValue(S.buf, maxN)) : 1;
    const count = scalar(S, curN);
    const curVal = count ? Number(count.value) : 0;
    const unused = SKIP_TUTORIAL_HASHES.has(hash);
    return { idx, hash, max, count, unlocked: curVal > 0, unused };
  });
  const items = all.filter((x) => !x.unused);
  const skipped = all.length - items.length;
  const dirtyUnused = all.filter((x) => x.unused && x.unlocked).length;
  const unlocked = items.filter((x) => x.unlocked).length;
  return { kind: sec.kind, field: sec.field, total: items.length, unlocked, locked: items.length - unlocked, skipped, dirtyUnused, items };
}
function setTutorials(S, action, idx) {
  const sec = tutorialSection(S);
  if (!sec) throw new Error('This file has no tutorial data');
  const all = sec.arr.items.map((id, i) => {
    const o = S.parsed.nodes[id];
    const hashN = F(S, o, 'Hash');
    const maxN = F(S, o, 'MaxDispCount');
    const curN = F(S, o, 'CurrDispCount');
    const hash = hashN ? (Number(readValue(S.buf, hashN)) >>> 0) : 0;
    const max = maxN ? Number(readValue(S.buf, maxN)) : 1;
    const count = scalar(S, curN);
    const curVal = count ? Number(count.value) : 0;
    return { idx: i, hash, max, count, unlocked: curVal > 0, unused: SKIP_TUTORIAL_HASHES.has(hash) };
  });
  let changed = 0;
  if (action === 'unlock-all') {
    for (const it of all) {
      if (!it.count || !it.count.editable) continue;
      if (it.unused) {
        // Also clean up any previously unlocked unused/placeholder entries so blank rows disappear in-game
        if (it.unlocked) { writeValue(S.buf, S.parsed.nodes[it.count.id], '0'); changed++; }
      } else if (!it.unlocked) {
        writeValue(S.buf, S.parsed.nodes[it.count.id], String(Math.max(1, it.max || 1)));
        changed++;
      }
    }
  } else if (action === 'reset-all') {
    for (const it of all) {
      if (it.unlocked && it.count && it.count.editable) {
        writeValue(S.buf, S.parsed.nodes[it.count.id], '0');
        changed++;
      }
    }
  } else if (action === 'toggle') {
    const i = Number(idx);
    const it = Number.isInteger(i) ? all[i] : null;
    if (!it || it.unused || !it.count || !it.count.editable) throw new Error('No such tutorial entry');
    writeValue(S.buf, S.parsed.nodes[it.count.id], it.unlocked ? '0' : String(Math.max(1, it.max || 1)));
    changed = 1;
  } else {
    throw new Error('Unknown tutorial action');
  }
  const after = tutorials(S);
  return { ok: true, changed, unlocked: after.unlocked, total: after.total };
}

// ---- merchant requests (QuestManager) ---------------------------------------
function questManager(S) { return sections(S).find((o) => o.c.endsWith('QuestManager.GameSaveData')); }
function quests(S) {
  const qm = questManager(S); if (!qm) return [];
  const arr = F(S, qm, 'QuestOrderSaves'); if (!arr) return [];
  return arr.items.map((id, idx) => {
    const o = S.parsed.nodes[id];
    const subs = F(S, o, '_SubTaskSaves').items.map((sid) => {
      const sub = S.parsed.nodes[sid]; const cond = F(S, sub, '_Condition');
      const type = cond.c.split('.').pop().replace('Save', '');
      const comp = F(S, cond, '_Completed');
      const item = F(S, cond, '_Item'), num = F(S, cond, '_Num');
      const itemId = item ? readValue(S.buf, item) : null;
      return { type, completed: scalar(S, comp), item: itemId, itemName: itemId !== null && CATALOG[itemId] ? CATALOG[itemId].n : null, num: num ? readValue(S.buf, num) : null };
    });
    return { idx, id: readValue(S.buf, F(S, o, '_ID')), retry: readValue(S.buf, F(S, o, '_RemainRetryCount')), subs };
  });
}
// Mark the flag objectives of a request as completed. Item hand-ins and the medallion counters (GameOccurrence: the game counts the
// medallions really destroyed and ignores a mark, checked in the game) are left alone.
const EDITABLE_GOAL = (sub) => sub.type === 'Flag';
function completeQuest(S, idx) {
  const list = quests(S); const targets = idx === 'all' ? list : [list[idx]];
  let changed = 0;
  for (const q of targets) {
    if (!q) throw new Error('No such request');
    for (const sub of q.subs) if (EDITABLE_GOAL(sub) && sub.completed && Number(sub.completed.value) !== 1) {
      writeValue(S.buf, S.parsed.nodes[sub.completed.id], '1'); changed++;
    }
  }
  return { changed };
}

// ---- treasure statistics ---------------------------------------------------------
const REGIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'regions.json'), 'utf8'));
// What the save really contains: (a) DropItemManager.Diffs = world items already picked up, with an unlabeled area group
// number; (b) InventoryManager.ItemGetDataList = which item types were ever obtained. There is no per-area total.
function treasures(S) {
  const nodes = S.parsed.nodes; const out = { groups: [], total: 0, types: { got: [], missing: [] } };
  const dm = sections(S).find((o) => o.c.endsWith('DropItemManager.SaveData'));
  const diffs = dm && F(S, dm, 'Diffs');
  const groups = new Map();
  if (diffs) for (const id of diffs.items) {
    const o = nodes[id]; const itemN = F(S, o, 'ItemID'); if (!itemN) continue;
    const itemId = readValue(S.buf, itemN); const info = CATALOG[itemId];
    if (!info || info.c !== 'treasure') continue;
    const idO = F(S, o, 'ID'); const g = idO ? readValue(S.buf, F(S, idO, '_Group')) : -1;
    if (!groups.has(g)) groups.set(g, { group: g, items: [] });
    groups.get(g).items.push({ itemId, name: info.n });
  }
  for (const g of [...groups.values()].sort((a, b) => a.group - b.group)) {
    const names = {}; for (const it of g.items) names[it.name] = (names[it.name] || 0) + 1;
    const reg = REGIONS[g.group] || null;
    const row = { group: g.group, count: g.items.length, names, label: reg ? reg.label : null, confidence: reg ? reg.confidence : null };
    if (reg && reg.guide) {
      const missing = [], extra = [];
      for (const k of new Set([...Object.keys(reg.guide), ...Object.keys(names)])) {
        const want = reg.guide[k] || 0, have = names[k] || 0;
        if (have < want) missing.push({ name: k, n: want - have }); else if (have > want) extra.push({ name: k, n: have - want });
      }
      row.guide = { total: reg.guideTotal, note: reg.guideNote, missing, extra };
    }
    out.groups.push(row); out.total += row.count;
  }
  const mgr = invManager(S); const list = mgr && F(S, mgr, 'ItemGetDataList');
  const got = new Set();
  if (list) for (const id of list.items) {
    const o = nodes[id]; const itemId = readValue(S.buf, F(S, o, 'ItemID')); const flag = readValue(S.buf, F(S, o, 'IsGet'));
    if (CATALOG[itemId] && CATALOG[itemId].c === 'treasure' && Number(flag) === 1) got.add(String(itemId));
  }
  for (const [id, v] of Object.entries(CATALOG)) if (v.c === 'treasure') (got.has(id) ? out.types.got : out.types.missing).push(v.n);
  return out;
}

// ---- achievement helpers: statistics derived from the save ---------------------------------
function gameStats(S) {
  const sec = sections(S).find((o) => o.c.endsWith('GameStatsManager.GameSaveData')); if (!sec) return null;
  const hist = F(S, sec, '_CurrentChapterStatsHistorySave'), on = F(S, sec, '_OngoingSave');
  const g = (o, k) => { const n = F(S, o, k); return n && n.k === 'v' ? Number(readValue(S.buf, n)) : 0; };
  const u32 = (v) => (v > 1000000 ? 0 : v);
  const chapters = hist.items.map((id, i) => {
    const o = S.parsed.nodes[id]; const cid = g(o, '_Chapter'); const main = String(cid)[0] === '2';
    return {
      id: cid, num: main ? (Math.floor(cid / 1000) % 10 - 1) * 3 + (Math.floor(cid / 100) % 10) : i + 1,
      kills: g(o, '_KillCount'), deaths: g(o, '_Death'), hit: g(o, '_HitSuccess'), attempts: g(o, '_HitAttempt'),
      damage: g(o, '_DamageCount'), saves: u32(g(o, '_SaveCount')), timeSec: g(o, '_ChapterLapTime') / 1e6,
    };
  });
  const sum = (k) => chapters.reduce((a, c) => a + c[k], 0);
  const ov = overview(S);
  const camp = sections(S).find((o) => o.c.endsWith('CampaignManager.GameData'));
  const diff = camp ? Number(readValue(S.buf, F(S, camp, '_CurrentDifficulty'))) : null;
  return {
    mode: chapters.length && String(chapters[0].id)[0] === '3' ? 'separateWays' : 'main',
    difficulty: diff, chapters, ongoingKills: on ? g(on, '_KillCount') : 0, ongoingDeaths: on ? g(on, '_Death') : 0,
    kills: sum('kills'), deaths: sum('deaths'), hit: sum('hit'), attempts: sum('attempts'), damage: sum('damage'), saves: sum('saves'),
    chaptersHours: sum('timeSec') / 3600, clockHours: ov.playTime ? Number(ov.playTime.value) / 3.6e9 : null,
  };
}
function rangeStats(S) {
  const sec = sections(S).find((o) => o.c.endsWith('ShootingGalleryManager.GameSaveData')); if (!sec) return null;
  const list = F(S, sec, '_RecordDataList'); const g = (o, k) => { const n = F(S, o, k); return n ? Number(readValue(S.buf, n)) : 0; };
  const stages = list.items.map((id, i) => { const o = S.parsed.nodes[id]; return { stage: i + 1, unlocked: !!g(o, '_IsUnlock'), cleared: !!g(o, '_IsClearStage'), score: g(o, '_HighScore'), allMedals: !!g(o, '_IsMedalAllDefeat'), rank: g(o, '_ClearRank') }; });
  return { stages, cleared: stages.filter((x) => x.cleared).length, total: stages.length };
}
function weaponStatus(S) {
  const mgr = invManager(S); const list = mgr && F(S, mgr, 'ItemGetDataList');
  const got = new Set();
  if (list) for (const id of list.items) {
    const o = S.parsed.nodes[id]; const itemId = readValue(S.buf, F(S, o, 'ItemID'));
    if (Number(readValue(S.buf, F(S, o, 'IsGet'))) === 1) got.add(String(itemId));
  }
  const obtained = [], missing = [];
  for (const [id, v] of Object.entries(CATALOG)) if (v.c === 'weapon') (got.has(id) ? obtained : missing).push(v.n);
  // upgrades / exclusive upgrades on weapons currently in the cases
  let upgraded = 0, exclusive = 0;
  for (const inv of inventories(S)) {
    const arr = itemList(S, inv); if (!arr) continue;
    for (const id of arr.items) {
      const it = itemObj(S, S.parsed.nodes[id]); if (!it.c.endsWith('WeaponItem')) continue;
      const up = upgradesOf(S, it); if (up && up.some((u) => u.key !== 'excl' && Number(u.level.value) > 0)) upgraded++;
      const cl = F(S, it, '_CustomLevelInWeapon'); const lb = cl && F(S, cl, '_LimitBreakLevelInWeapon');
      if (lb && lb.items.some((cid) => { const n = F(S, S.parsed.nodes[cid], '_NowLevel'); return n && Number(readValue(S.buf, n)) > 0; })) exclusive++;
    }
  }
  return { obtained, missing, total: obtained.length + missing.length, upgraded, exclusive };
}

module.exports = {
  quickSlots, setQuickSlot,
  STORAGE_ONLY,
  placeNewAt,
  gameStats, rangeStats, weaponStatus,
  treasures,
  CASE_DIMS, MAX_UPG, DIFFICULTY, BODY_ARMOR_MAX, armor, setArmor, clearBrokenMarks, sortCase, weaponFit, listWeapons, addWeaponFrom, addWeaponFromLibrary, libraryList, exportTemplate, importTemplate, weaponLibrary, caseEntry, itemObj, writeLevel, weaponUpgradeNodes, setCaseSkin, setAllUpgrades, quests, completeQuest, tutorials, setTutorials, SKIP_TUTORIAL_HASHES, files, setFiles, SKIP_FILE_IDS, profile, repairArmor, setDifficulty, setPlayTime, setSaveCount, CATALOG, CATEGORIES, model, overview, addItem, removeItem, duplicateItem,
  moveItem, swapOrMerge, mergeStacks, setCaseSize, storage, caseToStorage, storageToCase, libraryToStorage, setGem, setGems, setGemsAll, GEM_SHAPE, CASE_SKIN_NAMES, KNIFE_MAX, equippedGuids, equippedInfo, setEquipped, isKnifeItem, repairKnives, fillStacks, upgradeAllWeapons, setUpgrade, describeChanges, scalar, sections,
};
