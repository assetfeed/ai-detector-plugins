# AI detector for Decap CMS

A preview template for Decap CMS that checks the text of an entry for AI writing. Open an entry, press **Check for AI writing** under the preview, and the preview's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks are drawn in a separate layer in the preview pane. They never reach the entry's fields or the file Decap saves, so what gets committed is exactly what was typed. When you edit the entry after a check, the marks go and the bar asks for a recheck.

## Tested

The template is tested with stand-ins for Decap's `h` and `createClass` (`npm test`, 4 tests), and the check cycle itself is the one the other packages in this repository share. It has not been run inside a Decap CMS admin page. No call with a real API key was made in these checks. English text only for now.

## Install

There is nothing to install from npm. Load the built script next to Decap in your `admin/index.html`, for example from a copy in your site or from a tagged version of this repository on jsDelivr:

```html
<script src="https://unpkg.com/decap-cms@^3.0.0/dist/decap-cms.js"></script>
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@main/packages/decap/dist/ai-detector.js"></script>
<script>
  AssetFeedAiDetector.register(CMS, {
    collections: ['posts'],            // the collections (or files of a file collection) to add it to
    field: 'body',                     // the field whose preview is checked
    endpoint: '/api/ai-check',         // a route on your server, see below
  })
</script>
```

The script sets `window.AssetFeedAiDetector`. For a collection that already has a preview template, pass it as `preview`: it is drawn as it is, with the bar under it.

```js
AssetFeedAiDetector.register(CMS, { collections: ['posts'], endpoint: '/api/ai-check', preview: PostPreview })
```

Pin a tag or a commit instead of `main` for a build you can reproduce, or copy `dist/ai-detector.js` into your site.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme).

The `/admin/` page of a Decap site is a static file that anyone can open, so a key written into it can be read by anyone. Set `endpoint` to a route on your server that forwards the request body to the AssetFeed API and adds the key:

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

Put your own sign-in check in front of that route (for example, require the same GitHub token your editors use for the CMS), otherwise anyone who finds it can spend your credits. The `apiKey` option sends the key from the page as `X-Api-Token`; use it only when the admin is behind your own access control.

## Options

`AssetFeedAiDetector.register(CMS, options)`:

| Option | Default | |
|---|---|---|
| `collections` | `[]` | The names of the collections (or files) to add the template to. |
| `field` | `'body'` | The field whose preview is checked. |
| `preview` | none | Your existing preview component. |
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it. |
| `bar` | `true` | Show the bar under the preview. |
| `onResult` | none | `(result) => void`, called after each answer. |

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install   # from the repository root
npm run build --workspace packages/decap
npm test --workspace packages/decap
```

## Licence

MIT.
