# AI detector for BookStack

A BookStack theme that checks the text of a page for AI writing. Users who can edit a page see a bar under its content. Press **Check for AI writing**, and the page's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. It also counts hidden characters and look-alike letters in the text; that scan runs in the browser, sends nothing and costs no credits.

The marks are drawn in a separate layer in the browser. They are never saved, and the page, its draft and its revisions are not changed. Readers who cannot edit the page get nothing: no script and no bar.

## Tested

The PHP request code runs against a stubbed HTTP call, and the browser code against a parsed page (`npm test`, 4 JavaScript tests and 15 PHP checks). The theme was written against the BookStack 26.09 source (`ThemeEvents::THEME_REGISTER_VIEWS`, `ROUTES_REGISTER_WEB_AUTH`, the theme public folder) and has not been run inside a BookStack instance. No call with a real API key was made in these checks. English text only for now.

## Install

BookStack runs a theme from its `themes` folder. From the root of your BookStack install:

```sh
git clone --depth 1 https://github.com/assetfeed/ai-detector-plugins /tmp/ai-detector-plugins
cp -r /tmp/ai-detector-plugins/packages/bookstack themes/assetfeed-ai-detector
```

Then set the theme and the key in `.env`:

```
APP_THEME=assetfeed-ai-detector
ASSETFEED_API_KEY=your-key
```

It is not published anywhere; the folder holds the built script (`public/ai-detector.js`). If you already use a theme, copy the files into it instead: `functions.php` (or `require_once` it from yours), `src/`, `ai-detector-panel.blade.php` and `public/ai-detector.js`.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme).

The key stays on your server. The browser posts the page's text to a route in the theme (`POST /assetfeed-ai-detector/{page id}`), which runs inside BookStack's sign-in and CSRF checks, requires the permission to edit that page, and adds the key. A check runs only when someone presses the button.

## How the text is collected

The browser sends one line per block of the page as it is shown: paragraphs, headings, list items, quotes, table cells and code blocks. The page title is left out. The detector needs 50 to 30,000 words and English text; a page outside that range gets a message instead of a check.

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=assetfeed-ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install   # from the repository root
npm run build --workspace packages/bookstack
npm test --workspace packages/bookstack   # needs php on the path
```

## Licence

MIT.
