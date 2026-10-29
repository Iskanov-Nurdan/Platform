import pytest
from django.core.exceptions import ImproperlyConfigured

from ai.base import GenerationRequest, ProviderError
from ai.mock import MockProvider
from ai.registry import get_provider, register_template
from ai.templates.common import doc, h, ol, p, t, table, ul


def req(**kw):
    base = dict(generator_type="echo_t", language="ky", parameters={"topic": "Бөлчөктөр"}, prompt_version="v1")
    base.update(kw)
    return GenerationRequest(**base)


def test_get_provider_mock(settings):
    settings.AI_PROVIDER = "mock"
    assert isinstance(get_provider(), MockProvider)


def test_unknown_provider_raises(settings):
    settings.AI_PROVIDER = "nope"
    with pytest.raises(ImproperlyConfigured):
        get_provider()


def test_mock_uses_registered_template():
    register_template("echo_t", lambda r: {"echo": r.parameters["topic"], "lang": r.language})
    assert MockProvider().generate(req()) == {"echo": "Бөлчөктөр", "lang": "ky"}


def test_mock_unknown_generator_raises_non_retryable():
    with pytest.raises(ProviderError) as e:
        MockProvider().generate(req(generator_type="missing"))
    assert e.value.retryable is False


def test_mock_fail_topic_raises_provider_error():
    register_template("echo_t", lambda r: {})
    with pytest.raises(ProviderError) as e:
        MockProvider().generate(req(parameters={"topic": "__fail__"}))
    assert e.value.retryable is False


def test_doc_helpers_build_valid_prosemirror():
    d = doc(h(1, "Аталыш"), p("Текст"), ul(["a", "b"]), ol(["c"]), table(["A", "B"], [["1", "2"]]))
    assert d["type"] == "doc"
    kinds = [n["type"] for n in d["content"]]
    assert kinds == ["heading", "paragraph", "bulletList", "orderedList", "table"]
    assert d["content"][0]["attrs"]["level"] == 1
    tbl = d["content"][4]
    assert [c["type"] for c in tbl["content"][0]["content"]] == ["tableHeader", "tableHeader"]
    assert [c["type"] for c in tbl["content"][1]["content"]] == ["tableCell", "tableCell"]
    assert tbl["content"][1]["content"][0]["content"][0]["content"][0]["text"] == "1"


def test_empty_text_paragraph_has_no_empty_text_node():
    assert p("") == {"type": "paragraph"}


def test_t_picks_language():
    assert t("ky", "Сабак", "Урок") == "Сабак"
    assert t("ru", "Сабак", "Урок") == "Урок"
