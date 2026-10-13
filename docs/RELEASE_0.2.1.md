# 0.2.1 candidate and Steam upload status — 2026-10-13

Build ID: **0.2.1+c1e38ed33234.841f8ec1a189.dirty**.
Source revision: `c1e38ed33234`; the manifest records the full revision and source
snapshot hash. Existing uncommitted Cloud/guide/music-editor changes are included
in matching source archives; the revision alone does not reconstruct this build.

## Implemented and checked

- Build ID is visible in the native title and persists across reload.
- Windows and Linux manifests record revision, dirty state, source/payload hashes,
  platform/architecture and output archive SHA-256 hashes.
- Windows packaging/archive preparation works from Mint using the official
  pinned Windows Electron runtime; existing Windows PowerShell paths remain.
- README, Linux and Cloud docs separate current Mint results from build history.
- Production build and 191 unit tests passed. All 58 packaged app files match
  between OSes, archive checksums match manifests, and Linux direct startup,
  title/reload, current-source package checks and 13 packaged Cloud checks passed.
- Cloud checks simulate file transfer. Actual Steam syncing, listening and
  Windows clean-machine runtime acceptance are still pending.

## Artifacts

- `release/linux/MusiCo-3-0.2.1-linux-x64.tar.gz`
- `release/linux/MusiCo-3-0.2.1-linux-source.zip`
- `release/MusiCo-3-0.2.1-windows-x64.zip`
- `release/MusiCo-3-0.2.1-source.zip`
- `release/linux/BUILD-MANIFEST.json` and `release/BUILD-MANIFEST.json`

Older release artifacts remain preserved. Antivirus findings are unresolved;
no licensing decision or legal placeholder edits were made.

## Steam status

Owner authorized upload only to main App **5067350**, Windows depot **5067351**
and Linux depot **5067352**. No branch activation, Playtest upload, store release,
Cloud configuration or Steamworks settings change is authorized by this upload.

Prepared combined stage: `release/steam-5067350-0.2.1-nb7_kmjl`.
Staged app hashes match verified packages; both depot scripts include matching
source and manifests. Preview/upload VDFs omit SetLive and retain both depots.
The local authentication helper verifies preview app hashes/source inclusion and
Linux executable flags before uploading, then writes `UPLOAD_RESULT.json`.

**Upload is not confirmed:** the assistant's SteamCMD runs requested a password
and were cancelled without entering credentials. After the owner reported local
helper success, the stage still contained no preview logs or upload receipt.
Final non-secret terminal output has been requested. Do not treat this candidate
as uploaded until a fresh Steam success log/build ID is verified.

## Owner acceptance remaining

Listening and physical output switching; WAV/FLAC playback in another player;
Linux Steam install/launch/update; real Windows → Linux → Windows Cloud syncing;
Windows clean-machine installation; antivirus and license/provenance review;
publisher/contact/privacy placeholders and artwork; Coming Soon/Playtest status;
separate branch activation after the upload and acceptance checks.
