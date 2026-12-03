import assert from 'node:assert/strict';
// Fixed, read-only-reviewed depot mapping; no branch activation in either file.
export function nextUploadVdfs(mainBuild, playtestBuild) {
  for (const value of [mainBuild, playtestBuild]) assert.match(value, /^[A-Za-z0-9+._-]{1,100}$/, 'Unsafe build ID');
  const executable = prefix => ['launch-musico-3.sh', 'musico-3', 'chrome_crashpad_handler', 'chrome-sandbox'].map(name => `  "FileProperties"\n  {\n    "LocalPath" "${prefix}/MusiCo-3/${name}"\n    "Attributes" "executable"\n  }\n`).join('');
  const depot = (id, local, properties = '') => `"DepotBuild"\n{\n  "DepotID" "${id}"\n  "FileMapping"\n  {\n    "LocalPath" "${local}/*"\n    "DepotPath" "."\n    "Recursive" "1"\n  }\n${properties}}\n`;
  const files = {
    'depot_build_5067351.vdf': depot(5067351, 'main/windows'),
    'depot_build_5067352.vdf': depot(5067352, 'main/linux', executable('main/linux')),
    'depot_build_5399951.vdf': depot(5399951, 'playtest', executable('playtest/linux')),
  };
  for (const [id, build, depots] of [[5067350, mainBuild, [5067351, 5067352]], [5399950, playtestBuild, [5399951]]]) {
    for (const [mode, preview] of [['preview', 1], ['upload', 0]]) {
      files[`app_build_${id}_${mode}.vdf`] = `"AppBuild"\n{\n  "AppID" "${id}"\n  "Desc" "MusiCo rework ${build}"\n  "ContentRoot" "../content"\n  "BuildOutput" "../build-output"\n  "Preview" "${preview}"\n  "SetLive" ""\n  "Depots"\n  {\n${depots.map(d => `    "${d}" "depot_build_${d}.vdf"`).join('\n')}\n  }\n}\n`;
    }
  }
  return files;
}
