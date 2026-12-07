// Builds the script and, with --zip, makes dist/AIDetector.zip: the AIDetector folder, to unpack into extensions/.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' })

if (process.argv.includes('--zip')) {
    mkdirSync(join(root, 'dist'), { recursive: true })
    rmSync(join(root, 'dist', 'AIDetector.zip'), { force: true })
    execFileSync('zip', ['-qr', join(root, 'dist', 'AIDetector.zip'), 'AIDetector', '-x', '*.DS_Store'], { cwd: root })
    console.log('dist/AIDetector.zip')
}
