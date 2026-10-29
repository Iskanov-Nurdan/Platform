import pytest

from generators.tests.helpers import generate

pytestmark = pytest.mark.django_db

P = {"topic": "Суу айлануусу", "subject": "География", "audience": "6-класс", "slides_count": 8, "style": "simple"}


def test_slide_count_matches(auth):
    d = generate(auth, "presentation", P)
    c = d.content
    assert c["type"] == "presentation" and c["style"] == "simple" and c["color_scheme"] == "blue"
    assert len(c["slides"]) == 8
    assert c["slides"][0]["layout"] == "title"
    assert len({s["id"] for s in c["slides"]}) == 8


def test_style_controls_layouts(auth):
    simple = generate(auth, "presentation", {**P, "slides_count": 12})
    assert {s["layout"] for s in simple.content["slides"]} <= {"title", "bullets"}
    medium = generate(auth, "presentation", {**P, "slides_count": 12, "style": "medium"})
    assert {"table", "two_column"} & {s["layout"] for s in medium.content["slides"]}
    creative = generate(auth, "presentation", {**P, "slides_count": 12, "style": "creative"})
    assert {"quote", "section"} & {s["layout"] for s in creative.content["slides"]}


def test_notes_present_only_when_requested(auth):
    without = generate(auth, "presentation", P)
    assert all(s["notes"] == "" for s in without.content["slides"])
    with_notes = generate(auth, "presentation", {**P, "speaker_notes": True})
    assert all(s["notes"] for s in with_notes.content["slides"])


def test_regenerate_single_slide_keeps_others(auth):
    d = generate(auth, "presentation", P)
    c = d.content
    c["slides"][1]["title"] = "Мугалим өзгөрттү"
    target = c["slides"][3]
    target["title"] = "will be replaced"
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": c}, format="json")
    r = auth.post(f"/api/v1/documents/{d.id}/regenerate/", {"section": target["id"]}, format="json")
    assert r.status_code == 202
    d.refresh_from_db()
    slides = d.content["slides"]
    assert len(slides) == 8
    assert slides[1]["title"] == "Мугалим өзгөрттү"
    assert slides[3]["id"] == target["id"]
    assert slides[3]["title"] != "will be replaced"


def test_patch_invalid_presentation_400(auth):
    d = generate(auth, "presentation", P)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"content": {"type": "presentation", "slides": [{"layout": "weird"}]}}, format="json")
    assert r.status_code == 400


def test_slides_count_bounds_400(auth):
    r = auth.post("/api/v1/generation-jobs/", {"generator_type": "presentation", "language": "ky", "parameters": {**P, "slides_count": 3}}, format="json")
    assert r.status_code == 400
