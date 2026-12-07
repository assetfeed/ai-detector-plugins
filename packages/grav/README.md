# AI detector for Grav

A Grav plugin that adds a **Check for AI writing** bar under the Markdown editor of a page in Grav Admin. Press the button and the page text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. The marks never enter the page file, the editor or its undo history. The UI part is the shared core of this repository, the same as in the other plugins.

## How it works with the editor

Grav Admin edits Markdown in CodeMirror 5, a plain-text editor with no paragraphs to draw beside. Instead of changing the editor, the plugin reads its text when you press the button and shows a read-only copy under the editor, one line per paragraph, heading, list item or quote. The marks and the bar are drawn on that copy. Choosing this over marking the text inside CodeMirror keeps the editor and the saved file untouched, and it works the same whatever CodeMirror theme or Admin version is used. The cost is that you read the flagged passages in the copy, not in the editor itself.

The copy leaves out code blocks, horizontal rules and Markdown signs (`#`, `*`, `>`, link and image addresses). Tables and nested quotes are read as plain lines. If you edit the page after a check, the marks are dropped and the bar asks for a recheck.

## Tested

The PHP request code, the route's checks, the plugin file's key points and the YAML files run under plain `php` with a stubbed HTTP call (`npm test`, 38 PHP checks; 40 when `GRAV_DIR` points to a Grav folder, so that Grav's own YAML parser reads the YAML). The browser script is tested in linkedom with a stand-in for CodeMirror: Markdown reading, finding the field, the bar placement, the request body and that the editor is not written to (4 tests).

The plugin was written against the Grav 1.7.53 and Admin 1.10.65 source (`AdminBaseController`: login, nonce and `onAdminTaskExecute`; the `.CodeMirror` element's `CodeMirror` property; `Grav::close`) and **has not been run in a Grav instance**. A start of a test instance was begun and stopped before the admin login worked, so no request through Admin was checked. The script was not run in a browser against Admin's real CodeMirror. No call with a real API key was made. Grav 2.x uses a different admin (`admin2` with the `api` plugin) and is not supported. English text only for now.

## Install

Copy the `ai-detector` folder into `user/plugins/` of your site (the folder name must be `ai-detector`), then open **Plugins → AI Detector** in Admin, paste your API key and save. The bar appears under the content editor of the page form for users who may edit pages.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

The key stays on your server. It is a password field of the plugin's settings and lives in `user/config/plugins/ai-detector.yaml`. The browser posts the text to the page's own Admin URL as the task `aidetector`. Admin requires a signed-in user and its nonce for every POST, and the plugin checks again: POST only, a user with `admin.pages` or `admin.pages.update` (or super), a valid `admin-form` nonce, and a text field. Then it forwards the text with the key. The request to AssetFeed carries a User-Agent of `AI-Detector-by-AssetFeed-Grav/<version>`; it does not contain your site's address. A check runs only when someone presses the button. The text is limited to 200,000 characters. The plugin needs PHP's curl extension, which Grav itself requires.

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The plugin stores nothing. The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install                              # from the repository root
npm run build --workspace packages/grav  # bundles src/ and the core into ai-detector/js/aidetector.js
npm test --workspace packages/grav       # needs php on the path
```

The built script is committed at `ai-detector/js/aidetector.js`.

## Licence

MIT.
