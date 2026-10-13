// Fetch the Windows runtime even when packaging from a Linux development host.
module.exports = {
  extends: './electron-builder.yml',
  electronDist: async () => undefined,
};
