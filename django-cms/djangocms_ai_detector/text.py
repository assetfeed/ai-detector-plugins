"""Collect the text of a page: the text fields of its plugins, one line per block."""

import html as html_lib
import re

from django.db.models import TextField

_BREAK = re.compile(r"<\s*(?:br\s*/?|/(?:p|h[1-6]|li|blockquote|div|pre|tr))\s*>", re.I)
_TAG = re.compile(r"<[^>]+>")


def _clean(line):
    return " ".join(line.split())


def html_lines(html):
    plain = html_lib.unescape(_TAG.sub("", _BREAK.sub("\n", html or "")))
    return [_clean(line) for line in plain.split("\n") if line.strip()]


def _plain_lines(value):
    return [_clean(line) for line in str(value or "").split("\n") if line.strip()]


def plugin_lines(instance):
    """Lines from the TextFields a plugin model adds itself. `body` (django CMS Text) is HTML."""
    lines = []
    for field in instance._meta.local_fields:
        if isinstance(field, TextField) and field.editable:
            value = getattr(instance, field.name)
            lines.extend(html_lines(value) if field.name == "body" else _plain_lines(value))
    return lines


def page_content_lines(page_content):
    """Lines from every plugin of a PageContent, placeholder by placeholder, in tree order."""
    lines = []
    for placeholder in page_content.get_placeholders():
        for plugin in placeholder.get_plugins(page_content.language):
            instance, _ = plugin.get_plugin_instance()
            if instance is not None:
                lines.extend(plugin_lines(instance))
    return lines
