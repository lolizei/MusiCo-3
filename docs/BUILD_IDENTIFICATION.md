# Identifying builds

Version 0.2.1 adds a native window-title build ID:
`VERSION+COMMIT.SNAPSHOT[.dirty]`. Both abbreviated hashes use 12 characters.
The source snapshot covers Git-listed tracked and nonignored untracked files,
including existing local edits. The full snapshot SHA-256 and revision are in
`dist/build-info.json`, packaged with the app, and `build/build-info.json`,
included with matching source. Generated build metadata is ignored by Git.

`npm run build` generates this metadata after the production assets. Build both
desktop platforms from that same production build when comparing parity.
Do not regenerate metadata between platforms if the source or Git state changes.

Each share packaging command writes `BUILD-MANIFEST.json` beside its archives:

- Linux: `release/linux/BUILD-MANIFEST.json`
- Windows: `release/BUILD-MANIFEST.json`

The manifest records version, build ID, full source commit, dirty flag, source
snapshot hash, platform/architecture, packaged app payload hash and each output
archive's SHA-256. `SHA256SUMS.txt` remains available for ordinary checksum tools.
Matching source hash/build ID and app payload hash establish app-file parity;
runtime binaries and archive hashes intentionally differ by OS.

A dirty flag is honest evidence of uncommitted source. Checking out the commit
alone does not reconstruct that build; use the included matching source archive.
Manifests/checksums establish identity, not antivirus clearance, listening quality,
Steam transport or Windows runtime acceptance.
