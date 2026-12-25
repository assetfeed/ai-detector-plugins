# AI detector plugins for rich text editors

Plugins that check the text in an editor for AI writing. A check sends the text to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme), and the answer comes back as marks beside the passages:

- a rose bar for likely AI, amber for unsure, green for likely human, with a pale underline on hover in the side-bar view;
- a soft tint behind every marked passage in the highlight view;
- a card with the verdict, word count and score when you hover a passage.

Under the text, a bar shows the share of AI text, with a Recheck button and a switch between highlights, side bars only and no marks. Checking never blocks the editor: you can keep typing while it runs, and the bar shows the progress.

The marks are drawn in a separate layer beside the text. They never reach the saved content or the undo history, so what gets saved is exactly what was typed.

![AI detector marks beside the text in TinyMCE](docs/screenshot.png)

**[Try the demo](https://assetfeed.github.io/ai-detector-plugins/demo/)** with TinyMCE, HugeRTE, Tiptap, Editor.js, CKEditor 5, Portable Text, Quill, Trix, Froala, Jodit, Summernote, SunEditor, EasyMDE and ProseMirror. It replays a recorded answer for the sample text, so it works without an API key.

## Packages

| Editor | Package | Tested on |
|---|---|---|
| TinyMCE, HugeRTE | [`@assetfeed/tinymce-ai-detector`](packages/tinymce/README.md) ([npm](https://www.npmjs.com/package/@assetfeed/tinymce-ai-detector)) | TinyMCE 6.8.6, 7.9.3 and 8.10.2; HugeRTE 1.0.15 |
| Tiptap | [`@assetfeed/tiptap-ai-detector`](packages/tiptap/README.md) ([npm](https://www.npmjs.com/package/@assetfeed/tiptap-ai-detector)) | Tiptap 2.27.3 and 3.35.1 |
| Editor.js | [`@assetfeed/editorjs-ai-detector`](packages/editorjs/README.md) ([npm](https://www.npmjs.com/package/@assetfeed/editorjs-ai-detector)) | Editor.js 2.31.7 |
| CKEditor 5 | [`@assetfeed/ckeditor5-ai-detector`](packages/ckeditor5/README.md) | CKEditor 5 42.0.2, 44.3.0, 46.1.1, 47.7.6, 48.5.3 and 49.1.0 |
| Sanity Studio | [`@assetfeed/sanity-ai-detector`](packages/sanity/README.md) | @portabletext/editor 3.3.14, 6.6.5 and 8.2.17, not run inside a Studio (see the README) |
| Lexical | [`@assetfeed/lexical-ai-detector`](packages/lexical/README.md) (not on npm) | Lexical 0.54.0, run in jsdom with the real editor, not in a browser |
| BlockNote | [`@assetfeed/blocknote-ai-detector`](packages/blocknote/README.md) (not on npm) | BlockNote 0.57.0, run in jsdom with the real editor, not in a browser |
| Milkdown | [`@assetfeed/milkdown-ai-detector`](packages/milkdown/README.md) (not on npm) | Milkdown 7.23.1, run in jsdom with the real editor, not in a browser |
| BookStack | [theme](packages/bookstack/README.md) (copy into `themes`) | Written against BookStack 26.09 source, not run in an instance (see the README) |
| Decap CMS | [preview template](packages/decap/README.md) (script tag) | Tested with stand-ins for Decap's globals, not run in an admin page (see the README) |
| Quill | [`@assetfeed/quill-ai-detector`](packages/quill/README.md) (script tag, not on npm) | Quill 1.3.7 and 2.0.3, run in jsdom with the real editor; 2.0.3 also in Chrome on the demo page |
| Plate, Slate | [`@assetfeed/plate-ai-detector`](packages/plate/README.md) (`npx shadcn add`, not on npm) | platejs 53.5.8, slate 0.147.7, run in jsdom with the real editor, not in a browser |
| ProseMirror | [`@assetfeed/prosemirror-ai-detector`](packages/prosemirror/README.md) (script tag, not on npm) | prosemirror-view 1.44.0, also in Chrome on the demo page |
| Trix | [`@assetfeed/trix-ai-detector`](packages/trix/README.md) (script tag, not on npm) | Trix 2.1.19, also in Chrome on the demo page; not run in a Rails app |
| Froala | [`@assetfeed/froala-ai-detector`](packages/froala/README.md) (script tag, not on npm) | Froala Editor 4.7.1, also in Chrome on the demo page |
| Jodit | [`@assetfeed/jodit-ai-detector`](packages/jodit/README.md) (script tag, not on npm) | Jodit 4.21.2, also in Chrome on the demo page |
| Summernote | [`@assetfeed/summernote-ai-detector`](packages/summernote/README.md) (script tag, not on npm) | Summernote 0.9.1 (lite) with jQuery 3.8.0, also in Chrome on the demo page |
| SunEditor | [`@assetfeed/suneditor-ai-detector`](packages/suneditor/README.md) (script tag, not on npm) | SunEditor 2.47.12, also in Chrome on the demo page |
| EasyMDE | [`@assetfeed/easymde-ai-detector`](packages/easymde/README.md) (script tag, not on npm) | EasyMDE 2.21.0, also in Chrome on the demo page |
| Joomla | [system plugin](packages/joomla/README.md) (zip from the release) | Joomla 5.4.12 on PostgreSQL 18, run on a local site in Chrome, once against the live API |
| Grav | [plugin](packages/grav/README.md) (zip from the release, copy into `user/plugins`) | Grav 1.7.53 with Admin 1.10.65, run on a local site in Chrome, once against the live API |
| Moodle | [TinyMCE plugin](packages/moodle/README.md) (zip from the release, upload in Install plugins) | Moodle 5.3.1 (PostgreSQL 18), run on a local site in Chrome as a teacher and a student, once against the live API |
| DokuWiki | [plugin](packages/dokuwiki/README.md) (zip from the release, unpack into `lib/plugins`) | DokuWiki 2026-07-14c with PHP 8.4.27, run on a local wiki in Chrome, once against the live API |
| MediaWiki | [extension](packages/mediawiki/README.md) (zip from the release, unpack into `extensions`) | MediaWiki 1.47.0 with SQLite, run on a local wiki in Chrome, once against the live API; VisualEditor not supported |
| django CMS | [Python package](django-cms/README.md) (pip from this repository) | django CMS 5.1.3 with djangocms-text 1.1.0, in the Django test client and on a local site in Chrome, once against the live API |
| Strapi | [plugin](strapi/README.md) (tgz from the release) | Strapi 5.65.0 on SQLite, run on a local site in Chrome with a stub and once against the live API |
| Payload | [plugin](payload/README.md) (tgz from the release) | Payload 3.94.2 on SQLite, run on a local site in Chrome with a stub and once against the live API |
| Directus | [bundle extension](directus/README.md) (tgz from the release) | Directus 12.5.1 on SQLite, run on a local site in Chrome with a stub and once against the live API |

For WordPress there is a plugin in [`packages/wordpress`](packages/wordpress/README.md): a sidebar and an options-menu entry in the block editor, and a box in the Classic Editor. It is not on npm; build the zip from source. The API key stays on the WordPress server.

For Wagtail there is a Python package in [`wagtail`](wagtail/README.md): a page menu entry in the admin that checks the latest draft and lists the flagged passages. Install it from this repository with pip; it is not on PyPI. The API key stays on the Django server.

For BookStack there is a theme in [`packages/bookstack`](packages/bookstack/README.md): a bar under the content of a page for users who can edit it. Copy the folder into `themes`; it is not published. The API key stays on the BookStack server.

For Decap CMS there is a preview template in [`packages/decap`](packages/decap/README.md): the bar and the marks show in the preview pane of an entry. Load the built script next to Decap; it is not on npm. Put the key on a route of your own server, since the Decap admin page is public.

For Joomla there is a system plugin in [`packages/joomla`](packages/joomla/README.md): it adds the check to the TinyMCE editor in the article form. Download `plg_system_assetfeedaidetector.zip` from the [v0.3.0 release](https://github.com/assetfeed/ai-detector-plugins/releases/tag/v0.3.0) and install it under System → Install → Extensions. The API key stays on the Joomla server.

For Grav there is a plugin in [`packages/grav`](packages/grav/README.md): a bar under the Markdown editor of a page in Grav Admin that checks the page text. Download the zip from the [v0.2.1 release](https://github.com/assetfeed/ai-detector-plugins/releases/tag/v0.2.1) and unpack it into `user/plugins`. The API key stays on the Grav server.

For Moodle there is a TinyMCE plugin in [`packages/moodle`](packages/moodle/README.md): a Check for AI writing button in the editor for users with the `tiny/aidetector:use` capability. Download `moodle-tiny_aidetector.zip` from the [v0.3.0 release](https://github.com/assetfeed/ai-detector-plugins/releases/tag/v0.3.0) and upload it in Install plugins. The API key stays on the Moodle server.

For DokuWiki there is a plugin in [`packages/dokuwiki`](packages/dokuwiki/README.md): a toolbar button and a bar under the edit textarea that check the page text. Download `dokuwiki-aidetector.zip` from the [v0.3.0 release](https://github.com/assetfeed/ai-detector-plugins/releases/tag/v0.3.0) and unpack it into `lib/plugins`. The API key stays on the DokuWiki server.

For MediaWiki there is an extension in [`packages/mediawiki`](packages/mediawiki/README.md): a bar above the source editor that checks the page text. Download `mediawiki-AIDetector.zip` from the [v0.3.0 release](https://github.com/assetfeed/ai-detector-plugins/releases/tag/v0.3.0), unpack it into `extensions` and add `wfLoadExtension( 'AIDetector' );`. The API key stays on the MediaWiki server.

For django CMS there is a Python package in [`django-cms`](django-cms/README.md): a toolbar button for staff that checks the page and lists the flagged passages. Install it from this repository with pip, `pip install "git+https://github.com/assetfeed/ai-detector-plugins#subdirectory=django-cms"`; it is not on PyPI. The API key stays on the Django server.

For Strapi there is a plugin in [`strapi`](strapi/README.md): a side panel in the Content Manager edit view that checks the text as typed and lists the flagged passages. Install it from the release tarball with `npm install <url>`; it is not in the npm registry. The API key stays on the Strapi server.

For Payload there is a plugin in [`payload`](payload/README.md): a box in the edit view that checks the document as typed and lists the flagged passages. Install it from the release tarball; it is not on npm. The API key stays on the Payload server.

For Directus there is a bundle extension in [`directus`](directus/README.md): a bar in the item form that checks the text fields and lists the flagged passages. Install it from the release tarball; it is not on npm. The API key stays on the Directus server.

The script-tag builds load from jsDelivr straight from this repository, pinned to a release tag, for example `https://cdn.jsdelivr.net/gh/assetfeed/ai-detector-plugins@v0.2.0/packages/quill/dist/ai-detector.min.js`.

For Laravel Nova there is a detail-page field in a separate repository: [assetfeed/nova-ai-detector](https://github.com/assetfeed/nova-ai-detector).

For Filament there is a view-page entry in a separate repository: [assetfeed/filament-ai-detector](https://github.com/assetfeed/filament-ai-detector).

## Connect the detector

Checks spend credits on an AssetFeed account. Checks use AssetFeed credits; plans and limits are at https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

The API accepts calls from any website, so you can pass the key to the plugin with the `apiKey` option. Anyone who opens the editor page can read that key and spend its credits, so do this only in an admin area your own team uses. On a page other people can open, post the text to a route on your server and add the key there: the package READMEs show that route in Node, and the TinyMCE one also in PHP. The Nova and Filament plugins run the check on the server itself, with the key from `ASSETFEED_API_KEY`.

To check a text of your own without a key, use the [detector page](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme), free while in beta.

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written. English text only for now.

## Development

From the repository root:

```sh
npm install
npm run build   # builds every package
npm test
python3 -m http.server 8000   # then open http://localhost:8000/demo/
```

## Licence

MIT. Icons are from [Lucide](https://lucide.dev) (ISC). The demo text opens with *Three Men in a Boat* by Jerome K. Jerome (1889), which is in the public domain.
