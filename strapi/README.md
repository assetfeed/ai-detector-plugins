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
- Route: `POST /admin/ai-detector/check`. It needs the admin's bearer JWT (Strapi's admin API does not use cookies or CSRF tokens) and `plugin::content-manager.explorer.update` on the content type. The permission is per type; entry conditions are not checked. So the `update` permission on a content type is the permission to run checks (and spend credits); each admin gets 10 checks a minute (429 beyond).

## Tested

- Strapi 5.65.0, Node 22, SQLite, Chrome headless (Playwright), local site.
- `npm test` (7 tests, no network).
- Live against a local stub: button and bar show, share, marks and hover card show; the stub got the text and `X-Api-Token`; the database rows were identical after a check; the key was in no browser response.
- Refused with 401 (no or invalid token), 403 (role without update), 404 (GET), 400 (unknown or admin content type).
- One check against the real API from the panel.
- Not run: Strapi 5 older than 5.65, other databases, i18n locales, Windows.

## Privacy

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.
