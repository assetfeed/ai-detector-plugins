from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("ai-detector/", include("djangocms_ai_detector.urls")),
    path("", include("cms.urls")),
]
