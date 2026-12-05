"""Collect the text of a page: rich text and text blocks, one line per block."""

import html as html_lib
import re

from django.db.models import TextField
from wagtail import blocks
from wagtail.fields import RichTextField, StreamField
from wagtail.rich_text import RichText

_BREAK = re.compile(r"<\s*(?:br\s*/?|/(?:p|h[1-6]|li|blockquote|div|pre|tr))\s*>", re.I)
_TAG = re.compile(r"<[^>]+>")
_SKIP = {"search_description"}


def _clean(line):
    return " ".join(line.split())


def html_lines(html):
    plain = html_lib.unescape(_TAG.sub("", _BREAK.sub("\n", html or "")))
    return [_clean(line) for line in plain.split("\n") if line.strip()]


def _plain_lines(value):
    return [_clean(line) for line in str(value or "").split("\n") if line.strip()]


def _block_lines(block, value):
    if isinstance(block, blocks.RichTextBlock):
        yield from html_lines(value.source if isinstance(value, RichText) else value)
    elif isinstance(block, (blocks.CharBlock, blocks.TextBlock)):
        yield from _plain_lines(value)
    elif isinstance(block, blocks.StreamBlock):
        for child in value:
            yield from _block_lines(child.block, child.value)
    elif isinstance(block, blocks.StructBlock):
        for name, child in block.child_blocks.items():
            yield from _block_lines(child, value.get(name))
    elif isinstance(block, blocks.ListBlock):
        for item in value:
            yield from _block_lines(block.child_block, item)


def page_lines(page):
    """Lines from RichTextField, TextField and StreamField fields (titles and slugs are left out)."""
    lines = []
    for field in page._meta.get_fields():
        if isinstance(field, StreamField):
            lines.extend(_block_lines(field.stream_block, getattr(page, field.name)))
        elif isinstance(field, RichTextField):
            lines.extend(html_lines(getattr(page, field.name)))
        elif isinstance(field, TextField) and field.editable and field.name not in _SKIP:  # not url_path
            lines.extend(_plain_lines(getattr(page, field.name)))
    return lines
