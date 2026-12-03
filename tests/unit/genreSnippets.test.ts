import test from 'node:test';
import assert from 'node:assert/strict';
import {GENRE_SNIPPETS} from '../../src/tutorials/genres';
import {GENRES} from '../../src/editor/soundMath/model';
test('each supplied genre has three distinct offline difficulty levels and readable comments',()=>{
 const genres=new Set(GENRE_SNIPPETS.map(s=>s.genre));
 for(const genre of genres){
  assert.ok(GENRES.some(g=>g.id===genre),genre);
  const snippets=GENRE_SNIPPETS.filter(s=>s.genre===genre);
  assert.equal(snippets.length,3,genre);assert.equal(new Set(snippets.map(s=>s.code)).size,3,genre);
  assert.deepEqual(snippets.map(s=>s.difficulty),['simple','medium','technique']);
  for(const snippet of snippets){assert.match(snippet.info,/^Offline/);assert.match(snippet.code,/^\/\/ .+\nsetcpm\(/);assert.ok(!snippet.code.includes('samples('));}
 }
 assert.equal(new Set(GENRE_SNIPPETS.map(s=>s.label)).size,GENRE_SNIPPETS.length);
});

test('all ten Sound Math genres have simple, medium and technique snippets',()=>{
 assert.equal(GENRE_SNIPPETS.length,GENRES.length*3);
 assert.deepEqual([...new Set(GENRE_SNIPPETS.map(s=>s.genre))].sort(),GENRES.map(g=>g.id).sort());
});
