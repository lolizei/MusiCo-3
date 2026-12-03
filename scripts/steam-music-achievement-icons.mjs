// Run with: node --import tsx scripts/steam-music-achievement-icons.mjs
// Render the exact bundled mascot, never fetch website art/scripts.
import {websiteMascotFrame} from '../src/terminal/websiteMascot.ts';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const result=spawnSync(process.env.BEAT_BUILD_PYTHON||'python3',[path.join(import.meta.dirname,'steam-music-achievement-icons.py')],{input:JSON.stringify({mascot:websiteMascotFrame(false),source:'src/terminal/websiteMascot.ts'}),encoding:'utf8',stdio:['pipe','inherit','inherit']});
if(result.status!==0)throw Error('Music achievement icon generation failed.');
