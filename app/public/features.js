'use strict';
// Newer UI features: unsaved-changes indicator + pre-save summary, attaché case map (drag & drop),
// case size, weapon upgrades, slot copy. Shares globals with app.js (loaded after it).

// ---------------------------------------------------------------- unsaved changes
function updateDirty() {
  const el = $('#dirty'); if (el) el.hidden = !(data && data.dirty);
  const u = $('#bUndo'); if (u) u.disabled = !(data && data.undo);
  const rd = $('#bRedo'); if (rd) rd.disabled = !(data && data.redo);
  const b = $('#bGame'); if (b) { b.classList.toggle('pending', !!(data && data.dirty)); b.disabled = !(data && cur && data.dirty); b.title = b.disabled ? t('saveDisabledTitle') : t('saveEnabledTitle'); } // "Save to game" asks for attention
  const r = $('#bRevert'); if (r) r.disabled = !(data && cur && data.dirty);
}
window.addEventListener('beforeunload', (e) => { if (data && data.dirty) { e.preventDefault(); e.returnValue = ''; } });

let diffTarget = null;
async function confirmSave(target) {
  try {
    const r = await api('diff', { name: cur });
    const box = $('#diffList'); box.innerHTML = '';
    if (!r.changes.length) box.innerHTML = '<div class="empty">' + esc(r.dirty ? t('diffAdvOnly') : t('diffNoChanges')) + '</div>';
    for (const c of r.changes) { const d = document.createElement('div'); d.className = 'dchg'; d.innerHTML = ic(c.icon) + '<span>' + esc(c.text) + '</span>'; box.append(d); }
    // the game would delete items that overlap or stick out: say so at the top
    const bad = target === 'game' ? caseClashes() : [];
    if (bad.length) { const d = document.createElement('div'); d.className = 'dchg warn'; d.innerHTML = ic('close') + '<span><b>The game will delete:</b> ' + esc([...new Set(bad.map((i) => itemName(i) || 'item #' + i.itemId.value))].join(', ')) + ' (they overlap or stick out of the case). Close this and press "Sort the case" first to keep them.</span>'; box.prepend(d); }
    $('#diffNote').textContent = target === 'game' ? t('diffNoteGame') : t('diffNoteOut');
    $('#diffGo').innerHTML = ic('save') + (target === 'game' ? t('writeToGame') : t('exportBtn'));
    diffTarget = target; $('#diffModal').classList.add('on');
  } catch (e) { toast(e.message, 'err'); }
}
$('#diffClose').onclick = $('#diffCancel').onclick = () => $('#diffModal').classList.remove('on');
$('#diffModal').onclick = (e) => { if (e.target.id === 'diffModal') $('#diffModal').classList.remove('on'); };
$('#diffGo').onclick = () => { $('#diffModal').classList.remove('on'); save(diffTarget); };
$('#bOut').onclick = () => confirmSave('output');
$('#bGame').onclick = () => confirmSave('game');

// ---------------------------------------------------------------- case size + look + quick tools + view toggle
function renderCaseBar(root, inv) {
  const cb = document.createElement('div'); cb.className = 'invbar';
  const lab = document.createElement('span'); lab.className = 'dim'; lab.innerHTML = ic('case') + esc(t('caseSize'));
  const sel = document.createElement('select');
  sel.innerHTML = inv.sizes.map((s) => `<option value="${s.level}">${s.w}×${s.h}${s.level === 0 ? ' ' + esc(t('starting')) : ''}</option>`).join('');
  sel.value = inv.size.value;
  sel.onchange = async () => {
    try { const r = await api('case-size', { name: cur, level: sel.value }); applyFresh(r); render(); toast('Case size changed', 'ok'); }
    catch (e) { toast(e.message, 'err'); sel.value = inv.size.value; }
  };
  const skinLab = document.createElement('span'); skinLab.className = 'dim'; skinLab.textContent = t('caseLook');
  const skinSel = document.createElement('select'); skinSel.title = 'The skin of your attaché case. A skin you do not own yet is unlocked (added to the recipes, cases and charms inventory).';
  skinSel.innerHTML = [[124176000, 'Silver'], [124177600, 'Black'], [124179200, 'Leather'], [124192000, 'Gold'], [124193600, 'Classic']].map(([id, n]) => `<option value="${id}">${n}</option>`).join('');
  skinSel.value = String((data.overview && data.overview.caseSkin) || 124176000);
  skinSel.onchange = async () => {
    try { const r = await api('case-skin', { name: cur, skin: skinSel.value }); applyFresh(r); setButtons(); render(); toast(r.added ? 'Case look changed (the skin was unlocked too)' : 'Case look changed', 'ok'); }
    catch (e) { toast(e.message, 'err'); skinSel.value = String((data.overview && data.overview.caseSkin) || 124176000); }
  };
  // compact dropdown for bulk case actions so the case sits higher on screen
  const mw = document.createElement('span'); mw.className = 'menuwrap';
  const mb = document.createElement('button'); mb.type = 'button'; mb.innerHTML = ic('tools') + esc(t('caseActions'));
  const menu = document.createElement('span'); menu.className = 'menu'; menu.setAttribute('role', 'menu');
  const act = (icon, text, title, op, say) => {
    const b = document.createElement('button'); b.innerHTML = ic(icon) + esc(text); b.title = title;
    b.onclick = async () => { menu.classList.remove('on'); try { const r = await api(op, { name: cur }); applyFresh(r); setButtons(); render(); toast(say(r), r.changed ? 'ok' : ''); } catch (e) { toast(e.message, 'err'); } };
    menu.append(b);
  };
  act('tools', t('repairKnives'), 'Full durability for the knives in the case', 'repair-knives', (r) => (r.changed ? 'Knives repaired: ' + r.changed : 'No knife needs repair') + (r.unknown ? '\nLeft as they are (full durability not known): ' + r.unknown : ''));
  act('shield', t('repairArmor'), t('repairArmorTitle'), 'repair-armor', (r) => (!r.had ? t('toastArmorNone') : r.changed ? t('toastArmorRepaired') : t('toastArmorFull')));
  act('star', t('upgradeAllWeapons'), 'Every normal upgrade of every weapon in the case to the maximum (4); the exclusive upgrades are not touched', 'upgrade-weapons', (r) => (r.changed ? 'Weapons fully upgraded: ' + r.changed : 'Every weapon is already fully upgraded'));
  {
    const bMaxAll = document.createElement('button'); bMaxAll.innerHTML = ic('star') + esc(t('maxWeaponsExclBtn')); bMaxAll.title = t('maxWeaponsExclTitle');
    bMaxAll.onclick = () => { menu.classList.remove('on'); if (typeof maxAllWeaponsExclDo === 'function') maxAllWeaponsExclDo(); };
    const bPrep = document.createElement('button'); bPrep.innerHTML = ic('heal') + esc(t('bossPrepBtn')); bPrep.title = t('bossPrepTitle');
    bPrep.onclick = () => { menu.classList.remove('on'); if (typeof bossPrepDo === 'function') bossPrepDo(); };
    const bRec = document.createElement('button');
    const recMiss = data.recipes ? data.recipes.missing : 0;
    bRec.innerHTML = ic('book') + esc(t('unlockRecipesBtn')) + (data.recipes ? ' (' + data.recipes.owned + '/' + data.recipes.total + ')' : '');
    bRec.title = t('unlockRecipesTitle'); bRec.disabled = data.recipes && recMiss === 0;
    bRec.onclick = () => { menu.classList.remove('on'); if (typeof unlockRecipesDo === 'function') unlockRecipesDo(); };
    const bNm = document.createElement('button');
    const nmUnread = data.slotNewMarks ? data.slotNewMarks.unread : 0;
    bNm.innerHTML = ic('check') + esc(t('clearSlotNewMarksBtn', { n: nmUnread }));
    bNm.title = t('clearSlotNewMarksTitle'); bNm.disabled = nmUnread === 0;
    bNm.onclick = () => { menu.classList.remove('on'); if (typeof clearSlotNewMarksDo === 'function') clearSlotNewMarksDo(); };
    menu.append(bMaxAll, bPrep, bRec, bNm);
  }
  act('plus', t('fillAmmoStacks'), 'Fill the ammunition and gunpowder stacks of the case to their full size', 'fill-stacks', (r) => (r.changed ? 'Stacks filled: ' + r.changed : 'Nothing to fill'));
  act('sort', t('mergeStacks'), 'Combine partial ammo and gunpowder stacks of the same type to free up cells', 'merge-stacks', (r) => (r.merged || r.removed ? t('toastMergedStacks', { n: r.removed }) : t('toastNothingMerge')));
  if (typeof exportCaseLoadout === 'function') {
    const be = document.createElement('button'); be.innerHTML = ic('export') + esc(t('loadoutExportBtn'));
    be.onclick = () => { menu.classList.remove('on'); exportCaseLoadout(); };
    const bi = document.createElement('button'); bi.innerHTML = ic('file') + esc(t('loadoutImportBtn'));
    bi.onclick = () => { menu.classList.remove('on'); importCaseLoadout(); };
    menu.append(be, bi);
  }
  mb.onclick = (e) => { e.stopPropagation(); menu.classList.toggle('on'); };
  mw.append(mb, menu);

  const seg = document.createElement('span'); seg.className = 'seg';
  for (const [k, icon, label] of [['list', 'list', t('viewList')], ['3d', 'case', t('viewCase')]]) {
    const b = document.createElement('button'); b.className = ui.view === k ? 'on' : ''; b.innerHTML = ic(icon) + esc(label);
    b.onclick = () => { ui.view = k; render(); }; seg.append(b);
  }
  cb.append(lab, sel, skinLab, skinSel, mw, Object.assign(document.createElement('span'), { className: 'sp' }), seg);
  root.append(cb);

  // Equipped weapon & knife bar (fixed-size in-place EquipInfos selector)
  if (data.equipped && (data.equipped.primaryCandidates.length || data.equipped.knifeCandidates.length)) {
    const eq = data.equipped;
    const eb = document.createElement('div'); eb.className = 'casebar'; eb.style.marginTop = '-4px';
    const mkSel = (label, cands, curItem, slotIdx) => {
      const sp = document.createElement('span'); sp.className = 'dim'; sp.textContent = label;
      const s = document.createElement('select');
      s.innerHTML = '<option value="-1">' + esc(t('equipNoneOpt')) + '</option>' +
        cands.map((c) => '<option value="' + c.idx + '">' + esc(c.name) + (c.quick ? ' [' + c.quick + ']' : '') + '</option>').join('');
      s.value = curItem ? String(curItem.idx) : '-1';
      s.onchange = () => { if (typeof equipWeaponDo === 'function') equipWeaponDo(slotIdx, Number(s.value)); };
      eb.append(sp, s);
    };
    if (eq.primaryCandidates.length) mkSel(t('equipWeaponLabel'), eq.primaryCandidates, eq.primary, 0);
    if (eq.knifeCandidates.length) mkSel(t('equipKnifeLabel'), eq.knifeCandidates, eq.knife, 1);
    root.append(eb);
  }
}

// ---------------------------------------------------------------- weapon upgrades (inline row)
function upgRow(inv, it) {
  const tr = document.createElement('tr'); tr.className = 'upg';
  const td = document.createElement('td'); td.colSpan = 6;
  const g = document.createElement('div'); g.className = 'ugrid';
  for (const u of it.upg) {
    const l = document.createElement('div'); l.className = 'upgl'; l.append(Object.assign(document.createElement('span'), { textContent: u.label }));
    const steps = document.createElement('span'); steps.className = 'pips'; const now = Number(u.level.value), max = u.max || 4;
    const set = async (level) => {
      try {
        const r = await api('upgrade', { name: cur, inv: inv.index, idx: it.idx, key: u.key, level });
        if (typeof sfx !== 'undefined') sfx.upgrade();
        applyFresh(r); render();
        if (r.exclReset) toast('The exclusive upgrade was taken away: it needs every upgrade at the maximum.', '');
      } catch (e) { toast(e.message, 'err'); }
    };
    if (u.key === 'excl') {
      const b = document.createElement('button'); b.className = 'sm' + (now ? ' on' : ''); b.textContent = now ? t('bought') : t('notBought'); b.title = 'Click to switch. It needs every other upgrade at the maximum.';
      b.onclick = () => set(now ? 0 : 1); steps.append(b);
    } else {
      for (let v = 1; v <= max; v++) { const p = document.createElement('button'); p.className = 'pip' + (v <= now ? ' on' : ''); p.title = 'Level ' + v + ' (click again to go to ' + (v - 1) + ')'; p.onclick = () => set(v === now ? v - 1 : v); steps.append(p); }
      steps.append(Object.assign(document.createElement('span'), { className: 'mono dim', textContent: ' ' + now + '/' + max }));
    }
    l.append(steps); g.append(l);
  }
  const bar = document.createElement('div'); bar.className = 'toolbar'; bar.style.margin = '8px 0 0';
  const full = document.createElement('button'); full.className = 'sm'; full.innerHTML = ic('tools') + esc(t('fullUpgrade')); full.title = 'Every normal upgrade of this weapon to the maximum (4); the exclusive upgrade is not touched';
  full.onclick = () => structural('upgrade-all', { inv: inv.index, idx: it.idx, level: 4 }, 'Weapon fully upgraded');
  const reset = document.createElement('button'); reset.className = 'sm ghost'; reset.textContent = t('resetUpgrades'); reset.title = 'Every upgrade back to zero, including the exclusive one';
  reset.onclick = () => structural('upgrade-all', { inv: inv.index, idx: it.idx, level: 0 }, 'Upgrades reset');
  bar.append(full, reset);
  const n = document.createElement('div'); n.className = 'note'; n.textContent = 'Click a step to set the level (4 = fully upgraded, as in real saves; the game resets higher values); click the highest lit step again to go one lower. The exclusive upgrade needs every other upgrade at 4, so lowering one removes it. Some weapons have fewer upgrades.';
  td.append(g, bar, n); tr.append(td); return tr;
}

// ---------------------------------------------------------------- copy slot
$('#bCopy').onclick = async () => {
  $('#copyFor').textContent = 'Source: ' + slotTitle(cur) + ' (' + cur + ')';
  const list = $('#copyList'); list.innerHTML = '<div class="empty">Loading…</div>'; $('#copyModal').classList.add('on');
  try {
    const r = await api('copy-targets', { name: cur });
    list.innerHTML = '';
    if (!r.targets.length) list.innerHTML = '<div class="empty">' + esc(t('noOtherSlots')) + '</div>';
    for (const target of r.targets) {
      const d = document.createElement('div'); d.className = 'pick';
      const s = summaries[target.name];
      d.innerHTML = '<span>' + esc(slotTitle(target.name)) + '<br><span class="dim" style="font-size:12px">' + (s ? hours(s.playTime) + ' · ' + fmt(s.ptas) + ' PTAS · ' : '') + new Date(target.mtime).toLocaleString(I18N.locale()) + '</span></span>';
      const b = document.createElement('button'); b.className = 'sm'; b.innerHTML = ic('copy') + esc(t('replaceWithThis'));
      b.onclick = async () => { if (await sure('Replace ' + slotTitle(target.name) + '?', 'Replace ' + slotTitle(target.name) + ' with a copy of ' + slotTitle(cur) + '? The current version of ' + slotTitle(target.name) + ' is saved to backup/auto/ first.', 'Replace ' + slotTitle(target.name), { danger: true })) doCopy(target.name); };
      d.append(b); list.append(d);
    }
  } catch (e) { list.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; }
};
async function doCopy(to, force) {
  try {
    toast('Copying…');
    const r = await api('copy-slot', { name: cur, to, force });
    if (r.running) { if (await sure('The game is running', RUNNING, 'Replace anyway')) return doCopy(to, true); return; }
    $('#copyModal').classList.remove('on');
    delete summaries[to];
    toast('Slot copied.\nThe previous version was saved to: ' + r.backup, 'ok');
    await loadFiles(); loadSummaries();
  } catch (e) { toast(e.message, 'err'); }
}
$('#copyClose').onclick = () => $('#copyModal').classList.remove('on');
$('#copyModal').onclick = (e) => { if (e.target.id === 'copyModal') $('#copyModal').classList.remove('on'); };

// ---------------------------------------------------------------- "game is running" banner
let gameWasRunning = false;
async function pollGame() {
  try {
    const r = await api('status');
    const el = $('#gameBanner');
    if (r.gameRunning) {
      el.innerHTML = ic('close') + esc(t('gameRunningBanner')) + ' <span>' + esc(t('gameRunningHint')) + '</span>';
      el.hidden = false;
    } else el.hidden = true;
    gameWasRunning = r.gameRunning;
  } catch { /* server is not reachable or has no save folder: keep the previous state */ }
}
// the file of the open slot was changed on disk (the game saved, Steam Cloud, another tool) after it was opened here
async function pollFile() {
  const el = $('#fileBanner');
  if (!cur || !data) { el.hidden = true; return; }
  try {
    const r = await api('changed', { name: cur });
    if (!r.changed || ui.ignoreStamp === r.stamp) { el.hidden = true; return; }
    el.innerHTML = ic('restore') + '<span>' + esc(r.dirty ? t('fileChangedDirty') : t('fileChangedBanner')) + '</span><span class="sp"></span>';
    const re = document.createElement('button'); re.className = 'pri sm'; re.textContent = t('reloadFromDisk');
    re.onclick = async () => {
      if (data && data.dirty && !(await sure(t('reloadFromDisk'), t('unsavedLeaveText', { name: slotTitle(cur) }), t('reloadFromDisk'), { danger: true }))) return;
      const keep = tab; await openFile(cur); if (data && (data.isSlot || (data.profile && keep === 'profile') || (data.tutorials && keep === 'tutorials'))) { tab = keep; render(); }
      el.hidden = true;
    };
    const keepB = document.createElement('button'); keepB.className = 'sm'; keepB.textContent = t('keepMyCopy');
    keepB.onclick = () => { ui.ignoreStamp = r.stamp; el.hidden = true; };
    el.append(re, keepB); el.hidden = false;
  } catch { /* server not reachable: keep the previous state */ }
}
new EventSource('/api/live'); // tells the server that a window is open; it stops by itself when the last one is closed
pollGame(); setInterval(pollGame, 4000); pollFile(); setInterval(pollFile, 4000);
