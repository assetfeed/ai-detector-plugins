"""Call the AssetFeed AI Detector. The API key is read on the server only."""

import os

import requests
from django.conf import settings

API_URL = "https://api.assetfeed.com/api/v1/ai-detector/checks"
MIN_WORDS = 50
MAX_WORDS = 30000
TIMEOUT = 60
USER_AGENT = "assetfeed-djangocms-ai-detector/0.1.0"

_STATUS = {
    401: "AssetFeed rejected the API key (401).",
    402: "Not enough AssetFeed credits (402).",
    429: "AssetFeed rate limit reached (429). Try again in a minute.",
}


class DetectorError(Exception):
    """A message that is safe to show to an editor."""


def get_api_key():
    return (getattr(settings, "ASSETFEED_API_KEY", "") or os.environ.get("ASSETFEED_API_KEY", "")).strip()


def check_text(text):
    """Return the `data` object of a detector answer, or raise DetectorError."""
    key = get_api_key()
    if not key:
        raise DetectorError("ASSETFEED_API_KEY is not set. Add it to the Django settings or the environment.")
    words = len(text.split())
    if words < MIN_WORDS:
        raise DetectorError(f"The page has {words} words of text. The detector needs at least {MIN_WORDS}.")
    if words > MAX_WORDS:
        raise DetectorError(f"The page has {words} words of text. The detector accepts up to {MAX_WORDS}.")
    try:
        response = requests.post(
            API_URL,
            json={"text": text},
            headers={"Authorization": f"Bearer {key}", "Accept": "application/json", "User-Agent": USER_AGENT},
            timeout=TIMEOUT,
        )
    except requests.RequestException:
        raise DetectorError("Could not reach the AssetFeed API.") from None
    if not response.ok:
        raise DetectorError(_STATUS.get(response.status_code, f"AssetFeed API error ({response.status_code})."))
    try:
        data = response.json().get("data")
    except (ValueError, AttributeError):
        data = None
    if not isinstance(data, dict) or "status" not in data:
        raise DetectorError("The AssetFeed API answered without a result.")
    status = data["status"]
    if status == "too_short":
        raise DetectorError(f"The detector needs at least {MIN_WORDS} words.")
    if status == "unsupported_language":
        raise DetectorError("The detector supports English text only.")
    if status != "ok":
        raise DetectorError(f"The detector could not score this text ({status}).")
    return data
