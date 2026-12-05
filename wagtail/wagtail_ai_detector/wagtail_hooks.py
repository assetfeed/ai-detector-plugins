from django.urls import path, reverse
from wagtail import hooks
from wagtail.admin.widgets import Button

from . import views


@hooks.register("register_admin_urls")
def register_urls():
    return [path("ai-detector/pages/<int:page_id>/", views.check_page, name="wagtail_ai_detector_check")]


def _button(page, user, priority):
    if page.permissions_for_user(user).can_edit():
        yield Button(
            "Check for AI writing",
            reverse("wagtail_ai_detector_check", args=[page.id]),
            icon_name="search",
            priority=priority,
        )


@hooks.register("register_page_header_buttons")
def header_buttons(page, user, view_name, next_url=None):
    yield from _button(page, user, 66)


@hooks.register("register_page_listing_buttons")
def listing_buttons(page, user, next_url=None):
    yield from _button(page, user, 66)
