import { isAppAddress } from './paths.mjs';

// No filesystem, account or SDK access: only metadata already owned by main.
export function readDiagnosticMetadata(event, window, buildId, platform, ...args) {
  if (args.length || !window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !isAppAddress(event.sender.getURL())) throw new Error('Forbidden');
  return {
    build: typeof buildId === 'string' && /^\d+\.\d+\.\d+\+[a-f0-9]{12}\.[a-f0-9]{12}(?:\.dirty)?$/.test(buildId) ? buildId : 'unknown',
    os: ({ win32: 'Windows', linux: 'Linux', darwin: 'macOS' })[platform] ?? 'unknown',
  };
}
