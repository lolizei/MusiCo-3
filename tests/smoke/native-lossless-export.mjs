// Final packaged WASM worker + download path, not just encoder unit coverage.
import { _electron as electron, expect } from '@playwright/test';
import createFlac from 'libflacjs';import { Decoder } from 'libflacjs/lib/decoder.js';
import { mkdtemp, readFile, rm } from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
import { requireSteamDisabledPackage } from './native-test-package.mjs';
const executablePath=path.resolve(process.argv[2]);await requireSteamDisabledPackage(executablePath);
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-lossless-'));let app;
try{
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 await app.evaluate(({session},dir)=>{globalThis.__exports={};session.defaultSession.on('will-download',(_event,item)=>{const ext=item.getFilename().endsWith('.flac')?'flac':'wav';item.setSavePath(`${dir}/take.${ext}`);item.once('done',(_event,state)=>{globalThis.__exports[ext]=state;});});},profile);
 const page=await app.firstWindow();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.locator('.cm-content').fill('$: note("c3 e3 g3").s("sine").gain(.1).sustain(.3)');await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();
 await page.getByTestId('audio-record').click();await page.waitForFunction(()=>Number(document.querySelector('[data-testid="recording-duration"]')?.textContent.match(/REC ([\d.]+)s/)?.[1])>=2);await page.getByTestId('audio-record').click();
 await page.getByTestId('audio-export').click();await expect.poll(()=>app.evaluate(()=>globalThis.__exports.wav)).toBe('completed');
 await page.getByTestId('audio-export-flac').click();await expect.poll(()=>app.evaluate(()=>globalThis.__exports.flac),{timeout:30000}).toBe('completed');
 const wav=await readFile(path.join(profile,'take.wav')),encoded=await readFile(path.join(profile,'take.flac'));
 assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(encoded.toString('ascii',0,4),'fLaC');assert.ok(wav.subarray(44).some(x=>x!==0));
 const flac=createFlac();if(!flac.isReady())await new Promise(resolve=>flac.on('ready',resolve));const decoder=new Decoder(flac,{verify:true});
 try{assert.equal(decoder.decode(encoded),true);assert.equal(decoder.metadata.channels,2);assert.equal(decoder.metadata.sampleRate,wav.readUInt32LE(24));assert.deepEqual(Buffer.from(decoder.getSamples(true)),wav.subarray(44));}finally{decoder.destroy();}
 await page.getByTestId('btn-stop').click();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 console.log('PASS native exports: real captured WAV + packaged worker FLAC downloads, nonzero stereo PCM, exact decoded sample equality and STOP. Human listening unverified.');
}finally{if(app){await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();}await rm(profile,{recursive:true,force:true});}
