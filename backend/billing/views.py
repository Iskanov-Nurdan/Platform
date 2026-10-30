from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Plan
from .serializers import PlanSerializer
from .services import effective_plan, get_subscription, period_bounds, remaining, used


@api_view(["GET"])
def subscription_me(request):
    sub = get_subscription(request.user)
    _, end = period_bounds()
    return Response(
        {
            "plan": PlanSerializer(effective_plan(request.user)).data,
            "ends_at": sub.ends_at,
            "used": used(request.user),
            "remaining": remaining(request.user),
            "period_end": end,
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def plans(request):
    return Response(PlanSerializer(Plan.objects.filter(is_public=True), many=True).data)
