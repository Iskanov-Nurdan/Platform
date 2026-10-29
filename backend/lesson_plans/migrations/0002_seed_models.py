from django.db import migrations


def st(key, ky, ru, share, dky="", dru=""):
    return {"key": key, "name_ky": ky, "name_ru": ru, "description_ky": dky, "description_ru": dru, "share": share}


MODELS = [
    ("classic", "Классикалык модель", "Классическая модель",
     "Салттуу сабактын 8 этабы; этаптардын тартибин өзгөртүүгө болот.", "8 этапов традиционного урока; порядок этапов можно менять.", [
         st("org", "Уюштуруу этабы", "Организационный этап", 0.05),
         st("check", "Мурунку билимдерди текшерүү", "Проверка предыдущих знаний", 0.1),
         st("new", "Жаңы материалды түшүндүрүү", "Объяснение нового материала", 0.25),
         st("consolidation", "Бекемдөө", "Закрепление", 0.15),
         st("practice", "Практикалык иш", "Практическая работа", 0.2),
         st("assessment", "Баалоо", "Оценивание", 0.1),
         st("reflection", "Рефлексия", "Рефлексия", 0.1),
         st("homework", "Үй тапшырмасы", "Домашнее задание", 0.05),
     ]),
    ("5e", "5E модели", "Модель 5E",
     "Engage, Explore, Explain, Elaborate, Evaluate — изилдөөгө негизделген сабак.", "Engage, Explore, Explain, Elaborate, Evaluate — урок на основе исследования.", [
         st("engage", "Engage — Кызыктыруу", "Engage — Вовлечение", 0.15),
         st("explore", "Explore — Изилдөө", "Explore — Исследование", 0.25),
         st("explain", "Explain — Түшүндүрүү", "Explain — Объяснение", 0.2),
         st("elaborate", "Elaborate — Кеңейтүү жана колдонуу", "Elaborate — Расширение и применение", 0.25),
         st("evaluate", "Evaluate — Баалоо", "Evaluate — Оценивание", 0.15),
     ]),
    ("levels", "Деңгээлдик окутуу", "Уровневое обучение",
     "Базалык, орто, жогорку жана чыгармачыл деңгээлдеги тапшырмалар.", "Задания базового, среднего, повышенного и творческого уровней.", [
         st("motivation", "Мотивация жана максат коюу", "Мотивация и постановка цели", 0.15),
         st("levels_work", "Деңгээлдик тапшырмалар", "Разноуровневые задания", 0.55),
         st("check", "Текшерүү жана баалоо", "Проверка и оценивание", 0.2),
         st("reflection", "Рефлексия", "Рефлексия", 0.1),
     ]),
    ("3e", "3E модели", "Модель 3E",
     "Үч этаптуу модель. Этаптардын аталыштарын жана сүрөттөмөсүн администратор белгилейт; методиканы буйрутмачы бекитет.",
     "Трёхэтапная модель. Названия и описания этапов задаёт администратор; методику утверждает заказчик.", [
         st("e1", "1-этап", "Этап 1", 0.3, "Методика буйрутмачы тарабынан бекитилет.", "Методика утверждается заказчиком."),
         st("e2", "2-этап", "Этап 2", 0.45, "Методика буйрутмачы тарабынан бекитилет.", "Методика утверждается заказчиком."),
         st("e3", "3-этап", "Этап 3", 0.25, "Методика буйрутмачы тарабынан бекитилет.", "Методика утверждается заказчиком."),
     ]),
]


def seed(apps, schema_editor):
    LessonModel = apps.get_model("lesson_plans", "LessonModel")
    for order, (code, ky, ru, dky, dru, stages) in enumerate(MODELS, 1):
        LessonModel.objects.update_or_create(
            code=code, defaults=dict(name_ky=ky, name_ru=ru, description_ky=dky, description_ru=dru, stages=stages, order=order)
        )


class Migration(migrations.Migration):
    dependencies = [("lesson_plans", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
