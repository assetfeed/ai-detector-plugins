// Copies the built TinyMCE plugin into the Joomla plugin's media folder and, with --zip, makes dist/plg_system_assetfeedaidetector.zip
// for System -> Install -> Extensions. The script is the one from packages/tinymce (run its build first if you changed it).
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const plugin = 'plg_system_assetfeedaidetector'

cpSync(join(root, '..', 'tinymce', 'dist', 'aidetector.min.js'), join(root, plugin, 'media', 'js', 'aidetector.min.js'))

if (process.argv.includes('--zip')) {
    mkdirSync(join(root, 'dist'), { recursive: true })
    rmSync(join(root, 'dist', `${plugin}.zip`), { force: true })
    // The manifest sits at the root of the zip, as Joomla expects for a single plugin.
    execFileSync('zip', ['-qr', join(root, 'dist', `${plugin}.zip`), '.', '-x', '*.DS_Store'], { cwd: join(root, plugin) })
    console.log(`dist/${plugin}.zip`)
}
