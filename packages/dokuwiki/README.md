# AI detector for DokuWiki

A DokuWiki plugin that adds a **Check for AI writing** button to the edit toolbar and a bar under the wiki-syntax textarea. The marks are drawn on a read-only copy of the text under the editor, so the page source and its revisions never change.

## Install

```sh
cd <dokuwiki>/lib/plugins
curl -LO https://github.com/assetfeed/ai-detector-plugins/releases/download/v0.3.0/dokuwiki-aidetector.zip
unzip dokuwiki-aidetector.zip && rm dokuwiki-aidetector.zip
```

Or upload the zip in Admin, Extension Manager, Manual Install. The folder must be `aidetector`.

## Settings

- Admin, Configuration Settings, AI Detector: `apikey` (password field, from [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme)).
- `groups`: comma-separated group names (not user names) allowed to check (empty: any user with edit rights). Each user gets 10 checks a minute.
- `endpoint`: leave empty (tests only; https, or http on localhost).
- Needs PHP curl. English text, at least 50 words, up to 200,000 characters.

## Tested

- DokuWiki 2026-07-14c "Mort", PHP 8.4.27 (`php -S`), Chrome headless.
- Live: button and bar for an editor; share, marks and hover card from a local stub (stub log showed the body and `X-Api-Token`); page file, attic and meta unchanged by a check; key absent from the page and requests; refused without login (401), with a wrong or missing token (403), with GET (405), and for a user with read-only ACL on the page (403); one check against the live API.
- `npm test`: 5 node tests (linkedom) and 53 PHP checks with a stubbed transport, including that curl does not follow a redirect.
- Not checked: other DokuWiki versions, other browsers, the Extension Manager install, sub-folder installs, the section-edit form with plugin syntax.

## Privacy

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.
