# AI detector plugin for Payload

Adds a "Check for AI writing" box to the edit view of the collections you choose. It sends the richText, textarea and text fields as currently typed to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=payload-ai-detector&utm_medium=readme) and shows the AI share with a list of flagged passages. The check never changes the document or its versions.

## Install

```sh
npm install https://github.com/assetfeed/ai-detector-plugins/releases/download/v0.3.0/payload-plugin-ai-detector-0.1.0.tgz
```

```ts
// payload.config.ts
import { aiDetectorPlugin } from 'payload-plugin-ai-detector'

export default buildConfig({
  serverURL: 'https://cms.example.com',
  csrf: ['https://cms.example.com'],
  plugins: [aiDetectorPlugin({ collections: ['pages'] })],
})
```

```sh
ASSETFEED_API_KEY=... # server environment only
npx payload generate:importmap
```

## Settings

- `collections`: slugs of the collections that get the box.
- `ASSETFEED_API_KEY`: your key from [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=payload-ai-detector&utm_medium=readme).
- The endpoint `POST /api/<collection>/ai-detector` needs a login, the collection's own `update` access (a saved document is required) and an origin from `serverURL` or `csrf`.
- `access` (optional): `({ req, collection, id }) => boolean | Promise<boolean>`. Default: the user can update the saved document; requests without an id are refused. `rateLimit` (optional): checks per user per minute, default 10 (answer 429); text over 200,000 characters answers 413.
- English text, 50 to 30,000 words. Titles, slugs and emails are not sent.

## Tested

- Payload 3.94.2, Next.js 16.4.6, SQLite, Node 22.22.2, Chrome, `next dev`.
- Live: button, bar and flagged list against a local stub and against the real API; no login, a user without update access, a cross-origin request and GET are refused; the saved row is unchanged after a check.
- `node --test` (9 tests, HTTP stubbed).
- Not run: production build, other Payload versions. Read-only users see the box and their request is refused. No marks inside the Lexical editor (list only).

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.
