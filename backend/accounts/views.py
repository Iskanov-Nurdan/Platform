from django.conf import settings
from django.contrib.auth import password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from audit.services import client_ip, log_action

from .models import User
from .serializers import (
    ChangePasswordSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetSerializer,
    RegisterSerializer,
    UserSerializer,
)


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        log_action(user, "auth.register", target=user, ip=client_ip(request))
        return Response({"user": UserSerializer(user).data, **tokens_for(user)}, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        data = request.data.copy()
        if "email" in data:
            data["email"] = str(data["email"]).lower()
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        log_action(serializer.user, "auth.login", target=serializer.user, ip=client_ip(request))
        return Response(serializer.validated_data)


class PasswordResetView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        s = PasswordResetSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=s.validated_data["email"], is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset?uid={uid}&token={token}"
            send_mail(
                "Восстановление доступа / Кирүүнү калыбына келтирүү",
                f"Чтобы задать новый пароль, перейдите по ссылке:\n{link}\n\n"
                f"Жаңы сырсөз коюу үчүн шилтемеге өтүңүз:\n{link}\n",
                None,
                [user.email],
            )
            log_action(user, "auth.password_reset_requested", target=user, ip=client_ip(request))
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        s = PasswordResetConfirmSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(d["uid"])))
        except (User.DoesNotExist, ValueError, TypeError, DjangoValidationError):
            user = None
        if user is None or not default_token_generator.check_token(user, d["token"]):
            return Response({"detail": "Ссылка недействительна или устарела."}, status=400)
        try:
            password_validation.validate_password(d["password"], user)
        except DjangoValidationError as e:
            return Response({"password": list(e.messages)}, status=400)
        user.set_password(d["password"])
        user.save()
        log_action(user, "auth.password_reset", target=user, ip=client_ip(request))
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        s = UserSerializer(request.user, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    def post(self, request):
        s = ChangePasswordSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(s.validated_data["old_password"]):
            return Response({"old_password": ["Неверный пароль."]}, status=400)
        try:
            password_validation.validate_password(s.validated_data["new_password"], user)
        except DjangoValidationError as e:
            return Response({"new_password": list(e.messages)}, status=400)
        user.set_password(s.validated_data["new_password"])
        user.save()
        log_action(user, "auth.password_changed", target=user, ip=client_ip(request))
        return Response(status=status.HTTP_204_NO_CONTENT)
