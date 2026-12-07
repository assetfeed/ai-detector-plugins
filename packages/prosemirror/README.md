# AI detector plugin for ProseMirror

A plugin for your own ProseMirror editor (no Tiptap, Milkdown or other wrapper needed). Press a button and the editor's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=prosemirror-ai-detector&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

Under the editor, a bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks.

The marks live in a separate layer next to the editable element, not in the ProseMirror document. Your saved doc and the undo history never see them.

Tested with prosemirror-state 1.4.4, prosemirror-view 1.44.0, prosemirror-model 1.25.13 and prosemirror-schema-basic 1.2.5. The tests run in jsdom with the real editor packages, not in a browser. English text only for now.

## Install

```sh
npm install @assetfeed/prosemirror-ai-detector
```

```js
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { aiDetector, getAiDetector } from '@assetfeed/prosemirror-ai-detector'

const view = new EditorView(document.querySelector('#editor'), {
  state: EditorState.create({
    schema,
    plugins: [aiDetector({ endpoint: '/api/ai-check' })], // see below for the key
  }),
})

getAiDetector(view).check() // from your own button; the bar also has one
```

Without a bundler, load the global build and hand it the `Plugin` and `PluginKey` of the prosemirror-state your page already has (the global build does not carry its own copy, a second copy of prosemirror-state breaks plugin keys):

```html
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/prosemirror/dist/aidetector.min.js"></script>
<script>
  // pm = { Plugin, PluginKey } from your prosemirror-state bundle
  const plugin = AssetFeedAiDetector.aiDetector({ endpoint: '/api/ai-check' }, pm)
</script>
```

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=prosemirror-ai-detector&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=prosemirror-ai-detector&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=prosemirror-ai-detector&utm_medium=readme).

The API accepts calls from any website, so passing the key with `apiKey` works as is. Anyone who opens the editor page can read that key and spend its credits, so do this only in an admin area your own team uses. On a page other people can open, set `endpoint` to a route on your server that forwards the request body to the AssetFeed API and adds the key:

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

```php
// PHP
$ch = curl_init('https://api.assetfeed.com/api/v1/ai-detector/checks');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json', 'X-Api-Token: '.getenv('ASSETFEED_API_KEY')],
    CURLOPT_POSTFIELDS => json_encode(['text' => (string) (json_decode(file_get_contents('php://input'), true)['text'] ?? '')]),
]);
$body = curl_exec($ch);
http_response_code(curl_getinfo($ch, CURLINFO_RESPONSE_CODE));
header('Content-Type: application/json');
echo $body;
```

Put your own sign-in check in front of that route, otherwise anyone who finds it can spend your credits.

## Options

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it, so use it only in editors your own team opens. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | Render the bar after the editable element's parent. `false` for your own controls. |
| `onResult`, `onChange`, `onNotice` | none | Callbacks after an answer, after any state change, and to show messages yourself. |

`getAiDetector(view)` returns `{ state, check, clear, setView, destroy }`. `state` has `status` (`idle`, `busy`, `ok`, `stale`), `result`, `kind`, `percent`, `view` and `notice`. `setView` takes `'highlight'`, `'bars'` or `'off'`.

A mark belongs to the text it was made for, so the first edit that changes the document clears it and the bar asks for a recheck.

## How the text is sent

The plugin sends one line per block (paragraph, heading, list item, quote, table cell) and skips empty blocks. The detector scores windows of about 120 to 300 words and says which lines each window covers, which is how a mark finds its block.

Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install
npm run build -w packages/prosemirror   # dist/index.js, dist/aidetector.js, dist/aidetector.min.js
npm test -w packages/prosemirror
```

## Licence

MIT. Icons are from [Lucide](https://lucide.dev) (ISC).
