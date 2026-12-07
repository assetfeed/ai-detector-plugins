// Bundles the shared UI core into the admin entry; the server entry is one CommonJS file.
import { build } from 'esbuild'

const external = ['react', 'react-dom', 'styled-components', 'react-router-dom', '@strapi/strapi', '@strapi/strapi/admin']
const base = { bundle: true, logLevel: 'warning', external, jsx: 'automatic' }

await build({ ...base, entryPoints: ['src/admin/index.js'], format: 'esm', outfile: 'dist/admin/index.mjs', platform: 'browser' })
await build({ ...base, entryPoints: ['src/admin/index.js'], format: 'cjs', outfile: 'dist/admin/index.js', platform: 'browser' })
await build({ ...base, entryPoints: ['src/server/index.js'], format: 'cjs', outfile: 'dist/server/index.js', platform: 'node' })
