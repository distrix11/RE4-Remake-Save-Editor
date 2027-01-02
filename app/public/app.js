'use strict';
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
let cfg = null, cur = null, data = null, tab = 'money';
const savedView = () => { try { return localStorage.getItem('re4-inv-view') === 'list' ? 'list' : '3d'; } catch { return '3d'; } }; // the Case view comes first; the choice is remembered
const ui = { inv: 0, q: '', cat: 'all', sort: 'game', dir: 1, view: savedView(), sel: null, upg: {}, questFilter: 'all', tutFilter: 'all', fileCat: 'all', fileFilter: 'all' };
const DIRTY_ROUTES = new Set(['quick-slot', 'to-storage', 'from-storage', 'lib-to-storage', 'gem', 'gems', 'gems-all', 'set', 'add', 'remove', 'dup', 'move', 'swap', 'sort', 'case-skin', 'case-size', 'upgrade', 'upgrade-all', 'add-weapon', 'quest-complete']); // repair-knives, fill-stacks, merge-stacks report "dirty" only when they change something
const LS = 'RE4_item_names';
const userNames = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();
const summaries = {};
let profileSum = null;
let pendingSet = Promise.resolve();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Number(n).toLocaleString(I18N.locale());
const fmtSize = (n) => { n = Number(n) || 0; return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB'; };
async function api(path, body) {
  const r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  if (DIRTY_ROUTES.has(path) && data) { data.dirty = true; updateDirty(); }
  if (['repair-knives', 'repair-armor', 'difficulty', 'play-time', 'save-count', 'fill-stacks', 'upgrade-weapons', 'tutorials', 'files', 'health', 'armor', 'game-rank', 'castellans', 'world-figures', 'outfit', 'gallery', 'charms-add-all', 'charm-equip', 'merchant-upgrades', 'profile-unlocks', 'profile-reward', 'challenge-fix', 'run-stats', 'playthrough', 'mercenaries', 'loadout-import'].includes(path) && j.changed && data) { data.dirty = true; updateDirty(); }
  if (path === 'merge-stacks' && (j.merged || j.removed) && data) data.dirty = true;
  if (j.undo !== undefined && data) data.undo = j.undo;
  if (j.redo !== undefined && data) data.redo = j.redo;
  if ((j.undo !== undefined || j.redo !== undefined) && data) updateDirty();
  return j;
}
let tt;
function toast(msg, kind) {
  const t = $('#toast'); t.textContent = msg; t.className = (kind || '') + ' show';
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), kind === 'err' ? 9000 : 4500);
}
const hm = (mins) => Math.floor(mins / 60) + ' ' + t('hoursShort') + ' ' + (mins % 60) + ' ' + t('minsShort');
const hours = (us) => { const s = Math.floor(Number(us) / 1e6); return hm(Math.floor(s / 60)); };
const slotTitle = (n) => {
  const m = /^data(\d+)Slot\.bin$/.exec(n);
  if (m) return t('slotN', { n: m[1] });
  if (n === 'data00-1.bin') return typeof t === 'function' ? t('fileProfileSettings') : 'Profile & settings';
  if (n === 'data000.bin') return typeof t === 'function' ? t('fileAutosave') : 'Autosave (service)';
  return n;
};
const itemName = (it) => userNames[it.itemId.value] || it.name;
const catRank = (c) => { const k = Object.keys(cfg.categories).indexOf(c); return k < 0 ? 99 : k; }; // unknown things last
const catName = (c) => (c === 'key' ? t('invKeys') : c === 'treasure' ? t('invTreasures') : t('cat_' + (c && cfg.categories[c] ? c : 'other')));

function setButtons() { const on = !!(data && cur); $('#bMore').disabled = !on; for (const id of ['bRevert', 'bCheckpoint', 'bRestore', 'bOut', 'bGame']) if ($('#' + id)) $('#' + id).disabled = !on;
  $('#bCopy').disabled = !(on && /^data\d{3}Slot\.bin$/.test(cur)); updateDirty(); }
// ---- undo / redo (buttons and Ctrl+Z / Ctrl+Y); a text field keeps its own Ctrl+Z
let undoBusy = false;
async function undo() {
  if (undoBusy || !data || !cur || !data.undo) return;
  undoBusy = true;
  try { const r = await api('undo', { name: cur }); applyFresh(r); ui.sel = null; setButtons(); render(); toast(r.nothing ? t('toastNothingUndo') : t('toastUndone') + (r.undo ? ' (' + r.undo + ')' : ''), 'ok'); }
  catch (e) { toast(e.message, 'err'); } finally { undoBusy = false; }
}
async function redo() {
  if (undoBusy || !data || !cur || !data.redo) return;
  undoBusy = true;
  try { const r = await api('redo', { name: cur }); applyFresh(r); ui.sel = null; setButtons(); render(); toast(r.nothing ? t('toastNothingRedo') : t('toastRedone') + (r.redo ? ' (' + r.redo + ')' : ''), 'ok'); }
  catch (e) { toast(e.message, 'err'); } finally { undoBusy = false; }
}
// ---- questions in the editor's own window (instead of the plain Windows box)
// ask() resolves to the id of the pressed button, or null (Esc, a click outside). sure() is a yes/no question.
function ask({ title, text, buttons }) {
  return new Promise((done) => {
    const m = document.createElement('div'); m.className = 'modal on ask';
    const d = document.createElement('div'); d.className = 'dlg'; d.style.width = 'min(540px,100%)';
    d.innerHTML = '<header><h3 style="margin:0">' + esc(title || t('confirmTitle')) + '</h3></header><div class="body"><p style="margin:0;white-space:pre-line;line-height:1.5">' + esc(text) + '</p></div>';
    const f = document.createElement('footer'); f.append(Object.assign(document.createElement('span'), { className: 'sp' }));
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } };
    const end = (v) => { document.removeEventListener('keydown', key, true); m.remove(); done(v); };
    for (const b of buttons) { const el = document.createElement('button'); el.textContent = b.label; if (b.kind) el.className = b.kind; el.onclick = () => end(b.id); f.append(el); }
    d.append(f); m.append(d); m.onclick = (e) => { if (e.target === m) end(null); };
    document.addEventListener('keydown', key, true); document.body.append(m);
    (f.querySelector('button.pri') || f.lastChild).focus();
  });
}
function askPrompt({ title, text, value, ok }) {
  return new Promise((done) => {
    const m = document.createElement('div'); m.className = 'modal on ask';
    const d = document.createElement('div'); d.className = 'dlg'; d.style.width = 'min(480px,100%)';
    d.innerHTML = '<header><h3 style="margin:0">' + esc(title || '') + '</h3></header><div class="body"><p style="margin:0 0 10px;line-height:1.45">' + esc(text || '') + '</p></div>';
    const inp = document.createElement('input'); inp.value = value || ''; d.querySelector('.body').append(inp);
    const f = document.createElement('footer'); f.append(Object.assign(document.createElement('span'), { className: 'sp' }));
    const cancel = document.createElement('button'); cancel.textContent = t('cancel');
    const saveB = document.createElement('button'); saveB.className = 'pri'; saveB.textContent = ok || t('renameSave');
    const end = (v) => { document.removeEventListener('keydown', key, true); m.remove(); done(v); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); end(inp.value); } };
    cancel.onclick = () => end(null); saveB.onclick = () => end(inp.value);
    f.append(cancel, saveB); d.append(f); m.append(d); m.onclick = (e) => { if (e.target === m) end(null); };
    document.addEventListener('keydown', key, true); document.body.append(m);
    inp.focus(); inp.select();
  });
}
const sure = (title, text, ok, o = {}) => ask({ title, text, buttons: [{ id: 'no', label: o.cancel || t('cancel') }, { id: 'yes', label: ok, kind: o.danger ? 'pri danger-pri' : 'pri' }] }).then((v) => v === 'yes');

const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable;
const dialogOpen = () => !!document.querySelector('.modal.on');
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyZ' && !typing(e) && !dialogOpen()) { e.preventDefault(); undo(); }
  if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyY' || (e.shiftKey && e.code === 'KeyZ')) && !typing(e) && !dialogOpen()) { e.preventDefault(); redo(); }
  // Ctrl+S: Save to game (wait for any in-flight field save first, then show the summary)
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
    e.preventDefault();
    if (!dialogOpen() && data && cur) {
      if (typing(e)) e.target.blur();
      pendingSet.then(() => { if (data && cur && data.dirty) confirmSave('game'); });
    }
  }
});
$('#bUndo').onclick = undo;
if ($('#bRedo')) $('#bRedo').onclick = redo;
async function goHome() {
  if (!cur) return;
  if (data && data.dirty) {
    const v = await ask({ title: t('unsavedTitleDlg'), text: t('unsavedLeaveText', { name: slotTitle(cur) }), buttons: [
      { id: 'stay', label: t('stayHere') }, { id: 'drop', label: t('discardBtn'), kind: 'danger-pri' }, { id: 'save', label: t('saveFirst'), kind: 'pri' }] });
    if (v === 'save') { confirmSave('game'); return; }
    if (v !== 'drop') return;
  }
  cur = null; data = null; ui.sel = null; $('#slot').value = ''; setButtons(); showWarnings([]); showClashes(); showStart();
}
if ($('#bHome')) $('#bHome').onclick = goHome;
// read the files again: the list of slots, their summaries and the open slot (after the game saved, for example)
async function refreshAll() {
  if (data && data.dirty && !(await sure(t('refreshTitle'), t('unsavedLeaveText', { name: slotTitle(cur) }), t('reloadFromDisk'), { danger: true }))) return;
  for (const k of Object.keys(summaries)) delete summaries[k];
  profileSum = null;
  try {
    await loadFiles();
    if (cur && cfg.files.some((f) => f.name === cur)) { const keep = tab, inv = ui.inv; await openFile(cur); if (data && (data.isSlot || (keep === 'profile' && data.profile) || (keep === 'mercenaries' && data.mercenaries) || (keep === 'tutorials' && data.tutorials))) { tab = keep; ui.inv = inv; render(); } } else { cur = null; data = null; setButtons(); showStart(); }
    await loadSummaries(); if (!cur) showStart();
    toast(t('toastRefreshed'), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}
$('#bRefresh').onclick = refreshAll;
// dropdown menus ("More" and "Case tools"): close on Esc or a click outside
$('#bMore').onclick = (e) => { e.stopPropagation(); $('#moreMenu').classList.toggle('on'); };
$('#moreMenu').addEventListener('click', () => $('#moreMenu').classList.remove('on'));
document.addEventListener('click', (e) => { document.querySelectorAll('.menu.on').forEach((m) => { if (!e.target.closest('.menuwrap') || !m.closest('.menuwrap').contains(e.target)) m.classList.remove('on'); }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.menu.on').forEach((m) => m.classList.remove('on')); });

// ---------------------------------------------------------------- files / slots
const isSlotFile = (n) => /Slot\.bin$/.test(n) || n === 'data000.bin';
async function loadFiles() {
  cfg = await api('config');
  if (cfg.noSaveDir) { $('#slot').disabled = true; return; }
  const sel = $('#slot'); sel.innerHTML = '<option value="">' + esc(t('chooseSlot')) + '</option>';
  const slots = cfg.files.filter((f) => isSlotFile(f.name)), tech = cfg.files.filter((f) => !isSlotFile(f.name));
  const og = (label, files) => {
    const g = document.createElement('optgroup'); g.label = label;
    for (const f of files) { const o = document.createElement('option'); o.value = f.name; o.textContent = optLabel(f); g.append(o); }
    sel.append(g);
  };
  og(t('savesGroup'), slots); og(t('serviceGroup'), tech);
  sel.value = cur || '';
}
function optLabel(f) {
  const s = summaries[f.name];
  const note = typeof getSlotNote === 'function' ? getSlotNote(f.name) : '';
  const title = slotTitle(f.name) + (note ? ' [' + note + ']' : '');
  if (!s) return title;
  const si = s.slotInfo, diff = s.difficultyName || (si && si.difficultyText);
  const saves = si && si.saves != null ? si.saves : s.saveCount;
  return [title, diff, si && si.chapter ? t('chapterShort', { n: si.chapter }) : null, si && si.playthrough > 1 ? 'New Game+' : null, saves != null ? t('savesCount', { n: saves }) : null, hours(s.playTime), fmt(s.ptas) + ' PTAS'].filter(Boolean).join(' · ');
}
// the start screen: a card for every save slot (look of the case, chapter, play time, money); a click opens it
const SKIN_PIC = { 124176000: 'case_silver', 124177600: 'case_black', 124179200: 'case_leather', 124192000: 'case_gold', 124193600: 'case_classic' };
// a small open case: the save's rows run down, its columns across (as in the Case view); every item with its own picture
function drawMiniCase(el, s) {
  const c = s.case, [GW, GH] = c.grid; const cell = Math.floor(Math.min(150 / GH, 96 / GW));
  const skin = (typeof CASE_SKINS !== 'undefined' && CASE_SKINS[s.caseSkin]) || { c1: '#c3cacf', c2: '#7b858c', edge: '#4f585e' };
  el.style.cssText = 'width:' + (GH * cell + 10) + 'px;height:' + (GW * cell + 10) + 'px;--c1:' + skin.c1 + ';--c2:' + skin.c2 + ';--ce:' + skin.edge + ';--lining:' + (skin.lining || '#0c0f09') + ';--cell:' + cell + 'px';
  const foam = document.createElement('span'); foam.className = 'minifoam'; foam.style.cssText = 'width:' + GH * cell + 'px;height:' + GW * cell + 'px'; el.append(foam);
  for (const it of c.items) {
    const sw = it.fp[1] * cell, sh = it.fp[0] * cell; const nm = (cfg.catalog[it.id] && cfg.catalog[it.id].n) || it.name || '';
    const b = document.createElement('span'); b.className = 'minii'; b.style.cssText = 'left:' + it.y * cell + 'px;top:' + it.x * cell + 'px;width:' + sw + 'px;height:' + sh + 'px';
    const art = typeof itemArt === 'function' && nm ? itemArt(nm, it.cat, [it.fp[1], it.fp[0]], it.id) : { svg: null };
    if (art.svg && art.turn) b.innerHTML = '<span class="turned" style="width:' + (sh - 2) + 'px;height:' + (sw - 2) + 'px">' + art.svg + '</span>';
    else if (art.svg) { b.innerHTML = art.svg; if (it.cat !== 'weapon') turnToFit(b, sw, sh); }
    foam.append(b);
  }
}
function showStart() {
  if (cur || !cfg || cfg.noSaveDir) return;
  const slots = cfg.files.filter((f) => isSlotFile(f.name));
  if (!slots.length) { view.innerHTML = '<div class="empty">' + esc(t('noSlots')) + '</div>'; return; }
  const card = (f) => {
    const s = summaries[f.name], si = s && s.slotInfo, sw = slotNo(f.name) >= 100, isAuto = f.name === 'data000.bin';
    const line1 = s ? [s.difficultyName || (si && si.difficultyText), si && si.chapter ? t('chapterFull', { n: si.chapter }) : null, si && si.playthrough > 1 ? 'New Game+' : null].filter(Boolean).join(' · ') : t('reading');
    const line2 = s ? [hours(s.playTime), t('savesCount', { n: si && si.saves != null ? si.saves : s.saveCount }), t('savedOn', { date: new Date(f.mtime).toLocaleDateString(I18N.locale(), { day: 'numeric', month: 'short', year: 'numeric' }) })].join(' · ') : '';
    const badge = sw ? '<small>' + esc(t('separateWays')) + '</small>' : (isAuto ? '<small>' + esc(t('autosaveBadge')) + '</small>' : '');
    const note = typeof getSlotNote === 'function' ? getSlotNote(f.name) : '';
    const noteHtml = note ? '<div><span class="slotnote">' + ic('edit') + esc(note) + '</span></div>' : '';
    return '<div class="slotcard" role="button" tabindex="0" data-name="' + esc(f.name) + '">' + (s && s.case ? '<span class="mini" data-name="' + esc(f.name) + '"></span>' : '<img alt="" src="icons/items/' + (SKIN_PIC[s && s.caseSkin] || 'case_silver') + '.png">') + '<span style="min-width:0;flex:1"><span class="t">' + esc(slotTitle(f.name)) + badge + '</span>' +
      '<div class="l">' + esc(line1) + (si && si.zone ? '<br>' + esc(si.zone) : '') + '<br>' + esc(line2) + '</div>' + noteHtml + (s ? '<div class="m">' + fmt(s.ptas) + ' PTAS</div>' : '') + '</span>' +
      '<button type="button" class="slotnote-btn" data-note="' + esc(f.name) + '" title="' + esc(t('slotNoteBtnTitle')) + '">' + ic('edit') + '</button></div>';
  };
  const hasProfile = cfg.files.some((f) => f.name === 'data00-1.bin');
  const profHtml = (() => {
    if (!hasProfile) return '';
    const p = profileSum;
    const chTotal = p && p.challengesMain && p.challengesSw ? (p.challengesMain.total + p.challengesSw.total) : 0;
    const chDone = p && p.challengesMain && p.challengesSw ? (p.challengesMain.unlocked + p.challengesSw.unlocked) : 0;
    const tags = p
      ? '<div class="pstats">' +
          (p.cp != null ? '<span class="tag">' + ic('star') + fmt(p.cp) + ' CP</span>' : '') +
          (p.tutorials ? '<span class="tag ' + (p.tutorials.locked === 0 ? 'st-done' : '') + '">' + ic('book') + esc(t('tabTutorials')) + ': ' + p.tutorials.unlocked + '/' + p.tutorials.total + '</span>' : '') +
          (chTotal ? '<span class="tag">' + ic('trophy') + chDone + '/' + chTotal + '</span>' : '') +
          (p.exShop && p.exShop.total ? '<span class="tag">' + ic('gem') + esc(t('exShopBought')) + ': ' + p.exShop.bought + '/' + p.exShop.total + '</span>' : '') +
          (p.mercenaries ? '<span class="tag">' + ic('trophy') + esc(t('tabMercenaries')) + ': ' + p.mercenaries.sPlusCount + '/' + p.mercenaries.total + ' S+</span>' : '') +
        '</div>'
      : '<div class="l">' + esc(t('reading')) + '</div>';
    return '<button class="slotcard profcard" id="bStartProfile"><span class="picon">' + ic('star') + '</span><span style="flex:1;min-width:0"><span class="t">' + esc(t('profileCardTitle')) + '<small>data00-1.bin</small></span><div class="l">' + esc(t('profileCardDesc')) + '</div>' + tags + '</span></button>';
  })();
  const canCompare = slots.length >= 2;
  view.innerHTML = '<div class="starthead"><h2>' + esc(t('yourSaves')) + '</h2><span class="dim">' + esc(t('chooseSlotHint')) + '</span><span class="sp"></span>' + (canCompare ? '<button class="sm" id="bStartCompare">' + ic('list') + esc(t('compareBtn')) + '</button>' : '') + '<button class="sm" id="bStartBackupAll" title="' + esc(t('exportAllZipTitle')) + '">' + ic('export') + esc(t('exportAllZipBtn')) + '</button><button class="sm" id="bStartResign">' + ic('key') + esc(t('resignBtn')) + '</button></div>' + profHtml + '<div class="slots">' + slots.map(card).join('') + '</div>';
  if ($('#bStartCompare')) $('#bStartCompare').onclick = () => { if (typeof openCompareModal === 'function') openCompareModal(); };
  if ($('#bStartBackupAll')) $('#bStartBackupAll').onclick = () => { if (typeof exportAllSavesZip === 'function') exportAllSavesZip(); };
  if ($('#bStartResign')) $('#bStartResign').onclick = () => openResignModal();
  if (hasProfile && $('#bStartProfile')) $('#bStartProfile').onclick = () => openFile('data00-1.bin');
  view.querySelectorAll('.slotcard[data-name]').forEach((b) => {
    b.onclick = (e) => { if (e.target.closest('.slotnote-btn')) return; openFile(b.dataset.name); };
    b.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); openFile(b.dataset.name); } };
  });
  view.querySelectorAll('.slotnote-btn').forEach((b) => {
    b.onclick = (e) => { e.stopPropagation(); if (typeof editSlotNote === 'function') editSlotNote(b.dataset.note); };
  });
  view.querySelectorAll('.slotcard .mini').forEach((el) => drawMiniCase(el, summaries[el.dataset.name]));
}
async function loadSummaries() {
  if (cfg && cfg.files && cfg.files.some((x) => x.name === 'data00-1.bin')) {
    try { const r = await api('profile-summary'); profileSum = r.profile || null; if (!cur && document.querySelector('.slots')) showStart(); } catch { /* ignore */ }
  }
  for (const f of cfg.files.filter((x) => isSlotFile(x.name))) {
    try { summaries[f.name] = await api('summary', { name: f.name }); } catch { /* ignore */ }
    const o = [...$('#slot').options].find((x) => x.value === f.name); if (o) o.textContent = optLabel(f);
    if (!cur && document.querySelector('.slots')) showStart(); // the cards fill in one by one
  }
}
function switchFile(to) {
  if (!to || to === cur) return;
  if (!(data && data.dirty && cur && to !== cur)) { openFile(to); return; }
  ask({ title: t('unsavedTitleDlg'), text: t('unsavedSwitchText', { name: slotTitle(cur), to: slotTitle(to) }), buttons: [
    { id: 'stay', label: t('stayHere') }, { id: 'drop', label: t('discardAndOpen', { to: slotTitle(to) }), kind: 'danger-pri' }, { id: 'save', label: t('saveFirst'), kind: 'pri' }] })
    .then((v) => { if (v === 'drop') openFile(to); else if (v === 'save') confirmSave('game'); });
}
$('#slot').onchange = (e) => {
  const to = e.target.value;
  if (!to) { e.target.value = cur || ''; goHome(); return; }
  e.target.value = cur || '';
  switchFile(to);
};
async function openFile(name) {
  view.innerHTML = '<div class="loading"><div class="spin"></div>' + esc(t('decrypting')) + '<div class="skel"></div><div class="skel"></div></div>';
  try {
    data = await api('open', { name }); cur = name; showWarnings(data.warnings); tab = data.isSlot ? 'money' : (data.profile ? 'profile' : (data.tutorials ? 'tutorials' : 'tree')); ui.inv = 0; ui.q = ''; ui.cat = 'all'; ui.tutFilter = 'all'; treeState.id = null; treeState.q = '';
    $('#slot').value = name; setButtons(); render();
  } catch (e) { toast(e.message, 'err'); view.innerHTML = '<div class="empty">Error: ' + esc(e.message) + '</div>'; }
}
function applyFresh(r) { Object.assign(data, r); treeState.id = null; updateDirty(); }

// ---------------------------------------------------------------- generic numeric field
function field(sc, opts = {}) {
  const i = document.createElement('input');
  i.className = 'mono' + (opts.big ? ' big' : ''); i.value = sc.value;
  if (!sc.editable) i.disabled = true;
  if (opts.width) i.style.width = opts.width;
  const commit = (val) => {
    const p = pendingSet.then(async () => {
      try {
        const r = await api('set', { name: cur, id: sc.id, value: String(val), raw: !!opts.raw });
        const old = sc.value; sc.value = r.value; i.value = r.value; if (opts.big) fx.countTo(i, old, r.value); i.classList.add('ok'); setTimeout(() => i.classList.remove('ok'), 900);
        if (opts.after) opts.after(r.value);
      } catch (e) { toast(e.message, 'err'); i.value = sc.value; i.classList.add('bad'); setTimeout(() => i.classList.remove('bad'), 1200); }
    });
    pendingSet = p.catch(() => {});
    return p;
  };
  i._commit = commit;
  i.onchange = () => commit(i.value);
  return i;
}

// Items of the case that overlap another one or stick out of it: the game deletes them when it loads the slot (seen in tests).
function caseClashes() {
  const inv = data && data.isSlot && data.inventories && data.inventories[0];
  if (!inv || !inv.grid) return [];
  const [W, H] = inv.grid; const items = inv.items.filter((i) => i.slot); const bad = new Set();
  items.forEach((a, n) => {
    if (a.slot.x < 0 || a.slot.y < 0 || a.slot.x + a.fp[0] > W || a.slot.y + a.fp[1] > H) bad.add(a);
    for (const b of items.slice(n + 1)) if (a.slot.x < b.slot.x + b.fp[0] && b.slot.x < a.slot.x + a.fp[0] && a.slot.y < b.slot.y + b.fp[1] && b.slot.y < a.slot.y + a.fp[1]) { bad.add(a); bad.add(b); }
  });
  return [...bad];
}
function showClashes() {
  const el = $('#caseBanner'); const bad = caseClashes();
  if (!bad.length) { el.hidden = true; return; }
  const names = [...new Set(bad.map((i) => itemName(i) || 'item #' + i.itemId.value))].join(', ');
  el.innerHTML = ic('close') + '<span>' + esc(t('clashBanner', { names })) + '</span><span class="sp"></span>';
  const show = document.createElement('button'); show.className = 'sm'; show.textContent = t('showBtn');
  show.onclick = () => { tab = 'inv'; ui.inv = 0; ui.view = '3d'; render(); };
  const sort = document.createElement('button'); sort.className = 'pri sm'; sort.textContent = t('sortCase');
  sort.title = t('sortCaseHint');
  sort.onclick = () => structural('sort', { inv: 0 }, t('toastSorted'));
  el.append(show, sort); el.hidden = false;
}

// the page stays where it was when the same tab is drawn again (after Delete, Copy, a change...); another tab or slot starts at the top
let lastDrawn = '';
function render() {
  showClashes();
  if (!data) return;
  const here = cur + '|' + tab, y = here === lastDrawn ? window.scrollY : 0; lastDrawn = here;
  view.style.minHeight = view.offsetHeight + 'px'; // no jump while the page is rebuilt
  view.innerHTML = '';
  const list = data.isSlot
    ? [['money', t('tabOverview')], ['inv', t('tabInventory')], ...(data.treasures ? [['treasures', t('tabTreasures')]] : []), ...((data.charms || data.gallery) ? [['extras', t('tabExtras')]] : []), ['run', t('tabRun')], ...(data.quests && data.quests.length ? [['quests', t('tabQuestsShort')]] : []), ...(data.files ? [['files', t('tabFiles')]] : []), ['achievements', t('tabAchievements')], ['tree', t('tabAdvanced')]]
    : [...(data.profile ? [['profile', t('tabProfile')]] : []), ...(data.mercenaries ? [['mercenaries', t('tabMercenaries')]] : []), ...(data.tutorials ? [['tutorials', t('tabTutorials')]] : []), ['tree', t('tabFileData')]];
  const tabs = document.createElement('div'); tabs.className = 'tabs';
  for (const [k, t] of list) {
    const b = document.createElement('button'); b.className = 'tab' + (tab === k ? ' on' : ''); b.innerHTML = ic(TAB_ICON[k]) + '<span>' + esc(t) + '</span>';
    b.onclick = () => { tab = k; render(); }; tabs.append(b);
  }
  view.append(tabs); fitTabs(tabs);
  const body = document.createElement('div'); view.append(body);
  fx.view(body, [cur, tab, tab === 'inv' ? ui.inv + ui.view : ''].join('|'));
  if (tab === 'money') renderMoney(body); else if (tab === 'run') renderRun(body); else if (tab === 'inv') renderInventory(body); else if (tab === 'quests') renderQuests(body); else if (tab === 'treasures') renderTreasures(body); else if (tab === 'files') renderFiles(body); else if (tab === 'extras') renderExtrasTab(body); else if (tab === 'achievements') renderAchievements(body); else if (tab === 'profile') renderProfile(body); else if (tab === 'mercenaries') renderMercenariesTab(body); else if (tab === 'tutorials') renderTutorials(body); else if (!cfg.advancedAccepted) renderAdvancedGate(body); else renderTree(body);
  view.style.minHeight = ''; window.scrollTo(0, y);
}

// the tabs stay in one row: closer together first, then with the picture above the name
function fitTabs(el) {
  const wraps = () => el.lastElementChild && el.lastElementChild.offsetTop > el.firstElementChild.offsetTop + 4;
  el.classList.remove('tight', 'stack');
  if (wraps()) el.classList.add('tight');
  if (wraps()) el.classList.add('stack');
}
window.addEventListener('resize', () => { const el = document.querySelector('.tabs'); if (el) fitTabs(el); });

// ---------------------------------------------------------------- overview (money + slot stats)
function fmtHM(hoursFloat) {
  const mins = Math.max(0, Math.floor(hoursFloat * 60));
  return hm(mins);
}
function renderMoney(root) {
  const o = data.overview;
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('coin') + esc(t('money')) + '</h3>';
  const grid = document.createElement('div'); grid.className = 'grid';
  const money = (title, iconName, sc, steps, maxVal) => {
    const l = document.createElement('label'); l.className = 'f'; l.innerHTML = `<span>${ic(iconName)}${esc(title)}</span>`;
    if (!sc) { l.append(Object.assign(document.createElement('input'), { disabled: true, value: '—' })); return l; }
    let queued = null;
    const inp = field(sc, { big: true, after: () => { queued = null; } });
    l.append(inp);
    const q = document.createElement('div'); q.className = 'quick';
    for (const n of steps) {
      const b = document.createElement('button'); b.className = 'sm'; b.type = 'button'; b.textContent = '+' + fmt(n);
      b.onclick = (e) => {
        e.preventDefault();
        const base = queued !== null ? queued : Number(sc.value) || 0;
        queued = Math.min(maxVal, base + n);
        inp.value = queued;
        inp._commit(queued);
      };
      q.append(b);
    }
    l.append(q); return l;
  };
  grid.append(money(t('pesetas'), 'coin', o.ptas, [10000, 100000, 1000000], 99999999), money(t('spinel'), 'gem', o.spinel, [5, 10, 50], 999));
  card.append(grid);
  const hint = document.createElement('p'); hint.className = 'note'; hint.textContent = t('moneyHint');
  card.append(hint); root.append(card);

  // About this save + live slot metrics
  const info = document.createElement('div'); info.className = 'card';
  const si = o.slotInfo, g = data.stats;
  const diffName = o.difficultyName || (si && si.difficultyText) || (o.difficulty ? 'code ' + o.difficulty.value : '—');
  const savesVal = si && si.saves != null ? si.saves : (o.saveCount ? Number(o.saveCount.value) : (g ? g.saves : null));
  const m = (v, label) => '<div class="metric"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>';
  let metricsHtml = '<div class="metrics">' +
    m(diffName, slotTitle(data.name) + (si && si.chapter ? ' · ' + t('chapterShort', { n: si.chapter }) : '')) +
    m(o.playTime ? hours(o.playTime.value) : '—', t('playTime')) +
    m(savesVal != null ? savesVal : '—', t('saves'));
  if (g) {
    const acc = g.attempts ? Math.round((100 * g.hit) / g.attempts) + '%' : '—';
    metricsHtml += m(fmt(g.kills + g.ongoingKills), t('kills')) + m(g.deaths + g.ongoingDeaths, t('deaths')) + m(acc, t('accuracy')) + m(fmt(g.damage), t('damageTaken')) + m(g.chapters.length, t('chaptersRecorded'));
  }
  metricsHtml += '</div>';
  const curNote = typeof getSlotNote === 'function' ? getSlotNote(data.name) : '';
  info.innerHTML = `<h3>${ic('file')}${esc(t('aboutSave'))}${si && si.playthrough > 1 ? ' <span class="tag" style="margin-left:8px">New Game+</span>' : ''}<span class="sp"></span><button type="button" class="sm ghost" id="bEditSlotNote">${ic('edit')}${esc(curNote || t('slotNoteAdd'))}</button></h3>` + metricsHtml +
    (si && (si.zone || si.goal) ? `<div class="dim" style="margin-top:10px">${esc(t('asGameShows'))} ${esc([si.zone, si.goal].filter(Boolean).join(' · '))}</div>` : '');
  const bNote = info.querySelector('#bEditSlotNote');
  if (bNote) bNote.onclick = () => { if (typeof editSlotNote === 'function') editSlotNote(data.name); };
  if (o.difficulty && o.difficulty.editable) {
    const drow = document.createElement('div'); drow.className = 'inline-edit';
    drow.innerHTML = '<span class="dim" style="font-size:12px">' + ic('tools') + esc(t('difficultyLabel')) + ':</span>';
    const dsel = document.createElement('select'); dsel.style.width = 'auto';
    dsel.innerHTML = [[10, t('diffAssisted')], [20, t('diffStandard')], [30, t('diffHardcore')], [40, t('diffProfessional')]].map(([v, lbl]) => '<option value="' + v + '">' + esc(lbl) + '</option>').join('');
    dsel.value = String(o.difficulty.value);
    dsel.onchange = async () => {
      try {
        const r = await api('difficulty', { name: cur, difficulty: Number(dsel.value) });
        applyFresh(r); setButtons(); render();
        if (r.changed) { if (typeof sfx !== 'undefined') sfx.upgrade(); toast(t('toastDifficultyChanged', { diff: dsel.options[dsel.selectedIndex].textContent }), 'ok'); }
      } catch (e) { toast(e.message, 'err'); dsel.value = String(o.difficulty.value); }
    };
    drow.append(dsel, Object.assign(document.createElement('span'), { className: 'note', style: 'margin:0;flex:1 1 260px', textContent: t('difficultyNote') }));
    info.append(drow);
  }
  root.append(info);

  // Tutorials quick card: cleanly separates Profile lessons (data00-1.bin) from Slot HUD popups
  const hasProfile = cfg && cfg.files && cfg.files.some((f) => f.name === 'data00-1.bin');
  if (data.tutorials || hasProfile) {
    const tc = document.createElement('div'); tc.className = 'card';
    tc.innerHTML = '<h3>' + ic('book') + esc(t('tabTutorials')) + '</h3>';
    const grid2 = document.createElement('div'); grid2.className = 'splus-grid';
    if (hasProfile) {
      const pt = data.profileTutorials;
      const pctP = pt && pt.total ? Math.round((100 * pt.unlocked) / pt.total) : 0;
      const boxP = document.createElement('div'); boxP.className = 'splus-box';
      boxP.innerHTML = '<div class="rowtop"><span class="dim">' + esc(t('tutorialsProfileTitle')) + '</span>' +
        (pt ? '<span class="tag ' + (pt.locked === 0 ? 'st-done' : '') + '">' + esc(t('tutorialsProgress', { unlocked: pt.unlocked, total: pt.total })) + '</span>' : '') + '</div>' +
        (pt ? '<div class="bar" style="margin-bottom:10px"><i style="width:' + pctP + '%"></i></div>' : '') +
        '<p class="note" style="margin:0 0 10px">' + esc(t('tutorialsProfileNote')) + '</p>';
      const bProf = document.createElement('button'); bProf.className = 'sm pri'; bProf.innerHTML = ic('book') + esc(t('openProfileTutorials'));
      bProf.title = t('startProfileTutorialsHint');
      bProf.onclick = () => switchFile('data00-1.bin');
      boxP.append(bProf);
      grid2.append(boxP);
    }
    if (data.tutorials) {
      const tut = data.tutorials;
      const pctS = tut.total ? Math.round((100 * tut.unlocked) / tut.total) : 0;
      const boxS = document.createElement('div'); boxS.className = 'splus-box';
      boxS.innerHTML = '<div class="rowtop"><span class="dim">' + esc(t('tutorialsSlotTitle')) + '</span>' +
        '<span class="tag ' + (tut.locked === 0 ? 'st-done' : '') + '">' + esc(t('tutorialsSlotProgress', { unlocked: tut.unlocked, total: tut.total })) + '</span></div>' +
        '<div class="bar" style="margin-bottom:10px"><i style="width:' + pctS + '%"></i></div>' +
        '<p class="note" style="margin:0 0 10px">' + esc(t('tutorialsSlotNote')) + '</p>';
      const bAll = document.createElement('button'); bAll.className = 'sm'; bAll.innerHTML = ic('check') + esc(t('markAllSlotTutorials'));
      bAll.disabled = tut.locked === 0 && !(tut.dirtyUnused > 0);
      bAll.onclick = () => tutorialDo('unlock-all');
      boxS.append(bAll);
      grid2.append(boxS);
    }
    tc.append(grid2);
    root.append(tc);
  }
  if (typeof renderHealthCard === 'function') renderHealthCard(root);
}

// ---------------------------------------------------------------- playthrough tab (S+ rank, challenges, run stats, difficulty, castellans)
function renderRun(root) {
  const o = data.overview, si = o.slotInfo, g = data.stats;
  const diffName = o.difficultyName || (si && si.difficultyText) || (o.difficulty ? 'code ' + o.difficulty.value : '—');
  const savesVal = si && si.saves != null ? si.saves : (o.saveCount ? Number(o.saveCount.value) : (g ? g.saves : null));
  // S+ Rank Tracker (with inline play time & save count editors)
  if (g && o.difficulty) {
    const sw = g.mode === 'separateWays' || isSW(data.name);
    const diffCode = Number(o.difficulty.value);
    const timeLimit = sw
      ? ({ 10: 1.5, 20: 2.0, 30: 2.5, 40: 2.5 }[diffCode] || 2.5)
      : ({ 10: 4.0, 20: 5.0, 30: 5.5, 40: 5.5 }[diffCode] || 5.5);
    const saveLimit = diffCode === 40 ? (sw ? 10 : 15) : null;
    const curH = Math.min(g.chaptersHours || Infinity, g.clockHours != null ? g.clockHours : Infinity);
    const curTime = Number.isFinite(curH) ? curH : (o.playTime ? Number(o.playTime.value) / 3.6e9 : 0);
    const timePct = Math.min(100, Math.round((curTime / timeLimit) * 100));
    const timeBad = curTime > timeLimit;
    const savesNum = o.saveCount ? Number(o.saveCount.value) : (savesVal != null ? Number(savesVal) : 0);
    const saveBad = saveLimit !== null && savesNum > saveLimit;
    const savePct = saveLimit !== null ? Math.min(100, Math.round((savesNum / saveLimit) * 100)) : 0;

    const isNgPlus = data.playthrough ? data.playthrough.isNgPlus : !!(si && si.playthrough > 1);
    const ptNum = data.playthrough ? data.playthrough.playthrough : (si && si.playthrough ? si.playthrough : 1);
    const sp = document.createElement('div'); sp.className = 'card';
    sp.innerHTML = '<h3>' + ic('clock') + esc(t('splusTitle')) + (isNgPlus ? ' <span class="tag st-part" style="margin-left:8px">NG+</span>' : '') + '</h3>';
    const sg = document.createElement('div'); sg.className = 'splus-grid';

    // Time box
    const tBox = document.createElement('div'); tBox.className = 'splus-box' + (timeBad ? ' bad' : '');
    tBox.innerHTML = '<div class="rowtop"><span class="dim">' + esc(t('splusTime')) + '</span><span class="tag ' + (timeBad ? '' : 'st-done') + '">' + esc(timeBad ? t('splusExceeded') : t('splusOnTrack')) + '</span></div>' +
      '<div class="rowtop"><span class="val">' + esc(fmtHM(curTime)) + '</span><span class="lim">' + esc(t('splusLimit', { v: fmtHM(timeLimit) })) + '</span></div>' +
      '<div class="bar"><i style="width:' + timePct + '%"></i></div>';
    if (o.playTime && o.playTime.editable) {
      const curMinsTotal = Math.max(0, Math.floor(curTime * 60));
      const te = document.createElement('div'); te.className = 'inline-edit';
      const ih = Object.assign(document.createElement('input'), { type: 'number', min: 0, max: 999, className: 'mono', value: String(Math.floor(curMinsTotal / 60)) });
      const im = Object.assign(document.createElement('input'), { type: 'number', min: 0, max: 59, className: 'mono', value: String(curMinsTotal % 60) });
      const tb = Object.assign(document.createElement('button'), { type: 'button', className: 'sm', textContent: t('applyBtn') });
      tb.onclick = async () => {
        try {
          const r = await api('play-time', { name: cur, hours: Number(ih.value), minutes: Number(im.value) });
          applyFresh(r); setButtons(); render();
          if (typeof sfx !== 'undefined') sfx.upgrade();
          toast(t('toastTimeChanged', { h: Math.trunc(Number(ih.value)), m: Math.trunc(Number(im.value)) }), 'ok');
        } catch (e) { toast(e.message, 'err'); }
      };
      te.append(ih, Object.assign(document.createElement('span'), { className: 'unit', textContent: t('hoursShort') }), im, Object.assign(document.createElement('span'), { className: 'unit', textContent: t('minsShort') }), tb);
      tBox.append(te);
    }
    sg.append(tBox);

    // Saves box
    const sBox = document.createElement('div'); sBox.className = 'splus-box' + (saveBad ? ' bad' : '');
    sBox.innerHTML = saveLimit !== null
      ? '<div class="rowtop"><span class="dim">' + esc(t('splusSaves')) + '</span><span class="tag ' + (saveBad ? '' : 'st-done') + '">' + esc(saveBad ? t('splusExceeded') : t('splusOnTrack')) + '</span></div>' +
        '<div class="rowtop"><span class="val">' + savesNum + '</span><span class="lim">' + esc(t('splusLimit', { v: saveLimit })) + '</span></div>' +
        '<div class="bar"><i style="width:' + savePct + '%"></i></div>'
      : '<div class="rowtop"><span class="dim">' + esc(t('saves')) + '</span><span class="tag st-done">' + esc(t('splusOnTrack')) + '</span></div>' +
        '<div class="rowtop"><span class="val">' + savesNum + '</span><span class="lim">' + esc(t('splusNoLimit', { diff: diffName })) + '</span></div>';
    if (o.saveCount && o.saveCount.editable) {
      const se = document.createElement('div'); se.className = 'inline-edit';
      const is = Object.assign(document.createElement('input'), { type: 'number', min: 0, max: 9999, className: 'mono', value: String(savesNum) });
      const sb = Object.assign(document.createElement('button'), { type: 'button', className: 'sm', textContent: t('applyBtn') });
      sb.onclick = async () => {
        try {
          const r = await api('save-count', { name: cur, count: Number(is.value) });
          applyFresh(r); setButtons(); render();
          if (typeof sfx !== 'undefined') sfx.upgrade();
          toast(t('toastSavesChanged', { n: r.count }), 'ok');
        } catch (e) { toast(e.message, 'err'); }
      };
      se.append(is, sb);
      sBox.append(se);
    }
    sg.append(sBox);
    if (data.playthrough) {
      const pBox = document.createElement('div'); pBox.className = 'splus-box' + (isNgPlus ? ' bad' : '');
      pBox.innerHTML = '<div class="rowtop"><span class="dim">' + esc(t('ptLabel')) + '</span><span class="tag ' + (isNgPlus ? 'st-part' : 'st-done') + '">' + esc(isNgPlus ? t('ptSplusBlocked') : t('ptSplusOk')) + '</span></div>' +
        '<div class="rowtop"><span class="val" style="font-size:15px">' + esc(isNgPlus ? t('ptNgPlus', { n: ptNum }) : t('ptNg')) + '</span></div>';
      const pe = document.createElement('div'); pe.className = 'inline-edit';
      const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'sm' + (isNgPlus ? ' pri' : '');
      pb.innerHTML = ic(isNgPlus ? 'star' : 'tools') + esc(isNgPlus ? t('ptToNgBtn') : t('ptToNgPlusBtn'));
      pb.onclick = async () => {
        try {
          const r = await api('playthrough', { name: cur, ngPlus: !isNgPlus });
          applyFresh(r); setButtons(); render();
          if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
          toast(r.playthrough && r.playthrough.isNgPlus ? t('toastPtToNgPlus') : t('toastPtToNg'), r.changed ? 'ok' : '');
        } catch (e) { toast(e.message, 'err'); }
      };
      pe.append(pb); pBox.append(pe);
      sg.append(pBox);
    }
    sp.append(sg);
    sp.insertAdjacentHTML('beforeend', '<p class="note">' + esc(isNgPlus ? t('splusNgPlus') : t('splusNote')) + ' ' + esc(t('splusEditNote')) + (data.playthrough ? ' ' + esc(t('ptNote')) : '') + '</p>');
    root.append(sp);
  }
  if (typeof renderRunExtras === 'function') renderRunExtras(root);
  if (!root.children.length) root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>';
}

// ---------------------------------------------------------------- profile tab (data00-1.bin)
function renderProfile(root) {
  const p = data.profile;
  if (!p) { root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; return; }

  // Extra Content Shop Points (CP)
  const cpCard = document.createElement('div'); cpCard.className = 'card';
  cpCard.innerHTML = '<h3>' + ic('star') + esc(t('profileCpTitle')) + '</h3>';
  const grid = document.createElement('div'); grid.className = 'grid';
  const l = document.createElement('label'); l.className = 'f'; l.innerHTML = '<span>' + ic('star') + esc(t('profileCpLabel')) + '</span>';
  if (p.cp) {
    let queued = null;
    const inp = field(p.cp, { big: true, after: () => { queued = null; } });
    l.append(inp);
    const q = document.createElement('div'); q.className = 'quick';
    for (const n of [1000, 10000, 50000]) {
      const b = document.createElement('button'); b.className = 'sm'; b.type = 'button'; b.textContent = '+' + fmt(n);
      b.onclick = (e) => {
        e.preventDefault();
        const base = queued !== null ? queued : Number(p.cp.value) || 0;
        queued = Math.min(9999999, base + n);
        inp.value = queued;
        inp._commit(queued);
      };
      q.append(b);
    }
    l.append(q);
  } else {
    l.append(Object.assign(document.createElement('input'), { disabled: true, value: '—' }));
  }
  grid.append(l);
  cpCard.append(grid);
  cpCard.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('profileCpHint')) + '</p>');
  root.append(cpCard);

  // Profile overview metrics
  const info = document.createElement('div'); info.className = 'card';
  const m = (v, lbl) => '<div class="metric"><b>' + esc(v) + '</b><span>' + esc(lbl) + '</span></div>';
  const tut = data.tutorials;
  info.innerHTML = '<h3>' + ic('trophy') + esc(t('profileStatsTitle')) + '</h3><div class="metrics">' +
    (tut ? m(tut.unlocked + ' / ' + tut.total, t('tabTutorials')) : '') +
    (p.challengesMain ? m(p.challengesMain.unlocked + ' / ' + p.challengesMain.total, t('challengesMain')) : '') +
    (p.challengesSw ? m(p.challengesSw.unlocked + ' / ' + p.challengesSw.total, t('challengesSw')) : '') +
    (p.exShop ? m(p.exShop.unlocked + ' / ' + p.exShop.total, t('exShopUnlocked')) : '') +
    (p.exShop ? m(p.exShop.bought + ' / ' + p.exShop.total, t('exShopBought')) : '') +
    (p.clears ? m(p.clears.main, t('clearsMain')) : '') +
    (p.clears ? m(p.clears.sw, t('clearsSw')) : '') +
    '</div>';
  if (tut || data.mercenaries) {
    const bar = document.createElement('div'); bar.className = 'toolbar'; bar.style.margin = '12px 0 0';
    if (tut) {
      const bt = document.createElement('button'); bt.className = 'pri sm'; bt.innerHTML = ic('book') + esc(t('openTutorialsTab'));
      bt.onclick = () => { tab = 'tutorials'; render(); };
      bar.append(bt);
    }
    if (data.mercenaries) {
      const bm = document.createElement('button'); bm.className = 'sm'; bm.innerHTML = ic('trophy') + esc(t('tabMercenaries')) + ' (' + data.mercenaries.sPlusCount + '/' + data.mercenaries.total + ' S+)';
      bm.onclick = () => { tab = 'mercenaries'; render(); };
      bar.append(bm);
    }
    info.append(bar);
  }
  info.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('profileNote')) + '</p>');
  root.append(info);
  if (typeof renderProfileUnlocks === 'function') renderProfileUnlocks(root);
}

// ---------------------------------------------------------------- tutorials tab (data00-1.bin / data000.bin)
function renderTutorials(root) {
  const tut = data.tutorials;
  if (!tut) { root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; return; }
  const isProf = tut.kind === 'profile';
  const pct = tut.total ? Math.round((100 * tut.unlocked) / tut.total) : 0;
  const head = document.createElement('div'); head.className = 'card';
  head.innerHTML = '<h3>' + ic('book') + esc(isProf ? t('tutorialsProfileTitle') : t('tutorialsSlotTitle')) + '</h3>' +
    '<div class="toolbar" style="margin-bottom:8px"><span class="tag ' + (tut.locked === 0 && !(tut.dirtyUnused > 0) ? 'st-done' : '') + '">' + ic(tut.locked === 0 && !(tut.dirtyUnused > 0) ? 'check' : 'book') + esc(t(isProf ? 'tutorialsProgress' : 'tutorialsSlotProgress', { unlocked: tut.unlocked, total: tut.total })) + '</span>' +
    '<span class="dim mono" style="font-size:12px">' + esc(cur) + ' · ' + esc(tut.field) + '</span></div>' +
    '<div class="bar" style="margin-bottom:12px"><i style="width:' + pct + '%"></i></div>';
  const actBar = document.createElement('div'); actBar.className = 'toolbar'; actBar.style.margin = '0 0 6px';
  const needsClean = tut.locked === 0 && tut.dirtyUnused > 0;
  const bUnlock = document.createElement('button'); bUnlock.className = 'pri'; bUnlock.innerHTML = ic('check') + esc(needsClean ? t('cleanUnusedTutorials', { n: tut.dirtyUnused }) : (isProf ? t('unlockAllTutorials') : t('markAllSlotTutorials')));
  bUnlock.disabled = tut.locked === 0 && !(tut.dirtyUnused > 0);
  bUnlock.onclick = () => tutorialDo('unlock-all');
  const bReset = document.createElement('button'); bReset.className = 'ghost'; bReset.innerHTML = ic('restore') + esc(t('resetAllTutorials'));
  bReset.disabled = tut.unlocked === 0 && !(tut.dirtyUnused > 0);
  bReset.onclick = async () => {
    if (await sure(t('resetAllTutorialsConfirmTitle'), t('resetAllTutorialsConfirmText'), t('resetAllTutorials'), { danger: true })) tutorialDo('reset-all');
  };
  actBar.append(bUnlock, bReset);
  head.append(actBar);
  head.insertAdjacentHTML('beforeend', '<p class="note">' + esc(isProf ? t('tutorialsProfileNote') : t('tutorialsSlotNote')) +
    (tut.skipped ? ' ' + esc(t('tutorialsSkippedNote', { n: tut.skipped })) : '') + '</p>');
  root.append(head);

  const fbar = document.createElement('div'); fbar.className = 'toolbar';
  const seg = document.createElement('span'); seg.className = 'seg';
  for (const [k, lbl, n] of [['all', t('tutorialFilterAll'), tut.total], ['locked', t('tutorialFilterLocked'), tut.locked], ['unlocked', t('tutorialFilterUnlocked'), tut.unlocked]]) {
    const b = document.createElement('button'); b.className = (ui.tutFilter || 'all') === k ? 'on' : ''; b.textContent = lbl + ' (' + n + ')';
    b.onclick = () => { ui.tutFilter = k; render(); }; seg.append(b);
  }
  fbar.append(seg); root.append(fbar);

  const filtered = tut.items.filter((x) => ui.tutFilter === 'all' || (ui.tutFilter === 'unlocked' ? x.unlocked : !x.unlocked));
  const card = document.createElement('div'); card.className = 'card'; card.style.padding = '4px 10px';
  if (!filtered.length) { card.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; root.append(card); return; }
  const tEl = document.createElement('table');
  tEl.innerHTML = '<tr><th style="width:56px">#</th><th>' + esc(t('tutorialColHash')) + '</th><th style="width:90px">' + esc(t('tutorialColCount')) + '</th><th style="width:130px">' + esc(t('tutorialColStatus')) + '</th><th style="width:110px"></th></tr>';
  for (const it of filtered) {
    const tr = document.createElement('tr');
    const hex = '0x' + (it.hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
    const cnt = it.count ? it.count.value : 0;
    tr.innerHTML = '<td class="mono dim">' + (it.idx + 1) + '</td><td class="mono">' + hex + ' <span class="dim" style="font-size:11px">(' + it.hash + ')</span></td><td class="mono">' + cnt + '</td>' +
      '<td><span class="tag ' + (it.unlocked ? 'st-done' : '') + '">' + ic(it.unlocked ? 'check' : 'circle') + esc(it.unlocked ? t('tutorialUnlocked') : t('tutorialLocked')) + '</span></td>';
    const td = document.createElement('td'); td.className = 'acts';
    const b = document.createElement('button'); b.className = 'sm' + (it.unlocked ? ' ghost' : ''); b.textContent = it.unlocked ? t('tutorialBtnLock') : t('tutorialBtnUnlock');
    b.onclick = () => tutorialDo('toggle', it.idx);
    td.append(b); tr.append(td); tEl.append(tr);
  }
  card.append(tEl); root.append(card);
}
async function tutorialDo(action, idx) {
  try {
    const r = await api('tutorials', { name: cur, action, idx });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    if (action === 'unlock-all') toast(r.changed ? t('toastTutorialsUnlocked', { changed: r.changed, unlocked: r.unlocked, total: r.total }) : t('toastTutorialsAlready'), r.changed ? 'ok' : '');
    else if (action === 'reset-all') toast(r.changed ? t('toastTutorialsReset', { changed: r.changed }) : t('toastTutorialsNoneReset'), r.changed ? 'ok' : '');
    else toast(t('toastTutorialToggled', { unlocked: r.unlocked, total: r.total }), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

// ---------------------------------------------------------------- files & documents tab (slot)
function renderFiles(root) {
  const fl = data.files;
  if (!fl) { root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; return; }
  const pct = fl.total ? Math.round((100 * fl.unlocked) / fl.total) : 0;
  const c = fl.counts || { story: { total: 0, unlocked: 0 }, radio: { total: 0, unlocked: 0 }, quest: { total: 0, unlocked: 0 } };
  const head = document.createElement('div'); head.className = 'card';
  const m = (v, lbl) => '<div class="metric"><b>' + esc(v) + '</b><span>' + esc(lbl) + '</span></div>';
  head.innerHTML = '<h3>' + ic('file') + esc(t('filesTitle')) + '</h3>' +
    '<div class="metrics" style="margin-bottom:12px">' +
      m(c.story.unlocked + ' / ' + c.story.total, t('filesStory')) +
      m(c.radio.unlocked + ' / ' + c.radio.total, t('filesRadio')) +
      m(c.quest.unlocked + ' / ' + c.quest.total, t('filesQuest')) +
    '</div>' +
    '<div class="bar" style="margin-bottom:12px"><i style="width:' + pct + '%"></i></div>';
  const actBar = document.createElement('div'); actBar.className = 'toolbar'; actBar.style.margin = '0 0 6px';
  const safeLocked = fl.safeLocked !== undefined ? fl.safeLocked : fl.locked;
  const bAll = document.createElement('button'); bAll.className = 'pri'; bAll.innerHTML = ic('check') + esc(t('unlockAllFiles'));
  bAll.disabled = safeLocked === 0;
  bAll.onclick = () => fileDo('unlock-all');
  const bStory = document.createElement('button'); bStory.innerHTML = ic('file') + esc(t('unlockStoryFiles'));
  bStory.disabled = c.story.unlocked >= c.story.total;
  bStory.onclick = () => fileDo('unlock-story');
  const bReset = document.createElement('button'); bReset.className = 'ghost'; bReset.innerHTML = ic('restore') + esc(t('resetAllFiles'));
  bReset.disabled = fl.unlocked === 0;
  bReset.onclick = async () => {
    if (await sure(t('resetFilesConfirmTitle'), t('resetFilesConfirmText'), t('resetAllFiles'), { danger: true })) fileDo('reset-all');
  };
  actBar.append(bAll, bStory, bReset);
  head.append(actBar);
  head.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('filesNote')) + '</p>');
  if (fl.storyRiskUnlocked > 0) {
    const rep = document.createElement('div');
    rep.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px;padding:8px 10px;border:1px solid var(--warn,#e5a93c);border-radius:6px;background:rgba(229,169,60,.08)';
    rep.innerHTML = '<span class="note" style="color:var(--warn,#e5a93c);margin:0;flex:1;min-width:220px">' + ic('warn') + esc(t('filesStoryRiskRepairBanner')) + '</span>';
    const bRep = document.createElement('button'); bRep.className = 'sm pri'; bRep.textContent = t('fileFixCh1Btn');
    bRep.onclick = () => fileDo('repair-ch1');
    rep.append(bRep);
    head.append(rep);
  } else if (fl.storyRiskLocked > 0) {
    head.insertAdjacentHTML('beforeend', '<p class="note" style="color:var(--warn,#e5a93c);margin-top:6px">' + ic('warn') + esc(t('filesStoryRiskBanner')) + '</p>');
  }
  root.append(head);

  const fbar = document.createElement('div'); fbar.className = 'toolbar';
  const segCat = document.createElement('span'); segCat.className = 'seg';
  for (const [k, lbl, n] of [['all', t('tutorialFilterAll'), fl.total], ['story', t('filesStory'), c.story.total], ['radio', t('filesRadio'), c.radio.total], ['quest', t('filesQuest'), c.quest.total]]) {
    const b = document.createElement('button'); b.className = (ui.fileCat || 'all') === k ? 'on' : ''; b.textContent = lbl + ' (' + n + ')';
    b.onclick = () => { ui.fileCat = k; render(); }; segCat.append(b);
  }
  const segSt = document.createElement('span'); segSt.className = 'seg';
  for (const [k, lbl] of [['all', t('tutorialFilterAll')], ['locked', t('tutorialFilterLocked')], ['unlocked', t('tutorialFilterUnlocked')]]) {
    const b = document.createElement('button'); b.className = (ui.fileFilter || 'all') === k ? 'on' : ''; b.textContent = lbl;
    b.onclick = () => { ui.fileFilter = k; render(); }; segSt.append(b);
  }
  fbar.append(segCat, Object.assign(document.createElement('span'), { className: 'sp' }), segSt);
  root.append(fbar);

  const filtered = fl.items.filter((x) =>
    (ui.fileCat === 'all' || x.cat === ui.fileCat) &&
    (ui.fileFilter === 'all' || (ui.fileFilter === 'unlocked' ? x.unlocked : !x.unlocked))
  );
  if (!filtered.length) { root.insertAdjacentHTML('beforeend', '<div class="card"><div class="empty">' + esc(t('nothingFound')) + '</div></div>'); return; }
  const region = (it) => fileDocLabel(it.id, 'story');
  const story = filtered.filter((x) => x.cat === 'story').sort((a, b) => a.id - b.id);
  const rest = filtered.filter((x) => x.cat !== 'story').sort((a, b) => (a.cat === b.cat ? a.id - b.id : a.cat === 'radio' ? -1 : 1));
  for (const name of [...new Set(story.map(region))]) {
    const all = fl.items.filter((x) => x.cat === 'story' && region(x) === name), open = all.filter((x) => x.unlocked).length;
    const rc = document.createElement('div'); rc.className = 'card';
    rc.innerHTML = '<h3>' + ic('file') + esc(t('filesStory') + ' · ' + name) + '<span class="sp"></span><span class="tag ' + (open === all.length ? 'st-done' : '') + '">' + open + ' / ' + all.length + '</span></h3>';
    const chips = document.createElement('div'); chips.className = 'chips';
    for (const it of story.filter((x) => region(x) === name)) {
      const b = document.createElement('button'); b.className = 'chip' + (it.unlocked ? ' on' : '');
      b.innerHTML = ic(it.unlocked ? 'check' : 'circle') + '#' + it.id;
      b.title = (it.unlocked ? t('tutorialUnlocked') : t('tutorialLocked')) + ' · ' + (it.unlocked ? t('tutorialBtnLock') : t('tutorialBtnUnlock'));
      b.onclick = () => fileDo('toggle', it.id);
      chips.append(b);
    }
    rc.append(chips); root.append(rc);
  }
  if (!rest.length) return;
  const card = document.createElement('div'); card.className = 'card'; card.style.padding = '4px 10px';
  const catLbl = { story: t('filesStory'), radio: t('filesRadio'), quest: t('filesQuest') };
  const tEl = document.createElement('table');
  tEl.innerHTML = '<tr><th style="width:56px">#</th><th>' + esc(t('filesColId')) + '</th><th style="width:170px">' + esc(t('filesColCat')) + '</th><th style="width:130px">' + esc(t('tutorialColStatus')) + '</th><th style="width:150px"></th></tr>';
  rest.forEach((it, idx) => {
    const tr = document.createElement('tr');
    const readable = typeof fileDocLabel === 'function' ? fileDocLabel(it.id, it.cat) : '';
    const idLabel = '#' + it.id + (readable ? ' · ' + readable : '');
    const riskTag = it.storyRisk ? ' <span class="tag" style="color:var(--warn,#e5a93c)" title="' + esc(t('filesStoryRiskBanner')) + '">' + esc(t('fileStoryRiskTag')) + '</span>' : '';
    tr.innerHTML = '<td class="mono dim">' + (idx + 1) + '</td><td class="mono">' + esc(idLabel) + riskTag + '</td>' +
      '<td><span class="tag">' + esc(catLbl[it.cat] || it.cat) + '</span></td>' +
      '<td><span class="tag ' + (it.unlocked ? 'st-done' : '') + '">' + ic(it.unlocked ? 'check' : 'circle') + esc(it.unlocked ? t('tutorialUnlocked') : t('tutorialLocked')) + '</span></td>';
    const td = document.createElement('td'); td.className = 'acts';
    if (it.storyRisk && !it.unlocked) {
      const b = document.createElement('button'); b.className = 'sm ghost'; b.disabled = true;
      b.textContent = t('fileAutoAfterHouseBtn');
      b.title = t('filesStoryRiskBanner');
      td.append(b);
    } else {
      const b = document.createElement('button');
      b.className = 'sm' + (it.needsRepair ? ' pri' : (it.unlocked ? ' ghost' : ''));
      b.textContent = it.needsRepair ? t('fileFixCh1Btn') : (it.unlocked ? t('tutorialBtnLock') : t('tutorialBtnUnlock'));
      if (it.storyLinked && it.unlocked && !it.needsRepair) { b.disabled = true; b.title = t('filesStoryKept'); }
      b.onclick = () => fileDo('toggle', it.id);
      td.append(b);
    }
    tr.append(td); tEl.append(tr);
  });
  card.append(tEl); root.append(card);
}
async function fileDo(action, target) {
  try {
    const r = await api('files', { name: cur, action, target });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    if (action === 'unlock-story' || action === 'unlock-all') {
      if (r.skippedStoryRisk > 0) {
        toast(r.changed ? t('toastFilesUnlockedSkipped', { changed: r.changed, unlocked: r.unlocked, total: r.total }) : t('toastFilesOnlyStoryRisk'), r.changed ? 'ok' : '');
      } else {
        toast(r.changed ? t('toastFilesUnlocked', { changed: r.changed, unlocked: r.unlocked, total: r.total }) : t('toastFilesAlready'), r.changed ? 'ok' : '');
      }
    } else if (action === 'repair-ch1') toast(t('toastFilesRepairedCh1', { unlocked: r.unlocked, total: r.total }), 'ok');
    else if (action === 'reset-all') toast(r.changed ? t('toastFilesReset', { changed: r.changed }) + (r.keptStory ? '\n' + t('filesStoryKept') : '') : t(r.keptStory ? 'filesStoryKept' : 'toastFilesNoneReset'), r.changed ? 'ok' : '');
    else toast(t('toastFileToggled', { unlocked: r.unlocked, total: r.total }), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

// ---------------------------------------------------------------- inventory
// The save keeps more inventories than the four the game shows Leon (or Ada) with: copies kept for other parts of the story. They are named by their kind.
const OTHER_KIND = { InventorySaveData: 'otherCase', UniqueInventorySaveData: 'otherRecipes', KeyItemInventorySaveData: 'otherKeys', TreasureInventorySaveData: 'otherTreasures' };
const INV_TITLE_KEYS = ['invCase', 'invRecipes', 'invKeys', 'invTreasures'];
function invTitle(i) {
  if (INV_TITLE_KEYS[i]) return t(INV_TITLE_KEYS[i]);
  const v = data && data.inventories[i]; const kindKey = (v && OTHER_KIND[v.kind]) || 'otherInventory', base = t(kindKey);
  const same = data ? data.inventories.filter((x) => x.index >= 4 && x.items.length && (OTHER_KIND[x.kind] || 'otherInventory') === kindKey) : [];
  return same.length > 1 ? base + ' ' + (same.findIndex((x) => x.index === i) + 1) : base;
}
function renderInventory(root) {
  const invs = data.inventories;
  const others = invs.filter((v) => v.items.length && v.index >= 4);
  if (ui.inv >= 4) ui.more = true;
  const visible = invs.filter((v) => v.index < 4 || (ui.more && v.items.length));
  if (ui.inv === 'storage' && !data.storage) ui.inv = 0;
  if (ui.inv !== 'storage' && !visible.find((v) => v.index === ui.inv)) ui.inv = visible[0] ? visible[0].index : 0;
  const inv = ui.inv === 'storage' ? { index: 'storage', items: data.storage } : invs[ui.inv];

  const top = document.createElement('div'); top.className = 'toolbar';
  const chips = document.createElement('div'); chips.className = 'chips';
  for (const v of visible) {
    const b = document.createElement('button'); b.className = 'chip' + (v.index === ui.inv ? ' on' : ''); b.innerHTML = ic(INV_ICON[v.index] || 'case') + esc(invTitle(v.index)) + '<span class="dim" style="margin-left:5px">(' + v.items.length + ')</span>';
    if (v.index >= 4) b.title = t('otherInvHint');
    b.onclick = () => { ui.inv = v.index; ui.cat = 'all'; render(); }; chips.append(b);
  }
  if (data.storage) {
    const b = document.createElement('button'); b.className = 'chip' + (ui.inv === 'storage' ? ' on' : ''); b.innerHTML = ic('case') + esc(t('invStorage')) + '<span class="dim" style="margin-left:5px">(' + data.storage.length + ')</span>';
    b.title = t('storageHint'); b.onclick = () => { ui.inv = 'storage'; render(); }; chips.insertBefore(b, chips.children[4] || null);
  }
  if (others.length) {
    const m = document.createElement('button'); m.className = 'chip ghost'; m.textContent = ui.more ? t('invHideOther') : t('invOther', { n: others.length });
    m.title = t('otherInvHint');
    m.onclick = () => { ui.more = !ui.more; if (!ui.more && ui.inv >= 4) ui.inv = 0; render(); }; chips.append(m);
  }
  top.append(chips); root.append(top);
  if (inv.index === 'storage') { renderStorage(root); return; }
  if (inv.index >= 4) { const n = document.createElement('p'); n.className = 'note'; n.style.marginTop = '0'; n.textContent = t('otherInvHint'); root.append(n); }
  const view3 = ui.view === '3d' && inv.index === 0 && !!inv.grid;
  const caseTools = inv.index === 0 && inv.sizes && inv.size ? renderCaseBar(root, inv, view3) : [];

  const bar = document.createElement('div'); bar.className = 'toolbar';
  const q = document.createElement('input'); q.placeholder = t('searchPlaceholder'); q.value = ui.q;
  const cats = [...new Set(inv.items.map((i) => i.cat || 'other'))].sort((a, b) => catRank(a) - catRank(b));
  const sel = document.createElement('select');
  sel.innerHTML = '<option value="all">' + esc(t('allCategories')) + '</option>' + cats.map((c) => `<option value="${c}">${esc(catName(c === 'other' ? null : c))}</option>`).join('');
  sel.value = cats.includes(ui.cat) ? ui.cat : 'all'; ui.cat = sel.value;
  const sortSel = document.createElement('select');
  sortSel.innerHTML = [['game', t('sortGame')], ['name', t('sortName')], ['cat', t('sortCat')], ['count', t('sortCount')], ['id', t('sortId')]].map(([v, lbl]) => `<option value="${v}">${esc(lbl)}</option>`).join('');
  sortSel.value = ui.sort;
  const add = document.createElement('button'); add.className = 'pri'; add.innerHTML = ic('plus') + esc(t('addItem')); add.onclick = () => openAdd();
  const addW = document.createElement('button'); addW.innerHTML = ic('plus') + esc(t('addWeapon')); addW.title = t('addWeaponHint'); addW.onclick = () => openWeapons();
  const extraBtns = [];
  if (inv.index === 0) extraBtns.push(addW);
  if (inv.index === 3 && inv.items.some((i) => i.sockets && i.sockets.length)) {
    const bestAll = document.createElement('button'); bestAll.innerHTML = ic('star') + esc(t('bestGemsAll')); bestAll.title = t('bestGemsAllTitle');
    bestAll.onclick = () => optimizeAllTreasures();
    extraBtns.push(bestAll);
  }
  bar.append(q, sel, sortSel, ...caseTools, Object.assign(document.createElement('span'), { className: 'sp' }), ...extraBtns, add);
  root.append(bar);

  const holder = document.createElement('div'); root.append(holder);
  bar.style.display = view3 ? 'none' : '';
  const draw = () => (view3 ? drawCase3D(holder, inv) : drawItems(holder, inv));
  q.oninput = () => { ui.q = q.value; draw(); };
  sel.onchange = () => { ui.cat = sel.value; draw(); };
  sortSel.onchange = () => { ui.sort = sortSel.value; ui.dir = 1; draw(); };
  draw();
}
function sortedItems(items) {
  const ql = ui.q.trim().toLowerCase();
  let list = items.filter((it) => (ui.cat === 'all' || (it.cat || 'other') === ui.cat) &&
    (!ql || String(itemName(it) || '').toLowerCase().includes(ql) || String(it.itemId.value).includes(ql)));
  const key = { game: (a) => a.idx, name: (a) => String(itemName(a) || 'zzz' + a.itemId.value).toLowerCase(), cat: (a) => String(catRank(a.cat)).padStart(2, '0') + '|' + String(itemName(a) || '').toLowerCase(),
    count: (a) => (a.count ? Number(a.count.value) : 0), id: (a) => Number(a.itemId.value) }[ui.sort];
  list = list.slice().sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * ui.dir; });
  return list;
}
// picture of a list row: the same as in the Case view (the category sign only for things without a picture or a name).
function listIcon(it, name) {
  const art = name ? itemArt(name, it.cat, [2, 1], it.itemId.value).svg : null;
  return '<span class="licon">' + (art ? '<span class="tile wtile c-' + (it.cat || 'other') + '">' + art + '</span>' : '<span class="tile c-' + (it.cat || 'other') + '">' + ic(it.cat || 'box') + '</span>') + '</span>';
}
// which numbers of an item mean something in the game: guns have ammo, knives and the body armour durability, stackable things a count
const BODY_ARMOR = '124001600';
function fieldsOf(it) {
  const knife = !!(it.upg && it.upg.some((u) => u.key === 'dura')) || /Knife/.test(it.name || '');
  const weapon = it.cat === 'weapon' || (it.cls === 'WeaponItem' && it.cat !== 'throw');
  const many = !!(it.count && Number(it.count.value) > 1);
  return { count: many || !['weapon', 'throw', 'heal', 'acc', 'special'].includes(it.cat), ammo: weapon && !knife, durability: (weapon && knife) || String(it.itemId.value) === BODY_ARMOR };
}
// things the game has only once: copies could confuse it
const UNIQUE = ['key', 'special', 'charm'];
// deleting asks first; a key item gets a stronger warning, because the story may need it
function confirmDelete(it, nm) {
  const name = nm || 'item #' + it.itemId.value;
  if (it.cat === 'key') return sure(t('delKeyTitle'), t('delKeyText', { name }), t('del'), { danger: true });
  return sure(t('del'), t('delText', { name }), t('del'), { danger: true });
}
// the sockets of a treasure: a choice of gems of the right shape + exact RE4R Merchant price calculator & optimal auto-fill
const GEMS = [
  [120830400, 'Ruby', 0, 3000, 'red'],
  [120833600, 'Sapphire', 0, 4000, 'blue'],
  [120835200, 'Yellow Diamond', 0, 7000, 'yellow'],
  [120832000, 'Emerald', 1, 5000, 'green'],
  [120838400, 'Alexandrite', 1, 6000, 'purple'],
  [120857600, 'Red Beryl', 1, 9000, 'red'],
];
const GEM_BY_ID = Object.fromEntries(GEMS.map((g) => [String(g[0]), g]));
const TREASURE_BASE = {
  122400000: 5000, 122401600: 4000, 122403200: 6000, 122404800: 19000, 122406400: 15000,
  122408000: 9000, 122409600: 4000, 122411200: 7000, 122412800: 11000, 122416000: 5000,
  120801600: 7000, 120803200: 1000, 120809600: 8000, 120812800: 7000, 120814400: 7000,
  120816000: 12000, 120817600: 6000, 120819200: 18000, 120820800: 12000, 120822400: 12000,
  120824000: 12000, 120825600: 10000, 120827200: 13000, 120828800: 10000, 120830400: 3000,
  120832000: 5000, 120833600: 4000, 120835200: 7000, 120838400: 6000, 120840000: 10000,
  120841600: 15000, 120843200: 10000, 120844800: 15000, 120846400: 8000, 120848000: 12000,
  120849600: 10000, 120851200: 12000, 120852800: 12000, 120854400: 9000, 120856000: 6000,
  120857600: 9000, 120860800: 10000, 120864000: 2500, 120865600: 5000,
};
function gemBonusInfo(gemIds) {
  const cols = {}; let gemSum = 0;
  for (const id of gemIds) { const g = GEM_BY_ID[String(id)]; if (!g) continue; gemSum += g[3]; cols[g[4]] = (cols[g[4]] || 0) + 1; }
  const counts = Object.values(cols).sort((a, b) => b - a);
  const uniq = counts.length;
  let mult = 1.0, name = '';
  if (uniq === 5) { mult = 2.0; name = 'Five Colors'; }
  else if (counts[0] === 5) { mult = 1.9; name = 'Quintet'; }
  else if (counts[0] === 3 && counts[1] === 2) { mult = 1.8; name = 'Duo & Trio'; }
  else if (counts[0] === 4) { mult = 1.7; name = 'Quartet'; }
  else if (uniq === 4) { mult = 1.6; name = 'Four Colors'; }
  else if (counts[0] === 2 && counts[1] === 2) { mult = 1.5; name = 'Two Duos'; }
  else if (counts[0] === 3) { mult = 1.4; name = 'Trio'; }
  else if (uniq === 3) { mult = 1.3; name = 'Three Colors'; }
  else if (counts[0] === 2) { mult = 1.2; name = 'Duo'; }
  else if (uniq === 2) { mult = 1.1; name = 'Two Colors'; }
  return { gemSum, mult, name };
}
function treasureSellValue(itemId, sockets) {
  const base = TREASURE_BASE[String(itemId)] || 0;
  if (!sockets || !sockets.length) return { base, gemSum: 0, mult: 1, name: '', total: base };
  const b = gemBonusInfo(sockets.map((s) => s.gem));
  return { base, ...b, total: Math.round((base + b.gemSum) * b.mult) };
}
function bestGemsFor(itemId, sockets) {
  const base = TREASURE_BASE[String(itemId)] || 0;
  const pools = sockets.map((s) => GEMS.filter((g) => g[2] === s.shape).map((g) => g[0]));
  let bestVal = -1, bestIds = null;
  const curIds = new Array(sockets.length);
  const walk = (i) => {
    if (i === sockets.length) {
      const b = gemBonusInfo(curIds);
      const val = Math.round((base + b.gemSum) * b.mult);
      if (val > bestVal) { bestVal = val; bestIds = curIds.slice(); }
      return;
    }
    for (const id of pools[i]) { curIds[i] = id; walk(i + 1); }
  };
  walk(0);
  return { total: bestVal, gems: sockets.map((s, i) => ({ pos: s.pos, gem: bestIds[i] })) };
}
function optimizeAllTreasures() {
  const trInv = data && data.inventories && data.inventories[3];
  if (!trInv) return;
  const entries = []; let totalVal = 0;
  for (const it of trInv.items) {
    if (!it.sockets || !it.sockets.length) continue;
    const best = bestGemsFor(it.itemId.value, it.sockets);
    entries.push({ idx: it.idx, gems: best.gems });
    totalVal += best.total * (it.count ? Math.max(1, Number(it.count.value)) : 1);
  }
  if (!entries.length) { toast(t('noGemTreasures'), ''); return; }
  if (typeof sfx !== 'undefined') sfx.upgrade();
  return structural('gems-all', { inv: 3, entries }, t('toastBestGemsAll', { n: entries.length, val: fmt(totalVal) }));
}
function gemRow(inv, it) {
  const tr = document.createElement('tr'); tr.className = 'upg';
  const td = document.createElement('td'); td.colSpan = 6; const g = document.createElement('div'); g.className = 'ugrid';
  for (const s of it.sockets) {
    const l = document.createElement('label'); l.append(document.createTextNode(t(s.shape ? 'squareSocket' : 'roundSocket', { n: s.pos + 1 })));
    const sel = document.createElement('select'); sel.style.width = 'auto';
    sel.innerHTML = '<option value="-1">' + esc(t('emptyOpt')) + '</option>' + GEMS.filter((x) => x[2] === s.shape).map(([id, n, , v]) => '<option value="' + id + '">' + n + ' (' + fmt(v) + ')</option>').join('');
    sel.value = String(s.gem); if (sel.value !== String(s.gem)) sel.insertAdjacentHTML('beforeend', '<option value="' + s.gem + '" selected>#' + s.gem + '</option>');
    sel.onchange = () => structural('gem', { inv: inv.index, idx: it.idx, pos: s.pos, gem: sel.value }, sel.value === '-1' ? t('toastSocketEmpty') : t('toastGemSet'));
    l.append(sel); g.append(l);
  }
  const calc = document.createElement('div'); calc.className = 'gem-calc';
  const val = treasureSellValue(it.itemId.value, it.sockets);
  calc.innerHTML = '<span class="dim">' + esc(t('gemValueLabel')) + '</span><span class="price">' + fmt(val.total) + ' PTAS</span>' +
    '<span class="bonus">' + (val.mult > 1 ? esc(t('gem_' + val.name.toLowerCase().replace(/[^a-z]/g, '')) + ' ×' + val.mult.toFixed(1)) : esc(t('gemNoBonus'))) + '</span><span class="sp"></span>';
  const bestBtn = document.createElement('button'); bestBtn.className = 'sm'; bestBtn.innerHTML = ic('star') + esc(t('gemBestBtn')); bestBtn.title = t('gemBestTitle');
  bestBtn.onclick = () => {
    const best = bestGemsFor(it.itemId.value, it.sockets);
    structural('gems', { inv: inv.index, idx: it.idx, gems: best.gems }, t('toastBestGems', { val: fmt(best.total) }));
  };
  calc.append(bestBtn);
  const n = document.createElement('div'); n.className = 'note'; n.textContent = t('gemNote');
  td.append(g, calc, n); tr.append(td); return tr;
}
function renderStorage(root) {
  const note = document.createElement('p'); note.className = 'note'; note.style.marginTop = '0';
  note.textContent = t('storageHint');
  root.append(note);
  const card = document.createElement('div'); card.className = 'card'; card.style.padding = '4px 10px';
  if (!data.storage.length) { card.innerHTML = '<div class="empty">' + esc(t('storageEmpty')) + '</div>'; root.append(card); return; }
  const tEl = document.createElement('table'); tEl.innerHTML = '<tr><th>' + esc(t('colItem')) + '</th><th style="width:220px">' + esc(t('colUpgrades')) + '</th><th style="width:150px"></th></tr>';
  data.storage.forEach((it, i) => {
    const tr = document.createElement('tr'); const nm = itemName(it) || 'Item #' + it.itemId.value;
    const up = (it.upg || []).filter((u) => u.key !== 'excl').map((u) => u.level.value).join(' / ') + ((it.upg || []).some((u) => u.key === 'excl' && Number(u.level.value)) ? ' + ' + t('exclusive') : '');
    tr.innerHTML = '<td><div class="irow">' + listIcon(it, nm) + '<div><div class="iname">' + esc(nm) + '</div><div class="dim mono" style="font-size:11px">ID ' + it.itemId.value + '</div></div></div></td><td class="dim mono">' + esc(up || '—') + '</td>';
    const td = document.createElement('td'); td.className = 'acts';
    if (it.upg) { const ub = document.createElement('button'); ub.className = 'sm icon'; ub.title = t('upgrades'); ub.innerHTML = ic('tools'); ub.onclick = () => { ui.upg['storage:' + i] = !ui.upg['storage:' + i]; render(); }; td.append(ub, ' '); }
    const b = document.createElement('button'); b.className = 'sm'; b.innerHTML = ic('case') + esc(t('toTheCase'));
    if (!canStore(it)) { b.disabled = true; b.title = t('onlyTypewriter'); }
    if (STORAGE_ONLY_IDS.includes(String(it.itemId.value))) { b.disabled = true; b.title = t('onlyTypewriter'); }
    b.onclick = () => structural('from-storage', { idx: i }, t('toastInCase', { name: nm }));
    td.append(b); tr.append(td); tEl.append(tr);
    if (it.upg && ui.upg['storage:' + i]) tEl.append(upgRow({ index: 'storage' }, { ...it, idx: i }));
  });
  card.append(tEl); root.append(card);
}
function drawItems(holder, inv) {
  holder.innerHTML = '';
  const list = sortedItems(inv.items);
  const card = document.createElement('div'); card.className = 'card'; card.style.padding = '4px 10px';
  const tEl = document.createElement('table');
  const th = (label, key, w) => `<th ${key ? `class="s" data-k="${key}"` : ''} style="${w ? 'width:' + w : ''}">${esc(label)}${ui.sort === key ? (ui.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  tEl.innerHTML = `<tr>${th(t('colItem'), 'name')}${th(t('colCategory'), 'cat')}${th(t('colCount'), 'count', '110px')}<th class="hide-s" style="width:90px">${esc(t('colAmmo'))}</th><th class="hide-s" style="width:90px">${esc(t('colDurability'))}</th><th style="width:80px"></th></tr>`;
  tEl.querySelectorAll('th.s').forEach((h) => (h.onclick = () => { if (ui.sort === h.dataset.k) ui.dir = -ui.dir; else { ui.sort = h.dataset.k; ui.dir = 1; } render(); }));
  for (const it of list) {
    const tr = document.createElement('tr');
    const nm = itemName(it);
    const upgSum = it.upg ? it.upg.filter((u) => u.key !== 'excl').map((u) => u.level.value).join('/') + (it.upg.some((u) => u.key === 'excl' && Number(u.level.value)) ? ' ★' : '') : '';
    const nameTd = document.createElement('td');
    nameTd.innerHTML = `<div class="irow">${listIcon(it, nm)}<div><div class="iname ${nm ? '' : 'u'}">${esc(nm || 'Item #' + it.itemId.value)}${it.equipped ? '<span class="badge-snap" style="margin-left:6px">EQ</span>' : ''}${upgSum ? `<span class="upgsummary" title="${esc(t('colUpgrades'))}">${esc(upgSum)}</span>` : ''}</div><div class="dim mono" style="font-size:11px">ID ${it.itemId.value}${it.slot ? ` · ${esc(t('cellPos', { x: it.slot.x, y: it.slot.y }))}` : ''}</div></div></div>`;
    nameTd.querySelector('.iname').style.cursor = 'pointer'; nameTd.querySelector('.iname').title = t('clickToLabel');
    nameTd.querySelector('.iname').onclick = async () => {
      const v = await askPrompt({ title: t('renameItemTitle'), text: t('renameItemText', { id: it.itemId.value }), value: nm || '', ok: t('renameSave') });
      if (v === null) return;
      if (v.trim()) userNames[it.itemId.value] = v.trim(); else delete userNames[it.itemId.value];
      try { localStorage.setItem(LS, JSON.stringify(userNames)); } catch { /* ignore */ } render();
    };
    tr.append(nameTd);
    const c = document.createElement('td'); c.innerHTML = `<span class="tag c-${it.cat || 'other'}">${ic(it.cat || 'box')}${esc(catName(it.cat))}</span>`; tr.append(c);
    const cell = (sc, cls) => { const td = document.createElement('td'); if (cls) td.className = cls; if (sc) td.append(field(sc, { width: '100%' })); else td.innerHTML = '<span class="dim">—</span>'; return td; };
    const show = fieldsOf(it);
    tr.append(cell(show.count && it.count), cell(show.ammo && it.ammo, 'hide-s'), cell(show.durability && it.durability, 'hide-s'));
    const a = document.createElement('td'); a.className = 'acts';
    const dup = document.createElement('button'); dup.className = 'sm icon'; dup.innerHTML = ic('copy'); dup.title = t('makeCopy');
    dup.onclick = () => structural('dup', { inv: inv.index, idx: it.idx }, t('toastCopyMade'));
    const del = document.createElement('button'); del.className = 'sm icon danger'; del.innerHTML = ic('trash'); del.title = t('del');
    del.onclick = async () => { if (await confirmDelete(it, nm)) structural('remove', { inv: inv.index, idx: it.idx }, t('toastRemoved')); };
    if (UNIQUE.includes(it.cat)) { dup.disabled = true; dup.title = t('uniqueItem'); }
    if (inv.index === 0 && it.cls === 'WeaponItem' && data.equipped) {
      const isKnife = /Knife/.test(it.name || '') || (it.upg || []).some((u) => u.key === 'dura');
      const eqSlot = isKnife ? 1 : 0;
      const eb = document.createElement('button'); eb.className = 'sm' + (it.equipped ? ' on' : '');
      eb.title = it.equipped ? t('unequipBtn') : t('equipBtn');
      eb.textContent = it.equipped ? t('unequipBtn') : t('equipBtn');
      eb.onclick = () => { if (typeof equipWeaponDo === 'function') equipWeaponDo(eqSlot, it.equipped ? -1 : it.idx); };
      a.append(eb, ' ');
    }
    if (inv.index === 0 && canStore(it) && data.storage) {
      const sb = document.createElement('button'); sb.className = 'sm icon'; sb.title = t('toStorage'); sb.innerHTML = ic('export');
      sb.onclick = () => structural('to-storage', { idx: it.idx }, t('toastInStorage', { name: nm || '#' + it.itemId.value })); a.append(sb, ' ');
    }
    if (it.upg) {
      const ub = document.createElement('button'); ub.className = 'sm icon'; ub.title = t('upgrades'); ub.innerHTML = ic('tools');
      ub.onclick = () => { ui.upg[inv.index + ':' + it.idx] = !ui.upg[inv.index + ':' + it.idx]; render(); };
      a.append(ub, ' ');
    }
    a.append(dup, ' ', del); tr.append(a); tEl.append(tr);
    if (it.upg && ui.upg[inv.index + ':' + it.idx]) tEl.append(upgRow(inv, it));
    if (it.sockets && it.sockets.length) tEl.append(gemRow(inv, it));
  }
  card.append(tEl); holder.append(card);
  if (!list.length) holder.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>';
  const info = document.createElement('p'); info.className = 'note';
  info.textContent = inv.grid && inv.index === 0 ? t('caseSizeInfo', { w: inv.grid[0], h: inv.grid[1] }) : '';
  holder.append(info);
}
async function structural(op, body, okMsg) {
  try {
    const r = await api(op, { name: cur, ...body });
    applyFresh(r); setButtons(); render();
    if (r.placedAt === false) okMsg += '\n' + t('notAtCell');
    toast(okMsg + (r.warn ? '\n' + t('approxSpot') : ''), r.warn ? '' : 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

// ---------------------------------------------------------------- merchant requests
function questState(q) {
  const done = q.subs.filter((s) => s.completed && Number(s.completed.value) === 1).length;
  return done === q.subs.length ? 'done' : done ? 'part' : 'todo';
}
function renderQuests(root) {
  const warn = document.createElement('div'); warn.className = 'card';
  warn.innerHTML = '<h3>' + ic('quest') + esc(t('questsTitle')) + '</h3><p class="note" style="margin:0">' + t('questsNote') + '</p>';
  root.append(warn);
  const doneCnt = data.quests.filter((q) => questState(q) === 'done').length;
  const spinelLeft = data.quests.reduce((sum, q) => {
    const info = cfg.questInfo && cfg.questInfo[q.id];
    return sum + (questState(q) !== 'done' && info && info.r ? info.r : 0);
  }, 0);
  const bar = document.createElement('div'); bar.className = 'toolbar';
  const seg = document.createElement('span'); seg.className = 'seg';
  for (const [k, label] of [['all', t('questFilterAll')], ['open', t('questFilterOpen')], ['done', t('questFilterDone')]]) {
    const b = document.createElement('button'); b.className = (ui.questFilter || 'all') === k ? 'on' : ''; b.textContent = label;
    b.onclick = () => { ui.questFilter = k; render(); }; seg.append(b);
  }
  const sumTag = document.createElement('span'); sumTag.className = 'tag'; sumTag.innerHTML = ic('gem') + esc(t('questSummary', { done: doneCnt, total: data.quests.length, spinel: spinelLeft }));
  const all = document.createElement('button'); all.className = 'pri'; all.innerHTML = ic('check') + esc(t('completeAllQuests'));
  all.onclick = async () => { if (await sure(t('questAllTitle'), t('questAllText'), t('questCompleteBtn'))) questDo('all'); };
  bar.append(seg, sumTag, Object.assign(document.createElement('span'), { className: 'sp' }), all); root.append(bar);
  const card = document.createElement('div'); card.className = 'card'; card.style.padding = '4px 10px';
  const tEl = document.createElement('table');
  tEl.innerHTML = '<tr><th style="width:60px">#</th><th>' + esc(t('colRequest')) + '</th><th style="width:120px">' + esc(t('tutorialColStatus')) + '</th><th class="hide-s" style="width:90px">' + esc(t('colTries')) + '</th><th style="width:170px"></th></tr>';
  const label = { done: t('questStatusDone'), part: t('questStatusPart'), todo: t('questStatusTodo') };
  const filtered = data.quests.filter((q) => {
    const st = questState(q);
    return ui.questFilter === 'all' || (ui.questFilter === 'done' ? st === 'done' : st !== 'done');
  });
  for (const q of filtered) {
    const st = questState(q);
    const tr = document.createElement('tr');
    const info = cfg.questInfo && cfg.questInfo[q.id];
    const goals = q.subs.map((s) => {
      const ok = s.completed && Number(s.completed.value) === 1;
      const nm = s.type === 'Item' ? t('questBring', { item: (s.itemName || (info && info.item) || '#' + s.item) + (s.num ? ' ×' + s.num : '') }) : s.type === 'Flag' ? t('questGoal') : t('questInGame');
      return `<span class="tag ${ok ? 'st-done' : ''}" style="margin:0 4px 4px 0">${ic(ok ? 'check' : 'circle')}${esc(nm)}</span>`;
    }).join('');
    const doable = q.subs.some((s) => s.type === 'Flag' && s.completed && Number(s.completed.value) !== 1);
    const itemSub = st !== 'done' && q.subs.find((s) => s.type === 'Item' && s.item && cfg.catalog[String(s.item)] && !cfg.catalog[String(s.item)].x);
    const head = info ? `<div class="iname">${esc(info.n)}</div><div class="dim" style="font-size:12px;margin:2px 0 4px">${esc(info.d)}${info.r ? ' ' + esc(t('questReward', { n: info.r })) : ''}</div>` : '<div class="iname u">' + esc(t('questNoDesc')) + '</div>';
    tr.innerHTML = `<td class="mono">${q.id}</td><td>${head}${goals}</td><td><span class="tag ${st === 'done' ? 'st-done' : st === 'part' ? 'st-part' : ''}">${ic(st === 'done' ? 'check' : 'circle')}${esc(label[st])}</span></td><td class="hide-s mono">${q.retry}</td>`;
    const td = document.createElement('td'); td.className = 'acts';
    if (itemSub) {
      const addB = document.createElement('button'); addB.className = 'sm';
      const iname = itemSub.itemName || cfg.catalog[String(itemSub.item)].n;
      const qty = Math.max(1, Number(itemSub.num) || 1);
      addB.innerHTML = ic('plus') + esc(t('questAddItemBtn', { item: iname + (qty > 1 ? ' ×' + qty : '') }));
      addB.title = t('questAddHint');
      addB.onclick = () => structural('add', { itemId: String(itemSub.item), count: qty }, t('toastItemAdded', { name: iname + (qty > 1 ? ' ×' + qty : '') }));
      td.append(addB);
    } else {
      const b = document.createElement('button'); b.className = 'sm'; b.innerHTML = ic('check') + esc(t('questCompleteBtn')); b.disabled = !doable;
      b.onclick = () => questDo(q.idx); td.append(b);
    }
    tr.append(td); tEl.append(tr);
  }
  if (!filtered.length) card.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>';
  else card.append(tEl);
  root.append(card);
}
async function questDo(idx) {
  try {
    const r = await api('quest-complete', { name: cur, idx });
    applyFresh(r); setButtons(); render();
    toast(r.changed ? t('toastGoals', { n: r.changed }) : t('toastNoGoals'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

// ---------------------------------------------------------------- add dialog
const add = { cat: 'ammo', q: '', sel: null };
// at: the cell of the case {x, y} chosen with a right click in the Case view (the new item goes there if it fits)
function openAdd(at) { add.at = at && at.x !== undefined ? at : null; $('#addModal').classList.add('on'); add.sel = null; drawAdd(); $('#addQ').focus(); }
$('#addClose').onclick = () => $('#addModal').classList.remove('on');
$('#addModal').onclick = (e) => { if (e.target.id === 'addModal') $('#addModal').classList.remove('on'); };
$('#addQ').oninput = (e) => { add.q = e.target.value; drawAdd(); };
function drawAdd() {
  const cats = Object.keys(cfg.categories).filter((c) => !['weapon', 'money'].includes(c));
  const box = $('#addCats'); box.innerHTML = '';
  const all = document.createElement('button'); all.className = 'chip' + (add.cat === 'all' ? ' on' : ''); all.textContent = t('questFilterAll'); all.onclick = () => { add.cat = 'all'; drawAdd(); }; box.append(all);
  for (const c of cats) { const b = document.createElement('button'); b.className = 'chip' + (add.cat === c ? ' on' : ''); b.innerHTML = ic(c) + esc(catName(c)); b.onclick = () => { add.cat = c; drawAdd(); }; box.append(b); }
  const ql = add.q.trim().toLowerCase();
  const rows = Object.entries(cfg.catalog).filter(([id, v]) => !['weapon', 'money'].includes(v.c) && !v.x && (v.c !== 'throw' || / (Grenade|Egg)$/.test(v.n)) && (ql || add.cat === 'all' || v.c === add.cat) &&
    (!ql || (userNames[id] || v.n).toLowerCase().includes(ql) || id.includes(ql))).sort((a, b) => a[1].n.localeCompare(b[1].n));
  const list = $('#addList'); list.innerHTML = '';
  for (const [id, v] of rows) {
    const d = document.createElement('div'); d.className = 'pick' + (add.sel === id ? ' on' : '');
    // the same picture as in the lists and the case
    d.innerHTML = `<span class="irow">${listIcon({ itemId: { value: id }, cat: v.c }, v.n)}<span>${esc(userNames[id] || v.n)}</span></span><span class="dim mono">${id}</span>`;
    d.onclick = () => { add.sel = id; drawAdd(); }; list.append(d);
  }
  if (!rows.length) list.innerHTML = '<div class="empty">' + esc(t('notInCatalog')) + '</div>';
  $('#addSel').textContent = add.sel ? t('selectedIs', { name: `${userNames[add.sel] || cfg.catalog[add.sel].n} (${add.sel})` }) : t('nothingSelected');
  $('#addGo').disabled = !add.sel;
}
$('#addQ').onkeydown = (e) => { if (e.key === 'Enter' && /^\d{6,}$/.test(e.target.value.trim())) { add.sel = e.target.value.trim(); if (!cfg.catalog[add.sel]) cfg.catalog[add.sel] = { n: 'Item #' + add.sel, c: 'ammo' }; $('#addSel').textContent = t('selectedIs', { name: 'ID ' + add.sel }); $('#addGo').disabled = false; } };
$('#addGo').onclick = async () => {
  if (!add.sel) return;
  const count = Number($('#addCount').value) || 1;
  $('#addModal').classList.remove('on');
  await structural('add', { itemId: add.sel, count, ...(add.at ? { at: add.at } : {}) }, t('toastItemAdded', { name: userNames[add.sel] || cfg.catalog[add.sel].n }));
};

// ---------------------------------------------------------------- Advanced: one-time warning (remembered in config.json)
function renderAdvancedGate(root) {
  const card = document.createElement('div'); card.className = 'card'; card.style.borderLeft = '4px solid var(--danger)';
  card.innerHTML = '<h3 style="margin:0 0 8px">' + ic('tools') + ' ' + esc(t('advTitle')) + '</h3>' +
    '<p style="margin:0 0 8px">' + esc(t('advText')) + '</p>' +
    '<p class="note" style="margin:0 0 12px">' + esc(t('advText2')) + '</p>' +
    '<label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;margin-bottom:12px"><input type="checkbox" id="advOk" style="width:auto;margin-top:3px"><span>' + esc(t('advAccept')) + '</span></label>' +
    '<button class="pri" id="advGo" disabled>' + esc(t('advGo')) + '</button>';
  root.append(card);
  const ok = card.querySelector('#advOk'), go = card.querySelector('#advGo');
  ok.onchange = () => { go.disabled = !ok.checked; };
  go.onclick = async () => { try { await api('advanced-accept', {}); cfg.advancedAccepted = true; render(); } catch (e) { toast(e.message, 'err'); } };
}
// ---------------------------------------------------------------- add a weapon from another slot
const wpn = { list: [], sel: null };
const slotNo = (f) => { const m = /^data(\d+)Slot\.bin$/.exec(f); return m ? Number(m[1]) : 0; };
const isSW = (f) => slotNo(f) >= 100; // slots 100 and up are Separate Ways
async function openWeapons(at) {
  wpn.at = at && at.x !== undefined ? at : null;
  $('#wpnModal').classList.add('on'); wpn.sel = null; $('#wpnGo').disabled = true; $('#wpnSel').textContent = t('nothingSelected');
  $('#wpnList').innerHTML = '<div class="empty">' + esc(t('lookingSlots')) + '</div>';
  try { wpn.lib = (await api('weapon-library', { name: cur })).weapons; wpn.list = (await api('weapon-sources', { name: cur })).weapons; drawWeapons(); }
  catch (e) { $('#wpnList').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; }
}
// weapons the game keeps only in the storage (see STORAGE_ONLY in app/inventory.js)
const STORAGE_ONLY_IDS = ['278208256'];
// what the game lets the player put into the storage: weapons (not grenades or eggs) and their attachments (see storable in app/inventory.js)
const upgLabel = (u) => (u.key === 'excl' ? t('exclusive') : ['fire', 'ammo', 'reload', 'rapid', 'dura'].includes(u.key) ? t('upg_' + u.key) : u.label || u.key);
const canStore = (it) => (it.cls === 'WeaponItem' && it.cat !== 'throw') || it.cat === 'acc';
const wpnNote = (n) => (/^Bonus weapon: the game deletes/.test(n) ? t('noteBonusDel') : /^Bonus weapon/.test(n) ? t('noteBonusMay') : /^Extra content/.test(n) ? t('noteDlc') : n);
const FIT_TEXT = { ok: 'fitOk', turn: 'fitTurn', none: 'fitNone', storage: 'toStorage' };
// one line of the "Add weapon" list: picture, name, whether it fits the case now
function weaponRow(w, name, info) {
  const d = document.createElement('div'); d.className = 'pick wpick' + (wpn.sel === w ? ' on' : '') + (w.fit === 'none' ? ' full' : '');
  const art = w.cells ? itemArt(w.name, 'weapon', [Math.max(...w.cells), Math.min(...w.cells)], w.itemId).svg : null;
  d.innerHTML = '<span class="wpic">' + (art || '') + '</span><span class="wname">' + esc(name) + (w.note ? '<span class="wnote">' + esc(wpnNote(w.note)) + '</span>' : '') + '</span>' +
    '<span class="wmeta"><b class="fit-' + w.fit + '">' + esc(t(FIT_TEXT[w.fit])) + (w.size ? ' · ' + esc(w.size) : '') + '</b><span class="dim mono">' + esc(info) + '</span></span>';
  d.onclick = () => {
    if (w.fit === 'none') {
      if (!w.slot && data.storage) { ask({ title: t('noRoomTitle'), text: t('noRoomStorage', { size: w.size, name }), buttons: [{ id: 'no', label: t('cancel') }, { id: 'st', label: t('toStorage'), kind: 'pri' }] }).then((v) => { if (v === 'st') { $('#wpnModal').classList.remove('on'); structural('lib-to-storage', { lib: w.itemId }, t('toastInStorage', { name })); } }); return; }
      toast(t('noRoomText', { size: w.size, name }), 'err'); return;
    }
    wpn.sel = w; $('#wpnSel').textContent = t('selectedIs', { name }); $('#wpnGo').disabled = false; drawWeapons();
  };
  return d;
}
function drawWeapons() {
  const box = $('#wpnList'); box.innerHTML = '';
  const head = (text) => { const h = document.createElement('div'); h.className = 'dim'; h.style.cssText = 'margin:10px 2px 4px;font-weight:600'; h.textContent = text; box.append(h); };
  if ((wpn.lib || []).length) head(t('wpnNewHead'));
  for (const w of wpn.lib || []) box.append(weaponRow(w, itemName({ itemId: { value: w.itemId }, name: w.name }) || w.name, 'ID ' + w.itemId));
  if (wpn.list.length) head(t('wpnCopyHead'));
  for (const w of wpn.list) {
    const up = w.upg.filter((u) => u.key !== 'excl').map((u) => upgLabel(u) + ' ' + u.level).join(' · ') + (w.upg.some((u) => u.key === 'excl' && u.level) ? ' + ' + t('exclusive') : '');
    box.append(weaponRow(w, w.name || ('#' + w.itemId), slotTitle(w.slot) + ' · ' + up));
  }
  if (!wpn.list.length && !(wpn.lib || []).length) box.innerHTML = '<div class="empty">' + esc(t('wpnNone')) + '</div>';
}
$('#wpnClose').onclick = () => $('#wpnModal').classList.remove('on');
$('#wpnModal').onclick = (e) => { if (e.target.id === 'wpnModal') $('#wpnModal').classList.remove('on'); };
$('#wpnGo').onclick = async () => {
  const w = wpn.sel; if (!w) return;
  if (w.note && !(await sure(t('questAddItemBtn', { item: w.name }) + '?', wpnNote(w.note), t('addBtn')))) return;
  $('#wpnModal').classList.remove('on');
  const at = wpn.at ? { at: wpn.at } : {};
  if (w.storageOnly) { await structural('add-weapon', { lib: w.itemId }, t('toastInStorage', { name: w.name }) + '\n' + t('onlyTypewriter')); return; }
  if (!w.slot) { await structural('add-weapon', { lib: w.itemId, ...at }, t('toastWpnNew')); return; }
  await structural('add-weapon', { from: w.slot, idx: w.idx, ...at }, t('toastWpnCopy', { slot: slotTitle(w.slot) }));
};

// ---------------------------------------------------------------- tree (advanced)
let treeState = { id: null, q: '' };
async function renderTree(root) {
  const bar = document.createElement('div'); bar.className = 'card';
  bar.innerHTML = '<div class="note" style="margin:0 0 8px">' + esc(t('treeHint')) + '</div><input id="q" placeholder="' + esc(t('treeSearch')) + '">';
  root.append(bar);
  const out = document.createElement('div'); root.append(out);
  const q = $('#q', bar); q.value = treeState.q;
  let timer;
  q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { treeState.q = q.value; q.value.trim().length >= 2 ? showSearch(out, q.value) : showNode(out, treeState.id ?? data.root); }, 250); };
  if (treeState.q.trim().length >= 2) showSearch(out, treeState.q); else showNode(out, treeState.id ?? data.root);
}
async function showSearch(out, q) {
  const r = await api('search', { name: cur, q });
  out.innerHTML = '';
  const tbl = document.createElement('table');
  tbl.innerHTML = '<tr><th>Name</th><th>Type</th><th>Value</th></tr>';
  for (const x of r.results) {
    const tr = document.createElement('tr'); tr.className = 'row';
    tr.innerHTML = `<td>${esc(x.name || '')}</td><td class="dim">${esc(x.cls || x.kind)}</td><td class="mono">${x.value !== undefined ? esc(x.value) : ''}</td>`;
    tr.onclick = () => { treeState.q = ''; $('#q').value = ''; showNode(out, x.kind === 'v' ? x.parent : x.id); };
    tbl.append(tr);
  }
  out.append(tbl);
  if (r.more) { const n = document.createElement('p'); n.className = 'note'; n.textContent = t('searchMore'); out.append(n); }
  if (!r.results.length) out.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>';
}
async function showNode(out, id) {
  treeState.id = id;
  const d = await api('node', { name: cur, id });
  out.innerHTML = '';
  const cr = document.createElement('div'); cr.className = 'crumbs';
  const parts = [{ id: data.root, name: 'root' }, ...d.path.filter((p) => p.id !== data.root)];
  parts.forEach((p, i) => { const a = document.createElement('a'); a.textContent = p.name; a.onclick = () => showNode(out, p.id); cr.append(a); if (i < parts.length - 1) cr.append(document.createTextNode(' › ')); });
  out.append(cr);
  if (d.cls) { const c = document.createElement('p'); c.className = 'dim mono'; c.textContent = d.cls; out.append(c); }
  if (d.info) { const c = document.createElement('p'); c.className = 'dim'; c.textContent = I18N.t('arrayInfo', { n: d.info.cnt }) + (d.info.blob ? ' ' + I18N.t('arrayBinary') : ''); out.append(c); }
  const t = document.createElement('table');
  t.innerHTML = '<tr><th>Field</th><th>Type</th><th>Value</th></tr>';
  for (const c of d.children || []) {
    const tr = document.createElement('tr');
    const nameTd = document.createElement('td'); nameTd.textContent = c.name; tr.append(nameTd);
    const typeTd = document.createElement('td'); typeTd.className = 'dim';
    const valTd = document.createElement('td');
    if (c.kind === 'o') { typeTd.textContent = c.cls || '(empty)'; valTd.innerHTML = `<span class="dim">${c.count} fields ›</span>`; tr.className = 'row'; tr.onclick = () => showNode(out, c.id); }
    else if (c.kind === 'a') { typeTd.textContent = 'array'; valTd.innerHTML = `<span class="dim">${c.count} items ›</span>`; tr.className = 'row'; tr.onclick = () => showNode(out, c.id); }
    else if (c.kind === 'e') {
      typeTd.textContent = c.esz === 1 ? 'byte' : (c.et === 0xb ? 'float' : 'int');
      const i = document.createElement('input'); i.className = 'mono'; i.value = c.value;
      i.onchange = async () => { try { const r = await api('set', { name: cur, off: c.off, esz: c.esz, et: c.et, value: i.value }); i.value = r.value; c.value = r.value; } catch (e) { toast(e.message, 'err'); i.value = c.value; } };
      valTd.append(i);
    } else {
      typeTd.textContent = ({ 1: 'enum', 2: 'bool', 4: 'u8', 7: 'u32', 8: 'int32', 9: 'u64', 10: 'int64', 11: 'float', 15: 'string', 16: 'vec' }[c.tag] || 't' + c.tag) + (c.sz ? ` (${c.sz})` : '');
      if (c.editable) valTd.append(field({ id: c.id, value: c.value, editable: true }, { raw: true })); else valTd.innerHTML = `<span class="mono">${esc(c.value)}</span>`;
    }
    tr.append(typeTd, valTd); t.append(tr);
  }
  out.append(t);
  if (!(d.children || []).length) out.insertAdjacentHTML('beforeend', '<div class="empty">Empty</div>');
}

// ---------------------------------------------------------------- header actions
if ($('#bCheckpoint')) $('#bCheckpoint').onclick = async () => {
  if (!cur) return;
  const si = data && data.overview && data.overview.slotInfo;
  const def = slotTitle(cur) + (si && si.chapter ? ' · Ch. ' + si.chapter : '');
  const label = await askPrompt({ title: t('checkpointTitle'), text: t('checkpointText'), value: def, ok: t('checkpointSave') });
  if (label === null) return;
  try {
    const r = await api('checkpoint', { name: cur, label: label.trim() || def });
    if (typeof sfx !== 'undefined') sfx.save();
    toast(t('checkpointSaved', { label: r.label }), 'ok');
  } catch (e) { toast(e.message, 'err'); }
};
$('#bRevert').onclick = async () => {
  if (!(await sure(t('discardConfirmTitle'), t('discardConfirmText', { name: slotTitle(cur) }), t('discardBtn'), { danger: true }))) return;
  try { const r = await api('revert', { name: cur }); applyFresh(r); render(); toast(t('toastDiscarded'), 'ok'); } catch (e) { toast(e.message, 'err'); }
};
async function save(target, force, forceChanged) {
  try {
    toast(t('writing'));
    const r = await api('save', { name: cur, target, force, forceChanged });
    if (r.running) { if (await sure(t('gameRunningBanner'), t('gameRunningHint'), t('writeAnyway'))) return save(target, true); return; }
    if (r.changed) { if (await sure(t('changedTitle'), t('changedText'), t('writeAnyway'), { danger: true })) return save(target, force, true); return; }
    if (typeof sfx !== 'undefined') sfx.save();
    toast(target === 'game' ? t('toastWritten') + '\n' + t('backupAt', { path: r.backup }) : t('toastExported', { path: r.path }), 'ok');
    if (data) data.dirty = false; updateDirty();
    fx.saved($(target === 'game' ? '#bGame' : '#bOut'));
    if (cur === 'data00-1.bin') { try { const ps = await api('profile-summary'); profileSum = ps.profile || null; } catch { /* ignore */ } }
    await loadFiles();
  } catch (e) { if (typeof sfx !== 'undefined') sfx.err(); toast(e.message, 'err'); }
}
// ---- restore from backup / file
$('#restoreClose').onclick = () => $('#restoreModal').classList.remove('on');
$('#restoreModal').onclick = (e) => { if (e.target.id === 'restoreModal') $('#restoreModal').classList.remove('on'); };
$('#bRestore').onclick = async () => {
  $('#restoreFor').textContent = slotTitle(cur) + ' (' + cur + ')';
  const list = $('#restoreList'); list.innerHTML = '<div class="empty">' + esc(t('loading')) + '</div>';
  $('#restoreModal').classList.add('on');
  try {
    const r = await api('backups', { name: cur });
    list.innerHTML = '';
    if (!r.backups.length) list.innerHTML = '<div class="empty">' + esc(t('noBackupsYet')) + '</div>';
    for (const b of r.backups) {
      const d = document.createElement('div'); d.className = 'pick';
      d.innerHTML = '<span>' + esc(b.label) + '<br><span class="dim" style="font-size:12px">' + new Date(b.when).toLocaleString(I18N.locale()) + ' · ' + fmtSize(b.size) + '</span></span>';
      const btn = document.createElement('button'); btn.className = 'sm'; btn.innerHTML = ic('restore') + esc(t('restoreBtn'));
      btn.onclick = async () => { if (await sure(t('restoreAskTitle'), t('restoreAskText', { name: slotTitle(cur) }), t('restoreBtn'))) doRestore('restore', { id: b.id }); };
      d.append(btn); list.append(d);
    }
  } catch (e) { list.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; }
};
$('#restorePick').onclick = () => $('#restoreFile').click();
async function restoreUploadedFile(f) {
  if (!f) return;
  if (!(await sure(t('restoreFileTitle'), t('restoreFileText', { name: slotTitle(cur), file: f.name }), t('restoreBtn')))) return;
  const buf = new Uint8Array(await f.arrayBuffer()); let bin = '';
  for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
  doRestore('restore-upload', { data: btoa(bin) });
}
$('#restoreFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  await restoreUploadedFile(f);
};
if ($('#restoreDrop')) {
  const dz = $('#restoreDrop');
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) restoreUploadedFile(f); });
}
async function doRestore(route, body, force) {
  try {
    toast(t('restoring'));
    const r = await api(route, { name: cur, ...body, force });
    if (r.running) { if (await sure(t('gameRunningBanner'), t('gameRunningHint'), t('writeAnyway'))) return doRestore(route, body, true); return; }
    $('#restoreModal').classList.remove('on');
    toast(t('toastRestored', { name: slotTitle(cur) }) + '\n' + t('backupAt', { path: r.backup }), 'ok');
    await loadFiles(); await openFile(cur);
  } catch (e) { toast(e.message, 'err'); }
}

Promise.all([I18N.ready, loadFiles()]).finally(() => fx.ready()).then(() => {
  I18N.applyStatic();
  if (cfg.noSaveDir) { view.innerHTML = '<div class="empty">' + esc(t('noSaveDirText')) + '</div>'; return; }
  showStart(); loadSummaries().then(() => { if (!cur) showStart(); });
}).catch((e) => toast(e.message, 'err'));
