from django.urls import path

from . import views

urlpatterns = [path("<int:page_content_id>/", views.check_page, name="djangocms_ai_detector_check")]
