// Broad local browser audit, serial to avoid test-port/focus/timing interference.
import {spawn} from 'node:child_process';import {mkdir,writeFile,open} from 'node:fs/promises';import path from 'node:path';
const out=path.resolve(process.argv[2]??'release/ui-audit-20261029/browser');await mkdir(out,{recursive:true});
const results=[];
async function run(name,cmd,args){
 console.log('START '+name);const started=Date.now(),log=await open(path.join(out,name+'.log'),'w');
 const result=await new Promise(resolve=>{const child=spawn(cmd,args,{stdio:['ignore',log.fd,log.fd],env:process.env});let timedOut=false;const timer=setTimeout(()=>{timedOut=true;child.kill('SIGTERM');},900000);child.on('error',e=>{clearTimeout(timer);resolve({exit:null,error:e.message});});child.on('close',(exit,signal)=>{clearTimeout(timer);resolve({exit,signal,timedOut});});});await log.close();
 results.push({name,...result,seconds:Math.round((Date.now()-started)/1000)});await writeFile(path.join(out,'RESULTS.json'),JSON.stringify(results,null,2));console.log((result.exit===0?'PASS ':'FAIL ')+name);
}
await run('unit','npm',['test']);await run('aggregate','npm',['run','test:smoke']);
for(const suite of ['workspace-actions','snippet-insertion','workspace-layout','toolbar','terminal-animations','playback-panel','playback-view-settings','playback-visuals','live-piano','recording','audio','inline-sliders','inline-visuals','customization','customization-guide','companion-customization','editor-only','editor-only-extras','editor-only-highlights','editor-only-left-companion','editor-only-mascot-layout','error-hints','highlight-fade','master-boost','music-milestones','note-preview','sample-recovery','settings-comfort','startup','startup-customization','terminal-feedback','terminal-layout','normal-mascot-layout','website-mascot','guide-motion','sound-math','duo','tester-feedback','beginner','genre-snippets','math-music','diagnostics','plugin-manager','plugin-manager-tab','plugin-lifecycle','example-plugins','heavy-music-lab','discord-renderer'])await run(suite,process.execPath,['--import','tsx',`tests/smoke/${suite}.mjs`]);
console.log(JSON.stringify({passed:results.filter(r=>r.exit===0).length,failed:results.filter(r=>r.exit!==0).map(r=>r.name),out}));
process.exitCode=results.some(r=>r.exit!==0)?1:0;
