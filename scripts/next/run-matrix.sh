#!/usr/bin/env bash
# Run the smoke matrix used for the comparison against one checkout.
# usage: scripts/next/run-matrix.sh <checkout> <log dir>
# Electron suites use their own temporary BEAT_TEST_USER_DATA profiles.
cd "$1" || exit 1; out="$2"; mkdir -p "$out"; fail=0
npm run build > "$out/build.log" 2>&1 || { echo "BUILD FAIL"; exit 1; }
node tests/smoke/build.mjs > "$out/smoke-build.log" 2>&1 || { echo "STUB BUILD FAIL"; exit 1; }
launcher="$out/app.sh"
printf '#!/bin/sh\nexec "%s/node_modules/electron/dist/electron" "%s" "$@"\n' "$PWD" "$PWD" > "$launcher"; chmod +x "$launcher"
for t in smoke real library extensions piano worklets samples discoveries workspace-actions snippet-insertion workspace-layout toolbar terminal-animations playback-panel playback-view-settings playback-visuals live-piano recording audio inline-sliders inline-visuals customization customization-guide companion-customization editor-only editor-only-extras editor-only-highlights editor-only-left-companion editor-only-mascot-layout error-hints autocomplete highlight-fade master-boost music-milestones note-preview sample-recovery settings-comfort startup startup-customization terminal-feedback terminal-layout normal-mascot-layout website-mascot guide-motion sound-math duo cloud tester-feedback beginner genre-snippets math-music diagnostics documentation-links plugin-manager plugin-lifecycle example-plugins heavy-music-lab; do
  arg=""; case $t in autocomplete|documentation-links) arg="$launcher";; esac
  if timeout 900 node --import tsx tests/smoke/$t.mjs $arg > "$out/$t.log" 2>&1; then echo "OK   $t $(grep -c PASS "$out/$t.log")"; else echo "FAIL $t (exit $?)"; fail=1; fi
done
exit $fail
