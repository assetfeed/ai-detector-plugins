# AI detector for Joomla

A Joomla system plugin that adds a **Check for AI writing** button and a bar to the TinyMCE editor of the article form. Press the button and the article text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages:

- an orange bar for likely AI, amber for unsure, green for likely human;
- a tint behind the passages the detector is most sure about;
- a card with the verdict, word count and score when you hover a passage.

The bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. The marks are drawn in a layer beside the text. They never enter the article, its saved HTML or the undo history. The editor part is the [TinyMCE plugin](../tinymce) of this repository.

## Tested

The PHP request code, the endpoint's checks, the editor options and the manifest run under plain `php` with a stubbed HTTP call (`npm test`, 41 checks). The plugin was written against the Joomla 5.4 source (`plg_editors_tinymce`, `com_ajax`, `Session::checkToken`, the plugin manifest format) and **has not been run in a Joomla instance**: Joomla needs a database, and none was started for this. Joomla 4.4 uses the same APIs but was not checked. No call with a real API key was made. The browser side was not run in Joomla's editor either; the TinyMCE plugin itself is tested in the `tinymce` package. English text only for now.

## Install

Download or build `plg_system_assetfeedaidetector.zip` (see Development), then in the administrator: **System → Install → Extensions** and upload the zip. Open **System → Manage → Plugins**, find "System - AI detector by AssetFeed", paste your API key, set **Status** to Enabled and save.

The button appears in the TinyMCE toolbar of the article form, in the administrator and in the site's front-end article editing, for users who can edit articles. Other editors and other forms are left alone.

## Connect the detector

Checks spend credits on an AssetFeed account. Free accounts include 100 credits per month, and a check costs 1 credit per 100 words ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

The key stays on your server. It is a password field of the plugin's settings (Joomla keeps plugin settings in its database, as it does for any plugin). The browser posts the text to `index.php?option=com_ajax&group=system&plugin=assetfeedaidetector&format=raw` on your own site. That route accepts only POST, only from a signed-in user who may edit articles, only with the session's form token (sent as the `<token>=1` query parameter that Joomla's own forms use), and then forwards the text with the key. The request to AssetFeed carries a User-Agent of `AI-Detector-by-AssetFeed-Joomla/<version>`; it does not contain your site's address. A check runs only when someone presses the button. The text is limited to 200,000 characters.

## How the text is collected

The editor sends one line per block of the article as it is shown: paragraphs, headings, list items, quotes, table cells and code blocks. The detector needs 50 to 30,000 words and English text; an article outside that range gets a message instead of a check.

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The plugin stores nothing. The score is an estimate, not proof of how a text was written.

## Development

```sh
npm install                                  # from the repository root
npm run build --workspace packages/tinymce   # only if the editor plugin changed
npm run zip --workspace packages/joomla      # copies the script, writes packages/joomla/dist/plg_system_assetfeedaidetector.zip
npm test --workspace packages/joomla         # needs php on the path
```

The built script is committed at `plg_system_assetfeedaidetector/media/js/aidetector.min.js`; the zip is not.

## Licence

MIT.
