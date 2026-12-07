# AI detector for EasyMDE

Checks the text of an [EasyMDE](https://github.com/Ionaru/easy-markdown-editor) (2.x) Markdown editor for AI writing. Press the **AI** toolbar button and the text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the paragraphs:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar under the editor shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks are drawn in a separate layer next to the editor. They never reach `easymde.value()`, the saved Markdown or the undo history, so what is saved is exactly what was typed. When you edit the text after a check, the marks go and the bar asks for a recheck.

## How the text is sent

One line per Markdown paragraph: the lines of a paragraph are joined, and a blank line, a horizontal rule or a fenced code block (` ``` ` or `~~~`, the code itself is not sent) ends it. A heading and each list item count as a paragraph of their own. The leading `#`, `-`, `1.` and `>` are dropped; the rest of the Markdown (`**bold**`, links) is sent as typed. Indented code blocks and tables are not told apart from paragraphs.

CodeMirror 5 draws one paragraph as several line elements, and it re-draws or drops them when you edit or scroll. A mark is drawn against the first line of a paragraph that is on screen, so it covers that line, not the whole paragraph. A paragraph scrolled out of view is still sent and still counted in the percentage, but has no mark until it is scrolled back (the marks are re-collected on CodeMirror's `change`, `update`, `refresh`, `scroll` and `viewportChange`).

## Tested

Tested with EasyMDE 2.21.0 and CodeMirror 5.65.21 (`npm test`, 8 tests). The real editor runs in jsdom, not in a browser. jsdom has no layout, so the tests give the elements a fixed size to make CodeMirror render its lines. The tests check the text-to-paragraph mapping (code fences, lists, headings, quotes), the request sent by the toolbar button, that the line elements marks are drawn against are real CodeMirror lines, that `easymde.value()` and the editor DOM are unchanged by a check, that an edit marks the result stale while a scroll or refresh with the same text keeps it, and that `toTextArea()` removes the layer, the bar and the listeners. **Where the marks and the bar appear on screen, the hover card, the interplay with fullscreen and side-by-side mode, and the hidden-character count (CodeMirror draws some special characters itself) were not checked in a browser.** No call with a real API key was made in these checks. English text only for now.

## Install

Load the built script after EasyMDE, for example from this repository on jsDelivr. Put the button in the toolbar, then attach the detector:

```html
<script src="https://cdn.jsdelivr.net/npm/easymde@2/dist/easymde.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/easymde/dist/ai-detector.min.js"></script>
<script>
  const { attach, button } = window.AssetFeedAiDetector
  const easymde = new EasyMDE({
    element: document.getElementById('editor'),
    toolbar: ['bold', 'italic', 'heading', '|', button()],
  })
  attach(easymde, { endpoint: '/api/ai-check' })
</script>
```

The link points to the v0.2.0 release, so the file does not change under you. To host it yourself, copy `dist/ai-detector.min.js` into your site.

With a bundler, copy `dist/ai-detector.esm.js` into your project:

```js
import EasyMDE from 'easymde'
import { attach, button } from './ai-detector.esm.js'

const easymde = new EasyMDE({ element, toolbar: ['bold', button()] })
attach(easymde, { endpoint: '/api/ai-check' })
easymde.aiDetector.check() // from your own button
```

`attach` adds `easymde.aiDetector` with `check()`, `clear()`, `setView('highlight' | 'bars' | 'off')`, `state` and `destroy()`. Without `attach` the toolbar button attaches the detector on its first press, and the bar then appears only after that press. `easymde.toTextArea()` and `destroy()` remove the marks, the bar and the listeners.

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

Passed to `attach(easymde, options)` (or `button(options)`).

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | Show the bar under the editor. `false` if you build your own controls from `easymde.aiDetector.state`. |
| `onResult` | none | `(result) => void`, after each answer. |
| `onChange` | none | `(state) => void`, after every change of the state. |
| `onNotice` | none | `({ message, type, link }) => void`, to show messages yourself instead of under the bar. |

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install   # from the repository root
npm run build --workspace packages/easymde
npm test --workspace packages/easymde
```

## Licence

MIT.
