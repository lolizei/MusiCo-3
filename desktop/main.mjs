import { app, BrowserWindow, dialog, net, protocol, session, ipcMain, shell } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import { assetPath, isAppAddress } from './paths.mjs';
import { setupSonicPi } from './sonic-pi-ipc.mjs';
import { documentationAddress, openDocumentation } from './links.mjs';
import { setupCloud } from './cloud-ipc.mjs';

const origin = 'beat://app';
const assets = path.join(import.meta.dirname, '..', 'dist');
let buildId = `${app.getVersion()} development`;
try { buildId = JSON.parse(readFileSync(path.join(assets, 'build-info.json'), 'utf8')).buildId; }
catch { /* A source checkout can start before the first production build. */ }
// Test runs use isolated temporary data, never the user's music/projects.
const profile = process.env.BEAT_TEST_USER_DATA ?? path.join(app.getPath('appData'), 'MusiCo-3');
mkdirSync(profile, {recursive:true});
app.setPath('userData', profile);
app.setName('MusiCo-3');
app.setAppUserModelId('io.github.lolizei.musico3');
protocol.registerSchemesAsPrivileged([{ scheme: 'beat', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true,
} }]);

let window;
let sonicPi;
let quitting = false;
let saves;
const single = app.requestSingleInstanceLock();
if (!single) app.quit();
else {
  app.on('second-instance', () => { if (window?.isMinimized()) window.restore(); window?.focus(); });
  app.whenReady().then(async () => {
    protocol.handle('beat', async request => {
      const file = assetPath(assets, request.url);
      if (!file || !['GET', 'HEAD'].includes(request.method)) return new Response('Forbidden', {status:403});
      try {
        const response = await net.fetch(pathToFileURL(file).href);
        // Strudel evaluates user code and creates blob audio worklets. These
        // allowances stay in the sandboxed renderer. Native Ruby requires an
        // explicit Sonic Pi connection through the narrow desktop bridge.
        const headers = new Headers(response.headers);
        headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https:; media-src 'self' https: blob:; object-src 'none'; base-uri 'self'; frame-src 'none'");
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response(response.body, {status:response.status, headers});
      } catch { return new Response('Not found', {status:404}); }
    });
    const allowedPermissions = new Set(['clipboard-sanitized-write', 'speaker-selection', 'local-fonts']);
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => callback(allowedPermissions.has(permission) && isAppAddress(contents.getURL())));
    session.defaultSession.setPermissionCheckHandler((contents, permission) => allowedPermissions.has(permission) && !!contents && isAppAddress(contents.getURL()));
    window = new BrowserWindow({
      title: `MusiCo-3 — ${buildId}`, width:1280, height:850, minWidth:360, minHeight:500,
      backgroundColor:'#090B12', autoHideMenuBar:true, show:false,
      webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false, webSecurity:true, preload:path.join(import.meta.dirname, 'preload.cjs')},
    });
    window.removeMenu();
    window.on('page-title-updated', event => event.preventDefault());
    saves = await setupCloud(() => window, profile);
    ipcMain.handle('app:quit', async event => {
      if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !isAppAddress(event.sender.getURL())) return false;
      // close() goes through the same unsaved-project/recording guard as X.
      await saves?.flush();
      window?.close();
      return true;
    });
    if (process.platform === 'win32') sonicPi = setupSonicPi(() => window, profile);
    window.webContents.setWindowOpenHandler(({ url }) => {
      if (isAppAddress(window.webContents.getURL()) && documentationAddress(url)) {
        void openDocumentation(url, address => shell.openExternal(address)).then(opened => {
          if (!opened && window && !window.isDestroyed()) {
            void dialog.showMessageBox(window, { type: 'info', title: 'Open documentation', message: 'Your browser could not be opened.', detail: `Copy this address into your browser:\n${url}`, buttons: ['OK'] }).catch(() => {});
          }
        });
      }
      return { action: 'deny' };
    });
    window.webContents.on('will-navigate', (event, address) => { if (!isAppAddress(address)) event.preventDefault(); });
    window.webContents.on('will-attach-webview', event => event.preventDefault());
    // Electron cancels beforeunload without showing the browser's confirmation.
    // Give unsaved projects an explicit native choice on close or reload.
    window.webContents.on('will-prevent-unload', event => {
      const choice = dialog.showMessageBoxSync(window, {
        type:'warning', title:'Unsaved music',
        message:'A project or recording has unsaved changes.',
        detail:'Save your projects and export recordings before leaving. Project drafts can be recovered next time; recordings cannot.',
        buttons:['Stay', 'Leave'], defaultId:0, cancelId:0, noLink:true,
      });
      if (choice === 1) event.preventDefault();
    });
    window.once('ready-to-show', () => window.show());
    let flushingClose = false, allowClose = false;
    window.on('close', event => {
      if (allowClose) { allowClose = false; return; }
      event.preventDefault();
      if (flushingClose) return;
      flushingClose = true;
      void saves.flush().finally(() => {
        flushingClose = false; allowClose = true;
        if (window && !window.isDestroyed()) window.close();
      });
    });
    window.on('closed', () => { window = null; });
    try { await window.loadURL(`${origin}/index.html`); }
    catch (error) {
      // Reload or window closure can supersede the initial navigation. Electron
      // rejects the old load with ERR_ABORTED; that is not a startup failure.
      if (!quitting && window && !window.isDestroyed() && error.code !== 'ERR_ABORTED' && error.errno !== -3) throw error;
    }
  }).catch(error => { dialog.showErrorBox('MusiCo-3 could not start', error.message); app.quit(); });
  app.on('window-all-closed', () => {
    // pagehide may have queued a final Discoveries/workspace write after the
    // initial close flush. Finish accepted requests before terminating.
    setImmediate(() => { void (saves?.flush() ?? Promise.resolve()).finally(() => app.quit()); });
  });
  app.on('before-quit', event => {
    if (quitting || !sonicPi?.child) return;
    event.preventDefault(); quitting = true;
    Promise.all([saves?.flush(), sonicPi?.close()]).finally(() => app.quit());
  });
}
