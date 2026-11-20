import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { SellerFinanceRow } from "@/api/types";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate } from "@/lib/format";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { SalesTable } from "./SellerPage";
import { Tile, som } from "./parts";

const PERIODS = [7, 30, 365, 0];

function useFail() {
  const { t } = useTranslation();
  const toast = useToast();
  return (err: unknown) => toast.show({ kind: "error", text: errorMessage(err, t("common.networkError")) });
}

function SettingsCard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const fail = useFail();
  const s = useQuery({ queryKey: ["owner-settings"], queryFn: endpoints.ownerSettings });
  const [form, setForm] = useState({ commission_percent: "", seller_fee_som: "" });
  useEffect(() => {
    if (s.data) setForm({ commission_percent: String(s.data.commission_percent), seller_fee_som: String(s.data.seller_fee_som) });
  }, [s.data]);
  const save = useMutation({
    mutationFn: () => endpoints.ownerSaveSettings({ commission_percent: Number(form.commission_percent), seller_fee_som: Number(form.seller_fee_som) }),
    onSuccess: (d) => {
      qc.setQueryData(["owner-settings"], d);
      qc.invalidateQueries({ queryKey: ["owner-finance"] });
      toast.show({ kind: "success", text: t("mk.saved") });
    },
    onError: fail,
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="flex flex-col gap-3 rounded-panel border border-paper-deep bg-white p-5">
      <h2 className="font-medium text-ink">{t("mk.fin.settings")}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input label={t("mk.fin.commissionPct")} type="number" min={0} max={90} value={form.commission_percent}
          onChange={(e) => setForm((f) => ({ ...f, commission_percent: e.target.value }))} hint={t("mk.fin.commissionHint")} />
        <Input label={t("mk.fin.sellerFee")} type="number" min={0} value={form.seller_fee_som}
          onChange={(e) => setForm((f) => ({ ...f, seller_fee_som: e.target.value }))} />
      </div>
      <div><Button type="submit" loading={save.isPending}>{t("common.save")}</Button></div>
    </form>
  );
}

function PayoutForm({ sellers }: { sellers: SellerFinanceRow[] }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const fail = useFail();
  const owed = sellers.filter((s) => s.balance_som > 0);
  const [sellerId, setSellerId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const current = owed.find((s) => s.seller_id === sellerId);
  const m = useMutation({
    mutationFn: () => endpoints.ownerPayout({ seller_id: sellerId, amount_som: Number(amount), note }),
    onSuccess: () => {
      setAmount(""); setNote(""); setSellerId("");
      qc.invalidateQueries({ queryKey: ["owner-finance"] });
      qc.invalidateQueries({ queryKey: ["owner-payouts"] });
    },
    onError: fail,
  });
  if (owed.length === 0) return <p className="text-sm text-graphite">{t("mk.fin.nothingOwed")}</p>;
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); m.mutate(); }} className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)_auto] sm:items-end">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        {t("mk.sellerCol")}
        <select value={sellerId} onChange={(e) => { setSellerId(e.target.value); const s = owed.find((x) => x.seller_id === e.target.value); setAmount(s ? String(s.balance_som) : ""); }}
          className="h-10 rounded-ctl border border-paper-deep bg-white px-3 text-[15px] font-normal focus:border-brand focus:outline-none">
          <option value="">—</option>
          {owed.map((s) => <option key={s.seller_id} value={s.seller_id}>{s.email} · {som(s.balance_som)}</option>)}
        </select>
      </label>
      <Input label={t("mk.fin.amount")} type="number" min={1} max={current?.balance_som} value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Input label={t("mk.fin.note")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("mk.fin.notePh")} />
      <Button type="submit" loading={m.isPending} disabled={!sellerId || !Number(amount)}>{t("mk.fin.pay")}</Button>
    </form>
  );
}

function Expenses() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const fail = useFail();
  const list = useQuery({ queryKey: ["owner-expenses"], queryFn: endpoints.ownerExpenses });
  const [form, setForm] = useState({ title: "", amount_som: "", spent_on: "" });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["owner-expenses"] }); qc.invalidateQueries({ queryKey: ["owner-finance"] }); };
  const add = useMutation({
    mutationFn: () => endpoints.ownerAddExpense({ title: form.title.trim(), amount_som: Number(form.amount_som), spent_on: form.spent_on || undefined }),
    onSuccess: () => { setForm({ title: "", amount_som: "", spent_on: "" }); refresh(); },
    onError: fail,
  });
  const del = useMutation({ mutationFn: endpoints.ownerDeleteExpense, onSuccess: refresh, onError: fail });
  return (
    <section className="rounded-panel border border-paper-deep bg-white p-5">
      <h2 className="font-medium text-ink">{t("mk.fin.expenses")}</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="sm:col-span-3">
          <Input label={t("mk.fin.expenseTitle")} placeholder={t("mk.fin.expensePh")} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        </div>
        <Input label={t("mk.fin.amount")} type="number" min={1} value={form.amount_som} onChange={(e) => setForm((f) => ({ ...f, amount_som: e.target.value }))} />
        <Input label={t("mk.date")} type="date" value={form.spent_on} onChange={(e) => setForm((f) => ({ ...f, spent_on: e.target.value }))} />
        <Button type="submit" variant="secondary" loading={add.isPending} disabled={!form.title.trim() || !Number(form.amount_som)}>{t("mk.fin.addExpense")}</Button>
      </form>
      <ul className="mt-4 divide-y divide-paper-deep empty:hidden">
        {list.data?.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="w-24 shrink-0 text-graphite">{formatDate(e.spent_on, false)}</span>
            <span className="min-w-0 flex-1 text-ink">{e.title}</span>
            <span className="tabular-nums text-margin">−{som(e.amount_som)}</span>
            <button type="button" aria-label={t("common.delete")} onClick={() => window.confirm(t("mk.fin.confirmDelete")) && del.mutate(e.id)} className="rounded-ctl p-1 text-graphite hover:text-margin">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OwnerFinancePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isOwner = !!user?.roles.includes("owner");
  const [days, setDays] = useState(30);
  const f = useQuery({ queryKey: ["owner-finance", days], queryFn: () => endpoints.ownerFinance(days), enabled: isOwner });
  const sales = useQuery({ queryKey: ["owner-sales", days], queryFn: () => endpoints.ownerSales(days), enabled: isOwner });
  const payouts = useQuery({ queryKey: ["owner-payouts"], queryFn: endpoints.ownerPayouts, enabled: isOwner });
  if (!isOwner) return <p className="text-graphite">403</p>;
  if (!f.data) return <Spinner />;
  const d = f.data;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="page-title min-w-0 flex-1">{t("mk.fin.title")}</h1>
        <div role="group" aria-label={t("mk.fin.period")} className="inline-flex rounded-ctl border border-paper-deep bg-white p-0.5">
          {PERIODS.map((p) => (
            <button key={p} type="button" aria-pressed={days === p} onClick={() => setDays(p)}
              className={`rounded-[6px] px-3 py-1.5 text-sm ${days === p ? "bg-brand text-paper" : "text-graphite hover:text-ink"}`}>
              {p ? t("mk.fin.days", { count: p }) : t("mk.fin.allTime")}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile label={t("mk.fin.income")} value={som(d.income_som)} tone="plus" strong hint={t("mk.fin.incomeHint")} />
        <Tile label={t("mk.fin.expensesTotal")} value={som(d.expenses_som)} tone="minus" strong />
        <Tile label={t("mk.fin.profit")} value={som(d.profit_som)} tone={d.profit_som < 0 ? "minus" : undefined} strong />
      </div>

      <h2 className="mt-8 text-lg font-medium text-ink">{t("mk.fin.incomeBreakdown")}</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label={t("mk.fin.commissionTotal", { pct: d.commission_percent })} value={som(d.commission_som)} hint={t("mk.fin.fromTurnover", { v: som(d.marketplace_turnover_som) })} />
        <Tile label={t("mk.fin.sellerFees")} value={som(d.seller_fees_som)} hint={t("mk.fin.perMonth", { v: som(d.seller_fee_som) })} />
        <Tile label={t("mk.fin.plans")} value={som(d.plans_som)} />
        <Tile label={t("mk.fin.ownCourses")} value={som(d.own_courses_som)} />
      </div>

      <h2 className="mt-8 text-lg font-medium text-ink">{t("mk.fin.moneyFlow")}</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label={t("mk.fin.received")} value={som(d.received_som)} />
        <Tile label={t("mk.fin.sellersShare")} value={som(d.sellers_share_som)} />
        <Tile label={t("mk.fin.paidOut")} value={som(d.paid_out_som)} />
        <Tile label={t("mk.fin.owed")} value={som(d.owed_to_sellers_som)} tone={d.owed_to_sellers_som > 0 ? "minus" : undefined} hint={t("mk.fin.allTimeHint")} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label={t("mk.fin.users")} value={d.users_total} />
        <Tile label={t("mk.fin.buyers")} value={d.buyers_total} />
        <Tile label={t("mk.fin.sellers")} value={`${d.sellers_active} / ${d.sellers_total}`} hint={t("mk.fin.sellersHint")} />
        <Tile label={t("mk.salesCount")} value={d.sales_count} />
      </div>

      <section className="mt-8 rounded-panel border border-paper-deep bg-white p-5">
        <h2 className="font-medium text-ink">{t("mk.fin.sellersTitle")}</h2>
        {d.sellers.length === 0 ? <p className="mt-2 text-sm text-graphite">{t("mk.noSales")}</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-2xs uppercase tracking-wide text-graphite">
                <tr>
                  <th className="py-2 pr-4 font-medium">{t("mk.sellerCol")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("mk.salesCount")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("mk.fin.turnover")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("mk.commission")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("mk.paidOut")}</th>
                  <th className="py-2 text-right font-medium">{t("mk.fin.toPay")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-deep">
                {d.sellers.map((s) => (
                  <tr key={s.seller_id}>
                    <td className="py-2 pr-4 text-ink">{s.email}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{s.sales_count}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{som(s.turnover_som)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums text-leaf">{som(s.commission_som)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{som(s.paid_out_som)}</td>
                    <td className="py-2 text-right font-medium tabular-nums">{som(s.balance_som)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <h3 className="mt-6 text-sm font-medium text-ink">{t("mk.fin.makePayout")}</h3>
        <div className="mt-2"><PayoutForm sellers={d.sellers} /></div>
        {!!payouts.data?.length && (
          <ul className="mt-4 divide-y divide-paper-deep text-sm">
            {payouts.data.slice(0, 10).map((p) => (
              <li key={p.id} className="flex flex-wrap gap-3 py-2">
                <span className="w-32 shrink-0 text-graphite">{formatDate(p.created_at)}</span>
                <span className="min-w-0 flex-1 text-ink">{p.seller_email}{p.note && <span className="text-graphite"> · {p.note}</span>}</span>
                <span className="tabular-nums">{som(p.amount_som)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SettingsCard />
        <Expenses />
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-medium text-ink">{t("mk.sales")}</h2>
        {sales.data?.length === 0 ? <p className="mt-3 text-sm text-graphite">{t("mk.noSales")}</p> : <SalesTable rows={sales.data ?? []} showSeller />}
      </section>
    </div>
  );
}
