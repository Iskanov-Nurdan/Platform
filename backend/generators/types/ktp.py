"""Календарно-тематический план (ТЗ §7.1). Hours and dates are computed deterministically, not by the AI."""
import re
from datetime import date, timedelta

from rest_framework import serializers

from ai.registry import register_template
from ai.templates import ktp as template
from ai.templates.common import apply_mode, disclaimer, doc, t, table

from .. import registry

WEEKDAY_PATTERNS = {1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4]}


class KtpParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс")
    academic_year = serializers.CharField(max_length=9, label="Учебный год")
    total_hours = serializers.IntegerField(min_value=1, max_value=500, label="Количество часов")
    lessons_per_week = serializers.IntegerField(min_value=1, max_value=10, label="Уроков в неделю")
    topics = serializers.ListField(child=serializers.CharField(max_length=200), max_length=60, required=False, default=list, label="Темы")
    goals = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Цели обучения")
    expected_results = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Ожидаемые результаты")
    start_date = serializers.DateField(required=False, label="Дата начала")
    end_date = serializers.DateField(required=False, label="Дата окончания")
    assessment_system = serializers.CharField(max_length=500, required=False, allow_blank=True, label="Система оценивания")
    extra_requirements = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Дополнительные требования")
    source_program = serializers.CharField(max_length=20000, required=False, allow_blank=True, label="Официальная программа (текст)")

    def validate_academic_year(self, v):
        m = re.fullmatch(r"(\d{4})-(\d{4})", v)
        if not m or int(m.group(2)) != int(m.group(1)) + 1:
            raise serializers.ValidationError("Формат: 2026-2027")
        return v

    def validate(self, attrs):
        s, e = attrs.get("start_date"), attrs.get("end_date")
        if s and e and e <= s:
            raise serializers.ValidationError({"end_date": "Дата окончания должна быть позже даты начала."})
        return attrs


def default_start(academic_year: str) -> date:
    d = date(int(academic_year[:4]), 9, 1)
    while d.weekday() > 4:
        d += timedelta(days=1)
    return d


def lesson_dates(start: date, lessons_per_week: int, count: int) -> list[date]:
    """Dates of the next `count` lessons; >5 lessons a week means several lessons on some days."""
    per_day = {wd: 0 for wd in range(5)}
    pattern = WEEKDAY_PATTERNS.get(lessons_per_week)
    if pattern is None:
        for i in range(lessons_per_week):
            per_day[i % 5] += 1
    else:
        for wd in pattern:
            per_day[wd] = 1
    out, d = [], start
    while len(out) < count:
        out.extend([d] * per_day.get(d.weekday(), 0))
        d += timedelta(days=1)
    return out[:count]


def distribute_hours(n_topics: int, total: int) -> list[int]:
    if n_topics > total:
        n_topics = total
    base, rem = divmod(total, n_topics)
    return [base + (1 if i < rem else 0) for i in range(n_topics)]


def validate_hours(rows: list[dict], total_hours: int, lang: str, end_date: date | None = None, lessons_per_week: int = 1) -> list[str]:
    warnings = []
    s = sum(r["hours"] for r in rows)
    if s != total_hours:
        warnings.append(t(lang, f"Сааттардын суммасы ({s}) белгиленген көлөмгө ({total_hours}) дал келбейт.",
                          f"Сумма часов ({s}) не совпадает с установленным объёмом ({total_hours})."))
    if end_date:
        late = [r for r in rows if r["date"] and r["date"] > end_date]
        if late:
            warnings.append(t(lang, f"{len(late)} тема окуу жылынын аягынан ({end_date:%d.%m.%Y}) кийин түштү.",
                              f"{len(late)} тем(ы) выходят за дату окончания ({end_date:%d.%m.%Y})."))
    if lessons_per_week <= 5:
        seen, dups = set(), set()
        for r in rows:
            if r["date"] in seen:
                dups.add(r["date"])
            seen.add(r["date"])
        if dups:
            ds = ", ".join(f"{d:%d.%m.%Y}" for d in sorted(dups))
            warnings.append(t(lang, f"Кайталанган даталар: {ds}.", f"Повторяющиеся даты: {ds}."))
    return warnings


def resolve_topics(params: dict, lang: str) -> list[str]:
    if params.get("source_program"):
        lines = [ln.strip(" \t-•*0123456789.") for ln in params["source_program"].splitlines()]
        topics = [ln for ln in lines if ln]
        if topics:
            return topics[:60]
    if params.get("topics"):
        return params["topics"]
    return template.default_topics(params["subject"], params["grade"], params["total_hours"], lang)


def build_rows(params: dict, lang: str) -> list[dict]:
    topics = resolve_topics(params, lang)
    hours = distribute_hours(len(topics), params["total_hours"])
    topics = topics[: len(hours)]
    start = date.fromisoformat(params["start_date"]) if params.get("start_date") else default_start(params["academic_year"])
    dates = lesson_dates(start, params["lessons_per_week"], params["total_hours"])
    rows, cursor = [], 0
    for i, (topic, hrs) in enumerate(zip(topics, hours), 1):
        rows.append({"n": i, "topic": topic, "hours": hrs, "date": dates[cursor]})
        cursor += hrs
    return rows


def postprocess(gt, result, params, ctx):
    lang = result["language"]
    rows = build_rows(params, lang)
    end = date.fromisoformat(params["end_date"]) if params.get("end_date") else None
    warnings = validate_hours(rows, params["total_hours"], lang, end, params["lessons_per_week"])
    texts = result["rows"]
    header = [t(lang, "№", "№"), t(lang, "Тема", "Тема"), t(lang, "Саат", "Часы"), t(lang, "Дата", "Дата"),
              t(lang, "Окутуунун максаттары", "Цели обучения"), t(lang, "Баалоо", "Оценивание")]
    body = []
    for i, r in enumerate(rows):
        goal, assess = texts[i % len(texts)] if texts else ("", "")
        body.append([r["n"], r["topic"], r["hours"], f"{r['date']:%d.%m.%Y}", goal.format(topic=r["topic"]), assess])
    content = doc(
        result["head"],
        table(header, body),
        result["tail"],
        disclaimer(lang),
    )
    content = apply_mode(content, result.get("mode", "full"), lang)
    return registry.default_postprocess(gt, {"content": content, "meta": {"warnings": warnings}}, params, ctx)


registry.register(
    registry.GeneratorType(
        code="ktp", doc_type="ktp", params_serializer=KtpParams,
        build_title=lambda prm, lang: t(lang, f"ЖТП: {prm['subject']}, {prm['grade']}-класс, {prm['academic_year']}",
                                        f"КТП: {prm['subject']}, {prm['grade']} класс, {prm['academic_year']}"),
        prompt_version="ktp-v1", postprocess=postprocess,
    )
)
register_template("ktp", template.generate)
