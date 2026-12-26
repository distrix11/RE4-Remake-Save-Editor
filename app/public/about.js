'use strict';
// About dialog (author, GitHub, license), the daily update check switch and the "new version" banner.
const REPO_URL = 'https://github.com/distrix11/RE4-Remake-Save-Editor';
const NEXUS_URL = 'https://www.nexusmods.com/residentevil42023/mods/8173?tab=files';

let updBusy = false;
async function installUpdate(u, btn) {
  if (updBusy) return;
  updBusy = true;
  const origText = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = t('updDownloading'); }
  toast(t('updDownloadingBanner', { v: u.latest }), '');
  try {
    let r = await api('update-install', {});
    if (r.dirty) {
      if (!(await sure(t('unsavedTitleDlg'), t('updUnsavedConfirm'), t('updInstallNow'), { danger: true }))) {
        updBusy = false;
        if (btn) { btn.disabled = false; btn.textContent = origText; }
        return;
      }
      r = await api('update-install', { force: true });
    }
    toast(t('updRestarting', { v: r.version || u.latest }), 'ok');
    if (btn) btn.textContent = t('updRestartingShort');
    // Wait for the updated server to come back on the same port, then reload cleanly
    await new Promise((res) => setTimeout(res, 1100));
    for (let i = 0; i < 60; i++) {
      try {
        const c = await fetch('/api/config', { cache: 'no-store' }).then((x) => x.json());
        if (c && c.version) { location.reload(); return; }
      } catch { /* still restarting */ }
      await new Promise((res) => setTimeout(res, 450));
    }
    location.reload();
  } catch (e) {
    updBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = origText; }
    toast(e.message, 'err');
  }
}

function showUpdate(u) {
  const el = $('#updBanner');
  if (!u || !u.enabled || !u.available || u.dismissed) { el.hidden = true; return; }
  el.innerHTML = '<span>' + ic('export') + esc(t('updBannerText', { v: u.latest + (u.prerelease ? ' (pre-release)' : ''), cur: u.current })) + '</span><span class="sp"></span>';
  if (u.canInstall) {
    const inst = document.createElement('button'); inst.className = 'pri sm'; inst.textContent = t('updInstallNow');
    inst.onclick = () => installUpdate(u, inst);
    el.append(inst);
  }
  const yes = document.createElement('button'); yes.className = (u.canInstall ? 'sm' : 'pri sm'); yes.textContent = 'GitHub';
  yes.onclick = () => { window.open(u.url || REPO_URL + '/releases', '_blank', 'noopener'); };
  const nx = document.createElement('button'); nx.className = 'sm'; nx.textContent = 'Nexus Mods';
  nx.onclick = () => { window.open(NEXUS_URL, '_blank', 'noopener'); };
  const no = document.createElement('button'); no.className = 'sm'; no.textContent = t('notNow');
  no.onclick = async () => { el.hidden = true; try { await api('update-dismiss', { version: u.latest }); } catch { /* ignore */ } };
  el.append(yes, nx, no); el.hidden = false;
}
function renderAboutUpdateStatus(u) {
  const st = $('#abStatus');
  st.textContent = u.error ? u.error : u.available ? t('newVersionAvail', { v: u.latest }) : (u.latest ? t('upToDate') : t('noReleaseInfo'));
  const oldBtn = $('#abInstallNow'); if (oldBtn) oldBtn.remove();
  if (u.available && u.canInstall) {
    const b = document.createElement('button'); b.id = 'abInstallNow'; b.className = 'pri sm'; b.style.marginLeft = '8px';
    b.textContent = t('updInstallNow');
    b.onclick = () => installUpdate(u, b);
    st.insertAdjacentElement('afterend', b);
  }
}
async function loadUpdate() { try { showUpdate(await api('update', {})); } catch { /* offline or private repo: stay silent */ } }

async function openAbout() {
  $('#aboutModal').classList.add('on');
  $('#abVersion').textContent = 'v' + (typeof cfg !== 'undefined' && cfg ? cfg.version : '');
  try {
    const u = await api('update', {});
    $('#abUpd').checked = u.enabled;
    renderAboutUpdateStatus(u);
  } catch (e) { $('#abStatus').textContent = ''; }
}
$('#bAbout').onclick = openAbout;
$('#aboutClose').onclick = () => $('#aboutModal').classList.remove('on');
$('#aboutModal').onclick = (e) => { if (e.target.id === 'aboutModal') $('#aboutModal').classList.remove('on'); };
$('#abUpd').onchange = async () => {
  try { const u = await api('update', { enabled: $('#abUpd').checked }); showUpdate(u); renderAboutUpdateStatus(u); toast(u.enabled ? t('updCheckOn') : t('updCheckOff'), 'ok'); }
  catch (e) { toast(e.message, 'err'); }
};
$('#abCheck').onclick = async () => {
  $('#abStatus').textContent = t('checking');
  try {
    const u = await api('update', { check: true });
    renderAboutUpdateStatus(u);
    showUpdate(u);
  } catch (e) { $('#abStatus').textContent = e.message; }
};
loadUpdate();

// ---------------------------------------------------------------- what's new: once after every new version
let newsShown = null; // the version of the window that is open
// a stable release: 1.0, 2.0 ... (not 0.x and not x.y.z with a patch number)
const stableRelease = (v) => /^([1-9]\d*)\.0(\.0)?$/.test(String(v));
function showNews(n) {
  $('#newsVersion').textContent = 'Version ' + n.version;
  const big = stableRelease(n.version), dlg = $('#newsModal .dlg');
  dlg.classList.toggle('milestone', big);
  $('#newsBadge').hidden = !big;
  // the changelog uses **bold** and `code`
  $('#newsList').innerHTML = n.items.map((t) => '<li>' + esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<span class="mono">$1</span>') + '</li>').join('');
  newsShown = n.version; $('#newsModal').classList.add('on');
  if (big) setTimeout(() => fx.celebrate(dlg), 250); // after the window has appeared
}
function closeNews() {
  $('#newsModal').classList.remove('on');
  api('whatsnew-seen', {}).catch(() => {});
}
$('#newsClose').onclick = closeNews;
$('#newsOk').onclick = closeNews;
$('#newsModal').onclick = (e) => { if (e.target.id === 'newsModal') closeNews(); };
$('#newsMore').onclick = () => { window.open(REPO_URL + '/releases/tag/v' + newsShown, '_blank', 'noopener'); closeNews(); };
$('#abNews').onclick = async () => {
  try {
    const n = await api('whatsnew');
    if (!n.items.length) { window.open(REPO_URL + '/releases', '_blank', 'noopener'); return; }
    $('#aboutModal').classList.remove('on'); showNews(n);
  } catch (e) { toast(e.message, 'err'); }
};
// at start, unless there is no save folder yet (then Settings opens first, and the notes wait for the next start)
(async () => {
  try {
    const n = await api('whatsnew');
    if (n.seen || !n.items.length || (await api('config')).noSaveDir || document.querySelector('.modal.on')) return;
    showNews(n);
  } catch { /* not essential */ }
})();
