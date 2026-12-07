# AI detector for Froala Editor

Checks the text of a Froala Editor (4.x) for AI writing. Press the **AI** toolbar button and the text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar under the editor shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks are drawn in a separate layer next to the editing area. They never reach `html.get()`, the saved HTML or the undo stack, so what is saved is exactly what was typed. When you edit the text after a check, the marks go and the bar asks for a recheck.

## Tested

Tested with Froala Editor 4.7.1 (`npm test`, 6 tests). The real editor runs in jsdom, not in a browser, and without a licence key (it shows its own banner). The tests check the registered plugin and command, the toolbar button, the request sent by `commands.exec('aiDetector')`, the content before and after a check, and the marks layer and bar as DOM elements beside the editor. The drawing of the marks (positions, tints, the hover card) is the code the other packages in this repository share; it was not looked at in a browser with Froala. No call with a real API key was made in these checks. English text only for now.

## Install

Load the built script after Froala, for example from this repository on jsDelivr, then add `aiDetector` to the toolbar:

```html
<script src="https://cdn.jsdelivr.net/npm/froala-editor@4/js/froala_editor.pkgd.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/froala/dist/ai-detector.min.js"></script>
<script>
  new FroalaEditor('#editor', {
    toolbarButtons: ['bold', 'italic', 'aiDetector'],
    aiDetectorEndpoint: '/api/ai-check',
  })
</script>
```

The script registers the `aiDetector` plugin on `window.FroalaEditor` when it loads, so it has to come after Froala. The link points to the v0.2.0 release, so the file does not change under you. To host it yourself, copy `dist/ai-detector.min.js` into your site.

With a bundler, copy `dist/ai-detector.esm.js` into your project:

```js
import FroalaEditor from 'froala-editor'
import { register } from './ai-detector.esm.js'

register(FroalaEditor) // once, before creating editors
const editor = new FroalaEditor('#editor', { toolbarButtons: ['aiDetector'] })
editor.aiDetector.check() // from your own button
```

Events: `aiDetector.result` (with the answer) and `aiDetector.change` (with the state). `editor.aiDetector.clear()` removes the marks; the bar and listeners go when the editor is destroyed.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

A key written into a page can be read by anyone who opens it. Set `aiDetectorEndpoint` to a route on your server that forwards the request body to the AssetFeed API and adds the key:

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

Put your own sign-in check in front of that route, otherwise anyone who finds it can spend your credits. The `aiDetectorApiKey` option sends the key from the page as `X-Api-Token`; use it only for tools behind your own access control.

## Options

Set in the Froala options.

| Option | Default | |
|---|---|---|
| `aiDetectorEndpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `aiDetectorApiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it. |
| `aiDetectorRequest` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `aiDetectorBar` | `true` | Show the bar under the editor. `false` if you build your own controls from `editor.aiDetector.state`; messages then arrive as the `aiDetector.notice` event. |

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

Froala Editor is a commercial product; use it under your own Froala licence. This package does not include or change it.

## Development

```sh
npm install   # from the repository root
npm run build --workspace packages/froala
npm test --workspace packages/froala
```

## Licence

MIT.
