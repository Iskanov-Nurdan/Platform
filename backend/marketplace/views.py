"""Seller cabinet (/seller/...) and the main admin's panel (/owner/...)."""

import uuid
from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import Role, User
from audit.services import client_ip, log_action
from common.pagination import DefaultPagination
from common.permissions import HasRole
from courses.models import Course, CourseModule, Lesson
from payments.models import Payment

from .models import Expense, MarketplaceSettings, Payout, Sale, SellerSubscription
from .services import seller_active, seller_balance

IsSeller = HasRole("seller")
IsOwner = HasRole("owner")
# roles the main admin may hand out; "owner" itself is never assignable: there is exactly one main admin
ASSIGNABLE_ROLES = ["buyer", "seller", "teacher", "student", "course_teacher", "methodist", "admin"]


def _text_to_doc(text: str) -> dict:
    paras = [p.strip() for p in (text or "").split("\n") if p.strip()]
    return {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": p}]} for p in paras]}


def _doc_to_text(doc: dict) -> str:
    return "\n".join("".join(n.get("text", "") for n in block.get("content", []) or []) for block in (doc or {}).get("content", []) or [])


def _settings_out(s: MarketplaceSettings) -> dict:
    return {"commission_percent": s.commission_percent, "seller_fee_som": s.seller_fee_som}


def _sale_out(s: Sale) -> dict:
    return {"id": str(s.id), "course_title": s.course_title, "course_slug": s.course.slug if s.course else None,
            "seller_email": s.seller.email if s.seller else None, "buyer_email": s.buyer.email if s.buyer else None,
            "amount_som": s.amount_som, "commission_percent": s.commission_percent, "commission_som": s.commission_som,
            "seller_amount_som": s.seller_amount_som, "created_at": s.created_at}


# ---------- seller ----------

def _course_out(c: Course) -> dict:
    lessons = Lesson.objects.filter(module__course=c).order_by("module__order", "order")
    return {"slug": c.slug, "title_ru": c.title_ru, "title_ky": c.title_ky, "description_ru": c.description_ru, "description_ky": c.description_ky,
            "goals_ru": c.goals_ru, "goals_ky": c.goals_ky, "duration_hours": c.duration_hours, "price_som": c.price_som,
            "is_published": c.is_published, "sales_count": c.sales.count(), "created_at": c.created_at,
            "lessons": [{"id": str(l.id), "title_ru": l.title_ru, "title_ky": l.title_ky, "text": _doc_to_text(l.body_ru),
                         "video_url": l.video_url} for l in lessons]}


COURSE_FIELDS = ["title_ru", "title_ky", "description_ru", "description_ky", "goals_ru", "goals_ky"]


def _apply_course(c: Course, data, user) -> dict:
    errors = {}
    for f in COURSE_FIELDS:
        if f in data:
            setattr(c, f, str(data.get(f) or "").strip()[:200 if f.startswith("title") else 5000])
    if not c.title_ru and not c.title_ky:
        errors["title_ru"] = "Укажите название курса."
    c.title_ru = c.title_ru or c.title_ky
    c.title_ky = c.title_ky or c.title_ru
    if "price_som" in data:
        try:
            price = int(data.get("price_som"))
            if not 0 <= price <= 1_000_000:
                raise ValueError
            c.price_som = price
        except (TypeError, ValueError):
            errors["price_som"] = "Цена — целое число от 0 до 1 000 000 сом."
    if "duration_hours" in data:
        try:
            c.duration_hours = max(1, min(1000, int(data.get("duration_hours"))))
        except (TypeError, ValueError):
            errors["duration_hours"] = "Укажите длительность в часах."
    c.access = "paid" if c.price_som > 0 else "free"
    if "is_published" in data:
        want = bool(data.get("is_published"))
        if want and not seller_active(user):
            errors["is_published"] = "Чтобы публиковать курсы, оплатите доступ продавца."
        else:
            c.is_published = want
    return errors


@api_view(["GET"])
@permission_classes([IsSeller])
def seller_me(request):
    sub = SellerSubscription.objects.filter(user=request.user).first()
    s = MarketplaceSettings.get()
    sales = Sale.objects.filter(seller=request.user)
    return Response({"active": bool(sub and sub.is_active), "ends_at": sub.ends_at if sub else None, **_settings_out(s),
                     **seller_balance(request.user), "sales_count": sales.count(),
                     "turnover_som": sales.aggregate(s=Sum("amount_som"))["s"] or 0,
                     "commission_paid_som": sales.aggregate(s=Sum("commission_som"))["s"] or 0})


@api_view(["GET", "POST"])
@permission_classes([IsSeller])
def seller_courses(request):
    if request.method == "GET":
        return Response([_course_out(c) for c in Course.objects.filter(teacher=request.user).order_by("-created_at")])
    c = Course(slug=f"c-{uuid.uuid4().hex[:10]}", teacher=request.user, is_published=False,
               teacher_name=request.user.profile.full_name or request.user.email)
    errors = _apply_course(c, request.data, request.user)
    if errors:
        return Response(errors, status=400)
    c.save()
    log_action(request.user, "seller.course_create", target=c, ip=client_ip(request))
    return Response(_course_out(c), status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsSeller])
def seller_course(request, slug):
    c = get_object_or_404(Course, slug=slug, teacher=request.user)
    if request.method == "GET":
        return Response(_course_out(c))
    if request.method == "DELETE":
        if c.sales.exists() or Payment.objects.filter(course=c).exists():
            return Response({"detail": "Курс уже покупали — его можно только снять с публикации."}, status=400)
        c.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    errors = _apply_course(c, request.data, request.user)
    if errors:
        return Response(errors, status=400)
    c.save()
    return Response(_course_out(c))


@api_view(["POST"])
@permission_classes([IsSeller])
def seller_add_lesson(request, slug):
    c = get_object_or_404(Course, slug=slug, teacher=request.user)
    title = str(request.data.get("title") or "").strip()[:200]
    if not title:
        return Response({"title": "Укажите название урока."}, status=400)
    module = c.modules.order_by("order").first() or CourseModule.objects.create(course=c, order=1, title_ru="Уроки", title_ky="Сабактар")
    doc = _text_to_doc(str(request.data.get("text") or "")[:50000])
    video = str(request.data.get("video_url") or "").strip()[:200]
    if video and not video.startswith(("http://", "https://")):
        return Response({"video_url": "Ссылка должна начинаться с https://"}, status=400)
    Lesson.objects.create(module=module, order=module.lessons.count() + 1, title_ru=title, title_ky=title, body_ru=doc, body_ky=doc, video_url=video)
    return Response(_course_out(c), status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsSeller])
def seller_delete_lesson(request, pk):
    lesson = get_object_or_404(Lesson, pk=pk, module__course__teacher=request.user)
    c = lesson.module.course
    lesson.delete()
    return Response(_course_out(c))


@api_view(["GET"])
@permission_classes([IsSeller])
def seller_sales(request):
    return Response([_sale_out(s) for s in Sale.objects.filter(seller=request.user).select_related("course", "seller", "buyer")[:500]])


# ---------- main admin ----------

def _user_out(u: User) -> dict:
    sub = getattr(u, "seller_subscription", None)
    return {"id": str(u.id), "email": u.email, "full_name": u.profile.full_name if hasattr(u, "profile") else "",
            "roles": [r.code for r in u.roles.all()], "is_active": u.is_active, "created_at": u.created_at,
            "seller_active_until": sub.ends_at if sub and sub.is_active else None,
            "purchases_count": u.purchases_count, "spent_som": u.spent_som or 0,
            "sales_count": u.sales_count, "earned_som": u.earned_som or 0}


@api_view(["GET"])
@permission_classes([IsOwner])
def owner_users(request):
    qs = User.objects.all()
    q = (request.query_params.get("q") or "").strip()
    if q:
        qs = qs.filter(Q(email__icontains=q) | Q(profile__full_name__icontains=q))
    role = request.query_params.get("role")
    if role:
        qs = qs.filter(roles__code=role)
    ids = list(qs.distinct().order_by("-created_at").values_list("id", flat=True))
    pager = DefaultPagination()
    page = pager.paginate_queryset(ids, request)
    # aggregates are computed per page so the joins never multiply each other's sums
    by_id = {u.id: u for u in _annotated(page)}
    return pager.get_paginated_response([_user_out(by_id[i]) for i in page])


def _annotated(ids):
    users = list(User.objects.filter(id__in=ids).select_related("profile", "seller_subscription").prefetch_related("roles"))
    spent = dict(Payment.objects.filter(user_id__in=ids, status="succeeded").values_list("user").annotate(s=Sum("amount_som")).values_list("user", "s"))
    bought = dict(Sale.objects.filter(buyer_id__in=ids).values_list("buyer").annotate(c=Count("id")).values_list("buyer", "c"))
    sold = {r["seller"]: r for r in Sale.objects.filter(seller_id__in=ids).values("seller").annotate(c=Count("id"), s=Sum("seller_amount_som"))}
    for u in users:
        u.spent_som = spent.get(u.id, 0)
        u.purchases_count = bought.get(u.id, 0)
        u.sales_count = sold.get(u.id, {}).get("c", 0)
        u.earned_som = sold.get(u.id, {}).get("s", 0)
    return users


@api_view(["PATCH"])
@permission_classes([IsOwner])
def owner_user(request, pk):
    u = get_object_or_404(User, pk=pk)
    if u.has_role("owner"):
        return Response({"detail": "Главного администратора изменить нельзя."}, status=400)
    if "roles" in request.data:
        codes = request.data.get("roles") or []
        if not isinstance(codes, list) or any(c not in ASSIGNABLE_ROLES for c in codes):
            return Response({"roles": f"Допустимые роли: {', '.join(ASSIGNABLE_ROLES)}."}, status=400)
        keep = [c for c in u.role_codes if c not in ASSIGNABLE_ROLES]  # "registered" and other system roles stay
        u.roles.set(Role.objects.filter(code__in=keep + codes))
        u.is_staff = "admin" in codes
    if "is_active" in request.data:
        u.is_active = bool(request.data.get("is_active"))
    u.save()
    log_action(request.user, "owner.user_update", target=u, meta={"roles": u.role_codes, "is_active": u.is_active}, ip=client_ip(request))
    return Response(_user_out(_annotated([u.id])[0]))


@api_view(["GET", "PATCH"])
@permission_classes([IsOwner])
def owner_settings(request):
    s = MarketplaceSettings.get()
    if request.method == "PATCH":
        errors = {}
        for field, hi in (("commission_percent", 90), ("seller_fee_som", 1_000_000)):
            if field in request.data:
                try:
                    v = int(request.data[field])
                    if not 0 <= v <= hi:
                        raise ValueError
                    setattr(s, field, v)
                except (TypeError, ValueError):
                    errors[field] = f"Целое число от 0 до {hi}."
        if errors:
            return Response(errors, status=400)
        s.save()
        log_action(request.user, "owner.settings_update", target=s, meta=_settings_out(s), ip=client_ip(request))
    return Response(_settings_out(s))


def _period(request):
    try:
        days = int(request.query_params.get("days", 0))
    except ValueError:
        days = 0
    return timezone.now() - timedelta(days=days) if days > 0 else None


@api_view(["GET"])
@permission_classes([IsOwner])
def owner_finance(request):
    since = _period(request)
    paid = Payment.objects.filter(status="succeeded")
    sales, payouts, expenses = Sale.objects.all(), Payout.objects.all(), Expense.objects.all()
    if since:
        paid, sales, payouts = paid.filter(paid_at__gte=since), sales.filter(created_at__gte=since), payouts.filter(created_at__gte=since)
        expenses = expenses.filter(spent_on__gte=timezone.localtime(since).date())

    def total(qs, field="amount_som"):
        return qs.aggregate(s=Sum(field))["s"] or 0

    received = total(paid)
    marketplace_courses = total(sales)
    commission = total(sales, "commission_som")
    seller_share = total(sales, "seller_amount_som")
    seller_fees = total(paid.filter(purpose="seller_month"))
    plans = total(paid.filter(purpose__in=["plan_month", "plan_year"]))
    own_courses = total(paid.filter(purpose="course", sale__isnull=True))
    income = commission + seller_fees + plans + own_courses
    spent = total(expenses)
    owed = (Sale.objects.aggregate(s=Sum("seller_amount_som"))["s"] or 0) - (Payout.objects.aggregate(s=Sum("amount_som"))["s"] or 0)
    sellers = []
    for row in Sale.objects.values("seller", "seller__email").annotate(n=Count("id"), turnover=Sum("amount_som"), commission=Sum("commission_som"),
                                                                        earned=Sum("seller_amount_som")).order_by("-turnover"):
        if row["seller"] is None:
            continue
        out = Payout.objects.filter(seller=row["seller"]).aggregate(s=Sum("amount_som"))["s"] or 0
        sellers.append({"seller_id": str(row["seller"]), "email": row["seller__email"], "sales_count": row["n"], "turnover_som": row["turnover"],
                        "commission_som": row["commission"], "earned_som": row["earned"], "paid_out_som": out, "balance_som": row["earned"] - out})
    return Response({
        **_settings_out(MarketplaceSettings.get()),
        "received_som": received,                 # all money buyers and sellers paid in
        "marketplace_turnover_som": marketplace_courses,
        "commission_som": commission,
        "seller_fees_som": seller_fees,
        "plans_som": plans,
        "own_courses_som": own_courses,
        "income_som": income,                     # what the platform keeps
        "expenses_som": spent,
        "profit_som": income - spent,
        "sellers_share_som": seller_share,
        "paid_out_som": total(payouts),
        "owed_to_sellers_som": owed,              # all time: debt does not reset with the period filter
        "users_total": User.objects.count(),
        "sellers_total": User.objects.filter(roles__code="seller").count(),
        "sellers_active": SellerSubscription.objects.filter(ends_at__gt=timezone.now(), user__roles__code="seller").count(),
        "buyers_total": User.objects.filter(roles__code="buyer").count(),
        "sales_count": sales.count(),
        "sellers": sellers,
    })


@api_view(["GET"])
@permission_classes([IsOwner])
def owner_sales(request):
    qs = Sale.objects.select_related("course", "seller", "buyer")
    since = _period(request)
    if since:
        qs = qs.filter(created_at__gte=since)
    return Response([_sale_out(s) for s in qs[:500]])


def _amount(data):
    try:
        v = int(data.get("amount_som"))
        return v if 0 < v <= 100_000_000 else None
    except (TypeError, ValueError):
        return None


@api_view(["GET", "POST"])
@permission_classes([IsOwner])
def owner_payouts(request):
    if request.method == "POST":
        seller = get_object_or_404(User, pk=request.data.get("seller_id"), roles__code="seller")
        amount = _amount(request.data)
        if amount is None:
            return Response({"amount_som": "Укажите сумму больше нуля."}, status=400)
        with transaction.atomic():
            User.objects.select_for_update().filter(pk=seller.pk).first()  # serialize payouts per seller
            if amount > seller_balance(seller)["balance_som"]:
                return Response({"amount_som": "Сумма больше, чем платформа должна продавцу."}, status=400)
            p = Payout.objects.create(seller=seller, amount_som=amount, note=str(request.data.get("note") or "")[:300], created_by=request.user)
        log_action(request.user, "owner.payout", target=p, meta={"amount": amount}, ip=client_ip(request))
        from notifications.services import notify

        notify(seller, "payout", "Выплата от платформы", f"{amount} сом", "/app/seller")
    return Response([{"id": str(p.id), "seller_email": p.seller.email if p.seller else None, "amount_som": p.amount_som, "note": p.note,
                      "created_at": p.created_at} for p in Payout.objects.select_related("seller")[:500]],
                    status=status.HTTP_201_CREATED if request.method == "POST" else 200)


def _expense_out(e: Expense) -> dict:
    return {"id": str(e.id), "title": e.title, "amount_som": e.amount_som, "spent_on": e.spent_on, "created_at": e.created_at}


@api_view(["GET", "POST"])
@permission_classes([IsOwner])
def owner_expenses(request):
    if request.method == "POST":
        title = str(request.data.get("title") or "").strip()[:200]
        amount = _amount(request.data)
        errors = {}
        if not title:
            errors["title"] = "Укажите статью расхода."
        if amount is None:
            errors["amount_som"] = "Укажите сумму больше нуля."
        spent_on = timezone.localdate()
        if request.data.get("spent_on"):
            from datetime import date

            try:
                spent_on = date.fromisoformat(str(request.data["spent_on"]))
            except ValueError:
                errors["spent_on"] = "Дата в формате ГГГГ-ММ-ДД."
        if errors:
            return Response(errors, status=400)
        e = Expense.objects.create(title=title, amount_som=amount, spent_on=spent_on, created_by=request.user)
        log_action(request.user, "owner.expense", target=e, meta={"amount": amount}, ip=client_ip(request))
        return Response(_expense_out(e), status=status.HTTP_201_CREATED)
    return Response([_expense_out(e) for e in Expense.objects.all()[:500]])


@api_view(["DELETE"])
@permission_classes([IsOwner])
def owner_expense(request, pk):
    get_object_or_404(Expense, pk=pk).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
