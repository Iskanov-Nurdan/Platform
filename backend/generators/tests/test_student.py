import re

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from generators.tests.helpers import all_text, generate, headings, post

pytestmark = pytest.mark.django_db

SOURCE = (
    "Фотосинтез — бул өсүмдүктөрдүн жарыктын энергиясын колдонуп органикалык заттарды түзүү процесси. "
    "Фотосинтез жалбырактардагы хлоропласттарда жүрөт. Хлорофилл жарыкты сиңирет. "
    "Процесстин натыйжасында кычкылтек бөлүнүп чыгат. Кычкылтек тирүү организмдердин дем алуусу үчүн зарыл. "
    "Фотосинтезге көмүр кычкыл газы жана суу керек. Жарык көп болгондо фотосинтез тезирээк жүрөт.\n\n"
    "Өсүмдүктөр Жердеги тамак-аш чынжырынын негизи болуп саналат. Жаныбарлар өсүмдүктөр менен азыктанат. "
    "Ошондуктан фотосинтез бардык тиричилик үчүн маанилүү."
)


def sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]


@pytest.mark.parametrize("mode", ["brief", "detailed", "theses", "plan", "definitions", "oral", "by_sections"])
def test_summary_modes(auth, mode):
    d = generate(auth, "summary", {"source_text": SOURCE, "mode": mode})
    assert d.doc_type == "summary"
    assert len(all_text(d.content)) > 40


def test_summary_adds_no_new_sentences(auth):
    d = generate(auth, "summary", {"source_text": SOURCE, "mode": "detailed"})
    src = set(sentences(SOURCE))
    body = [n for n in d.content["content"] if n["type"] in ("paragraph", "bulletList", "orderedList") and not (n.get("attrs") or {}).get("service")]
    produced = []
    for n in body:
        for s in sentences(all_text(n)):
            produced.append(s)
    assert produced, "expected sentences from the source"
    assert all(s in src for s in produced), [s for s in produced if s not in src]


def test_summary_brief_is_shorter_than_source(auth):
    d = generate(auth, "summary", {"source_text": SOURCE, "mode": "brief"})
    assert len(all_text(d.content)) < len(SOURCE)


def test_summary_definitions_pick_definition_sentences(auth):
    text = all_text(generate(auth, "summary", {"source_text": SOURCE, "mode": "definitions"}).content)
    assert "Фотосинтез — бул" in text


def test_summary_from_upload(auth):
    up = auth.post("/api/v1/uploads/", {"file": SimpleUploadedFile("s.txt", SOURCE.encode(), content_type="text/plain")}, format="multipart").json()
    d = generate(auth, "summary", {"source_upload_id": up["id"], "mode": "theses"})
    out = all_text(d.content)
    assert sum(sent in out for sent in sentences(SOURCE)) >= 3


def test_summary_requires_source(auth):
    assert post(auth, "summary", {"mode": "brief"}).status_code == 400


def test_summary_rejects_other_users_upload(auth, make_user, api):
    up = auth.post("/api/v1/uploads/", {"file": SimpleUploadedFile("s.txt", SOURCE.encode(), content_type="text/plain")}, format="multipart").json()
    api.force_authenticate(make_user(email="x@example.com"))
    r = post(api, "summary", {"source_upload_id": up["id"], "mode": "brief"})
    assert r.status_code == 400


def test_referat_bibliography_only_from_user_sources(auth):
    src = ["Асанов А. Кыргызстандын тарыхы. 2015", "Петров П. Экология. 2019"]
    d = generate(auth, "referat", {"topic": "Экология", "subject": "Биология", "sources": src}, language="ru")
    nodes = d.content["content"]
    i = next(k for k, n in enumerate(nodes) if (n.get("attrs") or {}).get("section") == "literature")
    lit = nodes[i + 1]
    assert lit["type"] == "orderedList"
    assert [all_text(li) for li in lit["content"]] == src


def test_referat_without_sources_asks_to_add(auth):
    d = generate(auth, "referat", {"topic": "Экология", "subject": "Биология"}, language="ru")
    assert "Добавьте источники" in all_text(d.content)


def test_referat_structure(auth):
    d = generate(auth, "referat", {"topic": "Экология", "subject": "Биология"}, language="ru")
    secs = [(h.get("attrs") or {}).get("section") for h in headings(d.content)]
    for s in ("title_page", "contents", "introduction", "chapter-1", "conclusion", "literature", "appendix"):
        assert s in secs


def test_srs_structure(auth):
    d = generate(auth, "srs", {"topic": "Санарип билим", "subject": "Педагогика"}, language="ru")
    secs = [(h.get("attrs") or {}).get("section") for h in headings(d.content)]
    assert {"plan", "goals", "structure", "content", "conclusions", "sources"} <= set(secs)


def test_business_templates_list_has_10_with_examples(auth):
    r = auth.get("/api/v1/business-templates/")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 10
    for tpl in data:
        assert tpl["explanation_ky"] and tpl["explanation_ru"] and tpl["example_ru"] and tpl["fields"]


def test_business_doc_fills_fields(auth):
    d = generate(auth, "business_doc", {"template": "application", "fields": {"full_name": "Асанова Айгүл", "addressee": "Директорго", "request": "өргүү берүүнү"}})
    text = all_text(d.content)
    assert "Асанова Айгүл" in text and "өргүү берүүнү" in text


def test_business_doc_missing_required_field_400(auth):
    assert post(auth, "business_doc", {"template": "application", "fields": {}}).status_code == 400


def test_speech_timing_sums_to_duration(auth):
    d = generate(auth, "speech", {"topic": "Медиа сабаттуулук", "duration_minutes": 7, "kind": "report"}, language="ru")
    nodes = d.content["content"]
    i = next(k for k, n in enumerate(nodes) if (n.get("attrs") or {}).get("section") == "timing")
    tbl = next(n for n in nodes[i:] if n["type"] == "table")
    minutes = [int(all_text(r["content"][1]).split()[0]) for r in tbl["content"][1:]]
    assert sum(minutes) == 7
