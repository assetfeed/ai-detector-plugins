from cms.models import PageContent
from cms.toolbar_base import CMSToolbar
from cms.toolbar_pool import toolbar_pool
from django.urls import reverse


@toolbar_pool.register
class AIDetectorToolbar(CMSToolbar):
    """A button for staff who can change the page being edited. It opens the check in a modal."""

    def populate(self):
        obj = self.toolbar.get_object()
        user = self.request.user
        if not isinstance(obj, PageContent) or not user.is_staff or not obj.page.has_change_permission(user):
            return
        self.toolbar.add_modal_button(
            "Check for AI writing",
            reverse("djangocms_ai_detector_check", args=[obj.pk]),
            side=self.toolbar.RIGHT,
            on_close=None,
        )
