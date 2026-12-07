import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const file = new URL('../aidetector/amd/build/plugin.min.js', import.meta.url)

// Runs the AMD module with stand-ins for Moodle's modules and returns what it resolves with.
async function load() {
    const added = []
    let deps
    const fakes = {
        'core/ajax': { call: () => [Promise.resolve({ error: 0, message: '', json: '{}' })] },
        'editor_tiny/loader': { getTinyMCE: async () => ({ PluginManager: { add: (n, f) => added.push([n, f]) } }) },
        'editor_tiny/options': { getContextId: () => 7 },
        'editor_tiny/utils': {
            getPluginMetadata: async () => ({ getMetadata: () => ({}) }),
            addToolbarButton: (toolbar, section, button) => toolbar.map((s) => (s.name === section ? { ...s, items: [...s.items, button] } : s)),
        },
    }
    let result
    const define = (name, d, factory) => {
        deps = d
        result = factory(...d.map((m) => fakes[m]))
    }

    vm.runInNewContext(readFileSync(file, 'utf8'), { define, window: {}, document: {}, navigator: {}, console, setTimeout, clearTimeout, getComputedStyle: () => ({}) })

    return { deps, added, resolved: await result }
}

test('the module returns a promise of [name, {configure}], as Moodle expects of a Tiny plugin', async () => {
    const { deps, resolved, added } = await load()

    assert.deepEqual([...deps].sort(), ['core/ajax', 'editor_tiny/loader', 'editor_tiny/options', 'editor_tiny/utils'])
    assert.equal(resolved[0], 'tiny_aidetector/plugin')
    assert.equal(added[0][0], 'tiny_aidetector/plugin')
    assert.equal(typeof resolved[1].configure, 'function')
})

test('configure puts both buttons in the content group and leaves the rest', async () => {
    const { resolved } = await load()
    const toolbar = [{ name: 'history', items: ['undo'] }, { name: 'content', items: ['link'] }]
    const out = resolved[1].configure({ toolbar }).toolbar

    assert.deepEqual(out[1].items, ['link', 'aidetector', 'aidetectormarks'])
    assert.deepEqual(out[0].items, ['undo'])
})
