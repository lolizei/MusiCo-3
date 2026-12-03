// Fetch the Windows runtime even when packaging from a Linux development host.
module.exports = {
  extends: './electron-builder.yml',
  electronDist: async () => undefined,
  afterPack: async context => {
    if (context.electronPlatformName === 'win32') {
      const { applyWindowsResources } = await import('./scripts/windows-resources.mjs');
      await applyWindowsResources(context.appOutDir);
    }
  },
};
