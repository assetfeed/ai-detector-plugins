# AI detector for Trix and Rails ActionText

Checks the text of a Trix editor (`<trix-editor>`) for AI writing. Press **Check for AI writing** and the text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar under the editor shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks are drawn in a separate layer next to the editor. They never reach the saved content or the undo history, so what is saved is exactly what was typed. When you edit the text after a check, the marks go and the bar asks for a recheck.

## Tested

Tested with Trix 2.1.19 (`npm test`, 8 tests). The real Trix editor runs in jsdom, not in a browser: the text is read from the document Trix renders, `trix-change` is fired by `editor.loadHTML()`, and the marks layer and bar are checked as DOM elements beside the editor. The drawing of the marks (positions, tints, the hover card) is the code the other packages in this repository share; it was not looked at in a browser with Trix. No call with a real API key was made in these checks. English text only for now.

## Install

Load the built script after Trix, for example from this repository on jsDelivr:

```html
<script src="https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/trix/dist/ai-detector.min.js"></script>
<script>
  AssetFeedAiDetector.autoAttach({ endpoint: '/api/ai-check' }) // every <trix-editor> on the page, now and later
</script>
```

The script sets `window.AssetFeedAiDetector` with two functions: `autoAttach(options)` takes every `<trix-editor>` on the page, including ones that start later, and `attach(element, options)` takes one. Both give back a detector (`autoAttach` gives a function that stops it). The link points to the v0.2.0 release, so the file does not change under you. To host it yourself, copy `dist/ai-detector.min.js` into your site.

With a bundler: `import { attach } from 'https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/trix/dist/ai-detector.esm.js'` from a copy in your project, then `const detector = attach(document.querySelector('trix-editor'), options)`. `detector.check()` runs a check from your own button, `detector.destroy()` removes the marks, the bar and the listeners.

## Rails ActionText

`rich_text_area` renders a `<trix-editor>`, so the script above covers it. Load it where your layout loads Trix, and attach after Turbo navigations too: `autoAttach` already listens for `trix-initialize`, so call it once, not on every page load.

```erb
<%# app/views/layouts/application.html.erb %>
<%= javascript_include_tag "https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/trix/dist/ai-detector.min.js" %>
<script>AssetFeedAiDetector.autoAttach({ endpoint: "<%= ai_check_path %>" })</script>
```

Point `endpoint` at a Rails controller action that posts the body to the AssetFeed API with the key from `Rails.application.credentials`. ActionText saves the hidden input's value; the marks are never in it. Attachments in the document (images, files) are not part of the text that is sent.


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

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | Show the bar under the editor. `false` if you build your own controls from `detector.state`. |
| `onResult` | none | `(result) => void`, called after each answer. |
| `onChange` | none | `(state) => void`, called after every change of the state, the view or a message. |
| `onNotice` | none | `({ message, type, link }) => void`, to show messages yourself. |

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install   # from the repository root
npm run build --workspace packages/trix
npm test --workspace packages/trix
```

## Licence

MIT.
