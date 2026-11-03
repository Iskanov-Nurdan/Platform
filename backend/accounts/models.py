import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from common.models import BaseModel

ROLE_CODES = [
    ("guest", "Гость"),
    ("registered", "Зарегистрированный пользователь"),
    ("teacher", "Учитель"),
    ("student", "Студент"),
    ("course_teacher", "Преподаватель курса"),
    ("methodist", "Методист"),
    ("admin", "Администратор"),
    ("owner", "Главный администратор"),
    ("buyer", "Покупатель"),
    ("seller", "Продавец"),
]

LANGUAGE_CHOICES = [("ky", "Кыргызча"), ("ru", "Русский"), ("uz", "O‘zbekcha")]


class Role(BaseModel):
    code = models.CharField("код", max_length=32, unique=True)
    name = models.CharField("название", max_length=100)

    class Meta:
        verbose_name = "роль"
        verbose_name_plural = "роли"
        ordering = ["code"]

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, roles=("registered",), full_name="", language="ky", **extra):
        if not email:
            raise ValueError("email required")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save()
        UserProfile.objects.create(user=user, full_name=full_name, language=language)
        if roles:
            user.roles.set(Role.objects.filter(code__in=roles))
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self.create_user(email, password, roles=("registered", "admin", "owner"), **extra)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField("email", unique=True)
    is_active = models.BooleanField("активен", default=True)
    is_staff = models.BooleanField("доступ в админку", default=False)
    roles = models.ManyToManyField(Role, blank=True, related_name="users", verbose_name="роли")
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "email"
    objects = UserManager()

    class Meta:
        verbose_name = "пользователь"
        verbose_name_plural = "пользователи"
        ordering = ["-created_at"]

    def __str__(self):
        return self.email

    def has_role(self, code: str) -> bool:
        return self.roles.filter(code=code).exists()

    @property
    def role_codes(self) -> list[str]:
        return list(self.roles.values_list("code", flat=True))


class UserProfile(BaseModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    full_name = models.CharField("ФИО", max_length=200, blank=True)
    school = models.CharField("учебное заведение", max_length=200, blank=True)
    language = models.CharField("язык", max_length=2, choices=LANGUAGE_CHOICES, default="ky")
    policy_accepted_at = models.DateTimeField("согласие с политикой", null=True, blank=True)

    class Meta:
        verbose_name = "профиль"
        verbose_name_plural = "профили"

    def __str__(self):
        return self.full_name or self.user.email
