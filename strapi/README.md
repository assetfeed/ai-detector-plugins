# AI detector for Strapi

A Strapi 5 plugin that checks an entry for AI writing. The Content Manager edit view gets an **AI detector** side panel with a **Check for AI writing** button. It reads the text as currently typed (unsaved changes included), shows the AI share and marks the flagged passages on a read-only copy of the text. The check never changes the entry or the editor.

## Install

```sh
npm install https://github.com/assetfeed/ai-detector-plugins/releases/download/v0.3.0/strapi-plugin-ai-detector-0.1.0.tgz
```

```ts
// config/plugins.ts
export default ({ env }) => ({
  'ai-detector': { enabled: true, config: { apiKey: env('ASSETFEED_API_KEY') } },
});
```

Rebuild the admin (`npm run build`).

## Settings

- `ASSETFEED_API_KEY` (env) or `apiKey` (plugin config): the AssetFeed API key. Create one at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).
- `endpoint`: for tests only; https, or http on localhost.
- Fields read: `text`, `richtext` (Markdown), `blocks`, and these inside components and dynamic zones. English, 50 to 30,000 words.
- Route: `POST /admin/ai-detector/check`. It needs the admin's bearer JWT and `plugin::content-manager.explorer.update` on the content type. Entry conditions are not checked, so `update` on a type lets an admin run checks and spend credits. Limit: 10 checks a minute per admin (429 beyond).

## Tested

- Strapi 5.65.0, Node 22, SQLite, Chrome headless (Playwright), local site.
- `npm test` (7 tests, no network).
- Live on a local site: button, bar, marks, hover card; entries unchanged, key never in a browser response. Refused: 401, 403, 404 (GET), 400.
- One check against the real API from the panel.
- Not run: Strapi 5 older than 5.65, other databases, i18n locales, Windows.

## Privacy

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.
