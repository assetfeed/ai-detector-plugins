# AI detector for Directus

A Directus bundle extension: an interface that adds a **Check for AI writing** bar to the item form. It checks the item's WYSIWYG, Markdown and multiline text fields as currently typed, and shows the share of AI text and the flagged passages (with a hover card) in a preview under the bar. The item, its revisions and its undo history are never changed.

## Install

```sh
npm install https://github.com/assetfeed/ai-detector-plugins/releases/download/v0.3.0/directus-extension-ai-detector-0.1.0.tgz
```

- Set `ASSETFEED_API_KEY` in the environment of the Directus server and restart it.
- In Settings, Data Model, add a field to your collection: type Presentation, interface **AI detector**.

## Settings

- `ASSETFEED_API_KEY` (required): your AssetFeed key. Server only.
- `ASSETFEED_API_URL` (optional): another endpoint; https, or http for localhost.

## How it is protected

- The route is `POST /ai-detector/check`. No sign-in gives 401, other methods get no route.
- The user needs update permission on that item (checked with Directus's permissions service).
- Cookie sessions are `HttpOnly` and `SameSite=Lax` by default, and the route also refuses a request whose `Origin` is not `PUBLIC_URL`. Bearer tokens are not sent by browsers on their own.
- The key stays on the server. Upstream errors are mapped to fixed messages. Redirects are not followed; the timeout is 60 s.

## Tested

- Directus 12.5.1, SQLite, Node 22, Chrome: live check with a local stub and with the real API (1 check), as an editor, a read-only user, bearer and cookie sessions.
- `node --test` (12 tests, no network).
- Not run: Directus 11, other databases, a saved-but-unsaved (new) item (the bar asks to save the item first), Docker installs.

Editor text is sent to api.assetfeed.com with your key. The key stays on the server and the plugin stores nothing.

MIT.
