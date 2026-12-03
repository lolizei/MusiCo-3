// Static archive/configuration acceptance; never initialize Steam-enabled binaries.
import {extractFile,listPackage} from '@electron/asar';import {readFile,writeFile} from 'node:fs/promises';import {createReadStream} from 'node:fs';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import path from 'node:path';import assert from 'node:assert/strict';
const run=path.resolve(process.argv[2]);const plan=JSON.parse(await readFile(path.join(run,'CANDIDATES.json'),'utf8'));const id='1556405970442264586',key='musico_logo-1024';const results=[];const baseline=path.resolve('release/next-next-YWB3aC/linux-runtime/linux-unpacked/resources/app.asar');const renderFiles=listPackage(baseline).map(f=>f.replace(/^\//,'')).filter(f=>f.startsWith('dist/')&&!f.endsWith('build-info.json')&&/\.[a-z0-9]+$/i.test(f));
const sha=async p=>{const h=createHash('sha256');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');};
for(const [kind,stage] of Object.entries(plan.stages)){
 for(const platform of ['linux','windows']){
  const pkg=path.join(stage,platform+'-runtime',platform==='linux'?'linux-unpacked':'win-unpacked','resources/app.asar');
  for(const file of renderFiles)assert.deepEqual(extractFile(pkg,file),extractFile(baseline,file),`${kind}/${platform}/${file}`);for(const file of ['desktop/discord-presence.mjs','desktop/discord-activity.mjs','desktop/discord-ipc.mjs'])assert.deepEqual(extractFile(pkg,file),extractFile(baseline,file),file);
  const config=JSON.parse(extractFile(pkg,'desktop/discord-config.json').toString());assert.deepEqual(config,{applicationId:id});
  const activity=extractFile(pkg,'desktop/discord-activity.mjs').toString();assert.ok(activity.includes(`large_image:'${key}'`));
  const presence=extractFile(pkg,'desktop/discord-presence.mjs').toString();assert.ok(presence.includes("name:'MusiCo:3'"));
  const identity=await import('data:text/javascript;base64,'+extractFile(pkg,'desktop/variant.mjs').toString('base64'));
  assert.equal(identity.VARIANT.id,kind);assert.equal(identity.STEAM_WRITES_ENABLED,kind!=='next');
  assert.equal(identity.VARIANT.profileName,{next:'MusiCo-3-Next',main:'MusiCo-3',playtest:'MusiCo-3-Playtest'}[kind]);
  const share=path.join(stage,platform+'-share'),manifest=JSON.parse(await readFile(path.join(share,'BUILD-MANIFEST.json'),'utf8'));
  const hashes={};let sourceZip;
  for(const [name,expected]of Object.entries(manifest.archives)){const actual=await sha(path.join(share,name));assert.equal(actual,expected);hashes[name]=actual;if(name.endsWith('-source.zip'))sourceZip=path.join(share,name);}
  assert.ok(sourceZip);
  const check=spawnSync('python3',['-c',`import zipfile,json,sys
with zipfile.ZipFile(sys.argv[1]) as z:
 names=z.namelist()
 def one(suffix):
  matches=[n for n in names if n.endswith('/'+suffix)];assert len(matches)==1,(suffix,len(matches));return z.read(matches[0])
 assert json.loads(one('desktop/discord-config.json'))=={'applicationId':sys.argv[2]}
 assert ("large_image:'"+sys.argv[3]+"'").encode() in one('desktop/discord-activity.mjs')
 assert b"name:'MusiCo:3'" in one('desktop/discord-presence.mjs')
 assert len([n for n in names if '/steam/achievements/icons/' in n and n.endswith('.jpg')])==36
 print('source ID/art key and 36 achievement assets verified')`,sourceZip,id,key],{encoding:'utf8'});assert.equal(check.status,0,check.stderr);
  results.push({kind,platform,applicationId:id,assetKey:key,profile:identity.VARIANT.profileName,buildId:manifest.buildId,hashes,sourceConfigurationVerified:true,achievementAssets:36,rendererFilesMatched:renderFiles.length,discordImplementationMatchesClientTestedBaseline:true,appAsarSha256:await sha(pkg)});console.log(`PASS Discord package ${kind}/${platform}: ID, asset, identity, source archive and actual hashes`);
 }
}
await writeFile(path.join(run,'DISCORD-PACKAGE-CHECKS.json'),JSON.stringify({results,steamRuntimeInvoked:false},null,2)+'\n');
