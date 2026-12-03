import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import path from 'node:path';import vm from 'node:vm';import ts from 'typescript';
const guide=readFileSync(new URL('../../docs/DEVELOPER_CUSTOMIZATION.md',import.meta.url),'utf8');
const example=guide.match(/```ts engine-example\n([\s\S]*?)```/)![1];
test('documented engine example typechecks against the actual adapter contract without installing it',()=>{
 const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile);const parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,process.cwd());
 const file=path.resolve('src/engines/extensions/tone-demo.engine.ts');const host=ts.createCompilerHost(parsed.options);const read=host.readFile.bind(host),exists=host.fileExists.bind(host);
 host.readFile=p=>path.resolve(p)===file?example:read(p);host.fileExists=p=>path.resolve(p)===file||exists(p);
 const program=ts.createProgram([...parsed.fileNames,file],parsed.options,host);
 const diagnostics=ts.getPreEmitDiagnostics(program);assert.equal(diagnostics.length,0,ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCurrentDirectory:()=>process.cwd(),getCanonicalFileName:p=>p,getNewLine:()=> '\n'}));
});
test('documented engine is silent on init, uses one context, replaces voices and cancels late RUN',async()=>{
 let gains=0,starts=0,stops=0;const output={gain:{value:1},connect(){}};
 const context={destination:{},resume:async()=>{},createGain:()=>{gains++;return output;},createOscillator:()=>({frequency:{value:0},connect(){},start(){starts++;},stop(){stops++;},disconnect(){}})};
 const exports:{default?:{create(): import('../../src/engines/types').MusicEngine}}={};
 const js=ts.transpileModule(example,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(js,{exports,require:(name:string)=>{assert.equal(name,'@strudel/web');return {getAudioContext:()=>context};}});
 const engine=exports.default!.create();await Promise.all([engine.init(),engine.init()]);assert.equal(gains,1);assert.equal(starts,0);
 assert.equal((await engine.run('220')).ok,true);assert.equal(engine.isPlaying(),true);assert.equal((await engine.run('330')).ok,true);assert.equal(starts,2);assert.equal(stops,1);
 assert.equal((await engine.run('run arbitrary code()')).ok,false);engine.stop();assert.equal(stops,2);assert.equal(engine.isPlaying(),false);
 let release:(()=>void)|undefined;context.resume=()=>new Promise<void>(resolve=>{release=resolve;});const late=engine.run('440');
 for(let i=0;i<10&&!release;i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(release);engine.stop();release();assert.equal((await late).ok,false);assert.equal(starts,2);
});
