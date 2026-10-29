from .models import Notification


def notify(user, kind: str, title: str, body: str = "", link: str = "") -> Notification:
    return Notification.objects.create(user=user, kind=kind, title=title[:255], body=body, link=link[:255])
