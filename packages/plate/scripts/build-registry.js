// Writes registry/plate-ai-detector.json: a shadcn registry item with the sources inlined, since a file fetched from a CDN
// cannot point at paths in this repository. The lib file's content is dist/index.js; no target, so shadcn places the files by the project's aliases (lib, components) (the shared UI is bundled in).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const pkg = JSON.parse(readFileSync(here('package.json'), 'utf8'))

const item = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name: 'plate-ai-detector',
    type: 'registry:component',
    title: 'AI detector',
    description: 'Checks the text of a Plate editor for AI writing with the AssetFeed AI detector and marks passages beside the text. The document is not changed.',
    dependencies: ['platejs', 'slate-react'],
    files: [
        { path: 'lib/assetfeed-ai-detector.js', type: 'registry:lib', content: readFileSync(here('dist/index.js'), 'utf8') },
        { path: 'components/ai-detector-kit.ts', type: 'registry:component', content: readFileSync(here('registry/ai-detector-kit.ts'), 'utf8') },
    ],
    meta: { version: pkg.version, homepage: pkg.homepage },
}

writeFileSync(here('registry/plate-ai-detector.json'), `${JSON.stringify(item, null, 2)}\n`)
