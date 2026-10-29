from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import Role, User
from documents.models import Document
from generators.services import generate_sync

TEACHER = ("teacher@demo.kg", "Demo12345!", "Айгүл Асанова")
ADMIN = ("admin@demo.kg", "Admin12345!", "Администратор")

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
        self.stdout.write(self.style.SUCCESS(f"Demo ready: {TEACHER[0]} / {TEACHER[1]}, {ADMIN[0]} / {ADMIN[1]}"))
