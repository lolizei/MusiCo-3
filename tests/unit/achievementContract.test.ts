import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAchievementFiles, readAchievementContract, validateAchievementContract } from '../../scripts/validate-achievements.mjs';
test('complete release catalogue and icon assets are consistent, including the hidden ZDJ achievement', () => {
  const result = auditAchievementFiles();
  assert.equal(result.achievements, 19); assert.equal(result.stats, 14); assert.equal(Object.keys(result.icons).length, 38);
});
test('catalogue validator rejects broken mappings, icon references, bounds and duplicate IDs', () => {
  const mutations = [
    (d: ReturnType<typeof readAchievementContract>) => { d.links[17].max = '2'; },
    (d: ReturnType<typeof readAchievementContract>) => { d.stats[12].max = 0; },
    (d: ReturnType<typeof readAchievementContract>) => { d.definitions[17].stat = 'MISSING'; },
    (d: ReturnType<typeof readAchievementContract>) => { d.achievements[17].achieved_icon = 'icons/wrong.jpg'; },
    (d: ReturnType<typeof readAchievementContract>) => { d.achievements[17].api_name = d.achievements[0].api_name; },
    (d: ReturnType<typeof readAchievementContract>) => { d.definitions[17].goal = 2; },
  ];
  for (const change of mutations) { const data = readAchievementContract(); change(data); assert.throws(() => validateAchievementContract(data)); }
});
