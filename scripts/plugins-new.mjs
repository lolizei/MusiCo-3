// Create a new plugin from a template.
// usage: npm run plugins:new -- <theme|snippets|companion|view|command|engine> <name> [--author "You"]
// Writes src/plugins/installed/<name>/{plugin.json,index.ts}. Never overwrites.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [kind, rawName, ...rest] = process.argv.slice(2);
const authorIndex = rest.indexOf('--author');
const author = authorIndex >= 0 ? rest[authorIndex + 1] : 'you';
const KINDS = ['theme', 'snippets', 'companion', 'view', 'command', 'engine'];
const fail = message => { console.error(message); process.exit(1); };
if (!KINDS.includes(kind) || !rawName) fail(`usage: npm run plugins:new -- <${KINDS.join('|')}> <name> [--author "You"]`);
const name = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
if (!/^[a-z][a-z0-9-]{1,39}$/.test(name)) fail('Use a name of letters, digits and dashes, starting with a letter, e.g. "night-owl".');
const folder = path.join(process.env.PLUGINS_DIR ?? path.join('src', 'plugins', 'installed'), name);
if (existsSync(folder)) fail(`${folder} already exists; pick another name.`);
const title = name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
const field = { theme: 'themes', snippets: 'snippets', companion: 'companions', view: 'views', command: 'commands', engine: 'engines' }[kind];
const capabilities = { view: ['audio-analysis'], command: ['editor-read'], engine: ['audio-output'] }[kind] ?? [];

const bodies = {
  theme: `{
      // Ten colors, each #RRGGBB. Aim for 4.5:1 text contrast; the app nudges colors that fall short.
      id: '${name}', name: '${title}',
      colors: { bg: '#0B0F14', bgRaised: '#131A22', fg: '#D8E1EA', fgMuted: '#8FA1B3', accent: '#FFD479', highlight: '#7FD1FF', error: '#FF8A8A', warn: '#FFD479', border: '#3A4B5C', selection: '#22303E' },
    }`,
  snippets: `{
      id: '${name}', title: '${title}', engine: 'strudel',
      snippets: [
        // label = identity (keep it unique and never rename it); availability: offline | download | context
        { label: '${name}: first sound', category: 'melody', availability: 'offline', info: 'Explain in one line what it does.', code: '$: note("c4 e4 g4").s("triangle").gain(0.1)' },
      ],
      lessons: [{ title: '${title}: try it', text: ['Press Try it, then RUN.'], code: 'setcpm(100/4)\\n\\n$: note("c4 e4 g4").s("triangle").gain(0.1)\\n' }],
    }`,
  companion: `{
      // Exactly four frames, same number of lines, at most 12 lines × 40 characters.
      id: '${name}', name: '${title}',
      frames: [' (o.o)\\n /| |\\\\', ' (^.^)\\n \\\\| |/', ' (-.-)\\n /| |\\\\', ' (^o^)\\n \\\\| |/'],
    }`,
  view: `{
      id: '${name}', label: '${title}',
      // Called up to 30×/s with read-only audio data. Return \`rows\` lines of at most \`columns\` characters.
      render: frame => {
        let level = 0;
        for (let i = 0; i < 64; i++) level = Math.max(level, frame.frequency[i]);
        const width = Math.round((level / 255) * frame.columns);
        return Array.from({ length: frame.rows }, () => '='.repeat(frame.playing ? width : 0)).join('\\n');
      },
    }`,
  command: `{
      name: '${name}', usage: '${name}', summary: 'say what this command does',
      // api.print writes to the terminal; api.editorText reads the editor (needs "editor-read").
      run: (_args, api) => api.print(\`the editor has \${(api.editorText?.() ?? '').split('\\\\n').length} lines\`, 'info'),
    }`,
  engine: `{
      // See examples/plugins/example-engine for a complete, working adapter.
      id: '${name}', name: '${title}', description: 'Not implemented yet.', language: 'javascript',
      available: false, unavailableReason: 'This engine is a template; implement MusicEngine first.',
      capabilities: { run: false, stop: false, liveUpdate: false, visualization: false },
    }`,
};

const manifest = { id: `local.${name}`, name: title, version: '0.1.0', apiVersion: '1.1', kinds: [kind], capabilities, author, license: 'AGPL-3.0-or-later', description: `${title} (${kind}). Describe what it adds.` };
const index = `import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';

// Created by \`npm run plugins:new\`. Edit, then \`npm run build\` (or \`npm run dev\`).
// The plugin appears in SETTINGS → Plugins, where it can be switched off.
export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    ${field}: [${bodies[kind]}],
  },
});
`;
mkdirSync(folder, { recursive: true });
writeFileSync(path.join(folder, 'plugin.json'), JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(path.join(folder, 'index.ts'), index);
console.log(`Created ${folder}/plugin.json and index.ts\nNext: edit them, run "npm run plugins:check", then "npm run dev". Delete the folder to remove the plugin.`);
