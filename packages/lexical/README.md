# AI detector for Lexical

A function that checks a document for AI-written text. Run a check and the editor's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

Under the editor, a bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks.

The marks live in a separate layer next to the editable element, not in the document. The Lexical state, `editor.getEditorState().toJSON()`, the exported HTML and the history never see them, so the saved content is exactly what was typed.

Tested against Lexical 0.54.0 in jsdom with the real editor. It has not been opened in a browser. English text only for now. Not on npm: copy the built file from this repository (see Install).

## Install

```sh
curl -o ai-detector.js https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/lexical/dist/index.js
```

The command above downloads the built file, `packages/lexical/dist/index.js` in this repository, from [jsDelivr](https://www.jsdelivr.com). Keep it in your project and import it from there. It imports the editor by its package name, so your bundler uses the copy you already have. The examples below call the file `./ai-detector.js`.

```js
import { createEditor } from 'lexical'
import { registerAiDetector } from './ai-detector.js'

const editor = createEditor({ /* your config */ })
editor.setRootElement(document.querySelector('#editor'))

const detector = registerAiDetector(editor, { apiKey: 'YOUR_ASSETFEED_API_KEY' }) // staff-only editors; see below for a server route
detector.check()
```

With `@lexical/react`, register it in an effect and return the cleanup:

```jsx
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { useEffect } from 'react'
import { registerAiDetector } from './ai-detector.js'

export function AiDetectorPlugin(props) {
  const [editor] = useLexicalComposerContext()

  useEffect(() => {
    const detector = registerAiDetector(editor, props)

    return () => detector.destroy()
  }, [editor])

  return null
}
```

Put `<AiDetectorPlugin endpoint="/api/ai-check" />` inside `LexicalComposer`.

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

Put your own sign-in check in front of that route, otherwise anyone who finds it can spend your credits. If you would rather run your own transport, pass `request: async ({ text }) => answer` and return the `data` object of the API answer.

## Options

| Option | Default | |
|---|---|---|
| `endpoint` | `https://api.assetfeed.com/api/v1/ai-detector/checks` | Where the text is posted as `{ "text": "..." }`. |
| `apiKey` | `''` | Sent as `X-Api-Token`. Anyone who opens the page can read it, so use it only in editors your own team opens. |
| `request` | none | `async ({ text }) => answer`: your own transport. Return the `data` object of the API answer. |
| `bar` | `true` | Show the bar after the parent of the editable element. Set `false` to build your own controls. |
| `onResult` | none | `(result) => void`, called after each answer. |
| `onChange` | none | `(state) => void`, called when the state, view or message changes. |
| `onNotice` | none | `({ message, type, link }) => void`: show messages yourself instead of under the bar. |

## Methods

| Method | |
|---|---|
| `detector.check()` | Check the text. Returns a promise that settles when the check is over. |
| `detector.clear()` | Remove the marks. |
| `detector.setView(view)` | `'highlight'`, `'bars'` or `'off'`. |
| `detector.destroy()` | Remove the marks, the bar and every listener. |

`registerAiDetector(editor, options)` returns the detector. It listens to the editor's update and root-element events, so it also works when the root element is set later or replaced. Updates that change no node (a moved caret) do not clear the marks.

`detector.state` holds `status` (`idle`, `busy`, `ok`, `stale`), `result`, `kind`, `percent`, `view`, `checkedAt`, `notice` and `flags`, so you can build your own controls on top of it.

A mark belongs to the text it was made for, so the first edit clears it and the bar asks for a recheck.

## How the text is sent

The plugin sends one line per block (paragraph, heading, list item, quote, table cell) and skips empty blocks. The detector scores windows of about 120 to 300 words and says which lines each window covers, which is how a mark finds its block.

Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

## Development

From the repository root:

```sh
npm install
npm run build   # dist/index.js
npm test
```

## Licence

MIT. Icons are from [Lucide](https://lucide.dev) (ISC).
