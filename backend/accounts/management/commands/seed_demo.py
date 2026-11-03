from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import Role, User
from documents.models import Document
from generators.services import generate_sync

TEACHER = ("teacher@demo.kg", "Demo12345!", "Айгүл Асанова")
ADMIN = ("admin@demo.kg", "Admin12345!", "Главный администратор")
SELLER = ("seller@demo.kg", "Seller12345!", "Нурлан Продавцов")
BUYER = ("buyer@demo.kg", "Buyer12345!", "Бермет Покупаева")

DOCS = [
    ("lesson_plan", {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "duration_minutes": 45, "model": "5e"}),
    ("ktp", {"subject": "Математика", "grade": "5", "academic_year": "2026-2027", "total_hours": 34, "lessons_per_week": 1,
             "topics": ["Натуралдык сандар", "Бөлчөктөр", "Ондук бөлчөктөр", "Пайыздар", "Геометриялык фигуралар"]}),
    ("presentation", {"topic": "Суунун айлануусу", "subject": "Табият таануу", "audience": "5-класс", "slides_count": 8,
                      "style": "medium", "speaker_notes": True}),
]


class Command(BaseCommand):
    help = "Create demo accounts and sample documents (idempotent)."

    @transaction.atomic
    def handle(self, *args, **options):
        teacher = User.objects.filter(email=TEACHER[0]).first()
        if teacher is None:
            teacher = User.objects.create_user(TEACHER[0], TEACHER[1], roles=("registered", "teacher"), full_name=TEACHER[2], language="ky")
            teacher.profile.school = "Бишкек ш., №5 мектеп"
            teacher.profile.save()
        if not Document.objects.filter(owner=teacher).exists():
            for gen, params in DOCS:
                generate_sync(teacher, gen, "ky", params)

        admin = User.objects.filter(email=ADMIN[0]).first()
        if admin is None:
            admin = User.objects.create_superuser(ADMIN[0], ADMIN[1], full_name=ADMIN[2], language="ru")
        admin.roles.add(*Role.objects.filter(code__in=["registered", "admin", "owner"]))
        self._marketplace()
        self.stdout.write(self.style.SUCCESS(
            f"Demo ready: {TEACHER[0]} / {TEACHER[1]}, {ADMIN[0]} / {ADMIN[1]} (главный админ), "
            f"{SELLER[0]} / {SELLER[1]} (продавец), {BUYER[0]} / {BUYER[1]} (покупатель)"))

    def _marketplace(self):
        from datetime import timedelta

        from django.utils import timezone

        from courses.models import Course, CourseModule, Lesson
        from marketplace.models import MarketplaceSettings, SellerSubscription

        MarketplaceSettings.get()
        seller = User.objects.filter(email=SELLER[0]).first() or User.objects.create_user(
            SELLER[0], SELLER[1], roles=("registered", "teacher", "seller"), full_name=SELLER[2], language="ru")
        if not User.objects.filter(email=BUYER[0]).exists():
            User.objects.create_user(BUYER[0], BUYER[1], roles=("registered", "teacher", "buyer"), full_name=BUYER[2], language="ru")
        sub, _ = SellerSubscription.objects.get_or_create(user=seller)
        if not sub.is_active:
            sub.ends_at = timezone.now() + timedelta(days=30)
            sub.save()
        if not Course.objects.filter(teacher=seller).exists():
            c = Course.objects.create(slug="excel-dlya-uchitelya", teacher=seller, teacher_name=SELLER[2], price_som=500, access="paid",
                                      title_ru="Excel для учителя", title_ky="Мугалим үчүн Excel", duration_hours=6,
                                      description_ru="Журнал оценок, формулы и диаграммы за один вечер.",
                                      description_ky="Баалар журналы, формулалар жана диаграммалар.")
            m = CourseModule.objects.create(course=c, order=1, title_ru="Уроки", title_ky="Сабактар")
            for i, t in enumerate(["Таблица оценок", "Формулы СРЗНАЧ и ЕСЛИ", "Диаграмма успеваемости"], 1):
                body = {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": f"Урок {i}: {t}."}]}]}
                Lesson.objects.create(module=m, order=i, title_ru=t, title_ky=t, body_ru=body, body_ky=body)
