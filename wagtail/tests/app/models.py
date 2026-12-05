from wagtail import blocks
from wagtail.fields import RichTextField, StreamField
from wagtail.models import Page


class ArticlePage(Page):
    intro = RichTextField(blank=True)
    body = StreamField(
        [
            ("paragraph", blocks.RichTextBlock()),
            ("quote", blocks.StructBlock([("text", blocks.TextBlock()), ("who", blocks.CharBlock())])),
            ("points", blocks.ListBlock(blocks.CharBlock())),
        ],
        blank=True,
    )
