# AI detector for MediaWiki

Extension `AIDetector`: a **Check for AI writing** bar above the source editor. The text is checked by the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme); marks, the share bar and the hover card are drawn on a read-only copy. The edit box, the page and its history are never changed. English text, at least 50 words.

## Install

```sh
cd extensions
curl -LO https://github.com/assetfeed/ai-detector-plugins/releases/download/v0.3.0/mediawiki-AIDetector.zip
unzip mediawiki-AIDetector.zip   # creates extensions/AIDetector
```

Add to `LocalSettings.php`:

```php
wfLoadExtension( 'AIDetector' );
$wgAIDetectorApiKey = 'your key from assetfeed.com/api-keys';
```

## Settings

- `$wgAIDetectorApiKey`: the key; read on the server only.
- `$wgAIDetectorEndpoint`: https address (plain http only for localhost, for tests).
- Right `aidetector-use`: granted to `autoconfirmed` users by default (not to every new account). `action=aidetector` also needs a named, logged-in user, a CSRF token, POST, and edit rights on the page.
- Rate limit: 10 checks a minute per user, 5 per IP and 10 per subnet (all users together) by default; change it with `$wgRateLimits['aidetector']`.

## Tested

- PHPUnit (`composer install && vendor/bin/phpunit`, 20 tests, stubbed HTTP) and `node --test` (3 tests).
- Live: MediaWiki 1.47.0, SQLite, PHP 8.4.27 (`php -S`), Vector 2022, WikiEditor, Chrome. Bar, marks, card, unchanged textarea and DB rows, key absent from pages and responses, refusals (anonymous, GET, missing or wrong token, protected page, blocked user). One check against the live API.
- Not tested: VisualEditor (not supported), MySQL/PostgreSQL, other skins, other browsers, MediaWiki below 1.47, temporary accounts.
- Wikitext is read by a light reader: templates, tables, refs and comments are skipped.

## Privacy

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.

## Development

```sh
npm install                                   # repository root
npm run build --workspace packages/mediawiki
npm run zip --workspace packages/mediawiki    # dist/AIDetector.zip
```

MIT.
