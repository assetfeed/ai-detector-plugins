# AI detector for Wagtail

A Wagtail admin integration that checks the text of a page for AI writing. Choose **Check for AI writing** in a page's menu (in the page explorer and in the page header), press **Run check**, and the latest draft's text goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The result page shows:

- the share of text that reads as AI-written, and the verdict;
- the passages the detector flags as likely AI or unsure, with their score and word count.

The check only reads the page. It never changes the saved content, the draft or the revision history.

## Tested

Run against Wagtail 8.1 on Python 3.13 with Django 6.1, with the HTTP call mocked (`pytest`, 16 tests). No call with a real API key was made in these checks. The package declares `wagtail>=6.3`; older and other versions have not been run.

## Install

```sh
pip install "git+https://github.com/assetfeed/ai-detector-plugins#subdirectory=wagtail"
```

It is not published on PyPI. Add the app and the key to your settings:

```python
# settings.py
INSTALLED_APPS = [
    # ...
    "wagtail_ai_detector",
]

ASSETFEED_API_KEY = os.environ["ASSETFEED_API_KEY"]
```

If `ASSETFEED_API_KEY` is not a Django setting, the plugin reads the environment variable of the same name. No migrations and no URL changes are needed. The entry shows for users who can edit the page.

## Connect the detector

Checks spend credits on an AssetFeed account. Checks use AssetFeed credits; plans and limits are at https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme ([plans](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), [rates](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme)). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

The key stays on your server. The check runs in a Django view, and the browser never sees the key. A check runs only when someone presses the button (a POST request), never when the page is opened.

## How the text is collected

The plugin takes the latest draft of the page and sends one line per block of text from:

- `RichTextField` fields (HTML is turned into plain text, one line per paragraph, heading or list item);
- `TextField` fields, except `search_description`;
- `StreamField` fields: rich text, char and text blocks, also inside struct, list and stream blocks.

Titles, slugs, choosers and other fields are not sent. The detector needs 50 to 30,000 words and English text. A page outside that range gets a message instead of a check. The detector scores windows of about 120 to 300 words and says which lines each one covers, which is how a flagged passage is matched to its text.

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written. English text only for now.

## Development

```sh
cd wagtail
python -m venv .venv && . .venv/bin/activate
pip install -e . pytest pytest-django
pytest
```

## Licence

MIT.
