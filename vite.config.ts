import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { strudelWorkletAssets } from './build/strudelWorklets';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), strudelWorkletAssets()],
  // Production worklets are emitted as local assets for the desktop CSP.
  // Next uses its own ports so it can run beside the original (5173/4173).
  server: { port: 5183 },
  preview: { port: 4183 },
  // Plugins import the public API by name, wherever their folder lives.
  resolve: { alias: { '@musico/plugin-api': fileURLToPath(new URL('./src/plugin-api/index.ts', import.meta.url)) } },
});
