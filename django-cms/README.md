# AI detector for django CMS

A django CMS 4/5 integration that checks the text of a page for AI writing. In the editing toolbar, staff who can change the page get a **Check for AI writing** button. It opens a window with a **Run check** button; the text of the page's plugins goes to the [AssetFeed AI content detector](https://assetfeed.com/ai-content-detector?utm_source=ai-detector-plugins&utm_medium=readme). The result shows:

- the share of text that reads as AI-written, and the verdict;
- the passages the detector flags as likely AI or unsure, with their score and word count.

The check only reads the page. It never changes plugins, the draft or the version history.

## Tested

Run against django CMS 5.1.3 with djangocms-text 1.1.0, djangocms-versioning 2.8.0 and Django 6.1.4 on SQLite, with the integration installed from the `v0.2.0` tag as described below. Two kinds of checks:

- `pytest` (17 tests) in the Django test client, with the HTTP call mocked.
- A live run in headless Google Chrome (Playwright) against a project made with the `djangocms` quickstart, as a staff user with change rights on the page: the **Check for AI writing** button shows in the edit toolbar and opens the window; **Run check** shows the share, the verdict and the flagged passage with its score; the page content, the draft and the version history were identical before and after; the API key appeared in no page, script or response the browser received; the endpoint answered anonymous users and a staff user without change rights with 403, a POST without a CSRF token with 403, and a GET only shows the window without calling the API. With an invalid key the window shows "AssetFeed rejected the API key (401)". The Chrome console showed no errors from the plugin.

The live run used one page of 157 words and a few checks against the AssetFeed API. The live result for that sample was only checked for being displayed, not for accuracy. The package declares `django-cms>=4.1`; django CMS 4.x, other browsers, other databases and non-English or multi-language pages have not been run.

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
