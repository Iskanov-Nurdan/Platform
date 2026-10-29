from rest_framework import serializers

from .models import Plan


class PlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Plan
        fields = ["code", "name_ky", "name_ru", "monthly_generations", "allowed_generators", "price_som"]
