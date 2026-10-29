import random

from .common import apply_mode, disclaimer, doc, h, ol, p, t, table, ul

THEORY = {
    "basic": [("«{topic}» деген эмне? Негизги түшүнүктөрдү атаңыз.", "Что такое «{topic}»? Назовите основные понятия."),
              ("«{topic}» темасынын негизги фактыларын санап бериңиз.", "Перечислите основные факты по теме «{topic}»."),
              ("«{topic}» боюнча негизги терминдерге аныктама бериңиз.", "Дайте определения основным терминам темы «{topic}»."),
              ("«{topic}» темасынын маанилүү даталарын же этаптарын атаңыз.", "Назовите важные даты или этапы темы «{topic}».")],
    "medium": [("«{topic}» темасындагы себеп-натыйжа байланыштарын түшүндүрүңүз.", "Объясните причинно-следственные связи в теме «{topic}»."),
               ("«{topic}» боюнча эки көз карашты салыштырыңыз.", "Сравните два подхода (взгляда) по теме «{topic}»."),
               ("«{topic}» темасынын азыркы мааниси эмнеде?", "В чём современное значение темы «{topic}»?"),
               ("«{topic}» боюнча мисал келтирип, аны талдаңыз.", "Приведите пример по теме «{topic}» и проанализируйте его.")],
    "advanced": [("«{topic}» боюнча өз позицияңызды аргументтер менен негиздеңиз.", "Обоснуйте свою позицию по теме «{topic}» аргументами."),
                 ("«{topic}» темасы боюнча көйгөйдү чечүүнүн жолдорун сунуштаңыз.", "Предложите пути решения проблемы по теме «{topic}»."),
                 ("«{topic}» темасын башка темалар менен байланыштырып баалаңыз.", "Оцените тему «{topic}» во взаимосвязи с другими темами курса."),
                 ("«{topic}» боюнча булактарды сындуу талдаңыз.", "Критически проанализируйте источники по теме «{topic}».")],
}


def build_tickets(prm):
    topics, levels = prm["topics"], prm["difficulty_levels"]
    n, k = prm["tickets_count"], prm["questions_per_ticket"]
    rng = random.Random(f"{prm['subject']}|{'|'.join(topics)}")
    used = {}  # (topic, level) -> next template index, so questions differ between tickets while the pool lasts
    tickets = []
    for i in range(n):
        slots = []
        for j in range(k):
            topic = topics[(i + j) % len(topics)] if prm["distribution"] == "balanced" else rng.choice(topics)
            level = levels[(i + j) % len(levels)]
            slots.append((topic, level))
        seen, ticket = set(), []
        for topic, level in slots:
            idx = used.get((topic, level), 0)
            pool = THEORY[level]
            while (topic, level, idx % len(pool)) in seen:
                idx += 1
            seen.add((topic, level, idx % len(pool)))
            used[(topic, level)] = idx + 1
            ticket.append((topic, level, idx % len(pool)))
        tickets.append(ticket)
    return tickets


def generate(req):
    prm, lang = req.parameters, req.language
    tickets = build_tickets(prm)

    def text(q):
        topic, level, idx = q
        ky, ru = THEORY[level][idx]
        return t(lang, ky, ru).format(topic=topic)

    all_q = list(dict.fromkeys(text(q) for tk in tickets for q in tk))
    nodes = [
        h(1, t(lang, f"Экзамен материалдары: {prm['subject']}", f"Экзаменационные материалы: {prm['subject']}")),
        p(t(lang, f"Класс / курс: {prm['grade']}. Билеттер: {prm['tickets_count']}, ар бир билетте {prm['questions_per_ticket']} суроо.",
            f"Класс / курс: {prm['grade']}. Билетов: {prm['tickets_count']}, вопросов в билете: {prm['questions_per_ticket']}.")),
        h(2, t(lang, "Суроолордун тизмеси", "Список вопросов"), section="questions"),
        ol(all_q),
    ]
    for i, tk in enumerate(tickets, 1):
        nodes += [h(2, t(lang, f"№{i} билет", f"Билет №{i}"), section=f"ticket-{i}"), ol([text(q) for q in tk])]
    topics = prm["topics"]
    nodes += [
        h(2, t(lang, "Теориялык тапшырмалар", "Теоретические задания"), section="theory"),
        ol([t(lang, f"«{x}» темасынын негизги жоболорун ачып бериңиз.", f"Раскройте основные положения темы «{x}».") for x in topics]),
        h(2, t(lang, "Практикалык маселелер", "Практические задачи"), section="practice"),
        ol([t(lang, f"«{x}» боюнча кырдаалды талдап, чечим сунуштаңыз.", f"Проанализируйте ситуацию по теме «{x}» и предложите решение.") for x in topics]),
        h(2, t(lang, "Баалоо критерийлери", "Критерии оценивания"), section="criteria"),
        table([t(lang, "Баа", "Оценка"), t(lang, "Критерий", "Критерий")], [
            ["5", t(lang, "Жооп толук, так, мисалдар менен негизделген", "Ответ полный, точный, обоснован примерами")],
            ["4", t(lang, "Жооп туура, айрым так эместиктер бар", "Ответ верный, есть отдельные неточности")],
            ["3", t(lang, "Негизги түшүнүктөр берилген, бирок толук эмес", "Основные понятия названы, но ответ неполный")],
            ["2", t(lang, "Негизги түшүнүктөр ачылган жок", "Основные понятия не раскрыты")],
        ]),
    ]
    if prm.get("include_answers", True):
        nodes += [h(2, t(lang, "Эталондук жооптор", "Эталонные ответы"), section="answers"),
                  ol([t(lang, f"{q} — жоопто теманын негизги түшүнүктөрү, мисал жана тыянак болушу керек.",
                        f"{q} — в ответе должны быть ключевые понятия темы, пример и вывод.") for q in all_q])]
    nodes += [
        h(2, t(lang, "Методикалык сунуштар", "Методические рекомендации"), section="methodical"),
        ul([t(lang, "Билеттерди экзаменге чейин бир апта мурун талкуулаңыз.", "Обсудите структуру билетов с учащимися за неделю до экзамена."),
            t(lang, "Даярданууга 15–20 мүнөт бериңиз.", "Дайте 15–20 минут на подготовку."),
            t(lang, "Кошумча суроолорду критерийлерге ылайык бериңиз.", "Задавайте дополнительные вопросы в соответствии с критериями.")]),
        disclaimer(lang),
    ]
    return {"content": apply_mode(doc(nodes), req.mode, lang), "meta": {}}
