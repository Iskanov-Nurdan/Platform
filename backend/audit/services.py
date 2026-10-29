from .models import AuditLog


def log_action(actor, action: str, target=None, meta: dict | None = None, ip: str | None = None) -> AuditLog:
    target_type = target_id = ""
    if target is not None:
        target_type = target._meta.label_lower
        target_id = str(target.pk)
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        target_type=target_type,
        target_id=target_id,
        meta=meta or {},
        ip=ip,
    )


def client_ip(request) -> str | None:
    return request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR")
