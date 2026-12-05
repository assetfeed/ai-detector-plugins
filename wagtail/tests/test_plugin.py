import json
from unittest import mock

import pytest
import requests
from django.contrib.auth import get_user_model
from django.urls import reverse
from wagtail.models import Page

from tests.app.models import ArticlePage
from wagtail_ai_detector import client
from wagtail_ai_detector.text import page_lines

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
def article(db):
    root = Page.get_first_root_node()
    page = ArticlePage(
        title="T",
        slug="t",
        intro="<p>Human <b>intro</b> &amp; more</p>",
        body=json.dumps(
            [
                {"type": "paragraph", "value": "<p>AI one</p><p>AI two</p>"},
                {"type": "quote", "value": {"text": "Quoted", "who": "Someone"}},
                {"type": "points", "value": ["a", "b"]},
            ]
        ),
    )
    root.add_child(instance=page)
    page.save_revision()
    return page


@pytest.fixture
def admin(db):
    return get_user_model().objects.create_superuser("a", "a@example.com", "pw")


def test_page_lines(article):
    page = ArticlePage.objects.get(id=article.id)
    assert page_lines(page) == ["Human intro & more", "AI one", "AI two", "Quoted", "Someone", "a", "b"]


def test_check_text_posts_key_and_text():
    with mock.patch.object(client.requests, "post", return_value=fake_response(200, ANSWER)) as post:
        assert client.check_text(WORDS)["verdict"] == "UNSURE"
    args, kwargs = post.call_args
    assert args[0] == "https://api.assetfeed.com/api/v1/ai-detector/checks"
    assert kwargs["json"] == {"text": WORDS}
    assert kwargs["headers"]["Authorization"] == "Bearer test-key"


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


def test_get_does_not_call_api(client, admin, article):
    client.force_login(admin)
    with mock.patch("wagtail_ai_detector.client.requests.post") as post:
        response = client.get(reverse("wagtail_ai_detector_check", args=[article.id]))
    assert response.status_code == 200
    post.assert_not_called()


def test_post_shows_report_and_leaves_page_unchanged(client, admin, article):
    client.force_login(admin)
    revisions = article.revisions.count()
    long_intro = WORDS
    article.intro = f"<p>{long_intro}</p>"
    article.save_revision()  # latest draft is what gets checked
    with mock.patch("wagtail_ai_detector.client.requests.post", return_value=fake_response(200, ANSWER)) as post:
        response = client.post(reverse("wagtail_ai_detector_check", args=[article.id]))
    html = response.content.decode()
    assert "50% of the text reads as AI-written" in html
    assert "Likely AI" in html and "AI one AI two" in html
    assert "Likely human" not in html
    assert post.call_args.kwargs["json"]["text"].startswith(long_intro)
    assert ArticlePage.objects.get(id=article.id).intro == "<p>Human <b>intro</b> &amp; more</p>"
    assert article.revisions.count() == revisions + 1


def test_post_error_is_shown(client, admin, article):
    client.force_login(admin)
    response = client.post(reverse("wagtail_ai_detector_check", args=[article.id]))
    assert "needs at least 50" in response.content.decode()


def test_requires_edit_permission(client, article, db):
    user = get_user_model().objects.create_user("e", "e@example.com", "pw")
    from django.contrib.auth.models import Permission

    user.user_permissions.add(Permission.objects.get(codename="access_admin"))
    client.force_login(user)
    assert client.get(reverse("wagtail_ai_detector_check", args=[article.id])).status_code in (302, 403)


def test_button_in_page_listing(client, admin, article):
    client.force_login(admin)
    response = client.get(reverse("wagtailadmin_explore", args=[article.get_parent().id]))
    assert reverse("wagtail_ai_detector_check", args=[article.id]) in response.content.decode()
