import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/global.css';
import './styles/refresh.css';
import { loadEngineExtensions } from './engines/loadExtensions';
import { loadPlugins } from './plugins/loadPlugins';
import { pluginHost } from './plugins/host';
import { sanitizePluginPrefs } from './plugins/preferences';
import { openBrowserStorage } from './projects/browserStorage';
import { initializeDesktopStorage } from './projects/desktopStorage';
import { SaveConflicts } from './projects/CloudPanel';

const root = createRoot(document.getElementById('root')!);
async function start() {
  try {
    if (window.desktopApp?.saves) {
      const snapshot = await window.desktopApp.saves.read();
      if (snapshot.conflicts.length) {
        root.render(<SaveConflicts snapshot={snapshot} onResolved={() => void start()} />);
        return;
      }
      await initializeDesktopStorage(snapshot);
    }
    // Apply saved plugin on/off choices and settings before plugins install.
    // Only the `plugins` field is read here: the rest of the settings is
    // sanitized later, once every plugin's contributions are registered.
    try {
      const prefs = sanitizePluginPrefs(JSON.parse(openBrowserStorage().kv.getItem('beatexe.settings.v1') ?? '{}')?.plugins);
      if (prefs) pluginHost.usePreferences(prefs);
    } catch { /* unreadable settings: plugin defaults apply */ }
    await loadPlugins();
    await loadEngineExtensions();
    root.render(<StrictMode><App /></StrictMode>);
  } catch (error) {
    // Do not silently replace a failed native load with an empty browser profile.
    root.render(<main className="frame"><h1>Your saves need attention</h1><p>{String(error)}</p><p>Existing files were kept. Restart after checking your save folder permissions.</p><button onClick={() => void start()}>Retry</button></main>);
  }
}
void start();
