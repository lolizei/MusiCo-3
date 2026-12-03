#!/usr/bin/env bash
# Read-only fingerprint of a git working tree. Usage: fingerprint.sh <dir>
set -euo pipefail
O="$1"; export GIT_OPTIONAL_LOCKS=0
echo "# Fingerprint of $O"
echo "## git rev-parse HEAD"; git -C "$O" rev-parse HEAD
echo "## git status --porcelain"; git -C "$O" status --porcelain
echo "## sha256 of tracked + untracked non-ignored files"
cd "$O"; git ls-files -co --exclude-standard -z | sort -z | xargs -0 -r sha256sum --
echo "## sha256 of .git HEAD, index, packed-refs, refs"
find .git/HEAD .git/index .git/packed-refs .git/refs -type f 2>/dev/null | sort | xargs -r sha256sum --
