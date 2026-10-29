import random
import uuid

from .common import t


def _rng(*parts):
    return random.Random("|".join(map(str, parts)))


def _is_math(subject: str) -> bool:
    s = subject.lower()
    return "мат" in s or "алгеб" in s


def _single(q, topic, lang, v, i, math):
    rng = _rng(topic, v, i, "single")
    if math:
        a, b = rng.randint(2, 9), rng.randint(2, 9)
        correct = a * b
        wrong = sorted({correct + 1, correct - 2, correct + a} - {correct})
        texts = [str(correct)] + [str(x) for x in wrong][:3]
        question = t(lang, f"{a} × {b} канчага барабар?", f"Чему равно {a} × {b}?")
        expl = t(lang, f"{a} санын {b} жолу кошсок {correct} болот.", f"Если сложить {a} {b} раз, получится {correct}.")
    else:
        texts = [t(lang, f"«{topic}» темасынын негизги аныктамасы", f"Основное определение темы «{topic}»"),
                 t(lang, "Темага тиешеси жок пикир", "Утверждение, не относящееся к теме"),
                 t(lang, "Жарым-жартылай туура, бирок толук эмес жооп", "Частично верный, но неполный ответ"),
                 t(lang, "Кеңири таралган жаңылыштык", "Распространённое заблуждение")]
        question = t(lang, f"«{topic}» боюнча эң туура жоопту тандаңыз ({v}-вариант, {i + 1}-суроо).",
                     f"Выберите наиболее верный ответ по теме «{topic}» (вариант {v}, вопрос {i + 1}).")
        expl = t(lang, "Туура жооп теманын негизги аныктамасына дал келет.", "Верный ответ соответствует основному определению темы.")
    opts = [{"id": f"o{k}", "text": x} for k, x in enumerate(texts)]
    rng.shuffle(opts)
    q.update(text=question, options=opts, answer="o0", explanation=expl)


def _multiple(q, topic, lang, v, i, math):
    rng = _rng(topic, v, i, "multiple")
    if math:
        nums = rng.sample(range(10, 60), 5)
        evens = [n for n in nums if n % 2 == 0] or [nums[0] + (nums[0] % 2)]
        if evens[0] not in nums:
            nums[0] = evens[0]
        opts = [{"id": f"o{k}", "text": str(n)} for k, n in enumerate(nums)]
        answer = [o["id"] for o in opts if int(o["text"]) % 2 == 0]
        question = t(lang, "Жуп сандардын баарын тандаңыз.", "Выберите все чётные числа.")
        expl = t(lang, "Жуп сан 2ге калдыксыз бөлүнөт.", "Чётное число делится на 2 без остатка.")
    else:
        texts = [t(lang, "Туура пикир №1", "Верное утверждение №1"), t(lang, "Туура пикир №2", "Верное утверждение №2"),
                 t(lang, "Туура эмес пикир", "Неверное утверждение"), t(lang, "Темага тиешеси жок", "Не относится к теме")]
        opts = [{"id": f"o{k}", "text": f"{x} ({topic})"} for k, x in enumerate(texts)]
        answer = ["o0", "o1"]
        question = t(lang, f"«{topic}» боюнча бардык туура пикирлерди белгилеңиз ({v}-вариант).",
                     f"Отметьте все верные утверждения по теме «{topic}» (вариант {v}).")
        expl = t(lang, "Эки пикир теманын мазмунуна дал келет.", "Два утверждения соответствуют содержанию темы.")
    rng.shuffle(opts)
    q.update(text=question, options=opts, answer=sorted(answer), explanation=expl)


def _true_false(q, topic, lang, v, i, math):
    rng = _rng(topic, v, i, "tf")
    if math:
        a, b = rng.randint(10, 50), rng.randint(10, 50)
        shown = a + b + (0 if rng.random() < 0.5 else 1)
        q.update(text=t(lang, f"Туурабы: {a} + {b} = {shown}?", f"Верно ли: {a} + {b} = {shown}?"), answer=shown == a + b,
                 explanation=t(lang, f"{a} + {b} = {a + b}.", f"{a} + {b} = {a + b}."))
    else:
        q.update(text=t(lang, f"«{topic}» темасы күнүмдүк турмушта колдонулат ({v}-вариант).", f"Тема «{topic}» применяется в повседневной жизни (вариант {v})."),
                 answer=True, explanation=t(lang, "Тема практикалык мааниге ээ.", "Тема имеет практическое значение."))


def _matching(q, topic, lang, v, i, math):
    if math:
        rng = _rng(topic, v, i, "match")
        pairs = []
        for _ in range(3):
            a, b = rng.randint(2, 9), rng.randint(2, 9)
            pairs.append({"left": f"{a} × {b}", "right": str(a * b)})
        rights = [p["right"] for p in pairs]
        if len(set(rights)) < 3:
            pairs = [{"left": "1/2", "right": "0,5"}, {"left": "1/4", "right": "0,25"}, {"left": "3/4", "right": "0,75"}]
    else:
        pairs = [{"left": t(lang, "Түшүнүк", "Понятие"), "right": t(lang, "Аныктама", "Определение")},
                 {"left": t(lang, "Себеп", "Причина"), "right": t(lang, "Натыйжа", "Следствие")},
                 {"left": t(lang, "Теория", "Теория"), "right": t(lang, "Мисал", "Пример")}]
    q.update(text=t(lang, f"Шайкештикти табыңыз ({topic}, {v}-вариант).", f"Установите соответствие ({topic}, вариант {v})."),
             pairs=pairs, answer=[p["right"] for p in pairs],
             explanation=t(lang, "Ар бир сол элемент бир гана оң элементке туура келет.", "Каждому левому элементу соответствует один правый."))


def _ordering(q, topic, lang, v, i, math):
    if math:
        rng = _rng(topic, v, i, "order")
        items = [str(x) for x in sorted(rng.sample(range(1, 100), 4))]
        text = t(lang, "Сандарды өсүү тартибинде жайгаштырыңыз.", "Расположите числа в порядке возрастания.")
    else:
        items = [t(lang, "Көйгөйдү аныктоо", "Определить проблему"), t(lang, "Маалымат чогултуу", "Собрать информацию"),
                 t(lang, "Талдоо", "Проанализировать"), t(lang, "Тыянак чыгаруу", "Сделать вывод")]
        text = t(lang, f"«{topic}» боюнча изилдөөнүн кадамдарын туура тартипке келтириңиз ({v}-вариант).",
                 f"Расположите шаги исследования по теме «{topic}» в правильном порядке (вариант {v}).")
    q.update(text=text, items=items, answer=items, explanation=t(lang, "Туура тартип логикалык ырааттуулукка негизделген.", "Правильный порядок основан на логической последовательности."))


def _fill_blank(q, topic, lang, v, i, math):
    if math:
        rng = _rng(topic, v, i, "fill")
        a, b = rng.randint(2, 20), rng.randint(2, 20)
        q.update(text=f"{a} + {b} = ___", answer=[str(a + b)], explanation=f"{a} + {b} = {a + b}.")
    else:
        word = topic.split()[0]
        q.update(text=t(lang, f"Бүгүнкү сабактын темасы — «___» ({v}-вариант).", f"Тема сегодняшнего урока — «___» (вариант {v})."),
                 answer=[word], explanation=t(lang, f"Сабактын темасы: {topic}.", f"Тема урока: {topic}."))


def _short(q, topic, lang, v, i, math):
    if math:
        rng = _rng(topic, v, i, "short")
        a, b = rng.randint(20, 99), rng.randint(2, 19)
        q.update(text=t(lang, f"{a} − {b} = ? Жоопту сан менен жазыңыз.", f"{a} − {b} = ? Запишите ответ числом."),
                 answer=[str(a - b)], explanation=f"{a} − {b} = {a - b}.")
    else:
        q.update(text=t(lang, f"Темадагы негизги түшүнүктү бир сөз менен жазыңыз ({v}-вариант).", f"Запишите одним словом ключевое понятие темы (вариант {v})."),
                 answer=[topic.split()[0].lower()], explanation=t(lang, f"Негизги түшүнүк: {topic}.", f"Ключевое понятие: {topic}."))


def _long(q, topic, lang, v, i, math):
    q.update(text=t(lang, f"«{topic}» темасынын турмуштагы маанисин 5–7 сүйлөм менен түшүндүрүңүз ({v}-вариант).",
                    f"Объясните в 5–7 предложениях значение темы «{topic}» в жизни (вариант {v})."),
             answer=t(lang, "Критерийлер: 1) негизги түшүнүк туура колдонулган; 2) кеминде эки мисал; 3) логикалык тыянак.",
                      "Критерии: 1) ключевое понятие использовано верно; 2) не менее двух примеров; 3) логичный вывод."),
             explanation=t(lang, "Жоопту мугалим критерийлер боюнча текшерет.", "Ответ проверяет учитель по критериям."))


BUILDERS = {"single": _single, "multiple": _multiple, "true_false": _true_false, "matching": _matching,
            "ordering": _ordering, "fill_blank": _fill_blank, "short": _short, "long": _long}


def generate(req):
    from generators.types.test import LABELS, build_blueprint

    prm, lang = req.parameters, req.language
    math = _is_math(prm["subject"])
    blueprint = build_blueprint(prm)
    variants = []
    for label in LABELS[: prm["variants"]]:
        questions = []
        for i, slot in enumerate(blueprint):
            q = {"id": str(uuid.uuid4()), **slot, "options": [], "pairs": [], "items": [], "answer": None, "explanation": ""}
            BUILDERS[slot["kind"]](q, slot["topic"], lang, label, i, math)
            questions.append(q)
        variants.append({"label": label, "questions": questions})
    title = t(lang, f"Тест: {prm['topic']}", f"Тест: {prm['topic']}")
    return {"content": {"type": "test", "title": title, "time_limit_min": prm.get("time_limit_min", 30), "variants": variants}}
