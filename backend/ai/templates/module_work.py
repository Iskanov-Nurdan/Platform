from .common import apply_mode, disclaimer, doc, h, ol, p, t, table

VERBS = {
    "theory": [("Түшүндүрүңүз: «{topic}»", "Объясните: «{topic}»"), ("Аныктама бериңиз: «{topic}»", "Дайте определение: «{topic}»"),
               ("Негизги белгилерин атаңыз: «{topic}»", "Назовите основные признаки: «{topic}»")],
    "practice": [("Маселени чечиңиз: «{topic}»", "Решите задачу: «{topic}»"), ("Практикалык тапшырманы аткарыңыз: «{topic}»", "Выполните практическое задание: «{topic}»"),
                 ("Схема түзүңүз: «{topic}»", "Выполните схему: «{topic}»")],
}
VERBS["complex"] = VERBS["theory"] + VERBS["practice"]


def generate(req):
    prm, lang = req.parameters, req.language
    verbs, topics = VERBS[prm["part"]], prm["topics"]
    nodes = [
        h(1, t(lang, f"Модулдук иш: {prm['module_title']}", f"Модульная работа: {prm['module_title']}")),
        p(t(lang, f"{prm['subject']}, {prm['grade']}. Варианттар бирдей татаалдыкта, тапшырмалар кайталанбайт.",
            f"{prm['subject']}, {prm['grade']}. Варианты равной сложности, задания не повторяются.")),
    ]
    for v in range(1, prm["variants"] + 1):
        tasks = []
        for k in range(prm["tasks_per_variant"]):
            ky, ru = verbs[(k + v) % len(verbs)]
            topic = topics[k % len(topics)]
            tasks.append(t(lang, ky, ru).format(topic=topic) + t(lang, f" ({v}-вариант, {k + 1}-тапшырма)", f" (вариант {v}, задание {k + 1})"))
        nodes += [h(2, t(lang, f"{v}-вариант", f"Вариант {v}"), section=f"variant-{v}"), ol(tasks)]
    nodes += [
        h(2, t(lang, "Баалоо", "Оценивание"), section="criteria"),
        table([t(lang, "Упай", "Баллы"), t(lang, "Баа", "Оценка")],
              [["90–100%", "5"], ["75–89%", "4"], ["50–74%", "3"], [t(lang, "50% төмөн", "ниже 50%"), "2"]]),
        disclaimer(lang),
    ]
    return {"content": apply_mode(doc(nodes), req.mode, lang), "meta": {}}
