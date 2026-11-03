from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import LANGUAGE_CHOICES, User, UserProfile


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ["full_name", "school", "language"]


class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer()
    roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "roles", "profile", "created_at"]
        read_only_fields = ["id", "email", "roles", "created_at"]

    def get_roles(self, obj):
        return obj.role_codes

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("profile", {})
        for k, v in profile_data.items():
            setattr(instance.profile, k, v)
        instance.profile.save()
        return instance


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    full_name = serializers.CharField(max_length=200)
    language = serializers.ChoiceField(choices=LANGUAGE_CHOICES, default="ky")
    accept_policy = serializers.BooleanField(write_only=True)
    account_type = serializers.ChoiceField(choices=[("buyer", "Покупатель"), ("seller", "Продавец")], default="buyer")

    def validate_accept_policy(self, value):
        if not value:
            raise serializers.ValidationError("Нужно согласие с политикой конфиденциальности.")
        return value

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Пользователь с таким email уже существует.")
        return value

    def validate(self, attrs):
        try:
            password_validation.validate_password(attrs["password"], User(email=attrs["email"]))
        except DjangoValidationError as e:
            raise serializers.ValidationError({"password": list(e.messages)})
        return attrs

    def create(self, data):
        from django.utils import timezone

        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            full_name=data["full_name"],
            language=data["language"],
            roles=("registered", "teacher", data.get("account_type", "buyer")),
        )
        user.profile.policy_accepted_at = timezone.now()
        user.profile.save(update_fields=["policy_accepted_at"])
        return user


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField()


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField()
    new_password = serializers.CharField()
