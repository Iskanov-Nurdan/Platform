import re
from collections import Counter

from lesson_plans.models import allocate_minutes

from .common import apply_mode, bp, doc, h, ol, p, t, table, text, ul

STOP = {"жана", "менен", "үчүн", "болуп", "бул", "деп", "ошол", "анын", "алар", "который", "которые", "также", "это", "как", "что", "для", "или", "при"}
DEFINITION = re.compile(r"\s[—–-]\s|\bэто\b|\bназывается\b|деп аталат|\bбул\s", re.IGNORECASE)


def service(node):
    """Mark helper text we add ourselves, so it is never confused with the user's source."""
    node.setdefault("attrs", {})["service"] = True
    return node


def disclaimer_s(lang):
    return service(p([text(t(lang, "Конспект булак тексттин сүйлөмдөрүнөн гана түзүлдү; жаңы фактылар кошулган жок. Колдонуудан мурун текшериңиз.",
                         "Конспект составлен только из предложений исходного текста, новые факты не добавлены. Проверьте перед использованием."), italic=True)]))


def split_paragraphs(src):
    return [x.strip() for x in re.split(r"\n\s*\n", src) if x.strip()]


def split_sentences(par):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", par.replace("\n", " ")) if s.strip()]


def rank(sentences):
    words = lambda s: [w for w in re.findall(r"\w+", s.lower()) if len(w) > 3 and w not in STOP]
    freq = Counter(w for s in sentences for w in words(s))
    def score(s):
        ws = words(s)
        return sum(freq[w] for w in ws) / (len(ws) ** 0.5 or 1)
    return sorted(range(len(sentences)), key=lambda i: -score(sentences[i]))


def pick(sentences, share, minimum=1):
    n = max(minimum, round(len(sentences) * share))
    keep = set(rank(sentences)[:n])
    return [s for i, s in enumerate(sentences) if i in keep]


def summary(req):
    prm, lang = req.parameters, req.language
    src, mode = prm["source_text"], prm["mode"]
    pars = split_paragraphs(src)
    sents = [s for par in pars for s in split_sentences(par)]
    titles = {"brief": ("Кыскача мазмуну", "Краткий пересказ"), "detailed": ("Толук конспект", "Подробный конспект"),
              "theses": ("Тезистер", "Тезисы"), "plan": ("План", "План"), "definitions": ("Негизги аныктамалар", "Основные определения"),
              "oral": ("Оозеки жоопко даярдык", "Подготовка к устному ответу"), "by_sections": ("Бөлүмдөр боюнча", "По разделам")}
    nodes = [h(1, prm.get("title") or t(lang, *titles[mode]))]
    if mode == "brief":
        nodes.append(p(" ".join(pick(sents, 0.25, 2))))
    elif mode == "detailed":
        for par in pars:
            ss = split_sentences(par)
            nodes.append(p(" ".join(pick(ss, 0.6))))
    elif mode == "theses":
        nodes.append(ul(pick(sents, 0.4, 3)))
    elif mode == "plan":
        nodes.append(ol([split_sentences(par)[0] for par in pars] if len(pars) > 1 else pick(sents, 0.35, 3)))
    elif mode == "definitions":
        defs = [s for s in sents if DEFINITION.search(f" {s} ")] or pick(sents, 0.2, 1)
        nodes.append(ul(defs))
    elif mode == "oral":
        top = pick(sents, 0.35, 3)
        nodes += [h(2, t(lang, "Негизги ойлор", "Главные мысли")), ol(top[:-1] or top), h(2, t(lang, "Тыянак", "Вывод")), p(top[-1])]
    else:
        for i, par in enumerate(pars, 1):
            nodes += [h(2, t(lang, f"{i}-бөлүм", f"Раздел {i}")), p(" ".join(pick(split_sentences(par), 0.4)))]
    nodes.append(disclaimer_s(lang))
    return {"content": doc(nodes), "meta": {"source_chars": len(src)}}


def _sources_block(sources, lang):
    if sources:
        return ol(sources)
    return service(p(t(lang, "Булактарды кошуңуз: автор, аталышы, жылы. Адабияттар тизмеси сиз берген булактардан гана түзүлөт.",
                       "Добавьте источники: автор, название, год. Список литературы формируется только из указанных вами источников.")))


def referat(req):
    prm, lang = req.parameters, req.language
    topic, subj = prm["topic"], prm["subject"]
    chapters = 3 if prm.get("pages", 12) >= 15 else 2
    ch_titles = [t(lang, f"{topic}: теориялык негиздер", f"{topic}: теоретические основы"),
                 t(lang, f"{topic}: азыркы абалы жана мисалдар", f"{topic}: современное состояние и примеры"),
                 t(lang, f"{topic}: көйгөйлөр жана перспективалар", f"{topic}: проблемы и перспективы")][:chapters]
    nodes = [
        h(1, t(lang, f"Реферат: {topic}", f"Реферат: {topic}")),
        h(2, t(lang, "Титулдук барак", "Титульный лист"), section="title_page"),
        p(prm.get("institution") or t(lang, "Окуу жайдын аталышы", "Название учебного заведения")),
        p(t(lang, f"«{subj}» дисциплинасы боюнча реферат. Темасы: «{topic}»", f"Реферат по дисциплине «{subj}». Тема: «{topic}»")),
        p(t(lang, f"Аткарган: {prm.get('author') or '—'}", f"Выполнил(а): {prm.get('author') or '—'}")),
        h(2, t(lang, "Мазмуну", "Содержание"), section="contents"),
        ol([t(lang, "Киришүү", "Введение")] + [f"{i}. {c}" for i, c in enumerate(ch_titles, 1)] + [t(lang, "Корутунду", "Заключение"), t(lang, "Адабияттар", "Список литературы")]),
        h(2, t(lang, "Киришүү", "Введение"), section="introduction"),
        p(t(lang, f"Теманын актуалдуулугу: «{topic}» азыркы {subj} үчүн маанилүү. Иштин максаты — теманын негизги аспектилерин талдоо. Милдеттер: түшүнүктөрдү аныктоо, мисалдарды карап чыгуу, тыянак чыгаруу.",
            f"Актуальность темы: «{topic}» важна для современной дисциплины «{subj}». Цель работы — проанализировать основные аспекты темы. Задачи: определить понятия, рассмотреть примеры, сделать выводы.")),
    ]
    for i, title in enumerate(ch_titles, 1):
        nodes += [h(2, f"{i}. {title}", section=f"chapter-{i}"),
                  p(t(lang, "Бул бөлүмдө булактарга таянып, теманын мазмуну ачылат. Ар бир маанилүү ойго булактан шилтеме бериңиз.",
                      "В этом разделе раскрывается содержание темы с опорой на источники. Каждую важную мысль подкрепляйте ссылкой на источник."))]
    nodes += [
        h(2, t(lang, "Корутунду", "Заключение"), section="conclusion"),
        p(t(lang, "Корутундуда иштин жыйынтыктары жана тыянактар кыскача берилет.", "В заключении кратко формулируются итоги работы и выводы.")),
        h(2, t(lang, "Адабияттар", "Список литературы"), section="literature"),
        _sources_block(prm.get("sources") or [], lang),
        h(2, t(lang, "Тиркемелер", "Приложения"), section="appendix"),
        p(t(lang, "Таблицалар, схемалар жана сүрөттөр.", "Таблицы, схемы и иллюстрации.")),
        service(p([text(t(lang, "Бул реферат үчүн каралама. Логикалык ырааттуулукту жана булактарды текшериңиз.", "Это черновик реферата. Проверьте логику изложения и источники."), italic=True)])),
    ]
    return {"content": apply_mode(doc(nodes), req.mode, lang), "meta": {}}


def srs(req):
    prm, lang = req.parameters, req.language
    topic = prm["topic"]
    nodes = [
        h(1, t(lang, f"СӨАИ: {topic}", f"СРС: {topic}")),
        h(2, t(lang, "Иштин планы", "План работы"), section="plan"),
        ol([t(lang, "Теманы тандоо жана булактарды издөө", "Выбор темы и поиск источников"), t(lang, "Материалды талдоо", "Анализ материала"),
            t(lang, "Текстти жазуу", "Написание текста"), t(lang, "Тариздөө жана тапшыруу", "Оформление и сдача")]),
        h(2, t(lang, "Максаттар жана милдеттер", "Цели и задачи"), section="goals"),
        p(t(lang, f"Максаты — «{topic}» темасын өз алдынча изилдөө.", f"Цель — самостоятельно исследовать тему «{topic}».")),
        h(2, t(lang, "Түзүлүшү", "Структура"), section="structure"),
        ul([t(lang, "Киришүү", "Введение"), t(lang, "Негизги бөлүк (2–3 бөлүм)", "Основная часть (2–3 раздела)"), t(lang, "Тыянактар", "Выводы"), t(lang, "Булактар", "Источники")]),
        h(2, t(lang, "Бөлүмдөрдүн мазмуну", "Содержание разделов"), section="content"),
        p(t(lang, f"Ар бир бөлүмдө «{topic}» темасынын бир аспектиси ачылат жана булактарга шилтеме берилет.",
            f"В каждом разделе раскрывается один аспект темы «{topic}» со ссылками на источники.")),
        h(2, t(lang, "Тыянактар", "Выводы"), section="conclusions"),
        p(t(lang, "Изилдөөнүн негизги жыйынтыктарын 3–5 пункт менен жазыңыз.", "Сформулируйте основные итоги исследования в 3–5 пунктах.")),
        h(2, t(lang, "Булактар", "Источники"), section="sources"),
        _sources_block(prm.get("sources") or [], lang),
    ]
    if prm.get("requirements"):
        nodes += [h(2, t(lang, "Окуу жайдын талаптары", "Требования учебного заведения"), section="requirements"), p(prm["requirements"])]
    return {"content": apply_mode(doc(nodes), req.mode, lang), "meta": {}}


def speech(req):
    prm, lang = req.parameters, req.language
    topic, total = prm["topic"], prm["duration_minutes"]
    parts = [(t(lang, "Киришүү", "Вступление"), 0.15), (t(lang, "Негизги бөлүк", "Основная часть"), 0.6),
             (t(lang, "Корутунду", "Заключение"), 0.15), (t(lang, "Суроолор", "Вопросы"), 0.1)]
    parts = parts[: max(1, min(len(parts), total))]
    mins = allocate_minutes([s for _, s in parts], total)
    kind = {"report": ("Баяндама", "Доклад"), "defense": ("Окуу ишин коргоо", "Защита учебной работы"), "speech": ("Сөз сүйлөө", "Выступление")}[prm["kind"]]
    nodes = [
        h(1, f"{t(lang, *kind)}: {topic}"),
        h(2, t(lang, "Сөздүн планы", "План речи"), section="plan"),
        ol([name for name, _ in parts]),
        h(2, t(lang, "Киришүү", "Вступление"), section="introduction"),
        p(t(lang, f"Угуучулардын көңүлүн буруу үчүн суроо же кызыктуу факт менен баштаңыз; «{topic}» эмне үчүн маанилүү экенин айтыңыз.",
            f"Начните с вопроса или яркого факта, чтобы привлечь внимание; скажите, почему тема «{topic}» важна.")),
        h(2, t(lang, "Аргументтер", "Аргументация"), section="arguments"),
        ol([t(lang, "Биринчи аргумент + мисал", "Первый аргумент + пример"), t(lang, "Экинчи аргумент + далил", "Второй аргумент + доказательство"),
            t(lang, "Үчүнчү аргумент + тажрыйба", "Третий аргумент + практика")]),
        h(2, t(lang, "Тезистер", "Тезисы"), section="theses"),
        ul([t(lang, f"«{topic}» — негизги ой", f"«{topic}» — главная мысль"), t(lang, "Далилдер жана мисалдар", "Доказательства и примеры"), t(lang, "Практикалык мааниси", "Практическое значение")]),
        h(2, t(lang, "Корутунду", "Заключение"), section="conclusion"),
        p(t(lang, "Негизги ойду кайталап, угуучуларды аракетке чакырыңыз.", "Повторите главную мысль и призовите слушателей к действию.")),
        h(2, t(lang, "Убакытты бөлүштүрүү", "Распределение времени"), section="timing"),
        table([t(lang, "Бөлүк", "Часть"), t(lang, "Убакыт", "Время")], [[name, f"{m} {t(lang, 'мүн.', 'мин.')}"] for (name, _), m in zip(parts, mins)]),
        h(2, t(lang, "Мүмкүн болгон суроолор жана жооптор", "Возможные вопросы и ответы"), section="qa"),
        ol([t(lang, "Эмне үчүн бул тема маанилүү? — Актуалдуулугун 1–2 сүйлөм менен түшүндүрүңүз.", "Почему эта тема важна? — Объясните актуальность в 1–2 предложениях."),
            t(lang, "Кандай булактарга таяндыңыз? — Негизги булактарды атаңыз.", "На какие источники вы опирались? — Назовите основные источники.")]),
        h(2, t(lang, "Өзүн-өзү баалоо критерийлери", "Критерии самооценки"), section="self_check"),
        ul([t(lang, "Убакытка батым", "Уложился во время"), t(lang, "Ой ырааттуу", "Мысль изложена последовательно"),
            t(lang, "Угуучулар менен көз байланыш", "Был зрительный контакт с аудиторией"), t(lang, "Суроолорго так жооп бердим", "Чётко ответил на вопросы")]),
    ]
    return {"content": apply_mode(doc(nodes), req.mode, lang), "meta": {}}


__all__ = ["summary", "referat", "srs", "speech", "bp"]
