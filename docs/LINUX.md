# Linux x64 desktop and Steam test build

## Current status — 2026-10-13

Native Linux development is restored on Mint 22.3. Build/typecheck, 191 unit tests,
browser/audio smoke suites, two-minute endurance and 13 native Cloud checks passed.
The Cloud test simulates file transfer; real Steam syncing was not tested.
The fresh 0.2.0 archive passed 36 archive checks plus current desktop/Cloud and
production-asset comparisons. Its extracted app started directly from `/tmp`
with an isolated profile and reached ready. No playback or Steam action was
performed during that startup check. See [MINT_MIGRATION.md](MINT_MIGRATION.md).

Current source is 0.2.1 with a visible build ID and manifests. Listening,
physical output switching, Linux Steam acceptance and Steam Deck remain pending.
Package metadata uses paths relative to PACKAGE.json; keep the complete release
folder together when relocating the packaging checks or preview preparation.

Build with `npm run desktop:linux:share`. Packaging requires Node.js 22.12+,
Python 3.10+ and internet for the official Electron Linux runtime. No new
runtime dependency or Steamworks SDK is linked. Output is separate from Windows:
`release/linux/MusiCo-3-0.2.1-linux-x64.tar.gz`.

Extract and launch as your normal desktop user:

```sh
tar -xzf MusiCo-3-0.2.1-linux-x64.tar.gz
./MusiCo-3-Linux/MusiCo-3/musico-3
```

This is a native x86-64 Linux executable, not an ARM or Proton build. The
archive preserves executable permissions for Electron and its helpers. A
graphical session, Electron's system libraries, audio support and Chromium's
user-namespace sandbox are required. Do not run as root or disable the sandbox.
Some distributions restrict user namespaces; Linux compatibility must be
checked on the intended distribution. Steam Deck compatibility is unverified.

Strudel, the editor, project settings and offline synths/piano are included.
Drums need internet on first use. Sonic Pi is disabled on Linux: the existing
native bridge supports Windows only. The archive includes matching editable
application/dependency source, AGPL terms, Electron notices and sample credits.

## Steamworks setup

- App: 5067350. Windows depot: 5067351. Linux depot: 5067352.
- Configure 5067352 for **Linux only**, **all languages**, 64-bit, platform All.
  Configure 5067351 for **Windows only** to avoid conflicting mounted files.
- Save depot changes and add the Linux depot to the Developer Comp package
  and any other packages that should grant Linux access.
- Add a Linux 64-bit launch option: `MusiCo-3/musico-3`. Leave arguments and
  working directory empty. Retain the separate Windows launch option.
- Publish these configuration changes in Steamworks. This publishes metadata;
  it does not release the product on the store.

`npm run steam:prepare:linux` stages the Linux content and generates a
**preview-only** VDF. It neither uploads nor changes a live branch. After a
real Linux launch/audio test, upload through SteamCMD and verify the installed
executable permissions. When activating a build, retain the Windows depot's
existing manifest as well; a Linux-only build must not remove Windows content.
Uploading from Linux preserves filesystem modes. Uploading from Windows uses
explicit executable attributes in the generated VDF. Inspect the SteamCMD
preview manifest for flag 0x20 on `musico-3`, `chrome_crashpad_handler` and
`chrome-sandbox` before upload. Cross-host preview has verified these flags;
this does not establish Linux runtime compatibility.

## Verification and remaining acceptance

Historical record (2026-10-04): combined Steam Build 25712174 was active on default. Server metadata confirms
Linux executable `MusiCo-3/musico-3`, Linux-only depot 5067352 and the retained
Windows manifest. This is a pre-release test build; the app is still unavailable
for public release. Direct startup was reported by a Linux user; Steam startup
currently fails after showing Running for several minutes. Audio is unverified.

### Diagnosing Steam launch failures

Close any directly launched copy first: the app allows one instance per profile.
Record the distribution, Steam installation type (native or Flatpak), installed
build ID and whether executable permissions were missing before `chmod +x`.
The upload preview marks the executable and both helpers executable, but the
installed files must also be checked on the affected machine.

To capture output, temporarily set Steam Properties → General → Launch Options:

```sh
%command% > /tmp/musico3-steam-launch.log 2>&1
```

Press Play, wait for the failure, then read that file. Remove the temporary
launch option afterwards. Review private paths before sharing the log. Steam's
runtime can differ from a terminal's environment; direct-launch warnings alone
do not diagnose a Steam crash. Do not disable the Chromium sandbox or change
system graphics permissions to work around an unidentified failure.

`npm run test:linux:package` checks the actual ELF binary, packaged assets,
archive contents, executable modes and matching source/license inclusion.
These checks can run on Windows and do not execute the Linux app.

Before publishing a Linux build, test on Linux: first launch, keyboard RUN,
offline synth and piano, drum downloads, `.shape(0.45)`, continuous update,
STOP silence, editor actions, projects/theme persistence, and WAV recording /
export. Repeat from a Steam installation, including uninstall/reinstall and
launch without a development server. Listen to the output. Direct startup and automated source checks have passed on Mint. Full packaged
runtime, Steam installation and listening acceptance still require this checklist.

Upload confirmed on 2026-10-13: **Steam Build 25913344**, main App **5067350**.
Windows depot 5067351 manifest **8576173867105565698**; Linux depot 5067352
manifest **6524470382478142594**. Both contain the matching 0.2.1 app and source.
Both preview manifests, app hashes, source inclusion and Linux executable flags
passed before upload. Fresh SteamCMD completion logs confirm both depot uploads
and the combined build. No SetLive field or activation command was used; branch
activation and public release were not performed. Actual Steam installation,
launch and Steam Cloud syncing remain unverified.

## Build history

Latest Linux build uploaded to Steam on 2026-10-06: **25756433**, Linux depot
5067352 manifest **4894062022338730671**. Includes the latest Windows feature
set (expanded guide, Sound Math, documentation links and Tab focus fixes); the
verified Windows manifest **6022883511532472894** is retained unchanged.
Strict build/typecheck, 173 unit tests, 59 real browser checks and 22 Linux
archive checks passed, plus packaged policy/worklet/piano checks and Steam
executable flags. Linux runtime/audio and the earlier Steam startup failure
remain unverified. Branch activation is pending Steamworks sign-in; this
upload does not release the store product or populate Playtest App 5399950.
