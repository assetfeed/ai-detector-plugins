# AI detector plugin for Plate and Slate

A plugin for [Plate](https://platejs.org) editors, with a small helper for plain Slate (slate-react). Press a button and the editor's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=plate-ai-detector&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

Under the editor, a bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks.

The marks live in a separate layer next to the editable element, not in the Slate value. `editor.children`, anything you serialise and the undo history never see them.

Tested with platejs 53.5.8, slate 0.147.7, slate-react 0.147.7 and React 19.3.1. The tests run in jsdom with the real packages (a Plate editor, and a plain Slate editor with slate-react), not in a browser. English text only for now.

## Install

With shadcn, without adding an npm package of ours (it copies two files into your project and installs `platejs` and `slate-react` if they are missing):

```sh
npx shadcn add https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/plate/registry/plate-ai-detector.json
```

That gives you `lib/assetfeed-ai-detector.js` and `components/ai-detector-kit.ts`. Add the kit to your plugins:

```ts
import { AiDetectorKit } from '@/components/ai-detector-kit'

const editor = usePlateEditor({ plugins: [...EditorKit, ...AiDetectorKit] })
```

Or with npm:

```sh
npm install @assetfeed/plate-ai-detector
```

```js
import { AiDetectorPlugin, getAiDetector } from '@assetfeed/plate-ai-detector'

const editor = usePlateEditor({
  plugins: [AiDetectorPlugin.configure({ options: { endpoint: '/api/ai-check' } })], // see below for the key
})

getAiDetector(editor).check() // from your own button; the bar also has one
```

The plugin renders after the editable element and attaches when it is on the page. `getAiDetector(editor)` is null until then.

### Plain Slate

```js
import { attachAiDetector } from '@assetfeed/plate-ai-detector/slate'

useEffect(() => {
  const detector = attachAiDetector(editor, { endpoint: '/api/ai-check' }) // editor made with withReact
  return () => detector.destroy()
}, [editor])
```

Call it after the `Editable` is mounted, as in the effect above.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=plate-ai-detector&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=plate-ai-detector&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=plate-ai-detector&utm_medium=readme).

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

Set them with `AiDetectorPlugin.configure({ options })`, or as the second argument of `attachAiDetector`.

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it, so use it only in editors your own team opens. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | Render the bar after the editable element's parent. `false` for your own controls. |
| `onResult`, `onChange`, `onNotice` | none | Callbacks after an answer, after any state change, and to show messages yourself. |

The detector has `{ state, check, clear, setView, destroy }`. `state` has `status` (`idle`, `busy`, `ok`, `stale`), `result`, `kind`, `percent`, `view` and `notice`. `setView` takes `'highlight'`, `'bars'` or `'off'`.

A mark belongs to the text it was made for, so the first edit that changes the text clears it and the bar asks for a recheck. Edits are noticed by watching the editable element, after React has drawn them.

## The shadcn registry item

`registry/plate-ai-detector.json` follows the [registry-item schema](https://ui.shadcn.com/schema/registry-item.json) and has the sources inlined (the lib file is the built `dist/index.js`, with the shared UI bundled in). It is generated by `npm run build`. It was installed with `npx shadcn add` from a local file and from a local HTTP URL into a scratch Next project (shadcn 4.x); it was not run from the jsDelivr URL, which only works once this is on `main`.

## How the text is sent

The plugin sends one line per block (paragraph, heading, list item, quote, table cell) and skips empty blocks. The detector scores windows of about 120 to 300 words and says which lines each window covers, which is how a mark finds its block.

Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install
npm run build -w packages/plate   # dist/index.js, dist/slate.js, registry/plate-ai-detector.json
npm test -w packages/plate
```

## Licence

MIT. Icons are from [Lucide](https://lucide.dev) (ISC).
