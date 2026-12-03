// Native identity of this checkout. MusiCo:3 Next is a parallel copy that must
// install and run beside the main app and the Playtest without sharing a
// profile, taskbar group, desktop association or Steam state.
export const VARIANT = Object.freeze({
  id: 'next',
  profileName: 'MusiCo-3-Next',
  appUserModelId: 'io.github.lolizei.musico3.next',
  desktopName: 'musico-3-next.desktop',
  windowTitle: 'MusiCo-3 Next',
});

// Steam Cloud reporting, achievement/stat submission, Steam-profile saves and
// Steam client initialisation stay in the source but are switched off here.
// Turning this on is a deliberate release decision, not a test convenience:
// the variant shares the main AppID, so writes would land on real accounts.
export const STEAM_WRITES_ENABLED = false;
export const STEAM_DISABLED_MESSAGE = 'Steam integration is switched off in MusiCo:3 Next. Saves stay in the separate local Next profile.';
