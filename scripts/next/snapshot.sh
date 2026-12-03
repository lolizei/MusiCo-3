#!/usr/bin/env bash
# Export a commit to a scratch directory (with a one-commit git repo for
# build-info and a node_modules link) so long test runs do not see later edits.
# usage: scripts/next/snapshot.sh <repo> <commit> <dest>
set -euo pipefail
repo=$(cd "$1" && pwd); commit="$2"; dest="$3"
rm -rf "$dest"; mkdir -p "$dest"
git -C "$repo" archive "$commit" | tar -x -C "$dest"
ln -s "$repo/node_modules" "$dest/node_modules"
cd "$dest"; git init -q; echo node_modules >> .git/info/exclude
git add -A; git -c user.name=snapshot -c user.email=snapshot@local commit -q -m "snapshot of $commit"
echo "$dest"
