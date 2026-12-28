'use strict';
// One-click in-app updater for the GitHub all-in-one Windows distribution.
// Excluded from the Nexus Mods package (scripts/make-dist.js) to comply with Nexus Mods rules.
// Downloads the official GitHub Release zip asset (which counts toward GitHub release downloads),
// verifies its contents, updates only application code/assets while preserving config.json,
// backups, output, user icons, and the bundled runtime/node.exe.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ALLOWED_PREFIX = 'https://github.com/distrix11/RE4-Remake-Save-Editor/releases/download/';
const TOP_FILES = ['package.json', 'CHANGELOG.md', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'Start RE4 Save Editor.js'];
const SKIP_APP_FILES = new Set(['config.json', 'update-state.json']);

function canInstall(rootDir, opts = {}) {
  if (!opts.allowGit && fs.existsSync(path.join(rootDir, '.git'))) return false;
  if (!opts.allowNonAllInOne && !fs.existsSync(path.join(rootDir, 'runtime', 'node.exe'))) return false;
  return true;
}

function copyTree(src, dest, skipSet) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipSet && skipSet.has(ent.name)) continue;
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyTree(s, d, null);
    else fs.copyFileSync(s, d);
  }
}

function findExtractedRoot(extractDir) {
  if (fs.existsSync(path.join(extractDir, 'package.json')) && fs.existsSync(path.join(extractDir, 'app', 'server.js'))) {
    return extractDir;
  }
  for (const ent of fs.readdirSync(extractDir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const p = path.join(extractDir, ent.name);
    if (fs.existsSync(path.join(p, 'package.json')) && fs.existsSync(path.join(p, 'app', 'server.js'))) return p;
  }
  return null;
}

function applyFromZip(zipPath, targetRoot, expectedVersion, workDir) {
  const stage = path.join(workDir || path.dirname(zipPath), 'update-stage-' + Date.now());
  fs.mkdirSync(stage, { recursive: true });
  try {
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    execFileSync(fs.existsSync(tar) ? tar : 'tar', ['-xf', zipPath, '-C', stage], { stdio: 'pipe', windowsHide: true });
    const srcRoot = findExtractedRoot(stage);
    if (!srcRoot) throw new Error('Downloaded archive is missing expected editor files (package.json / app/server.js)');
    if (!fs.existsSync(path.join(srcRoot, 'app', 'names.json'))) throw new Error('Downloaded archive is missing app/names.json');
    const pkg = JSON.parse(fs.readFileSync(path.join(srcRoot, 'package.json'), 'utf8'));
    if (!pkg || !pkg.version) throw new Error('Downloaded package.json is invalid');
    if (expectedVersion && String(pkg.version) !== String(expectedVersion)) {
      throw new Error(`Archive version mismatch (expected ${expectedVersion}, got ${pkg.version})`);
    }
    // Update app/ (preserving config.json and update-state.json)
    copyTree(path.join(srcRoot, 'app'), path.join(targetRoot, 'app'), SKIP_APP_FILES);
    // Update bundled icons (never touching icons/user/)
    for (const sub of ['items', 'weapons']) {
      const s = path.join(srcRoot, 'icons', sub);
      if (fs.existsSync(s)) copyTree(s, path.join(targetRoot, 'icons', sub), null);
    }
    // Update top-level docs/metadata/launcher
    for (const f of TOP_FILES) {
      const s = path.join(srcRoot, f);
      if (fs.existsSync(s)) fs.copyFileSync(s, path.join(targetRoot, f));
    }
    if (fs.existsSync(path.join(targetRoot, 'start.bat')) && fs.existsSync(path.join(srcRoot, 'start.bat'))) {
      fs.copyFileSync(path.join(srcRoot, 'start.bat'), path.join(targetRoot, 'start.bat'));
    }
    return { ok: true, version: pkg.version };
  } finally {
    try { fs.rmSync(stage, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

async function downloadAndApply(assetUrl, expectedVersion, targetRoot, workDir) {
  if (typeof assetUrl !== 'string' || !assetUrl.startsWith(ALLOWED_PREFIX) || !assetUrl.toLowerCase().endsWith('.zip')) {
    throw new Error('Refused update URL: only official GitHub release archives are allowed');
  }
  fs.mkdirSync(workDir, { recursive: true });
  const zipPath = path.join(workDir, 'update-' + Date.now() + '.zip');
  try {
    const res = await fetch(assetUrl, {
      headers: { 'User-Agent': 'RE4-Save-Editor-updater' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15 * 60 * 1000), // about 40 MB: slow connections need minutes
    });
    if (!res.ok) throw new Error('Download failed (HTTP ' + res.status + ')');
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 10000 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
      throw new Error('Downloaded file is not a valid zip archive');
    }
    fs.writeFileSync(zipPath, buf);
    return applyFromZip(zipPath, targetRoot, expectedVersion, workDir);
  } finally {
    try { fs.rmSync(zipPath, { force: true }); } catch { /* ignore */ }
  }
}

module.exports = { canInstall, applyFromZip, downloadAndApply, ALLOWED_PREFIX };
