import json

from documents.models import Document

URL = "/api/v1/generation-jobs/"


def generate(client, generator_type, params, language="ky"):
    r = client.post(URL, {"generator_type": generator_type, "language": language, "parameters": params}, format="json")
    assert r.status_code == 202, r.content
    job = client.get(URL + r.json()["id"] + "/").json()
    assert job["status"] == "completed", job
    return Document.objects.get(id=job["document_id"])


def post(client, generator_type, params, language="ky"):
    return client.post(URL, {"generator_type": generator_type, "language": language, "parameters": params}, format="json")


def all_text(content) -> str:
    out = []

    def walk(n):
        if isinstance(n, dict):
            if n.get("type") == "text":
                out.append(n["text"])
            for v in n.values():
                walk(v)
        elif isinstance(n, list):
            for v in n:
                walk(v)

    walk(content)
    return " ".join(out)


def find_table(content):
    return next(n for n in content["content"] if n["type"] == "table")


def table_rows(tbl):
    def cell_text(c):
        return all_text(c)

    return [[cell_text(c) for c in row["content"]] for row in tbl["content"]]


def headings(content, level=2):
    return [n for n in content["content"] if n["type"] == "heading" and n["attrs"]["level"] == level]
