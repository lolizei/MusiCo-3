import path from 'node:path';
import { mkdir, readFile, readdir, writeFile, rename, copyFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export const SYNC_KEYS = ['beatexe.projects.v1', 'beatexe.settings.v1', 'beatexe.library.v1', 'beatexe.samples.v1', 'beatexe.discoveries.v1', 'beatexe.piano.v1'];
// Separate from both legacy Cloud and workspace files so older builds can roll back.
export const SKETCH_KEYS = ['beatexe.piano.v2'];
export const LOCAL_KEYS = ['beatexe.workspace.v1', 'beatexe.workspace.v1.corrupt-backup', 'beatexe.draft.v1'];
const validDevice = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(id);
export const validAccount = id => id === 'local' || typeof id === 'string' && /^765\d{14}$/.test(id);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const MAX_BYTES = 16 * 1024 * 1024;

export function parseSnapshot(text, keys) {
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error('Save file exceeds the 16 MiB safety limit.');
  const data = JSON.parse(text);
  if (!object(data) || data.version !== 1 || !validDevice(data.device) || !object(data.entries)) throw new Error('Unsupported save format.');
  for (const [key, entry] of Object.entries(data.entries)) {
    if (!keys.includes(key) || !object(entry) || !(entry.value === null || typeof entry.value === 'string') || !Number.isFinite(entry.time) || !object(entry.clock)) throw new Error('Invalid save entry.');
    if (entry.value !== null && Buffer.byteLength(entry.value) > 2 * 1024 * 1024) throw new Error('Save entry exceeds 2 MiB.');
    const clock = Object.entries(entry.clock);
    if (!clock.length || clock.length > 64 || clock.some(([id, n]) => !validDevice(id) || !Number.isSafeInteger(n) || n < 1)) throw new Error('Invalid save revision.');
  }
  return data;
}
const dominates = (a, b) => Object.entries(b.clock).every(([id, n]) => (a.clock[id] ?? 0) >= n)
  && Object.entries(a.clock).some(([id, n]) => n > (b.clock[id] ?? 0));

// Causal revisions, not wall-clock guesses: simultaneous edits remain choices.
export function mergeSnapshots(snapshots, keys) {
  const values = {}, conflicts = [], revisions = {};
  for (const key of keys) {
    const all = snapshots.flatMap(s => s.entries[key] ? [{ ...s.entries[key], device: s.device }] : []);
    const latest = all.filter(a => !all.some(b => dominates(b, a)));
    latest.sort((a, b) => b.time - a.time || a.device.localeCompare(b.device));
    const choices = latest.filter((a, i) => latest.findIndex(b => b.value === a.value) === i);
    if (latest.length) values[key] = latest[0].value;
    if (choices.length > 1) conflicts.push({ key, choices });
    revisions[key] = {};
    for (const entry of all) for (const [id, n] of Object.entries(entry.clock)) revisions[key][id] = Math.max(revisions[key][id] ?? 0, n);
  }
  return { values, conflicts, revisions };
}

export class SnapshotStore {
  constructor(directory, backupDirectory, device, keys = SYNC_KEYS) {
    if (!validDevice(device)) throw new Error('Invalid device identifier.');
    this.directory = directory; this.backupDirectory = backupDirectory; this.device = device; this.keys = keys;
    this.entries = {}; this.state = null; this.errors = []; this.queue = Promise.resolve();
  }
  async load() {
    await mkdir(this.directory, { recursive: true });
    const names = (await readdir(this.directory)).filter(n => /^sync-[a-zA-Z0-9-]{1,64}\.json$/.test(n));
    if (names.length > 64) throw new Error('Too many device saves. Export your data before removing old device files.');
    const snapshots = []; this.errors = [];
    this.entries = {}; this.fileCount = names.length; this.hasFile = false;
    for (const name of names) {
      try {
        const data = parseSnapshot(await readFile(path.join(this.directory, name), 'utf8'), this.keys);
        if (name !== `sync-${data.device}.json`) throw new Error('Save identity does not match its filename.');
        snapshots.push(data);
        if (data.device === this.device) { this.entries = data.entries; this.hasFile = true; }
      } catch (e) { this.errors.push(`${name}: ${e.message}`); }
    }
    this.state = mergeSnapshots(snapshots, this.keys);
    return { values: this.state.values, conflicts: this.state.conflicts, errors: this.errors };
  }
  write(key, value, resolve = false) {
    const task = this.queue.then(async () => {
      if (!this.state || !this.keys.includes(key) || !(value === null || typeof value === 'string') || value !== null && Buffer.byteLength(value) > 2 * 1024 * 1024) throw new Error('Invalid save request.');
      // Never overwrite a damaged file or an unresolved alternative.
      if (this.errors.length) throw new Error('A save file is damaged. Your existing files were kept; export your work before repairing it.');
      if (!resolve && this.state.conflicts.some(c => c.key === key)) throw new Error('Resolve this save conflict first.');
      if (!resolve && Object.hasOwn(this.state.values, key) && this.state.values[key] === value) return true;
      const clock = { ...this.state.revisions[key] };
      clock[this.device] = (clock[this.device] ?? 0) + 1;
      if (Object.keys(clock).length > 64 || !this.hasFile && this.fileCount >= 64) throw new Error('Device save limit reached. Export your data before retiring old device files.');
      const entries = { ...this.entries, [key]: { value, time: Date.now(), clock } };
      const data = JSON.stringify({ version: 1, device: this.device, entries });
      if (Buffer.byteLength(data) > MAX_BYTES) throw new Error('Device save exceeds 16 MiB. Export large projects separately.');
      const file = path.join(this.directory, `sync-${this.device}.json`);
      await mkdir(this.backupDirectory, { recursive: true });
      try { await copyFile(file, path.join(this.backupDirectory, `sync-${this.device}.previous.json`)); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
      const temp = `${file}.tmp`;
      await writeFile(temp, data, { encoding: 'utf8', mode: 0o600 });
      await rename(temp, file);
      this.entries = entries;
      if (!this.hasFile) { this.hasFile = true; this.fileCount++; }
      this.state.values[key] = value; this.state.revisions[key] = clock;
      this.state.conflicts = this.state.conflicts.filter(c => c.key !== key);
      return true;
    });
    this.queue = task.catch(() => {});
    return task;
  }
}

export async function deviceIdentity(profile) {
  const file = path.join(profile, 'cloud-device.json');
  try { const id = JSON.parse(await readFile(file, 'utf8')).id; if (validDevice(id)) return id; }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  const id = randomUUID(); await writeFile(file, JSON.stringify({ id }), { mode: 0o600 }); return id;
}
