import { build } from 'esbuild'

// The server side runs in Next's Node runtime; the client side is the UI field. 'use client' is added by hand because esbuild drops it.
await build({ entryPoints: ['src/index.js'], bundle: true, format: 'esm', platform: 'node', outdir: 'dist', external: ['payload'] })
await build({
    entryPoints: ['src/client.js'],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    outdir: 'dist',
    external: ['react', 'react/jsx-runtime', '@payloadcms/ui'],
    banner: { js: "'use client'" },
})
