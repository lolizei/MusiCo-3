import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SNIPPETS } from '../../src/tutorials/content';
import { availabilityText } from '../../src/tutorials/availability';
test('availability metadata covers every existing snippet without changing reward labels or content', () => {
  assert.equal(SNIPPETS.length, 118);
  const signature = createHash('sha256').update(JSON.stringify(SNIPPETS.map(({label,code,category,info})=>({label,code,category,info})))).digest('hex');
  assert.equal(signature, 'c09cb606e4e46c8b1acf4d95a4854b0563949171ac0718dd37c4eb4d52abe908');
  for (const snippet of SNIPPETS) assert.ok(availabilityText(snippet.availability));
  assert.equal(SNIPPETS.filter(s=>s.availability==='download').length,11);
  assert.ok(SNIPPETS.filter(s=>s.category==='genres'||s.category==='math').every(s=>s.availability==='offline'));
  assert.equal(SNIPPETS.find(s=>s.label==='reverb')?.availability,'context');
  assert.equal(SNIPPETS.find(s=>s.label==='bundled piano phrase')?.availability,'offline');
});
