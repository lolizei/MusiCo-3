import { cp, lstat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Corresponding sources and notices remain public. Exclude generated/private
// material by purpose/path, never by an asset's image extension.
export const SOURCE_ENTRIES = ['src','examples','public','build','desktop','scripts','docs','songs','steam','tests','.gitignore','.nvmrc','README.md','AGENTS.md','CHANGELOG.md','LICENSE','package.json','package-lock.json','electron-builder.yml','electron-builder-linux.cjs','electron-builder-windows.cjs','index.html','tsconfig.json','vite.config.ts'];
const PRIVATE_DIRECTORIES = new Set(['.git','.local-tools','.playwright-mcp','local-state','local-backups','save-backups','piano-sketches','piano-backups','saves','userdata','crashdumps']);
export function privateExportPath(relative) {
  const parts = relative.replaceAll('\\','/').toLowerCase().split('/');
  return parts.some(p => PRIVATE_DIRECTORIES.has(p) || p === '.env' || p.startsWith('.env.') && p !== '.env.example' || p.startsWith('owner-provided-') || /^(loginusers|config)\.vdf$/.test(p) || /^ssfn\w*$/.test(p) || /\.(log|dmp|trace|bak|orig)$/.test(p)) || parts.some((p,i) => p === 'cloud' && parts[i+1] === 'users');
}
export function sourceExportPath(relative) {
  const normalized = relative.replaceAll('\\','/');
  return !privateExportPath(normalized) && !normalized.split('/').some(p=>['dist','extension-dist','artifacts'].includes(p)) && !/^tests\/smoke\/[^/]+\.png$/i.test(normalized);
}
export async function copySourceTree(root, destination) {
  for (const entry of SOURCE_ENTRIES) {
    await cp(path.join(root,entry),path.join(destination,entry),{recursive:true,filter:async file=>{
      const relative=path.relative(root,file);
      if (!sourceExportPath(relative)) return false;
      if ((await lstat(file)).isSymbolicLink()) throw Error('Source export contains a symbolic link; review it before exporting.');
      return true;
    }});
  }
}
/** Fail closed before preparing a depot. Do not log contents or account paths. */
export async function assertSafeExportTree(root) {
  async function visit(directory) {
    for (const entry of await readdir(directory,{withFileTypes:true})) {
      const file=path.join(directory,entry.name);
      if (entry.isSymbolicLink() || privateExportPath(path.relative(root,file))) throw Error('Export contains a private/generated path or symbolic link; review the staged content locally.');
      if (entry.isDirectory()) await visit(file);
      else if (/-source\.zip$/i.test(entry.name)) {
        const result=spawnSync(process.env.BEAT_BUILD_PYTHON || (process.platform==='win32'?'python':'python3'),[path.join(import.meta.dirname,'check-source-archive.py'),file],{encoding:'utf8'});
        if (result.status !== 0) throw Error('Source archive validation failed; review it locally.');
      }
    }
  }
  await visit(root);
}
