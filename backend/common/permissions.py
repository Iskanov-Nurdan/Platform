from rest_framework.permissions import BasePermission


def HasRole(*codes):
    class _HasRole(BasePermission):
        def has_permission(self, request, view):
            user = request.user
            return bool(user and user.is_authenticated and user.roles.filter(code__in=codes).exists())

    _HasRole.__name__ = f"HasRole_{'_'.join(codes)}"
    return _HasRole
