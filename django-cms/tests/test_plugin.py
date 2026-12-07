from unittest import mock

import pytest
import requests
from cms.api import add_plugin, create_page
from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from djangocms_ai_detector import client
from djangocms_ai_detector.text import page_content_lines

WORDS = " ".join(["word"] * 60)
ANSWER = {
    "data": {
        "status": "ok",
        "words": 120,
        "ai_fraction": 0.5,
        "unsure_fraction": 0.1,
        "verdict": "UNSURE",
        "windows": [
            {"paragraphs": [0], "words": 60, "score": 0.02, "verdict": "HUMAN"},
            {"paragraphs": [1, 2], "words": 60, "score": 0.93, "verdict": "AI"},
        ],
    }
}


def fake_response(status=200, body=None):
    response = mock.Mock(status_code=status, ok=status < 400)
    response.json.return_value = body if body is not None else {}
    return response


@pytest.fixture
def admin(db):
    return get_user_model().objects.create_superuser("a", "a@example.com", "pw")


@pytest.fixture
def page_content(admin, db):
    page = create_page("T", "page.html", "en", created_by=admin)
    content = page.get_admin_content("en")
    placeholder = content.get_placeholders().get(slot="content")
    add_plugin(placeholder, "TextPlugin", "en", body="<p>Human <b>intro</b> &amp; more</p>")
    add_plugin(placeholder, "TextPlugin", "en", body="<p>AI one</p><p>AI two</p>")
    return content


def url(content):
    return reverse("djangocms_ai_detector_check", args=[content.pk])


def test_page_content_lines(page_content):
    assert page_content_lines(page_content) == ["Human intro & more", "AI one", "AI two"]


def test_check_text_posts_key_text_and_user_agent():
    with mock.patch.object(client.requests, "post", return_value=fake_response(200, ANSWER)) as post:
        assert client.check_text(WORDS)["verdict"] == "UNSURE"
    args, kwargs = post.call_args
    assert args[0] == "https://api.assetfeed.com/api/v1/ai-detector/checks"
    assert kwargs["json"] == {"text": WORDS}
    assert kwargs["headers"]["Authorization"] == "Bearer test-key"
    assert kwargs["headers"]["User-Agent"].startswith("assetfeed-djangocms-ai-detector/")


@pytest.mark.parametrize(
    "response,message",
    [
        (fake_response(401), "rejected the API key"),
        (fake_response(402), "credits"),
        (fake_response(429), "rate limit"),
        (fake_response(500), "(500)"),
        (fake_response(200, {"data": {"status": "unsupported_language"}}), "English"),
        (fake_response(200, {}), "without a result"),
    ],
)
def test_api_errors(response, message):
    with mock.patch.object(client.requests, "post", return_value=response):
        with pytest.raises(client.DetectorError, match=message):
            client.check_text(WORDS)


def test_transport_error_hides_details():
    with mock.patch.object(client.requests, "post", side_effect=requests.ConnectionError("boom test-key")):
        with pytest.raises(client.DetectorError) as exc:
            client.check_text(WORDS)
    assert "test-key" not in str(exc.value)


def test_word_limits_and_missing_key(settings, monkeypatch):
    with mock.patch.object(client.requests, "post") as post:
        with pytest.raises(client.DetectorError, match="at least 50"):
            client.check_text("too short")
        with pytest.raises(client.DetectorError, match="up to 30000"):
            client.check_text("w " * 30001)
        settings.ASSETFEED_API_KEY = ""
        monkeypatch.delenv("ASSETFEED_API_KEY", raising=False)
        with pytest.raises(client.DetectorError, match="ASSETFEED_API_KEY"):
            client.check_text(WORDS)
        post.assert_not_called()


def test_env_key(settings, monkeypatch):
    settings.ASSETFEED_API_KEY = ""
    monkeypatch.setenv("ASSETFEED_API_KEY", "from-env")
    assert client.get_api_key() == "from-env"


def test_get_does_not_call_api(client, admin, page_content):
    client.force_login(admin)
    with mock.patch("djangocms_ai_detector.client.requests.post") as post:
        response = client.get(url(page_content))
    assert response.status_code == 200
    post.assert_not_called()


def test_post_shows_report_and_leaves_plugins_unchanged(client, admin, page_content):
    client.force_login(admin)
    placeholder = page_content.get_placeholders().get(slot="content")
    add_plugin(placeholder, "TextPlugin", "en", body=f"<p>{WORDS}</p>")
    before = page_content_lines(page_content)
    with mock.patch("djangocms_ai_detector.client.requests.post", return_value=fake_response(200, ANSWER)) as post:
        response = client.post(url(page_content))
    html = response.content.decode()
    assert "50% of the text reads as AI-written" in html
    assert "Likely AI" in html and "AI one AI two" in html
    assert "Likely human" not in html
    assert post.call_args.kwargs["json"]["text"] == "\n".join(before)
    assert page_content_lines(page_content) == before


def test_post_error_is_shown(client, admin, page_content):
    client.force_login(admin)
    response = client.post(url(page_content))
    assert "at least 50" in response.content.decode()


def test_post_requires_csrf_token(admin, page_content):
    strict = Client(enforce_csrf_checks=True)
    strict.force_login(admin)
    with mock.patch("djangocms_ai_detector.client.requests.post") as post:
        assert strict.post(url(page_content)).status_code == 403
    post.assert_not_called()


def test_staff_only(client, page_content, db):
    anon = client.get(url(page_content))
    assert anon.status_code == 403
    plain = get_user_model().objects.create_user("p", "p@example.com", "pw")
    client.force_login(plain)
    assert client.get(url(page_content)).status_code == 403
    staff = get_user_model().objects.create_user("s", "s@example.com", "pw", is_staff=True)  # staff, no page rights
    client.force_login(staff)
    assert client.post(url(page_content)).status_code == 403


def test_toolbar_button_for_editor_only(client, admin, page_content):
    page_url = page_content.page.get_absolute_url("en")
    client.force_login(admin)
    html = client.get(page_url + "?edit").content.decode()
    assert url(page_content) in html
    plain = get_user_model().objects.create_user("p", "p@example.com", "pw", is_staff=True)
    client.force_login(plain)
    assert url(page_content) not in client.get(page_url + "?edit").content.decode()
