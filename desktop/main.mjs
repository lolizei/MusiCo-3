import { readDiagnosticMetadata } from './diagnostics.mjs';
import { app, BrowserWindow, dialog, net, protocol, session, ipcMain, shell } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import { assetPath, isAppAddress } from './paths.mjs';
import { setupSonicPi } from './sonic-pi-ipc.mjs';
import { documentationAddress, openDocumentation } from './links.mjs';
import { setupCloud } from './cloud-ipc.mjs';
import { connectSteam } from './steam-client.mjs';
import { setupAchievements } from './achievement-ipc.mjs';
import { setupDiscord } from './discord-ipc.mjs';
import { VARIANT } from './variant.mjs';

const origin = 'beat://app';
const assets = path.join(import.meta.dirname, '..', 'dist');
let buildId = `${app.getVersion()} development`;
try { buildId = JSON.parse(readFileSync(path.join(assets, 'build-info.json'), 'utf8')).buildId; }
catch { /* A source checkout can start before the first production build. */ }
// Test runs use isolated temporary data, never the user's music/projects.
const profile = process.env.BEAT_TEST_USER_DATA ?? path.join(app.getPath('appData'), VARIANT.profileName);
mkdirSync(profile, {recursive:true});
app.setPath('userData', profile);
app.setName(VARIANT.profileName);
app.setAppUserModelId(VARIANT.appUserModelId);
if (process.platform === 'linux') app.setDesktopName(VARIANT.desktopName);
protocol.registerSchemesAsPrivileged([{ scheme: 'beat', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true,
} }]);

let window;
let sonicPi;
let discord;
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
        headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https: wss: ws://127.0.0.1:* ws://localhost:* ws://[::1]:*; media-src 'self' https: blob:; object-src 'none'; base-uri 'self'; frame-src 'none'");
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response(response.body, {status:response.status, headers});
      } catch { return new Response('Not found', {status:404}); }
    });
    const allowedPermissions = new Set(['clipboard-sanitized-write', 'speaker-selection', 'local-fonts']);
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => callback(allowedPermissions.has(permission) && isAppAddress(contents.getURL())));
    session.defaultSession.setPermissionCheckHandler((contents, permission) => allowedPermissions.has(permission) && !!contents && isAppAddress(contents.getURL()));
    window = new BrowserWindow({
      title: `${VARIANT.windowTitle} — ${buildId}`, width:1280, height:850, minWidth:360, minHeight:500,
      icon:path.join(import.meta.dirname, 'icon.png'),
      backgroundColor:'#0C0C0C', autoHideMenuBar:true, show:false,
      webPreferences:{backgroundThrottling:false, sandbox:true, contextIsolation:true, nodeIntegration:false, webSecurity:true, preload:path.join(import.meta.dirname, 'preload.cjs')},
    });
    // Keep idle foreground UI responsive; restore normal throttling when hidden.
    const refreshVisibility = () => {
      if (!window || window.isDestroyed()) return;
      const visible = window.isVisible() && !window.isMinimized();
      window.webContents.setBackgroundThrottling(!visible);
      if (isAppAddress(window.webContents.getURL())) window.webContents.send('interface:visibility', visible);
    };
    for (const event of ['show', 'hide', 'minimize', 'restore']) window.on(event, refreshVisibility);
    ipcMain.on('interface:visibility-ready', (event, ...args) => {
      if (!args.length && window && event.sender === window.webContents && event.senderFrame === window.webContents.mainFrame && isAppAddress(event.sender.getURL())) refreshVisibility();
    });
    window.webContents.on('did-finish-load', refreshVisibility);
    window.removeMenu();
    window.on('page-title-updated', event => event.preventDefault());
    let steam;
    // Test fixtures are only allowed in an unpackaged, explicitly isolated run.
    if (!app.isPackaged && process.env.BEAT_TEST_USER_DATA) {
      let fixture = {};
      try { fixture = JSON.parse(readFileSync(path.join(profile, 'test-steam.json'), 'utf8')); } catch {}
      // Exercise the mocked bridge in Next without enabling the real SDK.
      // This branch is unpackaged, requires an isolated profile, and injects
      // the complete binding rather than loading steamworks.js.
      steam = connectSteam({ writesEnabled: true, load: () => ({ init: () => {
        if (!fixture.account) throw new Error('Isolated test has no Steam client.');
        return { utils: { getAppId: () => 5067350 }, localplayer: { getSteamId: () => ({ steamId64: BigInt(fixture.account) }) }, cloud: { isEnabledForAccount: () => true, isEnabledForApp: () => true }, achievement: { isActivated: () => false, activate: () => fixture.achievementFailure !== true }, stats: { getInt: () => 0, setInt: () => fixture.statsFailure !== true, store: () => fixture.statsFailure !== true } };
      } }) });
    } else steam = connectSteam({ packaged: app.isPackaged, resourcesPath: process.resourcesPath });
    saves = await setupCloud(() => window, profile, steam);
    setupAchievements(() => window, saves, steam);
    discord = setupDiscord(() => window, profile);
    window.webContents.on('did-start-loading', () => discord?.update('exploring'));
    window.webContents.on('render-process-gone', () => discord?.dispose());
    ipcMain.handle('app:diagnostics', (event, ...args) => readDiagnosticMetadata(event, window, buildId, process.platform, ...args));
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
    window.on('closed', () => { discord?.dispose(); window = null; });
    try { await window.loadURL(`${origin}/index.html`); }
    catch (error) {
      // Reload or window closure can supersede the initial navigation. Electron
      // rejects the old load with ERR_ABORTED; that is not a startup failure.
      if (!quitting && window && !window.isDestroyed() && error.code !== 'ERR_ABORTED' && error.errno !== -3) throw error;
    }
  }).catch(error => { dialog.showErrorBox(`${VARIANT.windowTitle} could not start`, error.message); app.quit(); });
  app.on('window-all-closed', () => {
    // pagehide may have queued a final Discoveries/workspace write after the
    // initial close flush. Finish accepted requests before terminating.
    setImmediate(() => { void (saves?.flush() ?? Promise.resolve()).finally(() => app.quit()); });
  });
  app.on('before-quit', event => {
    discord?.dispose();
    if (quitting || !sonicPi?.child) return;
    event.preventDefault(); quitting = true;
    Promise.all([saves?.flush(), sonicPi?.close()]).finally(() => app.quit());
  });
}
