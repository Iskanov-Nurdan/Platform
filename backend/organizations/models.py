from django.conf import settings
from django.db import models

from common.models import BaseModel


class Organization(BaseModel):
    name = models.CharField("название", max_length=200)
    plan = models.ForeignKey("billing.Plan", null=True, blank=True, on_delete=models.SET_NULL, verbose_name="тариф")
    seats = models.PositiveIntegerField("мест", default=30)

    class Meta:
        verbose_name = "организация"
        verbose_name_plural = "организации"

    def __str__(self):
        return self.name


class Membership(BaseModel):
    ROLES = [("owner", "Владелец"), ("admin", "Администратор"), ("member", "Сотрудник")]
    org = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="memberships")
    role = models.CharField(max_length=10, choices=ROLES, default="member")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user"], name="one_org_per_user")]


class Invite(BaseModel):
    org = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="invites")
    email = models.EmailField()
    code = models.CharField(max_length=40, unique=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
