'use strict';
// One-time backup, then a fresh journal. The backup is never deleted here.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MARKER = 'fresh-start.json';
const KEEP = new Set(['backups', MARKER, 'logs']);

function stamp(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-');
}

function listEntries(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(name => !KEEP.has(name));
}

function walk(root, rel, out) {
  const full = path.join(root, rel);
  const stat = fs.statSync(full);
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(full)) walk(root, path.join(rel, name), out);
    return;
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
  out.push({ rel, size: stat.size, hash });
}

function snapshot(dir) {
  const out = [];
  for (const name of listEntries(dir)) walk(dir, name, out);
  out.sort((a, b) => a.rel.localeCompare(b.rel));
  return out;
}

function copyEntry(src, dest) {
  fs.cpSync(src, dest, { recursive: true, force: true });
}

function verifyCopy(srcDir, destDir, before) {
  const after = snapshot(destDir);
  if (after.length !== before.length) return false;
  for (let i = 0; i < before.length; i++) {
    if (before[i].rel !== after[i].rel || before[i].size !== after[i].size || before[i].hash !== after[i].hash) return false;
  }
  // Source must still match what we copied, so a mid-copy edit cannot pass.
  const still = snapshot(srcDir);
  if (still.length !== before.length) return false;
  for (let i = 0; i < before.length; i++) {
    if (before[i].hash !== still[i].hash) return false;
  }
  return true;
}

function clearLive(dir) {
  for (const name of listEntries(dir)) {
    fs.rmSync(path.join(dir, name), { recursive: true, force: true });
  }
}

function readMarker(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, MARKER), 'utf8')); } catch { return null; }
}

function findVerifiedBackup(dir) {
  const root = path.join(dir, 'backups');
  if (!fs.existsSync(root)) return null;
  const names = fs.readdirSync(root).filter(n => n.startsWith('before-rebuild-')).sort();
  for (let i = names.length - 1; i >= 0; i--) {
    const folder = path.join(root, names[i]);
    if (fs.existsSync(path.join(folder, 'VERIFIED'))) return folder;
  }
  return null;
}

function runFreshStart(dir, now = new Date()) {
  fs.mkdirSync(dir, { recursive: true });
  const marker = readMarker(dir);
  if (marker && marker.done) return { status: 'already', backup: marker.backup || null };

  const existing = findVerifiedBackup(dir);
  if (existing) {
    clearLive(dir);
    const done = { done: true, backup: existing, completedAt: now.toISOString(), resumed: true };
    fs.writeFileSync(path.join(dir, MARKER), JSON.stringify(done, null, 2));
    return { status: 'reset', backup: existing, resumed: true };
  }

  const entries = listEntries(dir);
  if (!entries.length) {
    const done = { done: true, backup: null, completedAt: now.toISOString(), empty: true };
    fs.writeFileSync(path.join(dir, MARKER), JSON.stringify(done, null, 2));
    return { status: 'fresh', backup: null };
  }

  const backup = path.join(dir, 'backups', 'before-rebuild-' + stamp(now));
  try {
    const before = snapshot(dir);
    fs.mkdirSync(backup, { recursive: true });
    for (const name of entries) copyEntry(path.join(dir, name), path.join(backup, name));
    if (!verifyCopy(dir, backup, before)) {
      fs.rmSync(backup, { recursive: true, force: true });
      return { status: 'failed', error: 'The backup copy did not match the original files. Nothing was reset.' };
    }
    fs.writeFileSync(path.join(backup, 'VERIFIED'), now.toISOString() + '\n');
    fs.writeFileSync(path.join(backup, 'README.txt'), 'Backup of Cole\'s Journal before the rebuild. This folder is not deleted automatically.\n');
    clearLive(dir);
    const done = { done: true, backup, completedAt: now.toISOString() };
    fs.writeFileSync(path.join(dir, MARKER), JSON.stringify(done, null, 2));
    return { status: 'reset', backup };
  } catch (err) {
    return { status: 'failed', error: (err && err.message) || String(err) };
  }
}

function restoreBackup(dir, backupDir) {
  const marker = readMarker(dir);
  const folder = backupDir || (marker && marker.backup) || findVerifiedBackup(dir);
  if (!folder || !fs.existsSync(folder) || !fs.existsSync(path.join(folder, 'VERIFIED'))) {
    return { ok: false, error: 'No verified backup to restore.' };
  }
  try {
    clearLive(dir);
    for (const name of fs.readdirSync(folder)) {
      if (name === 'VERIFIED' || name === 'README.txt') continue;
      copyEntry(path.join(folder, name), path.join(dir, name));
    }
    return { ok: true, backup: folder };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err) };
  }
}

module.exports = { runFreshStart, restoreBackup, snapshot, MARKER };
