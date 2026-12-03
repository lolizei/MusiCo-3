const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktopApp', {
  onVisibility: listener => {
    const receive = (_event, visible) => { if (typeof visible === 'boolean') listener(visible); };
    ipcRenderer.on('interface:visibility', receive);
    ipcRenderer.send('interface:visibility-ready');
    return () => ipcRenderer.removeListener('interface:visibility', receive);
  },
  discord: {
    status: () => ipcRenderer.invoke('discord:status'),
    enable: value => ipcRenderer.invoke('discord:enable', value),
    activity: value => ipcRenderer.invoke('discord:activity', value),
    onStatus: listener => { const receive = (_event, status) => listener(status); ipcRenderer.on('discord:status', receive); return () => ipcRenderer.removeListener('discord:status', receive); },
  },
  diagnostics: () => ipcRenderer.invoke('app:diagnostics'),
  quit: () => ipcRenderer.invoke('app:quit'),
  achievements: { sync: () => ipcRenderer.invoke('achievements:sync') },
  saves: {
    read: () => ipcRenderer.invoke('saves:read'),
    write: (key, value, resolve = false) => ipcRenderer.invoke('saves:write', key, value, resolve),
    profile: (account, copyLocal) => ipcRenderer.invoke('saves:profile', account, copyLocal),
  },
});

// The installed native bridge uses Windows Sonic Pi binaries. Keep it absent
// on Linux until a Linux bridge has been implemented and tested.
if (process.platform === 'win32') contextBridge.exposeInMainWorld('sonicPi', {
  connect: () => ipcRenderer.invoke('sonic-pi:connect'),
  run: code => ipcRenderer.invoke('sonic-pi:run', code),
  stop: () => ipcRenderer.invoke('sonic-pi:stop'),
  onEvent: listener => {
    const receive = (_event, payload) => listener(payload);
    ipcRenderer.on('sonic-pi:event', receive);
    return () => ipcRenderer.removeListener('sonic-pi:event', receive);
  },
});
