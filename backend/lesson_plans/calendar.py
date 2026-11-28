"""Calendar-plan topics: parsing pasted plans and collecting the topics a teacher can pick for a lesson."""
import re

from django.db.models import Q

from documents.models import Document
from generators.models import GenerationJob

from .models import CalendarPlan

MAX_TOPICS = 200
_ROMAN = {"i": 1, "ii": 2, "iii": 3, "iv": 4}
# "1-чейрек", "I чейрек", "2 четверть", "III четверть", "Чейрек 3"
_QUARTER = re.compile(
    r"^\s*(?:(\d|iv|i{1,3})\s*[-–.]?\s*(?:чейрек|четверть)|(?:чейрек|четверть)\s*(\d|iv|i{1,3}))\s*(?:[(\[][^)\]]*[)\]])?\s*[:.]?\s*$", re.I
)
_HOURS = re.compile(r"\s*[(\[]?\s*(\d{1,2})\s*(?:саат|ч\.?|час(?:а|ов)?)\s*[)\]]?\s*$", re.I)
_BULLET = re.compile(r"^\s*(?:[-•*·]|\d{1,3}\s*[.)]|§\s*\d+\.?)\s*")


def _quarter_of(line: str) -> int | None:
    if len(line) > 40:
        return None
    m = _QUARTER.match(line)
    if not m:
        return None
    raw = (m.group(1) or m.group(2)).lower()
    q = int(raw) if raw.isdigit() else _ROMAN[raw]
    return q if 1 <= q <= 4 else None


def parse_topics(text: str) -> list[dict]:
    """One topic per line; "2-чейрек" / "II четверть" lines start a quarter; "(2 саат)" at the end sets hours."""
    out, quarter = [], None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        q = _quarter_of(line)
        if q is not None:
            quarter = q
            continue
        hours = None
        m = _HOURS.search(line)
        if m:
            hours = int(m.group(1))
            line = line[: m.start()]
        # rows copied from a table (tab / ";" separated): take the longest cell as the topic,
        # a short number cell as hours
        cells = [c.strip() for c in re.split(r"\t|;", line) if c.strip()]
        if len(cells) > 1:
            if hours is None:
                nums = [c for c in cells[1:] if c.isdigit() and int(c) <= 20]
                hours = int(nums[0]) if nums else None
            line = max(cells, key=len)
        title = _BULLET.sub("", line).strip(" .-–")
        if len(title) < 2 or title.isdigit():
            continue
        item = {"title": title[:200]}
        if quarter:
            item["quarter"] = quarter
        if hours:
            item["hours"] = hours
        out.append(item)
        if len(out) >= MAX_TOPICS:
            break
    return out


def normalize_topics(items) -> list[dict]:
    out = []
    for it in items if isinstance(items, list) else []:
        if isinstance(it, str):
            it = {"title": it}
        if not isinstance(it, dict) or not str(it.get("title", "")).strip():
            continue
        row = {"title": str(it["title"]).strip()[:200]}
        for k in ("quarter", "hours"):
            try:
                v = int(it.get(k) or 0)
            except (TypeError, ValueError):
                v = 0
            if v > 0:
                row[k] = v
        out.append(row)
    return out[:MAX_TOPICS]


def _same(a: str, b: str) -> bool:
    return a.strip().casefold() == b.strip().casefold()


def _cell_text(cell: dict) -> str:
    return " ".join(t.get("text", "") for p in cell.get("content", []) for t in p.get("content", []) or []).strip()


def _ktp_plans(user, grade: str, subject: str | None):
    """The teacher's own generated КТП documents: topic and hours columns of the plan table."""
    jobs = (GenerationJob.objects.filter(owner=user, generator_type="ktp", status="completed", document__isnull=False)
            .order_by("-created_at")[:30])
    seen_docs = set()
    for job in jobs:
        prm = job.parameters or {}
        if str(prm.get("grade", "")).strip() != grade or job.document_id in seen_docs:
            continue
        if subject and not _same(str(prm.get("subject", "")), subject):
            continue
        seen_docs.add(job.document_id)
        doc = Document.objects.filter(pk=job.document_id, owner=user, is_deleted=False).first()
        if not doc:
            continue
        table = next((n for n in doc.content.get("content", []) if n.get("type") == "table"), None)
        topics = []
        for row in (table or {}).get("content", [])[1:]:
            cells = row.get("content", [])
            if len(cells) < 3:
                continue
            title, hours = _cell_text(cells[1]), _cell_text(cells[2])
            if title:
                topics.append({"title": title, **({"hours": int(hours)} if hours.isdigit() else {})})
        if topics:
            yield {"id": f"ktp:{doc.id}", "source": "ktp", "title": doc.title, "subject": str(prm.get("subject", "")),
                   "grade": grade, "editable": False, "topics": topics}


def plans_for(user, grade: str, subject: str | None = None) -> list[dict]:
    out = []
    for plan in CalendarPlan.objects.filter(Q(owner=user) | Q(owner__isnull=True), grade=grade):
        if subject and not _same(plan.subject, subject):
            continue
        out.append({"id": str(plan.id), "source": "own" if plan.owner_id else "shared",
                    "title": f"{plan.subject}, {plan.grade}" + (f" ({plan.academic_year})" if plan.academic_year else ""),
                    "subject": plan.subject, "grade": plan.grade, "editable": plan.owner_id == user.id,
                    "language": plan.language, "topics": plan.topics or []})
    out += list(_ktp_plans(user, grade, subject))
    order = {"own": 0, "ktp": 1, "shared": 2}
    return sorted(out, key=lambda p: (p["subject"].casefold(), order[p["source"]]))


def subjects_for(user, grade: str) -> list[str]:
    seen: dict[str, str] = {}
    for p in plans_for(user, grade):
        if p["subject"]:
            seen.setdefault(p["subject"].casefold(), p["subject"])
    return sorted(seen.values(), key=str.casefold)
