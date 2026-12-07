from cms.models import PageContent
from django.core.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404, render
from django.views.decorators.http import require_http_methods

from .client import DetectorError, check_text
from .text import page_content_lines

LABELS = {"AI": "Likely AI", "UNSURE": "Unsure", "HUMAN": "Likely human"}
EXCERPT = 400


def build_report(lines, data):
    """Turn the detector answer into what the template shows. Windows name the lines they cover."""
    passages = []
    for window in data.get("windows") or []:
        verdict = str(window.get("verdict") or "").upper()  # the API documents "AI, human or unsure"; accept any case
        if verdict not in ("AI", "UNSURE"):
            continue
        covered = [lines[i] for i in window.get("paragraphs") or [] if isinstance(i, int) and 0 <= i < len(lines)]
        excerpt = " ".join(covered)
        if len(excerpt) > EXCERPT:
            excerpt = excerpt[:EXCERPT].rsplit(" ", 1)[0] + "…"
        passages.append(
            {
                "label": LABELS[verdict],
                "verdict": verdict,
                "words": window.get("words"),
                "score": round(float(window.get("score") or 0) * 100),
                "excerpt": excerpt,
            }
        )
    return {
        "share": round(float(data.get("ai_fraction") or 0) * 100),
        "unsure": round(float(data.get("unsure_fraction") or 0) * 100),
        "verdict": LABELS.get(str(data.get("verdict") or "").upper(), data.get("verdict")),
        "words": data.get("words"),
        "passages": passages,
    }


@require_http_methods(["GET", "POST"])  # CSRF is enforced by the middleware; a check spends credits, so never on GET
def check_page(request, page_content_id):
    user = request.user
    if not (user.is_authenticated and user.is_staff):
        raise PermissionDenied
    page_content = get_object_or_404(PageContent._base_manager, pk=page_content_id)
    if not page_content.page.has_change_permission(user):
        raise PermissionDenied
    context = {"page_content": page_content, "report": None, "error": None}
    if request.method == "POST":
        lines = page_content_lines(page_content)
        try:
            context["report"] = build_report(lines, check_text("\n".join(lines)))
        except DetectorError as exc:
            context["error"] = str(exc)
    return render(request, "djangocms_ai_detector/check.html", context)
