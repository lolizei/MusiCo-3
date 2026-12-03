import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { assetPath, isAppAddress } from '../../desktop/paths.mjs';
import { documentationAddress, openDocumentation } from '../../desktop/links.mjs';

test('desktop documentation links admit only the three official HTTPS destinations', () => {
  for (const page of ['synths', 'mini-notation', 'effects']) assert.equal(documentationAddress(`https://strudel.cc/learn/${page}/`), `https://strudel.cc/learn/${page}/`);
  for (const address of ['javascript:alert(1)', 'file:///C:/Windows/notepad.exe', 'steam://run/1', 'http://strudel.cc/learn/synths/', 'https://strudel.cc.evil/learn/synths/', 'https://evil@strudel.cc/learn/synths/', 'https://strudel.cc/learn/synths/?redirect=evil', 'https://strudel.cc/learn/synths/#unsafe', 'https://strudel.cc/other/', 'bad']) assert.equal(documentationAddress(address), null);
});

test('external opening handles failures and never dispatches a rejected address', async () => {
  const calls: string[] = [];
  assert.equal(await openDocumentation('file:///bad', async (url: string) => { calls.push(url); }), false);
  assert.equal(calls.length, 0);
  assert.equal(await openDocumentation('https://strudel.cc/learn/effects/', async (url: string) => { calls.push(url); }), true);
  assert.deepEqual(calls, ['https://strudel.cc/learn/effects/']);
  assert.equal(await openDocumentation('https://strudel.cc/learn/synths/', async () => { throw new Error('No browser'); }), false);
});

test('desktop assets stay within the packaged web directory', () => {
  const root=path.resolve('dist');
  assert.equal(assetPath(root,'beat://app/'),path.join(root,'index.html'));
  assert.equal(assetPath(root,'beat://app/assets/music.js'),path.join(root,'assets/music.js'));
  for(const url of ['file:///secret','https://app/index.html','beat://other/index.html','beat://app/%2e%2e%2fsecret','beat://app/%5csecret','beat://app/%00','beat://app/%xx']) assert.equal(assetPath(root,url),null,url);
});
test('desktop navigation admits only the app origin', () => {
  assert.equal(isAppAddress('beat://app/index.html'),true);
  for(const url of ['https://example.com','file:///secret','beat://app.evil/index.html','bad']) assert.equal(isAppAddress(url),false);
});
