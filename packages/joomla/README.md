# AI detector for Joomla

A Joomla system plugin that adds a **Check for AI writing** button and a bar to the TinyMCE editor of the article form. Press the button and the article text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The answer comes back as marks beside the passages. The marks are drawn in a layer beside the text. They never enter the article, its saved HTML or the undo history. The editor part is the [TinyMCE plugin](../tinymce) of this repository.

## Install

Download or build `plg_system_assetfeedaidetector.zip` (see Development), then in the administrator: **System → Install → Extensions** and upload the zip. Open **System → Manage → Plugins**, find "System - AI detector by AssetFeed", paste your API key (the optional Endpoint field is for tests: https, or http on localhost), set **Status** to Enabled and save.

The button appears in the TinyMCE toolbar of the article form, in the administrator, for users who can edit articles. Other editors and other forms are left alone.

## Tested

Joomla 5.4.12, PostgreSQL 18, PHP 8.4, Chrome. Installed from the zip; button, bar, marks and hover card; article row, versions and undo history unchanged; key never in a response. Refused: anonymous, Registered, bad token, GET. One check against the real API. A user who can edit articles can run checks (the route has no article context). Not run: Joomla 4.4 and 6, MySQL, front-end form, other editors.

## Connect the detector

Checks spend credits on an AssetFeed account. See the [plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme) and [API keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

The key stays on your server. It is a password field of the plugin's settings (Joomla keeps plugin settings in its database, as it does for any plugin). The browser posts the text to `index.php?option=com_ajax&group=system&plugin=assetfeedaidetector&format=raw` on your own site. That route accepts only POST, only from a signed-in user who may edit articles, only with the session's form token (sent as the `<token>=1` query parameter that Joomla's own forms use), and then forwards the text with the key. The request to AssetFeed carries a User-Agent of `AI-Detector-by-AssetFeed-Joomla/<version>`; it does not contain your site's address. A check runs only when someone presses the button. The text is limited to 200,000 characters.

## How the text is collected

Needs English text of 50 to 30,000 words; otherwise you get a message instead of a check.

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
