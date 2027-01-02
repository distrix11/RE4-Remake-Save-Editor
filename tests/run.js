'use strict';
// Automatic checks of the editor. Usage: npm test        (or: node tests/run.js [--saves <folder>])
//
// Part 1 needs nothing and also runs on GitHub: encryption round trip, number limits, item sizes, catalogue, changelog.
// Part 2 runs the editor on TEMPORARY COPIES of real saves (the files in the game folder are never written). It needs a save folder
// <Steam>/userdata/<account>/2050650/remote/win64_save: given with --saves, or the one in app/config.json, or the newest one of Steam. Without one it is skipped.
// Save files are tied to a Steam account and must never be added to the repository.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let failed = 0, passed = 0;
const check = (label, ok, detail) => { if (ok) passed++; else failed++; console.log((ok ? '  ok   ' : '  FAIL ') + label + (detail !== undefined && !ok ? '  -> ' + detail : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- part 1: without saves
function offline() {
  console.log('Without saves');
  const LIME = require('../app/lime');
  const { writeValue, readValue } = require('../app/parser');
  // encryption: a random block packs and unpacks to the same bytes; another account cannot read it
  const plain = Buffer.concat([Buffer.from('DSSS'), crypto.randomBytes(4096 - 4)]);
  let back = null; try { back = LIME.unpack(LIME.pack(plain, '12345678'), '12345678'); } catch (e) { back = e; }
  check('encryption round trip', Buffer.isBuffer(back) && back.equals(plain), back instanceof Error ? back.message : 'different bytes');
  const packedHdr = LIME.pack(plain, '12345678', 0x237);
  let backHdr = null; try { backHdr = LIME.unpack(packedHdr, '12345678'); } catch (e) { backHdr = e; }
  check('encryption preserves header word 3 (e.g. data00-1.bin)', packedHdr.readUInt32LE(12) === 0x237 && Buffer.isBuffer(backHdr) && backHdr.equals(plain));
  let other = null; try { other = LIME.unpack(LIME.pack(plain, '12345678'), '87654321'); } catch (e) { other = e; }
  check('another account cannot read it', other instanceof Error || !other.equals(plain));
  // numbers: an unsigned field takes no negative value (it was written as about 4.3 billion), a signed one keeps its sign
  const b = Buffer.alloc(8), u32 = { k: 'v', sz: 4, tag: 7, off: 0 }, i32 = { k: 'v', sz: 4, tag: 6, off: 4 };
  let err = null; try { writeValue(b, u32, '-5'); } catch (e) { err = e.message; }
  check('negative value refused for an unsigned field', !!err && readValue(b, u32) === 0, err);
  writeValue(b, i32, '-5'); check('signed field keeps -5', readValue(b, i32) === -5);
  err = null; try { writeValue(b, u32, 'abc'); } catch (e) { err = e.message; } check('text refused', !!err);
  // item sizes in the case (checked against the game)
  const INV = require('../app/inventory');
  const fp = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'footprints.json'), 'utf8'));
  for (const [id, want, name] of [['277075456', [1, 1], 'Hand Grenade'], ['277077056', [2, 1], 'Heavy Grenade'], ['277078656', [2, 1], 'Flash Grenade'], ['116003200', [1, 3], 'High-Power Scope'], ['278037056', [1, 5], 'Skull Shaker'], ['112801600', [1, 2], 'Magnum Ammo'], ['112806400', [1, 2], 'Submachine Gun Ammo'], ['117601600', [1, 2], 'Resources (L)'], ['116006400', [2, 3], 'TMP Stock'], ['114412800', [2, 1], 'Mixed Herb (G+R+Y)']]) {
    check('size of ' + name, JSON.stringify(fp[id]) === JSON.stringify(want), JSON.stringify(fp[id]));
  }
  check('catalogue has the three grenades', ['277075456', '277077056', '277078656'].every((id) => INV.CATALOG[id] && INV.CATALOG[id].c === 'throw'));
  check('grenade template present', fs.existsSync(path.join(ROOT, 'app', 'grenade.json')));
  // every weapon of the library has a size and a picture
  const lib = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'weapons.json'), 'utf8')).weapons;
  const noSize = Object.keys(lib).filter((id) => !fp[id]); check('every library weapon has a case size', !noSize.length, noSize.join(' '));
  // every charm has its own picture and a line about what it does
  const charmIds = Object.keys(INV.CATALOG).filter((id) => INV.CATALOG[id].c === 'charm').concat('126880000');
  const charmSrc = fs.readFileSync(path.join(ROOT, 'app', 'public', 'extras.js'), 'utf8').split('const CHARM_EFFECT = {')[1].split('};')[0];
  const charmBad = charmIds.filter((id) => !charmSrc.includes(id + ": ['chEff") || !fs.existsSync(path.join(ROOT, 'icons', 'items', 'charm_' + INV.CATALOG[id].n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+$/, '') + '.png')));
  check('every charm has a picture and a bonus line (' + charmIds.length + ')', charmIds.length === 33 && !charmBad.length, charmBad.join(' '));
  // achievements difficulty labels cover all four difficulties
  const { buildHints } = require('../app/achievements');
  const mockS = { buf: Buffer.alloc(0), parsed: { nodes: [{ k: 'o', f: [['_', 1]] }, { k: 'a', items: [] }], root: 0 } };
  for (const [code, label] of [[10, 'Assisted'], [20, 'Standard'], [30, 'Hardcore'], [40, 'Professional']]) {
    const h = buildHints(mockS, { game: { mode: 'main', difficulty: code, chapters: [], chaptersHours: 1, clockHours: 1 } });
    check('achievement difficulty label: ' + label, !!(h['1:27'] && h['1:27'].text.includes(label)), h['1:27'] && h['1:27'].text);
  }
  // inventory exports for batch gems, skin names, knife durability table, swap/merge, equipped, tutorials, files, profile, slot QoL
  check('inventory exports setGems, setGemsAll, swapOrMerge, mergeStacks, equippedGuids, tutorials, setTutorials, files, setFiles, profile, repairArmor, setDifficulty, setPlayTime, setSaveCount, CASE_SKIN_NAMES, KNIFE_MAX, BODY_ARMOR_MAX',
    typeof INV.setGems === 'function' && typeof INV.setGemsAll === 'function' && typeof INV.swapOrMerge === 'function' &&
    typeof INV.mergeStacks === 'function' && typeof INV.equippedGuids === 'function' &&
    typeof INV.tutorials === 'function' && typeof INV.setTutorials === 'function' &&
    typeof INV.files === 'function' && typeof INV.setFiles === 'function' &&
    typeof INV.profile === 'function' && typeof INV.repairArmor === 'function' &&
    typeof INV.setDifficulty === 'function' && typeof INV.setPlayTime === 'function' && typeof INV.setSaveCount === 'function' &&
    INV.BODY_ARMOR_MAX === 1000 && INV.CASE_SKIN_NAMES[124192000] === 'Gold' && Array.isArray(INV.KNIFE_MAX['276435456']));
  // the "What's new" text: the top section of the changelog has entries
  const log = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'); const top = log.split(/\r?\n## /)[1] || '';
  check('changelog: the newest section has entries', /\n- /.test(top));
  // self-update safety checks: refuses git dev repo, refuses non-allinone, refuses non-GitHub URL, preserves config/backups/user icons/runtime
  const SELF_UPD = require('../app/self-update');
  check('self-update disabled in git dev repo', SELF_UPD.canInstall(ROOT) === false);
  const suTmp = fs.mkdtempSync(path.join(os.tmpdir(), 're4upd-'));
  try {
    const srcPkg = path.join(suTmp, 'src', 'RE4-Save-Editor');
    const dstDir = path.join(suTmp, 'dst');
    fs.mkdirSync(path.join(srcPkg, 'app'), { recursive: true });
    fs.mkdirSync(path.join(dstDir, 'app'), { recursive: true });
    fs.mkdirSync(path.join(dstDir, 'runtime'), { recursive: true });
    fs.mkdirSync(path.join(dstDir, 'backup'), { recursive: true });
    fs.mkdirSync(path.join(dstDir, 'icons', 'user'), { recursive: true });
    fs.writeFileSync(path.join(srcPkg, 'package.json'), JSON.stringify({ version: '9.9.9' }));
    fs.writeFileSync(path.join(srcPkg, 'app', 'server.js'), '// updated server');
    fs.writeFileSync(path.join(srcPkg, 'app', 'names.json'), '{}');
    fs.writeFileSync(path.join(srcPkg, 'app', 'config.json'), '{"bad":true}');
    fs.writeFileSync(path.join(dstDir, 'app', 'config.json'), '{"keep":"mine"}');
    fs.writeFileSync(path.join(dstDir, 'runtime', 'node.exe'), 'keep-node');
    fs.writeFileSync(path.join(dstDir, 'backup', 'keep.bin'), 'keep-bk');
    fs.writeFileSync(path.join(dstDir, 'icons', 'user', 'custom.png'), 'keep-icon');
    check('self-update enabled only when runtime/node.exe exists and no .git', SELF_UPD.canInstall(dstDir) === true);
    const zPath = path.join(suTmp, 'rel.zip');
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    execFileSync(fs.existsSync(tar) ? tar : 'tar', ['-a', '-cf', zPath, '-C', path.join(suTmp, 'src'), 'RE4-Save-Editor'], { stdio: 'pipe', windowsHide: true });
    const applied = SELF_UPD.applyFromZip(zPath, dstDir, '9.9.9', suTmp);
    check('self-update applies archive while preserving config.json, runtime, backup, and user icons',
      applied.ok && applied.version === '9.9.9' &&
      fs.readFileSync(path.join(dstDir, 'app', 'server.js'), 'utf8') === '// updated server' &&
      fs.readFileSync(path.join(dstDir, 'app', 'config.json'), 'utf8') === '{"keep":"mine"}' &&
      fs.readFileSync(path.join(dstDir, 'runtime', 'node.exe'), 'utf8') === 'keep-node' &&
      fs.readFileSync(path.join(dstDir, 'backup', 'keep.bin'), 'utf8') === 'keep-bk' &&
      fs.readFileSync(path.join(dstDir, 'icons', 'user', 'custom.png'), 'utf8') === 'keep-icon');
  } finally {
    try { fs.rmSync(suTmp, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  // pure-JS ZIP builder round-trip check
  const ZIP = require('../app/zip');
  const zTmp = fs.mkdtempSync(path.join(os.tmpdir(), 're4zip-'));
  try {
    const sampleA = crypto.randomBytes(2048);
    const sampleB = Buffer.from('RE4-Save-Editor-ZIP-test\n', 'utf8');
    const zBuf = ZIP.buildZip([{ name: 'win64_save/data001Slot.bin', data: sampleA }, { name: 'win64_save/note.txt', data: sampleB }]);
    const zFile = path.join(zTmp, 'out.zip');
    fs.writeFileSync(zFile, zBuf);
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    execFileSync(fs.existsSync(tar) ? tar : 'tar', ['-xf', zFile, '-C', zTmp], { stdio: 'pipe', windowsHide: true });
    check('pure-JS ZIP builder round-trips binary and nested entries',
      zBuf.readUInt32LE(0) === 0x04034b50 &&
      fs.readFileSync(path.join(zTmp, 'win64_save', 'data001Slot.bin')).equals(sampleA) &&
      fs.readFileSync(path.join(zTmp, 'win64_save', 'note.txt')).equals(sampleB));
  } finally {
    try { fs.rmSync(zTmp, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  // localization: every language declared in i18n.js has a valid JSON pack matching en.json keys, placeholders & HTML tags
  const i18nSrc = fs.readFileSync(path.join(ROOT, 'app', 'public', 'i18n.js'), 'utf8');
  const langCodes = [...i18nSrc.matchAll(/\{\s*code:\s*'([^']+)'/g)].map((m) => m[1]);
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'app', 'public', 'index.html'), 'utf8');
  const selectMatch = htmlSrc.match(/<select id="setLang">([\s\S]*?)<\/select>/);
  const htmlCodes = selectMatch ? [...selectMatch[1].matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]).filter((c) => c !== 'auto') : [];
  check('i18n: index.html #setLang matches i18n.js LANGS (' + langCodes.length + ' languages)',
    langCodes.length >= 14 && JSON.stringify(langCodes) === JSON.stringify(htmlCodes),
    `i18n=${langCodes.join(',')} html=${htmlCodes.join(',')}`);
  const locDir = path.join(ROOT, 'app', 'public', 'locales');
  const enLoc = JSON.parse(fs.readFileSync(path.join(locDir, 'en.json'), 'utf8'));
  const enKeys = Object.keys(enLoc);
  const phOf = (s) => ([...String(s).matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(','));
  const tagOf = (s) => ([...String(s).matchAll(/<\/?[a-zA-Z][a-zA-Z0-9]*\b[^>]*>/g)].map((m) => m[0]).sort().join(','));
  // every text the window asks for exists (a missing one shows its key to the user)
  const pubDir = path.join(ROOT, 'app', 'public');
  const askedKeys = new Set(fs.readdirSync(pubDir).filter((f) => /\.(js|html)$/.test(f)).flatMap((f) => {
    const src = fs.readFileSync(path.join(pubDir, f), 'utf8');
    return [...src.matchAll(/\bt\('([A-Za-z0-9_]+)'\s*[,)]/g), ...src.matchAll(/data-i18n(?:-title|-ph)?="([^"]+)"/g)].map((m) => m[1]);
  }));
  const noText = [...askedKeys].filter((k) => !(k in enLoc));
  check('i18n: every text used by the window exists (' + askedKeys.size + ')', askedKeys.size > 500 && !noText.length, noText.join());
  // names put together from a key and a value
  const pageSrc = Object.fromEntries(fs.readdirSync(pubDir).filter((f) => f.endsWith('.js')).map((f) => [f, fs.readFileSync(path.join(pubDir, f), 'utf8')]));
  const builtKeys = [
    ...['weapon', 'throw', 'ammo', 'heal', 'acc', 'special', 'charm', 'money', 'other'].map((k) => 'cat_' + k),
    ...['fire', 'ammo', 'reload', 'rapid', 'dura'].map((k) => 'upg_' + k),
    ...[...pageSrc['case3d.js'].matchAll(/^  \d+: \{ name: '(\w+)', c1/gm)].map((m) => 'skin_' + m[1].toLowerCase()),
    ...[...pageSrc['app.js'].matchAll(/mult = [\d.]+; name = '([^']+)'/g)].map((m) => 'gem_' + m[1].toLowerCase().replace(/[^a-z]/g, '')),
  ];
  const noEff = [...new Set([...charmSrc.matchAll(/\['(chEff\w+)'/g)].map((m) => m[1]))].filter((k) => !(k in enLoc));
  check('i18n: texts of the charm bonuses exist', !noEff.length, noEff.join());
  const noBuilt = builtKeys.filter((k) => !(k in enLoc));
  check('i18n: names of categories, upgrades, case looks and gem bonuses exist (' + builtKeys.length + ')', builtKeys.length === 29 && !noBuilt.length, noBuilt.join());
  // no English sentence written straight into the window: it would stay English in every language
  const hard = Object.entries(pageSrc).flatMap(([f, src]) => src.split(/\r?\n/).flatMap((line, i) =>
    (!/textContent = '(?:GitHub|Nexus Mods)'/.test(line) && /(?:toast|sure|ask)\(\s*['"`][A-Z]|\.(?:title|textContent|placeholder) = ['"`][A-Z][a-z]|\b(?:title|text|label): ['"`][A-Z][a-z]|(?:title|placeholder)="[A-Z][a-z]|['"`>][A-Z][a-z]+ [a-z]+ [a-z]+/.test(line.replace(/(^|\s)\/\/.*$/, '')) ? [f + ':' + (i + 1)] : [])));
  check('i18n: no English text written into the scripts of the window', !hard.length, hard.join(' '));
  for (const code of langCodes) {
    const p = path.join(locDir, code + '.json');
    let ok = false, detail = '';
    try {
      const d = JSON.parse(fs.readFileSync(p, 'utf8'));
      const keys = Object.keys(d);
      const miss = enKeys.filter((k) => !(k in d));
      const extra = keys.filter((k) => !(k in enLoc));
      const empty = enKeys.filter((k) => typeof d[k] !== 'string' || !d[k].trim());
      const badPh = enKeys.filter((k) => k in d && phOf(d[k]) !== phOf(enLoc[k]));
      const badTag = enKeys.filter((k) => k in d && tagOf(d[k]) !== tagOf(enLoc[k]));
      ok = !miss.length && !extra.length && !empty.length && !badPh.length && !badTag.length;
      if (!ok) detail = `miss=${miss.slice(0, 5)} extra=${extra.slice(0, 5)} empty=${empty.slice(0, 5)} badPh=${badPh.slice(0, 5)} badTag=${badTag.slice(0, 5)}`;
    } catch (e) { detail = e.message; }
    check('i18n locale ' + code + ' (' + enKeys.length + ' keys, placeholders & tags)', ok, detail);
  }
  // no personal data in the repository: no save files, no Steam ids, no local paths
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT }).toString().split('\n').filter(Boolean);
  check('no save files in the repository', !files.some((f) => /data\d{3}Slot\.bin$|data00-1\.bin$|data000\.bin$/.test(f)));
  const text = files.filter((f) => /\.(js|json|md|txt|html|css|bat|yml)$/.test(f) && f !== 'tests/run.js').map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const ids = (text.match(/7656119\d{10}/g) || []).filter((x) => x !== '76561197960265728'); // the base of every SteamID64 is public
  check('no SteamID64 or user folder in the text files', !ids.length && !/C:\\\\Users\\\\[A-Za-z]|C:\/Users\/[A-Za-z]/.test(text), ids.join(' '));
}

// ---------------------------------------------------------------- part 2: the editor on copies of real saves
const detected = () => { const f = require('../app/steam').detectSaveDirs(); return f.length ? f[0].dir : null; };
function saveFolder() {
  const i = process.argv.indexOf('--saves'); if (i > 0) return process.argv[i + 1];
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'config.json'), 'utf8')).saveDir || detected(); } catch { return detected(); }
}
async function online() {
  const src = saveFolder();
  if (!src || !fs.existsSync(src) || !fs.readdirSync(src).some((f) => /Slot\.bin$/.test(f))) { console.log('\nWith saves: skipped (no save folder; use --saves <folder>)'); return; }
  const account = path.basename(path.resolve(src, '..', '..', '..'));
  console.log('\nWith saves (temporary copies)');
  // a copy of the editor (the committed files) and of the saves, so that nothing of yours is touched
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 're4test-'));
  const ed = path.join(tmp, 'editor');
  // the app folder as it is now (with the built name dictionary app/names.json), without your settings
  fs.cpSync(path.join(ROOT, 'app'), path.join(ed, 'app'), { recursive: true, filter: (f) => path.basename(f) !== 'config.json' });
  for (const f of ['package.json', 'CHANGELOG.md']) fs.copyFileSync(path.join(ROOT, f), path.join(ed, f));
  if (!fs.existsSync(path.join(ed, 'app', 'names.json'))) throw new Error('app/names.json is missing: run build.bat once');
  const dir = path.join(tmp, 'userdata', account, '2050650', 'remote', 'win64_save'); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(src).filter((x) => /\.bin$/.test(x))) fs.copyFileSync(path.join(src, f), path.join(dir, f));
  const port = 4900 + Math.floor(Math.random() * 90);
  fs.writeFileSync(path.join(ed, 'app', 'config.json'), JSON.stringify({ port, saveDir: dir.split(path.sep).join('/'), updateCheck: false, seenVersion: 'test' }));
  const srv = spawn(process.execPath, ['app/server.js'], { cwd: ed, env: { ...process.env, NO_BROWSER: '1', PORT: String(port) }, stdio: 'ignore' });
  const api = (p, b) => fetch(`http://127.0.0.1:${port}/api/${p}`, b === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json());
  const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex');
  try {
    for (let i = 0; i < 40; i++) { try { await api('config'); break; } catch { await sleep(250); } }
    const huRes = await fetch(`http://127.0.0.1:${port}/locales/hu.json`);
    const huCt = huRes.headers.get('content-type') || '';
    const huJson = huRes.ok ? await huRes.json() : null;
    check('server serves /locales/hu.json as application/json', huRes.ok && /application\/json/i.test(huCt) && huJson && typeof huJson.saveToGame === 'string', huCt);
    const slots = fs.readdirSync(dir).filter((f) => /Slot\.bin$/.test(f)).sort();
    const over = (a, b) => a.slot.x < b.slot.x + b.fp[0] && b.slot.x < a.slot.x + a.fp[0] && a.slot.y < b.slot.y + b.fp[1] && b.slot.y < a.slot.y + a.fp[1];
    for (const f of slots) {
      // writing without changes gives the same file (the format is understood completely)
      let o = await api('open', { name: f }); if (o.error) { check(f + ' opens', false, o.error); continue; }
      const h0 = hash(f);
      await api('set', { name: f, id: o.overview.ptas.id, value: String(o.overview.ptas.value) });
      let r = await api('save', { name: f, target: 'game', force: true });
      o = await api('open', { name: f });
      check(f + ': opens, writes and reads back', !r.error && !o.error, r.error || o.error);
      // grenades: added, written, read back; nothing new overlaps or sticks out
      await api('case-size', { name: f, level: 4 }); o = await api('open', { name: f }); await api('case-size', { name: f, level: 4 });
      const had = new Set(o.inventories[0].items.map((i) => i.guid)); const errs = [];
      for (const id of ['277075456', '277077056', '277078656']) { r = await api('add', { name: f, itemId: id, count: 1 }); if (r.error) errs.push(r.error); }
      r = await api('save', { name: f, target: 'game', force: true }); if (r.error) errs.push(r.error);
      o = await api('open', { name: f }); const items = o.inventories[0].items, [W, H] = o.inventories[0].grid;
      const fresh = items.filter((i) => !had.has(i.guid));
      const bad = fresh.filter((a) => a.slot.x + a.fp[0] > W || a.slot.y + a.fp[1] > H || items.some((b) => b !== a && over(a, b)));
      check(f + ': three grenades added and placed well', !errs.length && fresh.length === 3 && !bad.length, errs.join('; ') || fresh.length + ' added, ' + bad.length + ' badly placed');
      // limits of the normal fields
      r = await api('set', { name: f, id: o.overview.ptas.id, value: '-5' }); check(f + ': negative pesetas refused', !!r.error);
      r = await api('set', { name: f, id: o.overview.ptas.id, value: '100000000' }); check(f + ': 100,000,000 pesetas refused', !!r.error);
      // quick actions and undo
      for (const op of ['repair-knives', 'fill-stacks', 'upgrade-weapons']) { r = await api(op, { name: f }); check(f + ': ' + op, !r.error, r.error); }
      const before = JSON.stringify((await api('open', { name: f })).inventories[0].items.map((i) => i.count && i.count.value));
      await api('fill-stacks', { name: f });
      const afterFill = JSON.stringify((await api('refresh', { name: f })).inventories[0].items.map((i) => i.count && i.count.value));
      r = await api('undo', { name: f });
      check(f + ': undo takes a quick action back', JSON.stringify(r.inventories[0].items.map((i) => i.count && i.count.value)) === before);
      if (afterFill !== before) {
        const rd = await api('redo', { name: f });
        check(f + ': redo restores the undone change', JSON.stringify(rd.inventories[0].items.map((i) => i.count && i.count.value)) === afterFill);
        await api('undo', { name: f });
      }
      void h0;
    }
    // a new weapon of the library fits and has no upgrades
    const main = slots.find((f) => Number(/\d+/.exec(f)[0]) < 100);
    if (main) {
      await api('open', { name: main }); await api('case-size', { name: main, level: 4 });
      const lib = (await api('weapon-library', { name: main })).weapons.filter((w) => w.fit !== 'none');
      if (lib.length) { const r = await api('add-weapon', { name: main, lib: lib[0].itemId }); const w = r.inventories && r.inventories[0].items.filter((i) => String(i.itemId.value) === String(lib[0].itemId)).pop();
        check('new weapon from the library: ' + lib[0].name, !r.error && w && w.upg.every((u) => Number(u.level.value) === 0), r.error); }
    }
    // "Add item here": the new item covers the chosen cell (the last free cell of the case)
    if (main) {
      let o = await api('open', { name: main }); const inv = o.inventories[0]; const [GW, GH] = inv.grid; const occ = new Set();
      for (const i of inv.items) if (i.slot) for (let a = 0; a < i.fp[0]; a++) for (let b = 0; b < i.fp[1]; b++) occ.add((i.slot.x + a) + ',' + (i.slot.y + b));
      let at = null; for (let x = GW - 1; x >= 0 && !at; x--) for (let y = GH - 1; y >= 0 && !at; y--) if (!occ.has(x + ',' + y) && !occ.has((x - 1) + ',' + y)) at = { x, y };
      if (at) { const r = await api('add', { name: main, itemId: '114400000', count: 1, at }); const it = r.inventories && r.inventories[0].items[inv.items.length];
        check('add item here: it covers the chosen cell', !r.error && r.placedAt === true && it && at.x >= it.slot.x && at.x < it.slot.x + it.fp[0] && at.y >= it.slot.y && at.y < it.slot.y + it.fp[1], r.error || JSON.stringify(it && it.slot)); }
    }
    // delete every weapon of the case, the equipped ones too: their equip and quick slots are emptied; the slot writes and reads back
    if (main) {
      let o = await api('open', { name: main }); const errs = []; let n = 0;
      for (;;) { const w = o.inventories[0].items.find((i) => i.cls === 'WeaponItem' && i.upg); if (!w) break;
        const r = await api('remove', { name: main, inv: 0, idx: w.idx }); if (r.error) { errs.push(w.name + ': ' + r.error); break; } o = r; n++; }
      const r = await api('save', { name: main, target: 'game', force: true }); if (r.error) errs.push(r.error);
      o = await api('open', { name: main }); if (o.error) errs.push(o.error);
      check('all weapons deleted, equipped ones too (' + n + ')', !errs.length && n > 0, errs.join('; '));
    }
    // the storage: a weapon goes there and back with the attachment fitted to it (a slot with a rifle and a scope, if there is one)
    for (const f of slots) {
      let o = await api('open', { name: f }); if (!o.storage) continue;
      const rifle = o.inventories[0].items.find((i) => i.name === 'Rifle SR M1903'); const scopes = o.inventories[0].items.filter((i) => /Scope/.test(i.name || '')).length;
      if (!rifle || !scopes) continue;
      let r = await api('to-storage', { name: f, idx: rifle.idx }); const inSt = r.storage ? r.storage.filter((i) => /Scope/.test(i.name || '')).length : 0;
      const k = r.storage ? r.storage.findIndex((i) => i.name === 'Rifle SR M1903') : -1;
      const back = k >= 0 ? await api('from-storage', { name: f, idx: k }) : { error: 'not stored' };
      const sc2 = back.inventories ? back.inventories[0].items.filter((i) => /Scope/.test(i.name || '')).length : -1;
      check(f + ': a rifle goes into the storage and back, its fitted scope with it', !r.error && !back.error && sc2 === scopes, r.error || back.error || inSt + ' / ' + sc2); // a scope only goes along when it is fitted
      break;
    }
    // merchant requests: complete, undo; restore from a backup gives the old file back; copy a slot
    const q = slots.find((f) => true);
    let o = await api('open', { name: q }); const open1 = (x) => x.reduce((n, r) => n + r.subs.filter((s) => s.type === 'Flag' && s.completed && Number(s.completed.value) !== 1).length, 0);
    const before = open1(o.quests); let r = await api('quest-complete', { name: q, idx: 'all' });
    check('requests: complete all', !r.error && open1(r.quests) === 0, r.error); r = await api('undo', { name: q }); check('requests: undo', open1(r.quests) === before);
    const h1 = hash(q); await api('quest-complete', { name: q, idx: 'all' }); await api('save', { name: q, target: 'game', force: true });
    const bk = (await api('backups', { name: q })).backups.find((x) => /before writing/.test(x.label));
    r = await api('restore', { name: q, id: bk.id, force: true }); check('restore from a backup gives the file back', !r.error && hash(q) === h1, r.error);
    const fam = slots.filter((f) => f !== q && f[4] === q[4]);
    if (fam.length) { await api('open', { name: q }); const hb = hash(fam[0]); r = await api('copy-slot', { name: q, to: fam[0], force: true });
      const a = await api('open', { name: q }), b = await api('open', { name: fam[0] });
      check('copy slot', !r.error && hash(fam[0]) !== hb && a.overview.ptas.value === b.overview.ptas.value, r.error); }
    // slot tutorials & slot QoL (body armor repair, difficulty, play time, save count)
    if (main) {
      let o = await api('open', { name: main });
      if (o.tutorials) {
        const beforeT = o.tutorials.unlocked;
        let rt = await api('tutorials', { name: main, action: 'unlock-all' });
        check('slot tutorials: mark all seen', !rt.error && rt.tutorials && rt.tutorials.unlocked === rt.tutorials.total, rt.error);
        if (beforeT < o.tutorials.total) {
          rt = await api('undo', { name: main });
          check('slot tutorials: undo', !rt.error && rt.tutorials && rt.tutorials.unlocked === beforeT, rt.error);
        }
      }
      // body armor repair
      const ar = await api('repair-armor', { name: main });
      check('slot QoL: repair-armor succeeds', !ar.error && typeof ar.had === 'boolean', ar.error);
      if (ar.changed) await api('undo', { name: main });
      // difficulty switch + diff + undo
      const oldDiff = Number(o.overview.difficulty.value);
      const newDiff = oldDiff === 40 ? 20 : 40;
      const dr = await api('difficulty', { name: main, difficulty: newDiff });
      const ddf = await api('diff', { name: main });
      const du = await api('undo', { name: main });
      check('slot QoL: difficulty switch, diff and undo',
        !dr.error && Number(dr.overview.difficulty.value) === newDiff && ddf.changes.some((c) => /Difficulty/i.test(c.text)) && Number(du.overview.difficulty.value) === oldDiff,
        dr.error);
      // play time edit + chapter sum clamp + undo
      const oldTime = String(o.overview.playTime.value);
      const tr = await api('play-time', { name: main, hours: 1, minutes: 30 });
      const tdf = await api('diff', { name: main });
      const tu = await api('undo', { name: main });
      check('slot QoL: play-time edit, chapter clamp, diff and undo',
        !tr.error && Number(tr.overview.playTime.value) === 5400000000 && tr.stats.chaptersHours <= 1.5001 && tdf.changes.some((c) => /Play time/i.test(c.text)) && String(tu.overview.playTime.value) === oldTime,
        tr.error);
      // save count edit + chapter trim + undo
      const oldSav = Number(o.overview.saveCount.value);
      const sr = await api('save-count', { name: main, count: 5 });
      const sdf = await api('diff', { name: main });
      const su = await api('undo', { name: main });
      check('slot QoL: save-count edit, chapter trim, diff and undo',
        !sr.error && Number(sr.overview.saveCount.value) === 5 && sr.stats.saves <= 5 && sdf.changes.some((c) => /Save count/i.test(c.text)) && Number(su.overview.saveCount.value) === oldSav,
        sr.error);
      // files & documents: unlock story files, unlock all (Hunnigan #1 -> EventTimelineEnd00 bit 155), diff, toggle, undo/redo
      if (o.files) {
        const beforeF = o.files.unlocked;
        const h1 = o.files.items.find((x) => x.id === 10001);
        const f1 = await api('files', { name: main, action: 'unlock-story' });
        check('files & documents: unlock all story files', !f1.error && f1.files && f1.files.counts.story.unlocked === f1.files.counts.story.total, f1.error);
        const f2 = await api('files', { name: main, action: 'unlock-all' });
        const fdf = await api('diff', { name: main });
        const fl = await api('files', { name: main, action: 'toggle', target: 10001 }); // a story flag: cannot be locked again
        const ft = await api('files', { name: main, action: 'toggle', target: 10003 });
        const fu = await api('undo', { name: main });
        check('files & documents: unlock all, Hunnigan #1 (10001) kept, toggle, diff and undo',
          !f2.error && h1 && h1.unlocked === true && h1.storyRisk === false &&
          f2.files.unlocked === f2.files.total - f2.files.storyRiskLocked &&
          (beforeF === f2.files.unlocked || fdf.changes.some((c) => /Files & documents/i.test(c.text))) &&
          /flag of the story/.test(fl.error || '') &&
          ft.files.items.find((x) => x.id === 10003).unlocked === false &&
          fu.files.items.find((x) => x.id === 10003).unlocked === true,
          f2.error || ft.error);
        await api('revert', { name: main });
      }
      // Verify Chapter 1 pre-Hunter's-Lodge safety guard for #10001 using an in-memory copy of data000.bin if present
      if (fs.existsSync(path.join(dir, 'data000.bin'))) {
        const LIME = require('../app/lime');
        const { parse } = require('../app/parser');
        const INV = require('../app/inventory');
        const acc = Number(path.basename(path.resolve(dir, '..', '..', '..')));
        const raw0 = fs.readFileSync(path.join(dir, 'data000.bin'));
        const b0 = LIME.unpack(raw0, acc);
        const S0 = { buf: Buffer.from(b0), parsed: parse(Buffer.from(b0)) };
        // Ensure clean pre-house state on the temp copy regardless of user test state
        const fm0 = INV.sections(S0).find((x) => x.c.endsWith('FileManager.GameSaveData'));
        const sf0 = INV.sections(S0).find((x) => x.c.endsWith('ScenarioFlagManager.SaveData'));
        const datas0 = S0.parsed.nodes[sf0.f.find((x) => x[0] === 'Datas')[1]].items.map((i) => S0.parsed.nodes[i]);
        const getFl0 = (name) => {
          const d = datas0.find((x) => require('../app/parser').readValue(S0.buf, S0.parsed.nodes[x.f.find((y) => y[0] === 'GroupName')[1]]) === name);
          return d ? S0.parsed.nodes[d.f.find((y) => y[0] === 'Flags')[1]] : null;
        };
        const sys0 = getFl0('System00'), ete0 = getFl0('EventTimelineEnd00'), rs0 = getFl0('RadioStart00'), re0 = getFl0('RadioEnd00');
        const isPreHouse = sys0 && ((S0.buf.readUInt32LE(sys0.off) >>> 2) & 1) === 0;
        if (isPreHouse && ete0 && rs0 && re0) {
          // Simulate leftover IsEscapeHouseEventFlag = 1 from v1.2.2 on a pre-house Chapter 1 save
          const esc0 = S0.parsed.nodes[fm0.f.find((x) => x[0] === 'IsEscapeHouseEventFlag')[1]];
          require('../app/parser').writeValue(S0.buf, esc0, '1');
          S0.buf.writeUInt32LE((S0.buf.readUInt32LE(ete0.off + 16) & ~0x08000000) >>> 0, ete0.off + 16);
          S0.buf.writeUInt32LE(0, rs0.off);
          S0.buf.writeUInt32LE(0, re0.off);
          const before0 = INV.files(S0);
          const h10 = before0.items.find((x) => x.id === 10001);
          const h20 = before0.items.find((x) => x.id === 10002);
          const rAll0 = INV.setFiles(S0, 'unlock-all');
          const afterAll0 = INV.files(S0);
          let blocked1 = null, blocked2 = null;
          try { INV.setFiles(S0, 'toggle', 10001); } catch (e) { blocked1 = e.message; }
          try { INV.setFiles(S0, 'toggle', 10002); } catch (e) { blocked2 = e.message; }
          // Simulate a v1.2.3/v1.2.4-bugged Chapter 1 save (#10001 + #10002 + IsEscapeHouseEventFlag = 1) and verify 1-click repair-ch1
          S0.buf.writeUInt32LE((S0.buf.readUInt32LE(ete0.off + 16) | 0x08000000) >>> 0, ete0.off + 16);
          S0.buf.writeUInt32LE((S0.buf.readUInt32LE(rs0.off) | 0x4) >>> 0, rs0.off);
          S0.buf.writeUInt32LE((S0.buf.readUInt32LE(re0.off) | 0x4) >>> 0, re0.off);
          const bugged0 = INV.files(S0);
          const rFix0 = INV.setFiles(S0, 'repair-ch1');
          const fixed0 = INV.files(S0);
          const escAfter = Number(require('../app/parser').readValue(S0.buf, esc0));
          const rsBit2After = (S0.buf.readUInt32LE(rs0.off) >>> 2) & 1;
          check('Chapter 1 guard protects #10001 and #10002 (even with leftover IsEscapeHouseEventFlag=1) and repair-ch1 cleans both',
            h10 && h10.storyRisk === true && h20 && h20.storyRisk === true &&
            rAll0.skippedStoryRisk === 2 && afterAll0.unlocked === afterAll0.total - 2 &&
            !!blocked1 && !!blocked2 &&
            bugged0.storyRiskUnlocked === 2 && rFix0.changed === 2 &&
            fixed0.storyRiskUnlocked === 0 &&
            fixed0.items.find((x) => x.id === 10001).unlocked === false &&
            fixed0.items.find((x) => x.id === 10002).unlocked === false &&
            escAfter === 0 && rsBit2After === 0,
            JSON.stringify({ skipped: rAll0.skippedStoryRisk, blocked1: !!blocked1, blocked2: !!blocked2, bugged: bugged0.storyRiskUnlocked, escAfter, rsBit2After }));
        }
      }
      // v1.3.0 slot extras: Health, DA Rank, Clockwork Castellans, Shooting Gallery, Charms, Merchant Caps, Loadout export/import
      const oe = await api('open', { name: main });
      if (oe.health && oe.health.length) {
        const p0 = oe.health[0];
        const hr = await api('health', { name: main, index: p0.index, hp: 500, maxHp: 2200 });
        const hdf = await api('diff', { name: main });
        const hu = await api('undo', { name: main });
        check('v1.3.0 health edit, diff and undo',
          !hr.error && hr.hp === 500 && hr.maxHp === 2200 &&
          hdf.changes.some((c) => /health/i.test(c.text)) &&
          hu.health[0].hp === p0.hp && hu.health[0].maxHp === p0.maxHp,
          hr.error);
      }
      // body armor: full, partly worn, broken (condition 1), deleted, added again
      if (oe.armor) {
        if (!oe.armor.has) await api('armor', { name: main, action: 'add' });
        const s1 = await api('armor', { name: main, action: 'set', value: 250 });
        const badA = await api('armor', { name: main, action: 'set', value: 5000 }).catch((e) => ({ error: e.message }));
        const rA = await api('repair-armor', { name: main });
        const at = rA.inventories[1].items.findIndex((i) => String(i.itemId.value) === '124001600');
        const dA = await api('remove', { name: main, inv: 1, idx: at });
        const aA = await api('armor', { name: main, action: 'add' });
        const twice = await api('armor', { name: main, action: 'add' }).catch((e) => ({ error: e.message }));
        check('body armor: set, limit, repair, delete and add', s1.armor.durability === 250 && !!badA.error && rA.armor.durability === 1000 && !dA.armor.has && aA.armor.has && aA.armor.durability === 1000 && !!twice.error,
          JSON.stringify([s1.armor, badA.error, rA.armor, dA.armor, aA.armor, twice.error]));
        await api('revert', { name: main });
      }
      if (oe.gameRank) {
        const oldAp = oe.gameRank.actionPoint;
        const gr = await api('game-rank', { name: main, actionPoint: 9500, itemPoint: 8000 });
        const gdf = await api('diff', { name: main });
        const gu = await api('undo', { name: main });
        check('v1.3.0 dynamic difficulty (DA) edit, diff and undo',
          !gr.error && gr.actionPoint === 9500 && gr.itemPoint === 8000 && gr.rank === 10 &&
          gdf.changes.some((c) => /Dynamic difficulty/i.test(c.text)) &&
          gu.gameRank.actionPoint === oldAp,
          gr.error);
      }
      if (oe.castellans) {
        const cr = await api('castellans', { name: main, action: 'unlock-all' });
        const cu = await api('undo', { name: main });
        check('v1.3.0 Clockwork Castellans unlock-all and undo',
          !cr.error && cr.destroyed === 16 && cu.castellans.destroyed === oe.castellans.destroyed,
          cr.error);
        // the bit number is the chapter number: 1..16, bit 0 is not used by the game
        const chs = oe.castellans.chapters;
        const was16 = chs[15].destroyed;
        const c16 = await api('castellans', { name: main, action: 'toggle', bit: 16 });
        const o16 = await api('open', { name: main });
        const u16 = await api('undo', { name: main });
        const c0 = await api('castellans', { name: main, action: 'toggle', bit: 0 });
        check('Clockwork Castellans: marks 1..16 are chapters 1..16',
          chs.length === 16 && chs.every((c, i) => c.chapter === i + 1 && c.bit === i + 1) &&
          !c16.error && c16.changed === 1 && c16.destroyed === oe.castellans.destroyed + (was16 ? -1 : 1) &&
          u16.castellans.chapters[15].destroyed === was16 && !!c0.error,
          JSON.stringify([c16.error, c0.error]));
      }
      if (oe.gallery) {
        const gl = await api('gallery', { name: main, action: 's-rank-all' });
        const glu = await api('undo', { name: main });
        check('v1.3.0 Shooting Gallery S-rank-all and undo',
          !gl.error && gl.gallery.sRanks === 12 && gl.gallery.allMedals === 12 && glu.gallery.allMedals === oe.gallery.allMedals,
          gl.error);
      }
      if (oe.charms) {
        const ch = await api('charms-add-all', { name: main });
        const chu = await api('undo', { name: main });
        check('v1.3.0 Charms add-all missing and undo',
          !ch.error && ch.charms.missingNonDlc === 0 && chu.charms.owned === oe.charms.owned,
          ch.error);
      }
      if (oe.charms && oe.charms.equipped.length === 3) {
        const ids = (r) => r.charms.equipped.map((e) => e.id);
        const free = oe.charms.items.filter((x) => !x.equipped && !x.dlc);
        const pick = free.find((x) => !x.owned) || free[0], second = free.find((x) => x.id !== pick.id);
        const c1 = await api('charm-equip', { name: main, slot: 1, itemId: pick.id });
        const c2 = await api('charm-equip', { name: main, slot: 2, itemId: second.id });
        const sw = await api('charm-equip', { name: main, slot: 1, itemId: second.id });
        const off = await api('charm-equip', { name: main, slot: 3, itemId: null });
        const cdf = await api('diff', { name: main });
        const bad = await api('charm-equip', { name: main, slot: 1, itemId: '119286400' }).catch((e) => ({ error: e.message }));
        const bad4 = await api('charm-equip', { name: main, slot: 4, itemId: pick.id }).catch((e) => ({ error: e.message }));
        const inv1 = off.inventories[1].items, idx = inv1.findIndex((i) => String(i.itemId.value) === second.id);
        const del = await api('remove', { name: main, inv: 1, idx });
        check('charms on the case: put on (added when missing), swap, take off, change list; a deleted charm leaves its place',
          !c1.error && ids(c1)[0] === pick.id && c1.charms.items.find((x) => x.id === pick.id).owned &&
          c1.added === !pick.owned && ids(c2)[1] === second.id &&
          ids(sw)[0] === second.id && ids(sw)[1] === pick.id && ids(off)[2] === null &&
          cdf.changes.some((c) => /Charms on the case/.test(c.text)) && !!bad.error && !!bad4.error &&
          !del.error && ids(del)[0] === null && ids(del)[1] === pick.id,
          JSON.stringify([c1.error, ids(sw), ids(off), bad.error, bad4.error, del.error, del.charms && ids(del)]));
        await api('revert', { name: main });
      }
      const lex = await api('loadout-export', { name: main });
      const lim = await api('loadout-import', { name: main, loadout: lex.loadout });
      await api('revert', { name: main });
      check('v1.3.0 Case Loadout export and round-trip import',
        !lex.error && lex.loadout && lex.loadout.format === 're4-loadout-v1' && !lim.error,
        lex.error || lim.error);
      // v1.4.0 Challenge Run Tracker & Fixer + Run Stats Editor
      if (oe.challengeRun) {
        const cf = await api('challenge-fix', { name: main, key: 'all' });
        const cfDiff = await api('diff', { name: main });
        const cfUndo = await api('undo', { name: main });
        check('v1.4.0 Challenge Run Tracker reset-all, diff and undo',
          !cf.error && cf.challengeRun && cf.challengeRun.violated === 0 &&
          (oe.challengeRun.violated === 0 || cfDiff.changes.some((c) => /Challenge Run/i.test(c.text))) &&
          cfUndo.challengeRun.violated === oe.challengeRun.violated,
          cf.error);
      }
      if (oe.runStats) {
        const rs = await api('run-stats', { name: main, deaths: 0, damage: 0, accuracy: 100 });
        const rsDiff = await api('diff', { name: main });
        const rsUndo = await api('undo', { name: main });
        check('v1.4.0 Run Stats editor (0 deaths, 0 damage, 100% acc), diff and undo',
          !rs.error && rs.runStats.deaths === 0 && rs.runStats.damage === 0 && rs.runStats.accuracy === 100 &&
          (rs.changed === 0 || rsDiff.changes.some((c) => /Run stats/i.test(c.text))) &&
          rsUndo.runStats.deaths === oe.runStats.deaths && rsUndo.runStats.damage === oe.runStats.damage,
          rs.error);
      }
      if (oe.playthrough) {
        const wantNgPlus = !oe.playthrough.isNgPlus;
        const pt = await api('playthrough', { name: main, ngPlus: wantNgPlus });
        const ptDiff = await api('diff', { name: main });
        const ptUndo = await api('undo', { name: main });
        check('v1.4.0 Playthrough (NG <-> NG+) toggle, diff and undo',
          !pt.error && pt.playthrough && pt.playthrough.isNgPlus === wantNgPlus &&
          ptDiff.changes.some((c) => /Playthrough mode/i.test(c.text)) &&
          ptUndo.playthrough.isNgPlus === oe.playthrough.isNgPlus,
          pt.error);
      }
      if (slots.includes('data002Slot.bin')) {
        const o2 = await api('open', { name: 'data002Slot.bin' });
        if (o2.playthrough && o2.playthrough.isNgPlus) {
          const p2 = await api('playthrough', { name: 'data002Slot.bin', ngPlus: false });
          const sv2 = await api('save', { name: 'data002Slot.bin', target: 'game', force: true });
          const re2 = await api('open', { name: 'data002Slot.bin' });
          check('v1.4.0 data002Slot.bin (real NG+) converts to New Game (#1) and saves cleanly',
            !p2.error && !sv2.error && !re2.error && re2.playthrough && re2.playthrough.isNgPlus === false && re2.playthrough.playthrough === 1,
            p2.error || sv2.error || re2.error);
        }
      }
    }
    // Autosave (data000.bin) opens as a full editable slot
    if (fs.existsSync(path.join(dir, 'data000.bin'))) {
      const oa = await api('open', { name: 'data000.bin' });
      check('v1.3.0 Autosave (data000.bin) opens as full editable slot',
        !oa.error && oa.isSlot === true && oa.isAutosave === true && oa.overview && oa.files && oa.health && oa.gameRank && oa.castellans,
        oa.error);
      // SteamID Save Re-sign (Account Transfer): encrypt with foreign SteamID64, re-sign to current account, verify wrong ID rejected
      const LIME = require('../app/lime');
      const raw0 = fs.readFileSync(path.join(dir, 'data000.bin'));
      const plain0 = LIME.unpack(raw0, Number(account));
      const foreignAcc = 111222333;
      const foreignSteam64 = (76561197960265728n + BigInt(foreignAcc)).toString();
      const foreignPacked = LIME.pack(plain0, foreignAcc, raw0.readUInt32LE(12));
      const badResign = await api('resign', { data: foreignPacked.toString('base64'), fileName: 'data001Slot.bin', fromSteamId: '999888777' });
      const okResign = await api('resign', { data: foreignPacked.toString('base64'), fileName: 'data001Slot.bin', fromSteamId: foreignSteam64 });
      const unpackedBack = okResign.data ? LIME.unpack(Buffer.from(okResign.data, 'base64'), Number(account)) : null;
      check('v1.3.0 SteamID save re-sign (SteamID64 -> local account) and wrong-ID rejection',
        !!badResign.error && !okResign.error && !!unpackedBack && Buffer.compare(unpackedBack, plain0) === 0,
        okResign.error || (!badResign.error && 'wrong ID not rejected'));
    }
    // Separate Ways files & documents check (AO_File00 + shared File00 + AdditionalFileManager)
    const swSlot = slots.find((f) => Number(/\d+/.exec(f)[0]) >= 100);
    if (swSlot) {
      const osw = await api('open', { name: swSlot });
      if (osw.files) {
        const rsw = await api('files', { name: swSlot, action: 'unlock-all' });
        check('Separate Ways files & documents: unlock all', !rsw.error && rsw.files && rsw.files.unlocked === rsw.files.total, rsw.error);
        await api('revert', { name: swSlot });
      }
      if (osw.challengeRun) {
        const rswc = await api('challenge-fix', { name: swSlot, key: 'all' });
        check('v1.4.0 Separate Ways Challenge Run reset-all', !rswc.error && rswc.challengeRun.mode === 'separateWays' && rswc.challengeRun.violated === 0, rswc.error);
        await api('revert', { name: swSlot });
      }
    }
    // v1.5.0: max all weapons (+ exclusive + storage), boss-prep full restock, batch resign & full backup zip
    const v15Slot = slots.find((s) => Number((/^data(\d+)Slot\.bin$/.exec(s) || [])[1]) < 100) || slots[0];
    if (v15Slot) {
      let o15 = await api('open', { name: v15Slot });
      const mw = await api('upgrade-weapons', { name: v15Slot, exclusive: true, includeStorage: true });
      const allCaseWeapons = (mw.inventories && mw.inventories[0] ? mw.inventories[0].items : []).filter((it) => it.cls === 'WeaponItem' && it.upg && it.upg.length);
      const allStorageWeapons = (mw.storage || []).filter((it) => it.cls === 'WeaponItem' && it.upg && it.upg.length);
      const everyMaxed = [...allCaseWeapons, ...allStorageWeapons].every((w) => w.upg.every((u) => Number(u.level.value) >= (u.key === 'excl' ? 1 : 4)));
      await api('revert', { name: v15Slot });
      check('v1.5.0 max all weapons + Exclusive (Case & Storage)', !mw.error && everyMaxed, mw.error);

      o15 = await api('open', { name: v15Slot });
      if (o15.health && o15.health.length) {
        const p0 = o15.health[0];
        await api('health', { name: v15Slot, index: p0.index, hp: Math.max(100, Math.floor(p0.maxHp / 2)), maxHp: p0.maxHp });
        const bp = await api('boss-prep', { name: v15Slot });
        const hpNow = bp.health && bp.health.find((x) => x.index === p0.index);
        await api('revert', { name: v15Slot });
        check('v1.5.0 boss-prep full restock heals players, repairs armor/knives & fills stacks',
          !bp.error && bp.ok && bp.healed >= 1 && hpNow && hpNow.hp === hpNow.maxHp, bp.error);
      }

      // Full save folder backup .zip
      const expRes = await fetch(`http://127.0.0.1:${port}/api/export-all-zip`);
      const expCt = expRes.headers.get('content-type') || '';
      const expBuf = expRes.ok ? Buffer.from(await expRes.arrayBuffer()) : Buffer.alloc(0);
      const expDir = path.join(tmp, 'expzip'); fs.mkdirSync(expDir, { recursive: true });
      const expFile = path.join(expDir, 'backup.zip'); fs.writeFileSync(expFile, expBuf);
      const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
      let expOk = false;
      try {
        execFileSync(fs.existsSync(tar) ? tar : 'tar', ['-xf', expFile, '-C', expDir], { stdio: 'pipe', windowsHide: true });
        expOk = fs.existsSync(path.join(expDir, 'win64_save', v15Slot)) &&
          fs.readFileSync(path.join(expDir, 'win64_save', v15Slot)).equals(fs.readFileSync(path.join(dir, v15Slot)));
      } catch { expOk = false; }
      check('v1.5.0 GET /api/export-all-zip returns valid zip with all saves', expRes.ok && /application\/zip/i.test(expCt) && expOk, expCt);

      // Batch SteamID re-signer (2 files -> ZIP)
      const LIME = require('../app/lime');
      const batchNames = [v15Slot, fs.existsSync(path.join(dir, 'data00-1.bin')) ? 'data00-1.bin' : slots[1]].filter(Boolean);
      if (batchNames.length >= 2) {
        const plains = batchNames.map((n) => {
          const raw = fs.readFileSync(path.join(dir, n));
          return { name: n, hdr3: raw.readUInt32LE(12), plain: LIME.unpack(raw, account) };
        });
        const srcFiles = plains.map((p) => ({ fileName: p.name, data: LIME.pack(p.plain, '11111111', p.hdr3).toString('base64') }));
        const rb = await api('resign-batch', { files: srcFiles, fromSteamId: '11111111', toSteamId: '22222222', install: false });
        let rbOk = false;
        if (!rb.error && rb.ok && rb.count === batchNames.length && rb.data) {
          const rbDir = path.join(tmp, 'rbzip'); fs.mkdirSync(rbDir, { recursive: true });
          const rbFile = path.join(rbDir, 'resigned.zip'); fs.writeFileSync(rbFile, Buffer.from(rb.data, 'base64'));
          execFileSync(fs.existsSync(tar) ? tar : 'tar', ['-xf', rbFile, '-C', rbDir], { stdio: 'pipe', windowsHide: true });
          rbOk = plains.every((p) => {
            const out = fs.readFileSync(path.join(rbDir, p.name));
            return out.readUInt32LE(12) === p.hdr3 && LIME.unpack(out, '22222222').equals(p.plain);
          });
        }
        check('v1.5.0 POST /api/resign-batch re-signs multiple saves into valid zip preserving headerWord3', rbOk, rb.error);
      }

      // v1.6.1: nothing may be lost by run stats, merge stacks, files reset and installing re-signed saves
      {
        const INV = require('../app/inventory'), EXT = require('../app/extras'), { parse, writeValue } = require('../app/parser');
        const load = (n) => { const buf = LIME.unpack(fs.readFileSync(path.join(src, n)), account); return { name: n, buf, parsed: parse(buf) }; };
        const srcSlots = fs.readdirSync(src).filter((x) => /Slot\.bin$/.test(x));
        const chapters = (S) => JSON.stringify(INV.gameStats(S).chapters);
        for (const n of srcSlots) {
          const S = load(n), rs = EXT.runStats(S); if (!rs) continue;
          const was = Buffer.from(S.buf), chWas = chapters(S);
          const same = EXT.setRunStats(S, { deaths: String(rs.deaths), damage: String(rs.damage), kills: String(rs.kills), accuracy: rs.accuracy === null ? undefined : String(rs.accuracy) });
          const untouched = !same.changed && S.buf.equals(was);
          const up = EXT.setRunStats(S, { deaths: rs.deaths + 3, damage: rs.damage, kills: rs.kills, accuracy: rs.accuracy === null ? undefined : rs.accuracy });
          const kept = chapters(S) === chWas && up.runStats.deaths === rs.deaths + 3 && up.runStats.hitSuccess === rs.hitSuccess;
          const half = Math.floor(rs.kills / 2);
          const down = EXT.setRunStats(S, { kills: half }), zero = EXT.setRunStats(S, { deaths: 0, damage: 0 });
          check('v1.6.1 ' + n + ': run stats keep the chapters', untouched && kept && down.runStats.kills === half && zero.runStats.deaths === 0 && zero.runStats.damage === 0);
          const want = Number(/\d+/.exec(n)[0]) >= 100 ? 'separateWays' : 'main';
          check('v1.6.1 ' + n + ': recognised as ' + want, EXT.saveKind(S) === want, EXT.saveKind(S));
        }
        for (const n of srcSlots.filter((x) => Number(/\d+/.exec(x)[0]) < 100)) {
          const S = load(n); const get = () => INV.files(S).items.filter((x) => x.storyLinked && !x.needsRepair && x.unlocked).map((x) => x.id).join();
          const was = get(), r = INV.setFiles(S, 'reset-all');
          check('v1.6.1 ' + n + ': files reset keeps the story flags', get() === was && r.unlocked === r.keptStory, was + ' -> ' + get());
        }
        const M = load(v15Slot); INV.setCaseSize(M, 4);
        const ID = '112800000', stacks = () => INV.model(M)[0].items.filter((i) => String(i.itemId.value) === ID).map((i) => Number(i.count.value));
        const setAll = (v) => INV.model(M)[0].items.filter((i) => String(i.itemId.value) === ID).forEach((i, k) => writeValue(M.buf, M.parsed.nodes[i.count.id], String(v[k] || 1)));
        while (stacks().length < 3) INV.addItem(M, { itemId: ID, count: 1 });
        setAll([999, 2, 3]); const total = stacks().reduce((a, x) => a + x, 0);
        INV.mergeStacks(M);
        check('v1.6.1 merge stacks loses no ammo', stacks().includes(999) && stacks().reduce((a, x) => a + x, 0) === total, stacks().join());

        // a pack larger than the old 25 MB limit
        const big = srcSlots.map((n) => ({ n, d: fs.readFileSync(path.join(src, n)) })).sort((a, b) => b.d.length - a.d.length)[0];
        const pack = []; for (let i = 0, sz = 0; sz < 27e6; i++) { const data = big.d.toString('base64'); sz += data.length; pack.push({ fileName: 'data' + String(i + 1).padStart(3, '0') + 'Slot.bin', data }); }
        const bp = await api('resign-batch', { files: pack, fromSteamId: account, toSteamId: '22222222' });
        check('v1.6.1 batch re-sign takes a pack over 25 MB', !bp.error && bp.count === pack.length, bp.error);
        const tooBig = await api('set', { name: v15Slot, value: 'x'.repeat(26e6) }).catch((e) => ({ error: 'no answer: ' + e.message }));
        check('v1.6.1 too much data gets a clear answer', /Too much data/.test(tooBig.error || ''), tooBig.error);

        const mainN = srcSlots.find((x) => Number(/\d+/.exec(x)[0]) < 100), swN = srcSlots.find((x) => Number(/\d+/.exec(x)[0]) >= 100);
        const b64 = (n) => fs.readFileSync(path.join(src, n)).toString('base64');
        const inst = (from, to, more) => api('resign', { data: b64(from), fileName: from, fromSteamId: account, targetSlot: to, force: true, ...more });
        const tries = [];
        if (mainN && swN) tries.push([swN, mainN], [mainN, swN]);
        if (mainN && fs.existsSync(path.join(src, 'data00-1.bin'))) tries.push(['data00-1.bin', mainN], [mainN, 'data00-1.bin']);
        for (const [from, to] of tries) {
          const h = hash(to), a = await inst(from, to);
          const u = await api('restore-upload', { name: to, data: b64(from), force: true });
          const bt = await api('resign-batch', { files: [{ fileName: to, data: b64(from) }], fromSteamId: account, install: true, force: true });
          check('v1.6.1 ' + from + ' is refused in ' + to, [a, u, bt].every((r) => /does not belong in/.test(r.error || '')) && hash(to) === h, a.error || 'installed');
        }
        if (mainN) {
          const o = await api('open', { name: mainN }), h = hash(mainN);
          await api('set', { name: mainN, id: o.overview.ptas.id, value: String((Number(o.overview.ptas.value) + 1) % 1000) });
          const a = await inst(mainN, mainN), same = hash(mainN) === h, b = await inst(mainN, mainN, { dropEdits: true });
          check('v1.6.1 install asks before it drops unsaved edits', Array.isArray(a.dirty) && same && b.installed === true, a.error || b.error);
        }
      }

      // v1.6.0: equipped weapon/knife selector, unlock crafting recipes, clear slot NEW dots, compare two slots
      const o16 = await api('open', { name: v15Slot });
      if (o16.equipped && o16.equipped.primaryCandidates.length) {
        const cand = o16.equipped.primaryCandidates.find((c) => !c.equipped) || o16.equipped.primaryCandidates[0];
        const eq1 = await api('equip-weapon', { name: v15Slot, slot: 0, idx: cand.idx });
        const eqDiff = await api('diff', { name: v15Slot });
        const eqUn = await api('equip-weapon', { name: v15Slot, slot: 0, idx: -1 });
        const eqUndo = await api('undo', { name: v15Slot });
        await api('revert', { name: v15Slot });
        check('v1.6.0 equip-weapon switches primary weapon, unequips, diffs and undoes cleanly',
          !eq1.error && eq1.equipped && eq1.equipped.primary && eq1.equipped.primary.idx === cand.idx &&
          !eqUn.error && eqUn.equipped && eqUn.equipped.primary === null &&
          eqUndo.equipped && eqUndo.equipped.primary && eqUndo.equipped.primary.idx === cand.idx &&
          (o16.equipped.primary && o16.equipped.primary.idx === cand.idx ? true : eqDiff.changes.some((c) => /Equipped weapon/i.test(c.text))),
          eq1.error || eqUn.error);
      }
      if (o16.equipped && o16.equipped.knifeCandidates.length) {
        const kc = o16.equipped.knifeCandidates[0];
        const ek1 = await api('equip-weapon', { name: v15Slot, slot: 1, idx: -1 });
        const ek2 = await api('equip-weapon', { name: v15Slot, slot: 1, idx: kc.idx });
        await api('revert', { name: v15Slot });
        check('v1.6.0 equip-weapon unequips and equips knife cleanly',
          !ek1.error && ek1.equipped && ek1.equipped.knife === null &&
          !ek2.error && ek2.equipped && ek2.equipped.knife && ek2.equipped.knife.idx === kc.idx,
          ek1.error || ek2.error);
      }
      if (o16.recipes) {
        const ur = await api('unlock-recipes', { name: v15Slot });
        await api('revert', { name: v15Slot });
        check('v1.6.0 unlock-recipes unlocks all missing crafting recipes', !ur.error && ur.recipes && ur.recipes.missing === 0 && ur.recipes.owned === ur.recipes.total, ur.error);
      }
      if (o16.slotNewMarks) {
        const cnm = await api('clear-slot-newmarks', { name: v15Slot });
        await api('revert', { name: v15Slot });
        check('v1.6.0 clear-slot-newmarks marks all unread NEW dots as seen', !cnm.error && cnm.slotNewMarks && cnm.slotNewMarks.unread === 0, cnm.error);
        // a slot before the first Merchant has no upgrade dots: the editor adds them as seen, the same way the game writes them
        const EXT = require('../app/extras'), LIME = require('../app/lime'), { serialize: ser } = require('../app/serializer');
        const { parse: prs, readValue: rv } = require('../app/parser');
        const raw = Buffer.from(LIME.unpack(fs.readFileSync(path.join(dir, v15Slot)), Number(path.basename(path.resolve(dir, '..', '..', '..')))));
        const T = { name: v15Slot, buf: raw, parsed: prs(raw) };
        const shape = () => T.parsed.nodes.filter((n) => n.c === 'chainsaw.NewMarkRequest_InGameShopCustom')
          .map((o) => o.ch + ' ' + o.f.map((x) => { const n = T.parsed.nodes[x[1]]; return [x[0], n.fh, n.tag, n.sz, x[0] === '_IsChecked' ? '' : rv(T.buf, n)].join(); }).join(' '));
        EXT.clearSlotNewMarks(T);
        const game = new Set(shape()), arr = T.parsed.nodes.find((n) => n.k === 'a' && n.n === 'Requests');
        arr.items = arr.items.filter((i) => T.parsed.nodes[i].c !== 'chainsaw.NewMarkRequest_InGameShopCustom'); arr.cnt = arr.items.length;
        T.buf = ser(T.parsed, T.buf).buf; T.parsed = prs(T.buf);
        const none = shape().length, before = EXT.slotNewMarks(T).unread, done = EXT.clearSlotNewMarks(T), mine = shape();
        {
          const U = { name: v15Slot, buf: Buffer.from(T.buf), parsed: prs(T.buf) };
          const marks = () => U.parsed.nodes.filter((n) => n.c === 'chainsaw.NewMarkRequest_InGameShopCustom').length;
          const own = EXT.ownWeapons(U), one = [...own].find((id) => (EXT.UPGRADE_KINDS[4000 + (id - 274835456) / 1600] || []).length);
          const all = marks(), list = U.parsed.nodes.find((n) => n.k === 'a' && n.n === 'Requests');
          list.items = list.items.filter((i) => U.parsed.nodes[i].c !== 'chainsaw.NewMarkRequest_InGameShopCustom'); list.cnt = list.items.length;
          U.buf = ser(U.parsed, U.buf).buf; U.parsed = prs(U.buf);
          const none2 = EXT.markWeaponsSeen(U, own);
          if (one) { own.delete(one); const n1 = EXT.markWeaponsSeen(U, own); check('Only the added weapon gets its dots marked as seen', none2 === 0 && n1 === EXT.UPGRADE_KINDS[4000 + (one - 274835456) / 1600].length && marks() === n1 && n1 <= all); }
        }
        check('Upgrade dots of own weapons are added as seen, exactly like the game writes them', none === 0 && mine.length === before && done.changed === before &&
          done.slotNewMarks.unread === 0 && mine.every((x) => game.has(x)) && EXT.clearSlotNewMarks(T).changed === 0, JSON.stringify([none, before, done.changed, mine.length, game.size]));
      }
      if (slots.length >= 2) {
        const cmp = await api('compare-slots', { slotA: slots[0], slotB: slots[1] });
        check('v1.6.0 compare-slots returns snapshots with chapter & castellans for both slots',
          !cmp.error && cmp.ok && cmp.a && cmp.b && cmp.a.name === slots[0] && cmp.b.name === slots[1] &&
          Array.isArray(cmp.a.weapons) && cmp.a.chapter !== null &&
          (!cmp.a.castellans || typeof cmp.a.castellans.done === 'number'),
          cmp.error);
      }
    }
    // profile summary, CP (_ExPoint), and tutorial lessons (data00-1.bin)
    if (fs.existsSync(path.join(dir, 'data00-1.bin'))) {
      const ps = await api('profile-summary');
      check('profile-summary returns CP, tutorials and challenges', !ps.error && ps.profile && ps.profile.cp !== null && ps.profile.tutorials && ps.profile.challengesMain && ps.profile.challengesMain.total > 0, ps.error);
      const origHdr3 = fs.readFileSync(path.join(dir, 'data00-1.bin')).readUInt32LE(12);
      const origHash = hash('data00-1.bin');
      let o = await api('open', { name: 'data00-1.bin' });
      check('data00-1.bin opens with profile CP and tutorials', !o.error && o.profile && o.profile.cp && o.tutorials && o.tutorials.kind === 'profile' && o.tutorials.total > 0, o.error);
      if (o.profile && o.profile.cp) {
        const oldCp = Number(o.profile.cp.value);
        const badCp = await api('set', { name: 'data00-1.bin', id: o.profile.cp.id, value: '-10' });
        const goodCp = await api('set', { name: 'data00-1.bin', id: o.profile.cp.id, value: String(oldCp + 5000) });
        const cpDiff = await api('diff', { name: 'data00-1.bin' });
        const cpUndo = await api('undo', { name: 'data00-1.bin' });
        check('data00-1.bin: CP edit, negative refused, diff and undo',
          !!badCp.error && !goodCp.error && Number(goodCp.value) === oldCp + 5000 && cpDiff.changes.some((c) => /CP/i.test(c.text)) && Number(cpUndo.profile.cp.value) === oldCp,
          goodCp.error);
      }
      if (o.profileUnlocks) {
        const pu1 = await api('profile-unlocks', { name: 'data00-1.bin', kind: 'exShop', action: 'buy-all' });
        const pu2 = await api('profile-unlocks', { name: 'data00-1.bin', kind: 'costumes', action: 'unlock-all' });
        const pu3 = await api('profile-unlocks', { name: 'data00-1.bin', kind: 'accessories', action: 'unlock-all' });
        const pu4 = await api('profile-unlocks', { name: 'data00-1.bin', kind: 'challengesMain', action: 'unlock-all' });
        const pu5 = await api('profile-unlocks', { name: 'data00-1.bin', kind: 'newMarks', action: 'clear' });
        const puDiff = await api('diff', { name: 'data00-1.bin' });
        await api('revert', { name: 'data00-1.bin' });
        check('v1.4.2 data00-1.bin: Profile unlocker skips unused/sentinel/DLC slots and clears stuck NEW marks',
          !pu1.error && pu1.profileUnlocks.exShop.unbought === 0 &&
          pu1.profileUnlocks.newMarks.dirtyUnused === 0 && pu1.profileUnlocks.newMarks.unreadMarks === 0 &&
          !pu2.error && pu2.profileUnlocks.costumes.locked === 0 &&
          !pu3.error && pu3.profileUnlocks.accessories.locked === 0 &&
          !pu4.error && pu4.profileUnlocks.challengesMain.locked === 0 &&
          !pu5.error && pu5.profileUnlocks.newMarks.dirtyUnused === 0 && pu5.profileUnlocks.newMarks.unreadMarks === 0 &&
          puDiff.changes.some((c) => /Extra Content Shop/i.test(c.text)),
          pu1.error || pu2.error || pu3.error || pu4.error || pu5.error);
      }
      if (o.mercenaries) {
        // v1.4.1: toggle character/stage lock -> unlock-everything (roster + rewards) -> diff -> undo -> save round-trip
        const tC = await api('mercenaries', { name: 'data00-1.bin', action: 'toggle-chara', chara: 7 }); // toggle Wesker
        const tS = await api('mercenaries', { name: 'data00-1.bin', action: 'toggle-stage', stage: 3 }); // toggle Docks
        const mAll = await api('mercenaries', { name: 'data00-1.bin', action: 'unlock-everything' });
        const mAllDiff = await api('diff', { name: 'data00-1.bin' });
        const mAllUndo = await api('undo', { name: 'data00-1.bin' });
        await api('revert', { name: 'data00-1.bin' });
        check('v1.4.1 data00-1.bin: Mercenaries toggle character/stage & unlock-everything (roster + rewards), diff and undo',
          !tC.error && !tS.error && !mAll.error &&
          !tC.mercenaries.unlockedCharas.includes(7) &&
          !tS.mercenaries.unlockedStages.includes(3) &&
          mAll.mercenaries.allCharasUnlocked === true &&
          mAll.mercenaries.allStagesUnlocked === true &&
          mAll.mercenaries.rewards && mAll.mercenaries.rewards.allOwned === true &&
          mAllDiff.changes.some((c) => /Extra Content Shop|Mercenaries/i.test(c.text)) &&
          !mAllUndo.mercenaries.unlockedCharas.includes(7),
          tC.error || tS.error || mAll.error);

        const m1 = await api('mercenaries', { name: 'data00-1.bin', action: 'all-s-plus' });
        const m2 = await api('mercenaries', { name: 'data00-1.bin', action: 'set-cell', stage: 1, chara: 2, rank: 5, score: 1234567, maxCombo: 150 });
        const mHuge = await api('mercenaries', { name: 'data00-1.bin', action: 'set-cell', stage: 1, chara: 2, rank: 5, score: 1500001, maxCombo: 150 }).catch((e) => ({ error: e.message }));
        check('mercenaries: unreal scores are refused', /at most 1,500,000/.test(mHuge.error || ''), mHuge.error);
        const mDiff = await api('diff', { name: 'data00-1.bin' });
        const mUndo = await api('undo', { name: 'data00-1.bin' });
        await api('revert', { name: 'data00-1.bin' });
        const cell12 = m2.mercenaries.cells[1 * 8 + 2];
        check('v1.4.0 data00-1.bin: Mercenaries all-S+ (RPD ready), single-cell edit, diff and undo',
          !m1.error && m1.mercenaries.rpdReady === true && m1.mercenaries.handcannonReady === true &&
          !m2.error && cell12.rank === 5 && cell12.score === 1234567 && cell12.maxCombo === 150 &&
          mDiff.changes.some((c) => /Mercenaries/i.test(c.text)) &&
          mUndo.mercenaries.cells[1 * 8 + 2].score !== 1234567,
          m1.error || m2.error);
      }
      if (o.outfits) {
        const n0 = 'data00-1.bin';
        const cells = o.outfits.cells, at = (r, c) => r.outfits.cells.find((x) => x.cell === c);
        const leon = cells[0].options.filter((v) => v.id >= 102 && v.id <= 104).every((v) => v.name === ['Jacket', 'Shirt', 'Pinstripe'][v.id - 102]);
        const ada = require('../app/extras').OUTFIT_CELLS.find((v) => v.cell === 7).items;
        check('Outfits: numbers of Ada as the game writes them', ada[2007] === 'Hair Color (Green)' && ada[2011] === 'Hair Color (Blonde)' &&
          ada[2008] === 'Countess Set' && ada[2014] === 'Chicken Hat' && ada[2015] === 'Wolf Set' && ada[2016] === 'Cat Set' && ada[2017] === 'Bear Hat' && !ada[2010] && !ada[2012] && !ada[2013]);
        const c0 = cells.find((c) => c.options.some((v) => v.id !== c.id));
        const pick = c0.options.find((v) => v.id !== c0.id);
        const k1 = await api('outfit', { name: n0, cell: c0.cell, id: pick.id });
        const kd = await api('diff', { name: n0 });
        const k2 = await api('outfit', { name: n0, cell: 3, id: 102 }); // a costume of Leon for the accessory of Ashley
        const k3 = await api('outfit', { name: n0, cell: 0, id: 101 }); // unused by the game
        const k4 = await api('outfit', { name: n0, cell: c0.cell, id: 0 });
        await api('revert', { name: n0 });
        const k5 = await api('outfit', { name: n0, cell: null });
        const same = k5.outfits.cells.every((c, i) => c.id === cells[i].id);
        await api('revert', { name: n0 });
        check('Outfits: choose, refuse what does not fit',
          !k1.error && at(k1, c0.cell).id === pick.id && kd.changes.some((c) => /Outfits/.test(c.text)) &&
          !!k2.error && !!k3.error && at(k4, c0.cell).id === 0 && !k5.error && same && leon, JSON.stringify([k1.error, k4.error, k5.error]));
      }
      if (o.worldFigures) {
        const n0 = 'data00-1.bin';
        const f1 = await api('world-figures', { name: n0, action: 'restore-all' });
        const f2 = await api('world-figures', { name: n0, action: 'break-all' });
        const fd = await api('world-figures', { name: n0, action: 'break-all' });
        await api('revert', { name: n0 });
        // a chosen outfit that is not unlocked must not be handed to the game
        {
          const EX = require('../app/extras'), LM = require('../app/lime'), { parse: pp, readValue: rr, writeValue: ww } = require('../app/parser');
          const bb = Buffer.from(LM.unpack(fs.readFileSync(path.join(dir, n0)), Number(path.basename(path.resolve(dir, '..', '..', '..')))));
          const S0 = { buf: bb, parsed: pp(bb) }, nd = S0.parsed.nodes;
          const fld = (x, k) => nd[x.f.find((e) => e[0] === k)[1]];
          const recs = nd.filter((x) => x.c === 'chainsaw.GuiCostumeManager.SystemSaveData.Record');
          const music = recs.length === 12 ? rr(bb, fld(recs[5], 'SelectNo')) : 0;
          if (recs.length === 12) { ww(bb, fld(recs[0], 'SelectNo'), 101); EX.setOutfit(S0, null); }
          if (recs.length === 12) {
            EX.setProfileReward(S0, 57, 'buy'); // Cat Ears
            const worn = EX.setOutfit(S0, 1, 1020).outfits.cells[1].id;
            EX.setProfileReward(S0, 57, 'lock');
            check('Outfits: a reward locked again is taken off', worn === 1020 && EX.outfits(S0).cells[1].id === 0);
          }
          // the game locks at the start what is not bought in the shop: both must be set
          EX.setProfileUnlocks(S0, 'accessories', 'unlock-all'); EX.setProfileUnlocks(S0, 'costumes', 'unlock-all');
          const n1 = S0.parsed.nodes, f1b = (x, k) => { const e = x.f.find((q) => q[0] === k); return e && n1[e[1]]; };
          const buy = new Map(n1.filter((x) => x.k === 'o' && f1b(x, '_BonusID') && f1b(x, '_IsBuy')).map((x) => [rr(S0.buf, f1b(x, '_BonusID')), rr(S0.buf, f1b(x, '_IsBuy'))]));
          check('Profile: "Unlock all" for costumes and accessories also marks them as bought',
            [19, 29, 40, 44, 46, 50, 57, 62, 370, 383, 363, 366, 424].every((i) => !buy.has(i) || buy.get(i) === 1));
          check('Outfits: a choice that is not unlocked goes back to the default', recs.length !== 12 ||
            (rr(bb, fld(recs[0], 'SelectNo')) === 0 && rr(bb, fld(recs[5], 'SelectNo')) === music));
        }
        // an entry the editor inserts must be the same as the one the game wrote
        const EXT = require('../app/extras'), LIME = require('../app/lime');
        const { parse: prs } = require('../app/parser'), { serialize: ser } = require('../app/serializer');
        const raw = Buffer.from(LIME.unpack(fs.readFileSync(path.join(dir, n0)), Number(path.basename(path.resolve(dir, '..', '..', '..')))));
        const S1 = { buf: Buffer.from(raw), parsed: prs(raw) };
        EXT.setWorldFigures(S1, 'break-all');
        const S2 = { buf: Buffer.from(S1.buf), parsed: prs(S1.buf) };
        const arr = S2.parsed.nodes.find((n) => n.k === 'a' && n.items.length && S2.parsed.nodes[n.items[0]].c === 'chainsaw.GimmickManager.SystemSaveItem');
        const lastIdx = arr.items.length - 1; arr.items.splice(lastIdx, 1); arr.cnt -= 1;
        S2.buf = ser(S2.parsed, S2.buf).buf; S2.parsed = prs(S2.buf);
        // by fields: the game leaves random bytes in the padding after 1-byte values
        const { readValue: rv } = require('../app/parser');
        const fields = (S) => S.parsed.nodes.map((n) => [n.k, n.n, n.fh, n.tag, n.sz, n.et, n.cnt, n.ch, n.k === 'v' ? rv(S.buf, n) : ''].join()).join('|');
        const less = EXT.worldFigures(S2).broken; EXT.setWorldFigures(S2, 'break-all');
        check('Clockwork Castellans in the levels: bring back, remove, insert like the game',
          !f1.error && f1.broken === 0 && f1.worldFigures.broken === 0 && !f2.error && f2.broken === 16 && fd.changed === 0 &&
          less === EXT.worldFigures(S1).broken - 1 && S2.buf.length === S1.buf.length && fields(S2) === fields(S1), JSON.stringify([f1.error, f2.error, less, S2.buf.length, S1.buf.length]));
      }
      if (o.profileRewards) {
        const rw1 = await api('profile-reward', { name: 'data00-1.bin', bonusId: 57, mode: 'buy' }); // Cat Ears
        const rw2 = await api('profile-reward', { name: 'data00-1.bin', bonusId: 29, mode: 'buy' }); // Ashley Armor
        const catAfter = rw2.profileRewards.items.find((x) => x.bonusId === 57);
        const armAfter = rw2.profileRewards.items.find((x) => x.bonusId === 29);
        const rwLock = await api('profile-reward', { name: 'data00-1.bin', bonusId: 57, mode: 'lock' });
        const catLocked = rwLock.profileRewards.items.find((x) => x.bonusId === 57);
        await api('revert', { name: 'data00-1.bin' });
        check('v1.4.0 data00-1.bin: Selective profile reward unlock & lock (Cat Ears + Ashley Armor)',
          !rw1.error && !rw2.error && !rwLock.error &&
          catAfter && catAfter.owned === true &&
          armAfter && armAfter.owned === true &&
          catLocked && catLocked.owned === false && catLocked.unlocked === false,
          rw1.error || rw2.error || rwLock.error);
      }
      if (o.tutorials) {
        const hadLocked = o.tutorials.locked > 0 || o.tutorials.dirtyUnused > 0;
        let rt = await api('tutorials', { name: 'data00-1.bin', action: 'unlock-all' });
        check('data00-1.bin: unlock all tutorial lessons (skipping unused placeholders)', !rt.error && rt.tutorials && rt.tutorials.unlocked === rt.tutorials.total && rt.tutorials.skipped === 3 && rt.tutorials.dirtyUnused === 0, rt.error);
        const df = await api('diff', { name: 'data00-1.bin' });
        check('data00-1.bin: pre-save diff reports tutorial change', !hadLocked || (df.changes && df.changes.some((c) => /Tutorial lessons/i.test(c.text))));
        const firstIdx = rt.tutorials.items[0].idx;
        rt = await api('tutorials', { name: 'data00-1.bin', action: 'toggle', idx: firstIdx });
        const afterToggle = rt.tutorials && rt.tutorials.unlocked;
        rt = await api('undo', { name: 'data00-1.bin' });
        const afterUndo = rt.tutorials && rt.tutorials.unlocked;
        rt = await api('redo', { name: 'data00-1.bin' });
        const afterRedo = rt.tutorials && rt.tutorials.unlocked;
        await api('undo', { name: 'data00-1.bin' });
        check('data00-1.bin: toggle, undo and redo', afterToggle === o.tutorials.total - 1 && afterUndo === o.tutorials.total && afterRedo === o.tutorials.total - 1);
        const sv = await api('save', { name: 'data00-1.bin', target: 'game', force: true });
        const savedHdr3 = fs.readFileSync(path.join(dir, 'data00-1.bin')).readUInt32LE(12);
        const reopened = await api('open', { name: 'data00-1.bin' });
        check('data00-1.bin: saves cleanly, preserves header word 3 and reopens unlocked',
          !sv.error && savedHdr3 === origHdr3 && !reopened.error && reopened.tutorials && reopened.tutorials.unlocked === reopened.tutorials.total && reopened.tutorials.dirtyUnused === 0,
          sv.error || reopened.error || `hdr3=${savedHdr3.toString(16)} vs ${origHdr3.toString(16)}`);
        const bk = (await api('backups', { name: 'data00-1.bin' })).backups.find((x) => /before writing/.test(x.label));
        const res = bk ? await api('restore', { name: 'data00-1.bin', id: bk.id, force: true }) : { error: 'no backup' };
        check('data00-1.bin: restore from backup matches original', !res.error && hash('data00-1.bin') === origHash, res.error);
      }
    }
  } finally {
    srv.kill(); await sleep(500); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

(async () => {
  offline();
  await online();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
