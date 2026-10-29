from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import Plan, Subscription


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_free_subscription(sender, instance, created, **kwargs):
    if created and not kwargs.get("raw"):
        plan = Plan.objects.filter(code="free").first()
        if plan:
            Subscription.objects.get_or_create(user=instance, defaults={"plan": plan})
