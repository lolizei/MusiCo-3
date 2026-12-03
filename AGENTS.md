# Working on MusiCo:3

Read README.md, STEAM_BUILD.json and the relevant technical documentation in docs/ before changing the app. Preserve user projects and saved achievement progress. Keep tests isolated from real profiles. Developer defaults disable Steam writes; use scripts/prepare-release-source.mjs main only when preparing the main Steam variant. Never infer real Steam achievements or Cloud sync from mocked tests. Do not publish, activate Steam branches, or change privacy/legal facts without the owner’s authorization.

Run npm test and npm run build for application changes. Preserve source and third-party licensing notices in distributions.
