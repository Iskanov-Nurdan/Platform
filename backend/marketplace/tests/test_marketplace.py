from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from marketplace.models import MarketplaceSettings, Payout, Sale, SellerSubscription
from marketplace.services import split

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def demo(settings):
    settings.PAYMENT_DEMO_SECRET = "s"
    settings.PAYMENT_DEMO_ENABLED = True


def client(u):
    c = APIClient()
    c.force_authenticate(u)
    return c


@pytest.fixture
def seller(make_user):
    u = make_user("seller@x.kg", roles=("registered", "seller"))
    SellerSubscription.objects.create(user=u, ends_at=timezone.now() + timedelta(days=10))
    return u


@pytest.fixture
def buyer(make_user):
    return make_user("buyer@x.kg", roles=("registered", "buyer"))


@pytest.fixture
def owner(make_user):
    return make_user("boss@x.kg", roles=("registered", "owner"))


def create_course(seller, price=500, publish=True):
    r = client(seller).post("/api/v1/seller/courses/", {"title_ru": "Excel", "price_som": price}, format="json")
    assert r.status_code == 201, r.content
    slug = r.json()["slug"]
    client(seller).post(f"/api/v1/seller/courses/{slug}/lessons/", {"title": "Урок 1", "text": "Текст"}, format="json")
    if publish:
        assert client(seller).patch(f"/api/v1/seller/courses/{slug}/", {"is_published": True}, format="json").status_code == 200
    return slug


def buy(buyer, slug):
    c = client(buyer)
    r = c.post("/api/v1/payments/checkout/", {"purpose": "course", "course_slug": slug}, format="json")
    assert r.status_code == 201, r.content
    pid = r.json()["payment_id"]
    assert c.post(f"/api/v1/payments/demo/{pid}/simulate/", {"result": "success"}, format="json").json()["status"] == "succeeded"
    return pid


def test_split_rounds_and_keeps_every_som():
    assert split(500, 10) == (50, 450)
    assert split(333, 10) == (33, 300)
    assert split(5, 10) == (1, 4)


def test_purchase_splits_10_percent(seller, buyer):
    slug = create_course(seller)
    assert slug in [c["slug"] for c in client(buyer).get("/api/v1/courses/").json()]
    buy(buyer, slug)
    sale = Sale.objects.get()
    assert (sale.amount_som, sale.commission_som, sale.seller_amount_som, sale.seller_id) == (500, 50, 450, seller.id)
    me = client(seller).get("/api/v1/seller/me/").json()
    assert me["balance_som"] == 450 and me["sales_count"] == 1
    assert client(buyer).post(f"/api/v1/courses/{slug}/enroll/").status_code == 201


def test_commission_change_does_not_rewrite_past_sales(seller, buyer, make_user):
    slug = create_course(seller)
    buy(buyer, slug)
    s = MarketplaceSettings.get()
    s.commission_percent = 20
    s.save()
    buy(make_user("b2@x.kg", roles=("registered", "buyer")), slug)
    assert sorted(Sale.objects.values_list("commission_som", flat=True)) == [50, 100]


def test_publishing_needs_paid_seller_access(make_user):
    s = make_user("new@x.kg", roles=("registered", "seller"))
    slug = create_course(s, publish=False)
    r = client(s).patch(f"/api/v1/seller/courses/{slug}/", {"is_published": True}, format="json")
    assert r.status_code == 400 and "is_published" in r.json()
    c = client(s)
    pid = c.post("/api/v1/payments/checkout/", {"purpose": "seller_month"}, format="json").json()["payment_id"]
    c.post(f"/api/v1/payments/demo/{pid}/simulate/", {"result": "success"}, format="json")
    assert client(s).get("/api/v1/seller/me/").json()["active"] is True
    assert client(s).patch(f"/api/v1/seller/courses/{slug}/", {"is_published": True}, format="json").status_code == 200


def test_lapsed_seller_course_leaves_catalog_and_cannot_be_bought(seller, buyer):
    slug = create_course(seller)
    SellerSubscription.objects.filter(user=seller).update(ends_at=timezone.now() - timedelta(days=1))
    assert slug not in [c["slug"] for c in client(buyer).get("/api/v1/courses/").json()]
    r = client(buyer).post("/api/v1/payments/checkout/", {"purpose": "course", "course_slug": slug}, format="json")
    assert r.status_code == 400


def test_buyer_cannot_pay_seller_fee_or_use_seller_api(buyer):
    assert client(buyer).post("/api/v1/payments/checkout/", {"purpose": "seller_month"}, format="json").status_code == 400
    assert client(buyer).get("/api/v1/seller/courses/").status_code == 403


def test_seller_cannot_edit_foreign_course(seller, make_user):
    slug = create_course(seller)
    other = make_user("o@x.kg", roles=("registered", "seller"))
    assert client(other).patch(f"/api/v1/seller/courses/{slug}/", {"price_som": 1}, format="json").status_code == 404


def test_owner_finance_and_payout(owner, seller, buyer):
    buy(buyer, create_course(seller))
    f = client(owner).get("/api/v1/owner/finance/").json()
    assert f["commission_som"] == 50 and f["owed_to_sellers_som"] == 450 and f["income_som"] == 50
    c = client(owner)
    assert c.post("/api/v1/owner/payouts/", {"seller_id": str(seller.id), "amount_som": 500}, format="json").status_code == 400
    assert c.post("/api/v1/owner/payouts/", {"seller_id": str(seller.id), "amount_som": 450}, format="json").status_code == 201
    assert c.post("/api/v1/owner/expenses/", {"title": "Хостинг", "amount_som": 20}, format="json").status_code == 201
    f = c.get("/api/v1/owner/finance/").json()
    assert (f["owed_to_sellers_som"], f["paid_out_som"], f["expenses_som"], f["profit_som"]) == (0, 450, 20, 30)
    assert Payout.objects.count() == 1


def test_owner_sees_users_and_changes_roles(owner, seller, buyer):
    c = client(owner)
    r = c.get("/api/v1/owner/users/", {"role": "seller"}).json()
    assert [u["email"] for u in r["results"]] == ["seller@x.kg"]
    r = c.patch(f"/api/v1/owner/users/{buyer.id}/", {"roles": ["buyer", "seller"]}, format="json")
    assert r.status_code == 200 and set(r.json()["roles"]) >= {"buyer", "seller", "registered"}
    assert c.patch(f"/api/v1/owner/users/{buyer.id}/", {"roles": ["owner"]}, format="json").status_code == 400
    assert c.patch(f"/api/v1/owner/users/{owner.id}/", {"is_active": False}, format="json").status_code == 400
    c.patch(f"/api/v1/owner/users/{buyer.id}/", {"is_active": False}, format="json")
    buyer.refresh_from_db()
    assert buyer.is_active is False


def test_owner_endpoints_closed_to_regular_admin_and_seller(make_user, seller):
    admin = make_user("a@x.kg", roles=("registered", "admin"))
    for u in (admin, seller):
        assert client(u).get("/api/v1/owner/finance/").status_code == 403
        assert client(u).get("/api/v1/owner/users/").status_code == 403


def test_owner_updates_settings(owner):
    c = client(owner)
    assert c.patch("/api/v1/owner/settings/", {"commission_percent": 95}, format="json").status_code == 400
    assert c.patch("/api/v1/owner/settings/", {"commission_percent": 15, "seller_fee_som": 400}, format="json").json() == {
        "commission_percent": 15, "seller_fee_som": 400}


def test_register_as_seller():
    r = APIClient().post("/api/v1/auth/register/", {"email": "s@new.kg", "password": "Str0ng-pass!x", "full_name": "S", "accept_policy": True,
                                                   "account_type": "seller"}, format="json")
    assert r.status_code == 201 and "seller" in r.json()["user"]["roles"]
