import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const tsv = text => { const [head, ...lines] = text.trim().split(/\r?\n/); const keys = head.split('\t').map(k => k.toLowerCase().replaceAll(' ', '_')); return lines.map(line => Object.fromEntries(line.split('\t').map((v, i) => [keys[i], v]))); };
export function validateAchievementContract({ definitions, stats, achievements, links }) {
  const unique = (rows, key) => assert.equal(new Set(rows.map(r => r[key])).size, rows.length, `Duplicate ${key}`);
  unique(definitions, 'id'); unique(stats, 'id'); unique(achievements, 'api_name'); unique(links, 'achievement');
  assert.deepEqual(achievements.map(a => a.api_name), definitions.map(d => d.id), 'TSV achievement IDs/order differ from native catalogue');
  assert.deepEqual(links.map(a => a.achievement), definitions.map(d => d.id), 'Progress links differ from native catalogue');
  const statMap = new Map(stats.map(s => [s.id, s]));
  for (const s of stats) assert.ok(Number.isInteger(s.max) && s.max > 0, `Invalid stat bound: ${s.id}`);
  for (const [i, d] of definitions.entries()) {
    const row = achievements[i], link = links[i], stat = statMap.get(d.stat);
    assert.ok(stat && Number.isInteger(d.statGoal) && d.statGoal > 0 && d.statGoal <= stat.max, `Invalid goal/stat: ${d.id}`);
    assert.equal(d.statGoal, d.kind === 'activeMs' ? d.goal / 1000 : d.goal, `Trigger/progress goal mismatch: ${d.id}`);
    assert.deepEqual([row.display_name, row.description, row.set_by, row.hidden], [d.title, d.description, 'Client', d.hidden ? 'Yes' : 'No'], `TSV metadata mismatch: ${d.id}`);
    assert.deepEqual([link.stat, Number(link.min), Number(link.max)], [d.stat, 0, d.statGoal], `Progress mismatch: ${d.id}`);
    assert.equal(row.achieved_icon, `icons/${d.id}.jpg`); assert.equal(row.unachieved_icon, `icons/${d.id}-locked.jpg`);
  }
  assert.deepEqual([...new Set(definitions.map(d => d.stat))].sort(), stats.map(s => s.id).sort(), 'Unused or missing stat');
  return { achievements: definitions.length, stats: stats.length };
}
export function readAchievementContract(root = path.resolve(import.meta.dirname, '..')) {
  const json = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
  const data = { definitions: json('desktop/achievement-definitions.json'), stats: json('desktop/stat-definitions.json'), achievements: tsv(readFileSync(path.join(root, 'steam/achievements/definitions.tsv'), 'utf8')), links: tsv(readFileSync(path.join(root, 'steam/achievements/progress-links.tsv'), 'utf8')) };
  return data;
}
export function auditAchievementFiles(root = path.resolve(import.meta.dirname, '..')) {
  const data = readAchievementContract(root), result = validateAchievementContract(data);
  const contract = JSON.parse(readFileSync(path.join(root, 'steam/achievements/release-contract.json'), 'utf8'));
  assert.deepEqual(data.definitions.map(d => d.id), contract.achievementIds, 'Intended release IDs changed without contract review');
  assert.deepEqual(Object.fromEntries(data.stats.map(s => [s.id, s.max])), contract.statBounds, 'Intended stat bounds changed without contract review');
  const icons = {};
  for (const row of data.achievements) for (const key of ['achieved_icon', 'unachieved_icon']) {
    const name = `steam/achievements/${row[key]}`;
    assert.ok(existsSync(path.join(root, name)), `Missing icon: ${name}`);
    const bytes = readFileSync(path.join(root, name));
    assert.equal(bytes.readUInt16BE(0), 0xffd8, `Expected JPEG: ${name}`);
    // JPEG SOF0/1/2 contain the actual encoded dimensions.
    let offset = 2, size;
    while (offset + 8 < bytes.length) {
      assert.equal(bytes[offset], 0xff); const marker = bytes[offset + 1];
      if ([0xc0, 0xc1, 0xc2].includes(marker)) { size = [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 7)]; break; }
      offset += 2 + bytes.readUInt16BE(offset + 2);
    }
    assert.deepEqual(size, [256, 256], `Icon dimensions: ${name}`);
    icons[name] = createHash('sha256').update(bytes).digest('hex');
  }
  if (contract.artwork) assert.deepEqual(icons, contract.artwork.sha256, 'Achievement artwork differs from reviewed hashes');
  return { ...result, icons };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = auditAchievementFiles(); console.log(`Achievement contract OK: ${result.achievements} achievements, ${result.stats} stats, ${Object.keys(result.icons).length} JPEG icons`);
}
