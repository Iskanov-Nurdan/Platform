import uuid

from .common import t

BODY = {
    "ky": [
        ("{topic} деген эмне?", ["Негизги аныктама жана маңызы", "Тарыхый контекст", "Күнүмдүк турмуштагы мисалдар"]),
        ("Негизги түшүнүктөр", ["Биринчи негизги түшүнүк", "Экинчи негизги түшүнүк", "Алардын ортосундагы байланыш"]),
        ("Кантип иштейт?", ["1-кадам: баштапкы шарттар", "2-кадам: негизги процесс", "3-кадам: натыйжа"]),
        ("Мисалдар жана тажрыйба", ["Класста жасала турган тажрыйба", "Жергиликтүү мисал", "Байкоо жана тыянак"]),
        ("Маанилүү фактылар", ["Билүүгө кызыктуу факт", "Көп кездешкен ката", "Эстеп калуу үчүн кеңеш"]),
        ("Практикалык тапшырма", ["Жупта талкуулагыла", "Схема түзгүлө", "Жыйынтыкты тааныштыргыла"]),
        ("Турмушта колдонуу", ["Үйдө", "Табиятта", "Кесиптерде"]),
        ("Өзүңдү текшер", ["1-суроо", "2-суроо", "3-суроо"]),
    ],
    "ru": [
        ("Что такое «{topic}»?", ["Основное определение и суть", "Исторический контекст", "Примеры из повседневной жизни"]),
        ("Ключевые понятия", ["Первое ключевое понятие", "Второе ключевое понятие", "Связь между ними"]),
        ("Как это работает?", ["Шаг 1: исходные условия", "Шаг 2: основной процесс", "Шаг 3: результат"]),
        ("Примеры и опыт", ["Опыт, который можно провести в классе", "Местный пример", "Наблюдение и вывод"]),
        ("Важные факты", ["Интересный факт", "Частая ошибка", "Совет для запоминания"]),
        ("Практическое задание", ["Обсудите в парах", "Составьте схему", "Представьте результат"]),
        ("Применение в жизни", ["Дома", "В природе", "В профессиях"]),
        ("Проверь себя", ["Вопрос 1", "Вопрос 2", "Вопрос 3"]),
    ],
}

QUOTES = {"ky": "«Билим — бул акылдын чырагы.» — Кыргыз макалы", "ru": "«Знание — светильник разума.» — кыргызская пословица"}


def _layout(i: int, style: str) -> str:
    if style == "medium":
        return ["bullets", "two_column", "bullets", "table"][i % 4]
    if style == "creative":
        return ["section", "bullets", "two_column", "quote", "table", "bullets"][i % 6]
    return "bullets"


def _slide(layout, title, bullets, notes, table=None):
    return {"id": str(uuid.uuid4()), "layout": layout, "title": title, "bullets": bullets, "table": table, "notes": notes}


def generate(req):
    prm, lang = req.parameters, req.language
    topic, n = prm["topic"], prm["slides_count"]
    want_notes = prm.get("speaker_notes")

    def note(s):
        return s if want_notes else ""

    slides = [_slide("title", topic, [prm["subject"], prm["audience"]],
                     note(t(lang, f"Окуучуларды саламдап, «{topic}» темасын жарыялаңыз.", f"Поприветствуйте учащихся и объявите тему «{topic}».")))]
    body_titles = BODY[lang]
    middle = n - 3
    slides.append(_slide("bullets", t(lang, "Сабактын планы", "План"),
                         [x[0].format(topic=topic) for x in body_titles[: min(middle, 5)]],
                         note(t(lang, "Сабактын түзүлүшүн кыскача айтып бериңиз.", "Кратко расскажите структуру занятия."))))
    for i in range(middle):
        title, bullets = body_titles[i % len(body_titles)]
        title = title.format(topic=topic)
        layout = _layout(i, prm["style"])
        tbl = None
        if layout == "table":
            tbl = {"header": [t(lang, "Түшүнүк", "Понятие"), t(lang, "Мисал", "Пример")],
                   "rows": [[b, t(lang, "мисал", "пример")] for b in bullets]}
        if layout == "quote":
            bullets = [QUOTES[lang]]
        if layout == "section":
            bullets = [t(lang, f"{i + 1}-бөлүм", f"Раздел {i + 1}")]
        slides.append(_slide(layout, title, list(bullets),
                             note(t(lang, f"Бул слайдда «{title}» түшүндүрүлөт; окуучуларга суроо бериңиз.",
                                    f"На этом слайде объясняется «{title}»; задайте учащимся вопрос."))))
    slides.append(_slide("bullets", t(lang, "Жыйынтык жана суроолор", "Итоги и вопросы"),
                         [t(lang, f"«{topic}» боюнча эмнени үйрөндүк?", f"Что мы узнали о теме «{topic}»?"),
                          t(lang, "Суроолоруңар барбы?", "Есть ли вопросы?")],
                         note(t(lang, "Рефлексия өткөрүп, үй тапшырмасын бериңиз.", "Проведите рефлексию и дайте домашнее задание."))))
    return {"content": {"type": "presentation", "style": prm["style"], "color_scheme": prm.get("color_scheme", "blue"), "slides": slides}}
