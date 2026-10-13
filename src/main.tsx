import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/global.css';
import { loadEngineExtensions } from './engines/loadExtensions';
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
    await loadEngineExtensions();
    root.render(<StrictMode><App /></StrictMode>);
  } catch (error) {
    // Do not silently replace a failed native load with an empty browser profile.
    root.render(<main className="frame"><h1>Your saves need attention</h1><p>{String(error)}</p><p>Existing files were kept. Restart after checking your save folder permissions.</p><button onClick={() => void start()}>Retry</button></main>);
  }
}
void start();
