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

    def delete(self, request):
        """Delete the account and personal data; payments stay as anonymized accounting records."""
        from organizations.models import Membership

        user = request.user
        if not user.check_password(request.data.get("password") or ""):
            return Response({"password": ["Неверный пароль."]}, status=400)
        m = Membership.objects.filter(user=user, role="owner").first()
        if m and m.org.memberships.count() > 1:
            return Response({"detail": "Сначала передайте организацию или исключите сотрудников."}, status=400)
        if m:
            m.org.delete()
        log_action(None, "account.delete")
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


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


class PrivacyPolicyView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from .policy import as_dict

        return Response(as_dict())


class ExportMyDataView(APIView):
    """Everything we store about the user, as a JSON download (ТЗ §22)."""

    def get(self, request):
        import json

        from django.http import HttpResponse

        from assessments.models import Attempt
        from consultations.models import ConsultationRequest
        from courses.models import Enrollment
        from documents.models import Document
        from generators.models import GenerationJob
        from payments.models import Payment
        from selftests.models import SelfTestResult
        from uploads.models import Upload

        u = request.user
        data = {
            "user": UserSerializer(u).data,
            "documents": [{"title": d.title, "doc_type": d.doc_type, "language": d.language, "content": d.content, "created_at": d.created_at,
                           "versions": list(d.versions.values("number", "note", "created_at"))} for d in Document.objects.filter(owner=u, is_deleted=False)],
            "uploads": list(Upload.objects.filter(owner=u).values("filename", "size", "created_at")),
            "generation_jobs": list(GenerationJob.objects.filter(owner=u).values("generator_type", "language", "status", "parameters", "created_at")),
            "payments": list(Payment.objects.filter(user=u).values("purpose", "amount_som", "status", "created_at", "paid_at")),
            "test_attempts": list(Attempt.objects.filter(user=u).values("test__title", "score", "max_score", "submitted_at")),
            "self_tests": list(SelfTestResult.objects.filter(user=u).values("test_code", "scores", "created_at")),
            "enrollments": list(Enrollment.objects.filter(user=u).values("course__slug", "created_at")),
            "consultations": [{"subject": c.subject, "status": c.status, "messages": list(c.messages.values("body", "is_staff", "created_at"))}
                              for c in ConsultationRequest.objects.filter(user=u)],
        }
        resp = HttpResponse(json.dumps(data, ensure_ascii=False, default=str, indent=1), content_type="application/json; charset=utf-8")
        resp["Content-Disposition"] = "attachment; filename*=UTF-8''my-data.json"
        log_action(u, "account.export", target=u, ip=client_ip(request))
        return resp
