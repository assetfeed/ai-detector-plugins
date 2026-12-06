import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPreview, register } from '../src/index.js'

// A stand-in for Decap's `h` and `createClass`: elements are plain objects, a class is its spec object.
const h = (type, props, ...children) => ({ type, props, children })
const createClass = (spec) => spec

const entry = { getIn: (path) => (path.join('.') === 'data.title' ? 'Hello' : undefined) }

test('the default preview shows the title and the field, with the bar slot after them', () => {
    const Preview = createPreview({ h, createClass }, { field: 'body' })
    const tree = Preview.render.call({ props: { entry, widgetFor: (name) => `widget:${name}` } })
    const [content, slot] = tree.children

    assert.equal(tree.children.length, 2)
    assert.equal(content.children[0].children[0].children[0], 'Hello')
    assert.equal(content.children[0].children[1], 'widget:body')
    assert.equal(typeof slot.props.ref, 'function')
})

test('a preview of your own is drawn as it is', () => {
    const Mine = () => null
    const Preview = createPreview({ h, createClass }, { preview: Mine })
    const tree = Preview.render.call({ props: { entry, widgetFor: () => null } })

    assert.equal(tree.children[0].children[0].type, Mine)
})

test('register adds the template to every named collection', () => {
    const added = []
    const CMS = { h, createClass, registerPreviewTemplate: (name, component) => added.push([name, component]) }
    const Preview = register(CMS, { collections: ['posts', 'pages'], endpoint: '/check' })

    assert.deepEqual(added.map(([name]) => name), ['posts', 'pages'])
    assert.equal(added[0][1], Preview)
})

test('update and unmount before the detector exists do not throw', () => {
    const Preview = createPreview({ h, createClass })

    assert.doesNotThrow(() => Preview.componentWillUnmount.call({}))
    assert.doesNotThrow(() => Preview.componentDidUpdate.call({}))
})
