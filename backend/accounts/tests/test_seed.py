import pytest
from django.core.management import call_command

from accounts.models import User
from documents.models import Document

pytestmark = pytest.mark.django_db


def test_seed_demo_idempotent():
    call_command("seed_demo")
    call_command("seed_demo")
    assert User.objects.filter(email__in=["teacher@demo.kg", "admin@demo.kg"]).count() == 2
    teacher = User.objects.get(email="teacher@demo.kg")
    assert teacher.check_password("Demo12345!")
    assert teacher.profile.language == "ky"
    assert Document.objects.filter(owner=teacher).count() == 3
    assert set(Document.objects.filter(owner=teacher).values_list("doc_type", flat=True)) == {"lesson_plan", "ktp", "presentation"}
    admin = User.objects.get(email="admin@demo.kg")
    assert admin.is_staff and admin.is_superuser and admin.has_role("admin")
