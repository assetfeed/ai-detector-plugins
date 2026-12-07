# AI detector plugin for Jodit

A Jodit plugin that checks a document for AI-written text. Press the **Check for AI writing** toolbar button and the editor's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar in the editor box, under the editing area, shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks live in a separate layer next to the editing area, not in it. `editor.value`, `getEditorValue()` and the undo history never see them, so what is saved is exactly what was typed. When the text changes after a check, the marks go and the bar asks for a recheck.

## Tested

Tested on Jodit 4.21.2 (the `es2021` build), with 8 tests (`npm test`). The tests run the real Jodit in jsdom, not in a browser, so layout (where the marks land on screen) was not checked. Only the default mode is covered: the editing area in the page, not in an iframe (`iframe: true`). No call with a real API key was made in these checks. English text only for now.

## Install

With a script tag, after Jodit:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/jodit@4/es2021/jodit.min.css">
<script src="https://cdn.jsdelivr.net/npm/jodit@4/es2021/jodit.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/jodit/dist/ai-detector.min.js"></script>
<script>
  Jodit.make('#editor', {
    buttons: ['bold', 'italic', '|', 'aiDetector'],
    aiDetector: { endpoint: '/api/ai-check' }, // a route on your server, see below
  })
</script>
```

The script registers the plugin and the `aiDetector` toolbar button on `window.Jodit`. With a bundler:

```sh
npm install @assetfeed/jodit-ai-detector
```

```js
import { Jodit } from 'jodit'
import { register } from '@assetfeed/jodit-ai-detector'

register(Jodit) // Jodit.plugins.add('aiDetector', ...) and the 'aiDetector' button

Jodit.make('#editor', { buttons: ['bold', 'aiDetector'], aiDetector: { apiKey: 'YOUR_ASSETFEED_API_KEY' } })
```

The button is not in Jodit's default toolbar: add `'aiDetector'` to `buttons`.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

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

Set under the `aiDetector` key of the Jodit config.

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it, so use it only in editors your own team opens. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | `false` hides the bar, for your own controls. |
| `onResult`, `onChange`, `onNotice` | none | Callbacks after each answer, after each change of the state, and to show messages yourself. |

## Control from code

`editor.aiDetector` has `check()`, `clear()`, `setView('highlight' | 'bars' | 'off')` and `state` (`status`, `percent`, `kind`, `view`, `result`). It is removed when the editor is destroyed.

## How the text is sent

The module sends one line per block (paragraph, heading, list item, quote, table cell) and skips empty blocks. The detector scores windows of about 120 to 300 words and says which lines each window covers, which is how a mark finds its block. A check runs only when you press the button or call `check()`; typing sends nothing.

Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install
npm run build   # dist/index.js (ESM), dist/ai-detector.js and dist/ai-detector.min.js (script tag)
npm test
```

## Licence

MIT. The icon is from [Lucide](https://lucide.dev) (ISC).
