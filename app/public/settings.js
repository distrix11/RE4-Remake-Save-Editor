'use strict';
// Settings (save folder / Steam account), backup manager, diagnostics and the "unrecognised format" banner.

// ---------------------------------------------------------------- format warning banner
function showWarnings(list) {
  if (!list || !list.length) { const cb = $('#caseBanner'); if (cb && !(data && data.isSlot)) cb.hidden = true; }
  const el = $('#fmtBanner');
  if (!list || !list.length) { el.hidden = true; return; }
  el.innerHTML = ic('close') + '<span>' + esc(t('fmtWarn', { what: list[0] + (list.length > 1 ? ', +' + (list.length - 1) : '') })) + '</span>';
  el.hidden = false;
}

// ---------------------------------------------------------------- settings
// one window with two tabs: Settings and About
function showSettingsTab(name) {
  for (const [k, tab, pane] of [['settings', '#tabSettings', '#paneSettings'], ['about', '#tabAbout', '#paneAbout']]) {
    $(tab).classList.toggle('on', k === name); $(pane).hidden = k !== name;
  }
  $('#settingsModal').classList.add('on');
}
async function openSettings() {
  showSettingsTab('settings');
  try {
    const s = await api('settings');
    $('#setDir').value = s.saveDir || '';
    $('#setDots').value = s.weaponDots;
    $('#setVersion').textContent = 'RE4 Save Editor ' + s.version + ' · config file: app/config.json';
    const box = $('#setCands'); box.innerHTML = '';
    if (!s.candidates.length) box.innerHTML = '<div class="dim" style="font-size:12px">' + esc(t('noFolders')) + '</div>';
    for (const c of s.candidates) {
      const d = document.createElement('div'); d.className = 'pick' + (c.dir.toLowerCase() === String(s.saveDir || '').toLowerCase() ? ' on' : '');
      d.innerHTML = '<span><b>' + esc(t('steamAccount', { id: c.account })) + '</b><br><span class="dim mono" style="font-size:11px">' + esc(c.dir) + '</span><br><span class="dim" style="font-size:12px">' + esc(t('lastSave', { date: new Date(c.mtime).toLocaleString(I18N.locale()) })) + '</span></span>';
      const b = document.createElement('button'); b.className = 'sm'; b.textContent = t('useBtn'); b.onclick = () => applyFolder(c.dir);
      d.append(b); box.append(d);
    }
  } catch (e) { toast(e.message, 'err'); }
}
async function applyFolder(dir) {
  try {
    await api('settings', { saveDir: dir });
    $('#settingsModal').classList.remove('on');
    data = null; cur = null; setButtons(); showWarnings([]);
    await loadFiles();
    showStart(); loadSummaries().then(() => { if (!cur) showStart(); });
    toast(t('saveFolderSet'), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}
$('#setDots').onchange = (e) => api('weapon-dots', { mode: e.target.value }).catch((x) => toast(x.message, 'err'));
$('#bSettings').onclick = openSettings;
$('#tabSettings').onclick = openSettings;
$('#settingsClose').onclick = () => $('#settingsModal').classList.remove('on');
$('#settingsModal').onclick = (e) => { if (e.target.id === 'settingsModal') $('#settingsModal').classList.remove('on'); };
$('#setApply').onclick = () => applyFolder($('#setDir').value.trim());
$('#setBrowse').onclick = async () => {
  try { const r = await api('browse'); if (r.dir) $('#setDir').value = r.dir; } catch (e) { toast(e.message, 'err'); }
};
$('#setOpenSave').onclick = () => api('open-folder', { which: 'save' }).catch((e) => toast(e.message, 'err'));
$('#setDiag').onclick = async () => {
  try {
    const r = await api('diagnostics');
    try { await navigator.clipboard.writeText(r.text); toast(t('diagCopied'), 'ok'); }
    catch { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.text], { type: 'text/plain' })); a.download = 're4-editor-diagnostics.txt'; a.click(); toast(t('diagSaved'), 'ok'); }
  } catch (e) { toast(e.message, 'err'); }
};
// no save folder yet (first run on an unusual setup): ask for it right away
(function waitForConfig(n) { if (typeof cfg !== 'undefined' && cfg) { if (cfg.noSaveDir) openSettings(); } else if (n < 40) setTimeout(() => waitForConfig(n + 1), 250); })(0);

// ---------------------------------------------------------------- backup manager
let bkCache = [], bkSlotFilter = 'all';
function renderBackupList() {
  const list = $('#bkList'); list.innerHTML = '';
  const shown = bkSlotFilter === 'all' ? bkCache : bkCache.filter((b) => b.file === bkSlotFilter);
  if (!shown.length) { list.innerHTML = '<div class="empty">' + esc(t('noBackupsYet')) + '</div>'; return; }
  for (const b of shown) {
    const d = document.createElement('div'); d.className = 'pick';
    const badge = b.kind === 'checkpoint' ? '<span class="badge-snap">' + esc(t('checkpointBadge')) + '</span>' : '';
    d.innerHTML = '<span>' + badge + '<b>' + esc(slotTitle(b.file)) + '</b> <span class="dim mono" style="font-size:11px">' + esc(b.file) + '</span><br><span class="dim" style="font-size:12px">' + esc(b.label) + ' · ' + new Date(b.when).toLocaleString(I18N.locale()) + ' · ' + fmtSize(b.size) + '</span></span>';
    const acts = document.createElement('span'); acts.style.whiteSpace = 'nowrap';
    const rs = document.createElement('button'); rs.className = 'sm'; rs.innerHTML = ic('restore') + esc(t('restoreBtn'));
    rs.onclick = async () => { if (await sure(t('restoreAskTitle'), t('restoreAskText', { name: slotTitle(b.file) }), t('restoreBtn'))) restoreFromManager(b); };
    acts.append(rs);
    if (b.deletable !== false && !b.protected || b.kind === 'checkpoint') {
      const del = document.createElement('button'); del.className = 'sm icon danger'; del.title = t('bkDelete'); del.innerHTML = ic('trash'); del.style.marginLeft = '6px';
      del.onclick = async () => { try { await api('backup-delete', { id: b.id, file: b.file }); openBackups(); } catch (e) { toast(e.message, 'err'); } };
      acts.append(del);
    }
    d.append(acts); list.append(d);
  }
}
async function openBackups() {
  $('#bkModal').classList.add('on');
  const list = $('#bkList'); list.innerHTML = '<div class="empty">' + esc(t('loading')) + '</div>';
  try {
    const r = await api('backups-all');
    bkCache = r.backups || [];
    $('#bkInfo').textContent = t('bkInfo', { n: bkCache.length, size: fmtSize(r.total) });
    const sel = $('#bkFilter');
    if (sel) {
      const files = [...new Set(bkCache.map((b) => b.file))].sort();
      sel.innerHTML = '<option value="all">' + esc(t('allSlotsFilter')) + '</option>' + files.map((f) => '<option value="' + esc(f) + '">' + esc(slotTitle(f)) + '</option>').join('');
      if (bkSlotFilter !== 'all' && !files.includes(bkSlotFilter)) bkSlotFilter = 'all';
      sel.value = bkSlotFilter;
      sel.onchange = () => { bkSlotFilter = sel.value; renderBackupList(); };
    }
    renderBackupList();
  } catch (e) { list.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; }
}
async function restoreFromManager(b, force) {
  try {
    const r = await api('restore', { name: b.file, id: b.id, force });
    if (r.running) { if (await sure(t('gameRunningBanner'), t('gameRunningHint'), t('writeAnyway'))) return restoreFromManager(b, true); return; }
    toast(t('toastRestored', { name: slotTitle(b.file) }) + '\n' + t('backupAt', { path: r.backup }), 'ok');
    $('#bkModal').classList.remove('on');
    await loadFiles(); if (cur === b.file) await openFile(cur);
  } catch (e) { toast(e.message, 'err'); }
}
$('#setBackups').onclick = () => { $('#settingsModal').classList.remove('on'); openBackups(); };
$('#bkClose').onclick = () => $('#bkModal').classList.remove('on');
$('#bkModal').onclick = (e) => { if (e.target.id === 'bkModal') $('#bkModal').classList.remove('on'); };
$('#bkOpen').onclick = () => api('open-folder', { which: 'backups' }).catch((e) => toast(e.message, 'err'));
$('#bkClean').onclick = async () => {
  const keep = Number($('#bkKeep').value) || 5;
  if (!(await sure(t('bkCleanTitle'), t('bkCleanText', { n: keep }), t('del'), { danger: true }))) return;
  try { const r = await api('backup-cleanup', { keep }); toast(t('toastBkCleaned', { n: r.removed }), 'ok'); openBackups(); } catch (e) { toast(e.message, 'err'); }
};

// ---------------------------------------------------------------- theme, animations & language
const animNote = () => { $('#setAnimNote').hidden = !(fx.mode() === 'auto' && fx.systemOff()); };
$('#setAnim').value = fx.mode(); animNote();
$('#setAnim').onchange = (e) => { fx.setMode(e.target.value); animNote(); };
if ($('#setTheme')) {
  const VALID_THEMES = ['re4', 'merchant', 'winter', 'herb'];
  const isWinter = () => { const m = new Date().getMonth(); return m === 11 || m === 0 || m === 1; };
  const resolveTheme = (m) => (m === 'auto' ? (isWinter() ? 'winter' : 're4') : (VALID_THEMES.includes(m) ? m : 're4'));
  const applyTheme = (m) => {
    document.documentElement.dataset.theme = resolveTheme(m);
    if (typeof fx !== 'undefined' && fx.syncSnow) fx.syncSnow();
  };
  window.setAppTheme = (mode) => {
    const v = mode === 'auto' || VALID_THEMES.includes(mode) ? mode : 'auto';
    try { localStorage.setItem('RE4_theme', v); } catch { /* ignore */ }
    if ($('#setTheme')) $('#setTheme').value = v;
    applyTheme(v);
  };
  let curTheme = 'auto';
  try { curTheme = localStorage.getItem('RE4_theme') || 'auto'; } catch { /* ignore */ }
  applyTheme(curTheme);
  $('#setTheme').value = curTheme === 'auto' || VALID_THEMES.includes(curTheme) ? curTheme : 'auto';
  $('#setTheme').onchange = (e) => window.setAppTheme(e.target.value);
}
if ($('#setLang')) {
  $('#setLang').value = I18N.mode();
  $('#setLang').onchange = (e) => I18N.setMode(e.target.value);
}
if ($('#setSfx') && typeof sfx !== 'undefined') {
  $('#setSfx').value = sfx.mode();
  $('#setSfx').onchange = (e) => { sfx.setMode(e.target.value); if (e.target.value === 'on') sfx.select(); };
}

// ---------------------------------------------------------------- desktop shortcut & full backup zip
if ($('#setExportAll')) $('#setExportAll').onclick = () => { if (typeof exportAllSavesZip === 'function') exportAllSavesZip(); };
$('#setShortcut').onclick = async () => {
  try { await api('shortcut', {}); toast(t('shortcutCreated'), 'ok'); } catch (e) { toast(e.message, 'err'); }
};

// ---------------------------------------------------------------- header: always one line, labels go away step by step when the window is narrow
(() => {
  const h = document.querySelector('body>header');
  if (!h) return;
  const steps = ['fit1', 'fit2', 'fit3', 'wrap'];
  const fit = () => {
    h.classList.remove(...steps);
    for (const s of steps) { if (h.scrollWidth <= h.clientWidth) break; h.classList.add(s); }
  };
  window.fitHeader = fit;
  new ResizeObserver(fit).observe(h);
  // the language, the "Unsaved" mark and button texts change the width too
  new MutationObserver(fit).observe(h, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  fit();
})();
