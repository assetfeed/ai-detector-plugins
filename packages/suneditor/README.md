# AI detector for SunEditor

Checks the text of a SunEditor (2.x) for AI writing. Press the **AI** toolbar button and the text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar under the editor shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks are drawn in a separate layer next to the editing area. They never reach `getContents()`, the saved HTML or the undo history, so what is saved is exactly what was typed. When you edit the text after a check, the marks go and the bar asks for a recheck.

## Tested

Tested with SunEditor 2.47.12 (`npm test`, 5 tests). The real editor runs in jsdom, not in a browser. The tests check the toolbar button, the request sent when the plugin's button action runs, the content before and after a check, the marks layer and bar as DOM elements beside the editing area, the drop of the marks after `setContents()`, and that `editor.destroy()` removes the bar. The button press is simulated by calling `core.callPlugin('aiDetector', ...)`, as SunEditor does; a real mouse click in a browser was not tried. The drawing of the marks (positions, tints, the hover card) is the code the other packages in this repository share; it was not looked at in a browser with SunEditor. No call with a real API key was made in these checks. English text only for now.

## Install

Load the built script after SunEditor, for example from this repository on jsDelivr:

```html
<script src="https://cdn.jsdelivr.net/npm/suneditor@2/dist/suneditor.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/suneditor/dist/ai-detector.min.js"></script>
<script>
  SUNEDITOR.create('editor', {
    plugins: [AssetFeedAiDetector.plugin({ endpoint: '/api/ai-check' })],
    buttonList: [['bold', 'italic', 'aiDetector']],
  })
</script>
```

The script sets `window.AssetFeedAiDetector.plugin(options)`, which returns a SunEditor command plugin named `aiDetector`. The link points to the v0.2.0 release, so the file does not change under you. To host it yourself, copy `dist/ai-detector.min.js` into your site.

With a bundler, copy `dist/ai-detector.esm.js` into your project:

```js
import suneditor from 'suneditor'
import { createPlugin } from './ai-detector.esm.js'

const plugin = createPlugin({ endpoint: '/api/ai-check' })
const editor = suneditor.create('editor', { plugins: [plugin], buttonList: [['bold', 'aiDetector']] })
plugin.detectorOf(editor.core).check() // from your own button, once the toolbar button has been pressed
```

SunEditor adds a plugin on the first press of its button, so the bar under the editor appears then and the hidden-character scan starts then. `plugin.detectorOf(editor.core)` gives `{ state, check, clear, setView }`. Use one `createPlugin()` per page or one per editor; either works.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

A key written into a page can be read by anyone who opens it. Set `endpoint` to a route on your server that forwards the request body to the AssetFeed API and adds the key:

```js
// Node 18+ (Express)
app.post('/api/ai-check', express.json(), async (req, res) => {
  const upstream = await fetch('https://api.assetfeed.com/api/v1/ai-detector/checks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Api-Token': process.env.ASSETFEED_API_KEY },
    body: JSON.stringify({ text: String(req.body.text ?? '') }),
  })
  res.status(upstream.status).type('json').send(await upstream.text())
})
```

Put your own sign-in check in front of that route, otherwise anyone who finds it can spend your credits. The `apiKey` option sends the key from the page as `X-Api-Token`; use it only for tools behind your own access control.

## Options

Passed to `createPlugin(options)`.

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | Show the bar under the editor. `false` if you build your own controls from the detector's `state`. |
| `onResult` | none | `(result) => void`, called after each answer. |
| `onChange` | none | `(state) => void`, called after every change of the state, the view or a message. |
| `onNotice` | none | `({ message, type, link }) => void`, to show messages yourself. |

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install   # from the repository root
npm run build --workspace packages/suneditor
npm test --workspace packages/suneditor
```

## Licence

MIT.
