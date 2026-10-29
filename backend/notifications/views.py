from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Notification


def _out(n):
    return {"id": str(n.id), "kind": n.kind, "title": n.title, "body": n.body, "link": n.link, "is_read": n.is_read, "created_at": n.created_at}


@api_view(["GET"])
def list_notifications(request):
    qs = Notification.objects.filter(user=request.user)
    return Response({"unread_count": qs.filter(is_read=False).count(), "results": [_out(n) for n in qs[:30]]})


@api_view(["POST"])
def mark_read(request, pk):
    n = get_object_or_404(Notification, pk=pk, user=request.user)
    n.is_read = True
    n.save(update_fields=["is_read", "updated_at"])
    return Response(_out(n))


@api_view(["POST"])
def mark_all_read(request):
    Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return Response({"unread_count": 0})
