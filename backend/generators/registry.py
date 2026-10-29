from dataclasses import dataclass, field
from typing import Callable

from rest_framework import serializers

from documents.validators import validate_content


class InvalidResult(Exception):
    pass


def splice_section(previous: dict, new: dict, section: str) -> dict:
    """Replace the block that starts at heading[attrs.section == section] in previous with the same block from new."""

    def bounds(nodes):
        start = next(
            (i for i, n in enumerate(nodes) if n.get("type") == "heading" and n.get("attrs", {}).get("section") == section),
            None,
        )
        if start is None:
            return None
        level = nodes[start]["attrs"].get("level", 1)
        end = next(
            (j for j in range(start + 1, len(nodes))
             if nodes[j].get("type") == "heading" and nodes[j].get("attrs", {}).get("level", 1) <= level),
            len(nodes),
        )
        return start, end

    old_nodes, new_nodes = previous.get("content", []), new.get("content", [])
    ob, nb = bounds(old_nodes), bounds(new_nodes)
    if ob is None or nb is None:
        raise InvalidResult(f"section {section!r} not found")
    return {**previous, "content": old_nodes[: ob[0]] + new_nodes[nb[0] : nb[1]] + old_nodes[ob[1] :]}


def default_postprocess(gt: "GeneratorType", result: dict, params: dict, ctx: dict) -> dict:
    content = result.get("content")
    if not isinstance(content, dict):
        raise InvalidResult("result has no content")
    if ctx.get("section") and ctx.get("previous"):
        content = splice_section(ctx["previous"], content, ctx["section"])
    try:
        validate_content(gt.doc_type, content)
    except Exception as e:  # rest_framework ValidationError
        raise InvalidResult(str(e)) from e
    return {"content": content, "meta": result.get("meta") or {}}


@dataclass
class GeneratorType:
    code: str
    doc_type: str
    params_serializer: type[serializers.Serializer]
    build_title: Callable[[dict, str], str]
    prompt_version: str
    postprocess: Callable[["GeneratorType", dict, dict, dict], dict] = field(default=default_postprocess)


_types: dict[str, GeneratorType] = {}


def register(gt: GeneratorType) -> None:
    _types[gt.code] = gt


def get(code: str) -> GeneratorType:
    return _types[code]


def all_types() -> list[GeneratorType]:
    return list(_types.values())


def fields_schema(serializer_cls: type[serializers.Serializer]) -> list[dict]:
    out = []
    for name, f in serializer_cls().fields.items():
        if f.read_only:
            continue
        item = {"name": name, "required": f.required, "label": str(f.label or name)}
        if isinstance(f, serializers.MultipleChoiceField):
            item.update(type="multichoice", choices=list(f.choices))
        elif isinstance(f, serializers.ChoiceField):
            item.update(type="choice", choices=list(f.choices))
        elif isinstance(f, serializers.BooleanField):
            item["type"] = "boolean"
        elif isinstance(f, serializers.IntegerField):
            item.update(type="integer", min=f.min_value, max=f.max_value)
        elif isinstance(f, serializers.DateField):
            item["type"] = "date"
        elif isinstance(f, serializers.ListField):
            child = f.child
            item.update(type="list", max=f.max_length)
            if isinstance(child, serializers.ChoiceField):
                item.update(type="multichoice", choices=list(child.choices))
        elif isinstance(f, (serializers.DictField, serializers.JSONField)):
            item["type"] = "object"
        elif isinstance(f, serializers.CharField):
            item.update(type="text" if (f.max_length or 0) > 300 or f.max_length is None else "string", max=f.max_length)
        else:
            item["type"] = "string"
        default = f.default
        if default is not serializers.empty and not callable(default):
            item["default"] = default
        out.append(item)
    return out
