# Installed plugins

Each folder here is a trusted plugin compiled into the build:

    src/plugins/installed/<folder>/plugin.json
    src/plugins/installed/<folder>/index.ts   (export default definePlugin({...}))

To try an example, copy a folder from `examples/plugins/` here and rebuild.
`npm run build` validates every plugin.json first and stops with a clear
message if one is wrong. See docs/next/PLUGIN_API.md.
