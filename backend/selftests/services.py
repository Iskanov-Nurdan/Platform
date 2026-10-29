from rest_framework.exceptions import ValidationError

from .banks import BANKS, DIMENSIONS, DISCLAIMER, RECOMMEND


def level(score: int, mx: int) -> str:
    pct = score / mx if mx else 0
    return "high" if pct >= 0.8 else "confident" if pct >= 0.5 else "developing"


def score(code: str, answers: dict) -> dict:
    bank = BANKS[code]
    if not isinstance(answers, dict):
        raise ValidationError({"answers": "Ожидается объект {вопрос: 1..5}."})
    scores: dict[str, dict] = {}
    for q in bank["questions"]:
        v = answers.get(q["id"])
        if not isinstance(v, int) or isinstance(v, bool) or not 1 <= v <= 5:
            raise ValidationError({"answers": f"Нужен ответ 1–5 на вопрос {q['id']}."})
        pts = 6 - v if q["reverse"] else v
        d = scores.setdefault(q["dimension"], {"score": 0, "max": 0})
        d["score"] += pts
        d["max"] += 5
    recs = []
    for dim, d in scores.items():
        name_ky, name_ru, desc_ky, desc_ru = DIMENSIONS[dim]
        d.update(level=level(d["score"], d["max"]), title_ky=name_ky, title_ru=name_ru, description_ky=desc_ky, description_ru=desc_ru)
        if d["level"] != "high":
            recs.append({"dimension": dim, "course_slug": RECOMMEND[dim],
                         "title_ky": f"{name_ky}: ушул багытты өнүктүрүүчү курсту караңыз", "title_ru": f"{name_ru}: посмотрите курс для развития этого направления"})
    if not recs:
        recs.append({"dimension": None, "course_slug": "creative-mentor", "title_ky": "Жогорку деңгээл! Тажрыйбаңызды кесиптештер менен бөлүшүңүз.",
                     "title_ru": "Высокий уровень! Поделитесь опытом с коллегами — например, как наставник."})
    return {"scores": scores, "recommendations": recs, "disclaimer": DISCLAIMER}
