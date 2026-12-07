# AI detector for Moodle

A TinyMCE plugin (`tiny_aidetector`) for Moodle. A toolbar button, **Check for AI writing**, sends the editor text to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme) and marks the answer beside the passages. It is the TinyMCE plugin of this repository, so the marks never enter the saved text.

## Install

- Moodle 4.2 or later; English text of at least 50 words.
- Download `moodle-tiny_aidetector.zip` from the [v0.3.0 release](https://github.com/assetfeed/ai-detector-plugins/releases/download/v0.3.0/moodle-tiny_aidetector.zip).
- Site administration > Plugins > Install plugins, upload the zip. Or unpack it to `lib/editor/tiny/plugins/aidetector` (`public/lib/editor/tiny/plugins/aidetector` on Moodle 5.1 and later) and run the upgrade.

## Settings

- Site administration > Plugins > Text editors > TinyMCE editor > AI detector: the AssetFeed API key (password field). The key stays on the server.
- Capability `tiny/aidetector:use`: allowed for Teacher and Manager. The button shows only to users who have it in the editor's context, and the web service checks it again.

## Tested

- Moodle 5.3.1+ (Build 20261203), PostgreSQL 18, PHP 8.4, Chrome. Forum post as a teacher: button, share, marks and hover card against a local stand-in; one check against the live API; a student gets no button and a refused call; wrong or missing sesskey, GET and no login are refused; post text unchanged.
- `npm test`: 2 JS tests and 22 PHP checks, no network.
- Not run: Moodle PHPUnit and Behat, Moodle 4.x, other browsers, other editors of Moodle. `amd/build` is made by esbuild, not grunt, and has no source maps.

## Privacy

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.

## Development

```sh
npm run build --workspace packages/moodle   # amd/src and amd/build
npm run zip --workspace packages/moodle     # dist/aidetector.zip
```

MIT.
