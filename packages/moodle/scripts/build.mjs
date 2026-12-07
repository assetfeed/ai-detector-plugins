// Builds the Moodle AMD module of the plugin into aidetector/amd/ and, with --zip, dist/aidetector.zip.
// ponytail: esbuild wraps the bundle in define() by hand instead of Moodle's grunt (rollup + babel, needs Moodle's node_modules);
// Like Moodle's own build of a default-export module, the factory returns the default (here a promise of [name, {configure}]).
// Moodle only loads the files, so this is accepted at runtime. Run grunt amd in a Moodle checkout to get its own build and maps.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const plugin = join(root, 'aidetector')
const MODULES = ['core/ajax', 'editor_tiny/loader', 'editor_tiny/options', 'editor_tiny/utils']

// Moodle's own modules are not bundled: each import reads the argument that define() hands in.
const moodle = {
    name: 'moodle-modules',
    setup(b) {
        b.onResolve({ filter: /^(core|editor_tiny)\// }, (a) => ({ path: a.path, namespace: 'moodle' }))
        b.onLoad({ filter: /.*/, namespace: 'moodle' }, (a) => ({ contents: `module.exports = __moodle[${JSON.stringify(a.path)}]`, loader: 'js' }))
    },
}

async function bundle(minify) {
    const { outputFiles } = await build({
        entryPoints: [join(root, 'src', 'index.js')],
        bundle: true,
        write: false,
        minify,
        format: 'iife',
        globalName: 'aid',
        target: 'es2020',
        legalComments: 'none',
        plugins: [moodle],
    })
    const args = MODULES.map((_, i) => `m${i}`).join(',')
    const deps = MODULES.map((m, i) => `${JSON.stringify(m)}:m${i}`).join(',')

    return `define("tiny_aidetector/plugin",[${MODULES.map((m) => JSON.stringify(m)).join(',')}],function(${args}){`
        + `var __moodle={${deps}};${outputFiles[0].text}\nreturn aid.default;});\n`
}

for (const dir of ['src', 'build']) {
    mkdirSync(join(plugin, 'amd', dir), { recursive: true })
}
writeFileSync(join(plugin, 'amd', 'src', 'plugin.js'), await bundle(false))
writeFileSync(join(plugin, 'amd', 'build', 'plugin.min.js'), await bundle(true))

if (process.argv.includes('--zip')) {
    const dist = process.env.DIST || join(root, 'dist')

    mkdirSync(dist, { recursive: true })
    rmSync(join(dist, 'aidetector.zip'), { force: true })
    // The folder name is the plugin name: Moodle installs a tiny plugin from a zip whose root folder is "aidetector".
    execFileSync('zip', ['-qr', join(dist, 'aidetector.zip'), 'aidetector', '-x', '*.DS_Store'], { cwd: root })
    console.log(join(dist, 'aidetector.zip'))
}
