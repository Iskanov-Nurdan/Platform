import pytest
from rest_framework import serializers

from ai.registry import register_template
from ai.templates.common import doc, h, p
from billing.models import Plan
from generators import registry


class EchoParams(serializers.Serializer):
    topic = serializers.CharField(max_length=200)
    count = serializers.IntegerField(min_value=1, max_value=5, default=1)
    level = serializers.ChoiceField(choices=["a", "b"], required=False)


def echo_template(req):
    word = req.parameters["topic"] if req.language == "ky" else req.parameters["topic"].upper()
    return {
        "content": doc(
            h(2, "Биринчи", section="one"),
            p(f"{word} {req.mode}"),
            h(2, "Экинчи", section="two"),
            p(f"two {word}"),
        ),
        "meta": {"warnings": []},
    }


FLAKY = {"fails_left": 0}


def flaky_template(req):
    from ai.base import ProviderError

    if FLAKY["fails_left"] > 0:
        FLAKY["fails_left"] -= 1
        raise ProviderError("temporary", retryable=True)
    return echo_template(req)


@pytest.fixture(autouse=True)
def echo_type(db):
    registry.register(
        registry.GeneratorType(
            code="echo", doc_type="custom", params_serializer=EchoParams,
            build_title=lambda params, lang: f"Echo: {params['topic']}", prompt_version="echo-v1",
        )
    )
    registry.register(
        registry.GeneratorType(
            code="flaky", doc_type="custom", params_serializer=EchoParams,
            build_title=lambda params, lang: "Flaky", prompt_version="flaky-v1",
        )
    )
    register_template("echo", echo_template)
    register_template("flaky", flaky_template)
    Plan.objects.update(allowed_generators=["echo", "flaky", "ktp", "umk", "syllabus", "lesson_plan", "presentation", "test"])
    yield
