// Capture the preserved shipped main renderer, without changing its artifacts.
import {listPackage,extractFile,statFile} from '@electron/asar';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {chromium} from '@playwright/test';import {preview} from 'vite';
const asar=process.argv[2];const out=await mkdtemp(path.join(os.tmpdir(),'musico-before-'));
for(const name of listPackage(asar).filter(n=>n.startsWith('/dist/'))) {const relative=name.slice(1);if(statFile(asar,relative).files)continue;const f=path.join(out,relative.slice(5));await mkdir(path.dirname(f),{recursive:true});await writeFile(f,extractFile(asar,relative));}
const server=await preview({build:{outDir:out},preview:{host:'127.0.0.1',port:4199,strictPort:true}});const b=await chromium.launch();
try {const p=await b.newPage({viewport:{width:1000,height:700}});await p.route('https://**/*',r=>r.request().url().endsWith('strudel.json')?r.fulfill({json:{}}):r.abort());await p.goto('http://127.0.0.1:4199');await p.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});await mkdir('tests/smoke/artifacts',{recursive:true});await p.screenshot({path:'tests/smoke/artifacts/terminal-before.png'});}finally{await b.close();await server.close();}
