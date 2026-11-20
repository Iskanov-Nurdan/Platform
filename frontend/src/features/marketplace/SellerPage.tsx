import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { formatDate } from "@/lib/format";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";
import { Input } from "@/ui/Field";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { Tile, som } from "./parts";

export function SellerPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["seller-me"], queryFn: endpoints.sellerMe });
  const courses = useQuery({ queryKey: ["seller-courses"], queryFn: endpoints.sellerCourses });
  const sales = useQuery({ queryKey: ["seller-sales"], queryFn: endpoints.sellerSales });
  const [form, setForm] = useState({ title_ru: "", price_som: "500" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const create = useMutation({
    mutationFn: () => endpoints.createSellerCourse({ title_ru: form.title_ru.trim(), price_som: Number(form.price_som) }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["seller-courses"] });
      nav(`/app/seller/courses/${c.slug}`);
    },
    onError: (err) => {
      const data = (err as { response?: { data?: Record<string, string> } }).response?.data ?? {};
      setErrors(data);
    },
  });

  const payFee = async () => {
    try {
      const r = await endpoints.checkout({ purpose: "seller_month" });
      nav(r.checkout_url);
    } catch (err) {
      toast.show({ kind: "error", text: errorMessage(err, t("pricing.payLater")) });
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.title_ru.trim()) return setErrors({ title_ru: t("common.required") });
    setErrors({});
    create.mutate();
  };

  if (!me.data) return <Spinner />;
  const m = me.data;
  const price = Number(form.price_som) || 0;
  const commission = Math.floor((price * m.commission_percent + 50) / 100);

  return (
    <div>
      <h1 className="page-title">{t("mk.seller.title")}</h1>

      <section className={`mt-6 flex flex-wrap items-center gap-4 rounded-panel border p-5 ${m.active ? "border-leaf/30 bg-leaf-soft/40" : "border-sun/40 bg-sun-soft/50"}`}>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">
            {m.active ? t("mk.seller.activeUntil", { date: formatDate(m.ends_at!, false) }) : t("mk.seller.inactive")}
          </p>
          <p className="mt-1 text-sm text-graphite">{t("mk.seller.feeNote", { fee: m.seller_fee_som, pct: m.commission_percent })}</p>
        </div>
        <Button onClick={payFee} variant={m.active ? "secondary" : "primary"}>
          {m.active ? t("mk.seller.extend", { fee: m.seller_fee_som }) : t("mk.seller.pay", { fee: m.seller_fee_som })}
        </Button>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label={t("mk.balance")} value={som(m.balance_som)} strong />
        <Tile label={t("mk.earned")} value={som(m.earned_som)} />
        <Tile label={t("mk.paidOut")} value={som(m.paid_out_som)} />
        <Tile label={t("mk.salesCount")} value={m.sales_count} />
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-medium text-ink">{t("mk.seller.myCourses")}</h2>
        <form onSubmit={submit} className="mt-3 grid grid-cols-1 gap-3 rounded-panel border border-paper-deep bg-white p-4 sm:grid-cols-[minmax(0,1fr)_160px_auto] sm:items-start">
          <Input label={t("mk.course.title")} value={form.title_ru} onChange={(e) => setForm((f) => ({ ...f, title_ru: e.target.value }))} error={errors.title_ru} />
          <Input label={t("mk.course.price")} type="number" min={0} value={form.price_som} onChange={(e) => setForm((f) => ({ ...f, price_som: e.target.value }))}
            error={errors.price_som} hint={price > 0 ? t("mk.youGet", { amount: price - commission }) : t("mk.free")} />
          <Button type="submit" loading={create.isPending} className="sm:mt-[26px]"><Plus className="h-4 w-4" />{t("mk.course.create")}</Button>
        </form>
        {courses.data?.length === 0 && <div className="mt-4"><EmptyState title={t("mk.seller.noCourses")} /></div>}
        <ul className="mt-4 divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white empty:hidden">
          {courses.data?.map((c) => (
            <li key={c.slug}>
              <Link to={`/app/seller/courses/${c.slug}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-paper-tint/50">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{c.title_ru}</span>
                  <span className="text-2xs text-graphite">{t("mk.lessonsN", { count: c.lessons.length })} · {t("mk.salesN", { count: c.sales_count })}</span>
                </span>
                <span className="tabular-nums text-ink">{c.price_som ? som(c.price_som) : t("mk.free")}</span>
                <Badge tone={c.is_published ? "leaf" : "neutral"}>{c.is_published ? t("mk.published") : t("mk.draft")}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-medium text-ink">{t("mk.sales")}</h2>
        {sales.data?.length === 0 ? (
          <p className="mt-3 text-sm text-graphite">{t("mk.noSales")}</p>
        ) : (
          <SalesTable rows={sales.data ?? []} showSeller={false} />
        )}
      </section>
    </div>
  );
}

export function SalesTable({ rows, showSeller }: { rows: import("@/api/types").SaleItem[]; showSeller: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="mt-3 overflow-x-auto rounded-panel border border-paper-deep bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-paper-tint text-left text-2xs uppercase tracking-wide text-graphite">
          <tr>
            <th className="px-4 py-2 font-medium">{t("mk.date")}</th>
            <th className="px-4 py-2 font-medium">{t("mk.course")}</th>
            {showSeller && <th className="px-4 py-2 font-medium">{t("mk.sellerCol")}</th>}
            <th className="px-4 py-2 font-medium">{t("mk.buyerCol")}</th>
            <th className="px-4 py-2 text-right font-medium">{t("mk.price")}</th>
            <th className="px-4 py-2 text-right font-medium">{t("mk.commission")}</th>
            <th className="px-4 py-2 text-right font-medium">{t("mk.toSeller")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-paper-deep">
          {rows.map((s) => (
            <tr key={s.id}>
              <td className="whitespace-nowrap px-4 py-2 text-graphite">{formatDate(s.created_at)}</td>
              <td className="px-4 py-2 text-ink">{s.course_title}</td>
              {showSeller && <td className="px-4 py-2 text-graphite">{s.seller_email ?? "—"}</td>}
              <td className="px-4 py-2 text-graphite">{s.buyer_email ?? "—"}</td>
              <td className="px-4 py-2 text-right tabular-nums">{som(s.amount_som)}</td>
              <td className="px-4 py-2 text-right tabular-nums text-graphite">{som(s.commission_som)} <span className="text-2xs">({s.commission_percent}%)</span></td>
              <td className="px-4 py-2 text-right font-medium tabular-nums text-ink">{som(s.seller_amount_som)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
