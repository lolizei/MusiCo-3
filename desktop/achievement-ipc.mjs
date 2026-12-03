import { ipcMain } from 'electron';
import { isAppAddress } from './paths.mjs';
import { syncAchievements } from './achievement-sync.mjs';

export function setupAchievements(getWindow, saves, steam) {
  let queue = Promise.resolve();
  ipcMain.handle('achievements:sync', event => {
    const window = getWindow();
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !isAppAddress(event.sender.getURL())) throw new Error('Forbidden');
    const task = queue.then(() => syncAchievements(saves, steam));
    queue = task.catch(() => {});
    return task;
  });
}
