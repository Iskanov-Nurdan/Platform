from django.db import migrations

from courses.seed import PROGRAMS, lesson_body


def seed(apps, schema_editor):
    Course = apps.get_model("courses", "Course")
    Module = apps.get_model("courses", "CourseModule")
    Lesson = apps.get_model("courses", "Lesson")
    Assignment = apps.get_model("courses", "Assignment")
    for order, (slug, ky, ru, access, price, m1, m2) in enumerate(PROGRAMS, 1):
        course, created = Course.objects.get_or_create(slug=slug, defaults=dict(
            title_ky=ky, title_ru=ru, access=access, price_som=price, order=order, duration_hours=8, teacher_name="Конструктивный учитель",
            description_ky=f"«{ky}» программасы: теория, мисалдар, практикалык тапшырмалар жана жыйынтыктоочу текшерүү.",
            description_ru=f"Программа «{ru}»: теория, примеры, практические задания и итоговая проверка.",
            goals_ky="Кесиптик компетенцияларды өнүктүрүү жана алган билимди сабакта колдонуу.",
            goals_ru="Развить профессиональные компетенции и применить знания на уроках.",
        ))
        if not created:
            continue
        for mi, (mky, mru) in enumerate((m1, m2), 1):
            module = Module.objects.create(course=course, order=mi, title_ky=mky, title_ru=mru)
            for li in (1, 2):
                lky, lru = f"{mky}: {li}-сабак", f"{mru}: урок {li}"
                lesson = Lesson.objects.create(module=module, order=li, title_ky=lky, title_ru=lru,
                                               body_ky=lesson_body(lky, "ky"), body_ru=lesson_body(lru, "ru"))
                if li == 1:
                    Assignment.objects.create(lesson=lesson, title_ky="Практикалык тапшырма", title_ru="Практическое задание",
                                              description_ky="Сабактын темасы боюнча өз сабагыңыздан мисал жазыңыз.",
                                              description_ru="Опишите пример по теме урока из своей практики.")


class Migration(migrations.Migration):
    dependencies = [("courses", "0002_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
