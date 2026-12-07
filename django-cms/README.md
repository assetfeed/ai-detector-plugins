# AI detector for django CMS

A django CMS 4/5 integration that checks the text of a page for AI writing. In the editing toolbar, staff who can change the page get a **Check for AI writing** button. It opens a window with a **Run check** button; the text of the page's plugins goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The result shows:

- the share of text that reads as AI-written, and the verdict;
- the passages the detector flags as likely AI or unsure, with their score and word count.

The check only reads the page. It never changes plugins, the draft or the version history.

## Tested

Run against django CMS 5.1.3 with djangocms-text 1.1.0 on Python 3.15 with Django 6.1, on SQLite, in the Django test client (not in a browser), with the HTTP call mocked (`pytest`, 17 tests). No call with a real API key was made in these checks. The toolbar button was checked as present in the edit-mode page HTML; how it looks and opens in a browser was not checked. The package declares `django-cms>=4.1`; django CMS 4.x and other versions have not been run.

## Install

```sh
pip install "git+https://github.com/assetfeed/ai-detector-plugins#subdirectory=django-cms"
```

It is not published on PyPI. Add the app, the key and one URL line to your project:

```python
# settings.py
INSTALLED_APPS = [
    # ...
    "djangocms_ai_detector",
]

ASSETFEED_API_KEY = os.environ["ASSETFEED_API_KEY"]
```

```python
# urls.py
urlpatterns = [
    # ...
    path("ai-detector/", include("djangocms_ai_detector.urls")),  # before the django CMS catch-all
    path("", include("cms.urls")),
]
```

If `ASSETFEED_API_KEY` is not a Django setting, the plugin reads the environment variable of the same name. No migrations are needed. The button shows for staff users who can change the page.

## Connect the detector

Checks spend credits on an AssetFeed account; plans and limits are at [assetfeed.com/pricing](https://assetfeed.com/pricing?utm_source=ai-detector-plugins&utm_medium=readme), rates at [assetfeed.com/models](https://assetfeed.com/models?utm_source=ai-detector-plugins&utm_medium=readme). Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=ai-detector-plugins&utm_medium=readme).

The key stays on your server. The check runs in a Django view, and the browser never sees the key. A check runs only when someone presses the button (a CSRF-protected POST request), never when the window is opened. The view answers staff users with change permission on the page only.

## How the text is collected

The plugin takes the plugins of the page version being edited, placeholder by placeholder in tree order, and sends one line per block of text from the `TextField` columns of each plugin model:

- a `body` field (the django CMS Text plugin) is HTML and is turned into plain text, one line per paragraph, heading or list item;
- other `TextField` columns are sent as plain text, one line per line.

Page titles, `CharField` values, links and other fields are not sent. The detector needs 50 to 30,000 words and English text. A page outside that range gets a message instead of a check. The detector scores windows of about 120 to 300 words and says which lines each one covers, which is how a flagged passage is matched to its text.

## Privacy

Text is sent only when someone runs a check. Checks made with an API key are not saved to a check history (see the [privacy policy](https://assetfeed.com/privacy-policy?utm_source=ai-detector-plugins&utm_medium=readme)). The score is an estimate, not proof of how a text was written. English text only for now.

## Development

```sh
cd django-cms
python -m venv .venv && . .venv/bin/activate
pip install -e . djangocms-text pytest pytest-django
pytest
```

## Licence

MIT.
