import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { cx } from "@/ui/cx";
import { useToast } from "@/ui/Toast";

export function PlanCards({ currentCode }: { currentCode?: string }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [period, setPeriod] = useState<"month" | "year">("month");
  const [busy, setBusy] = useState("");
  const { data } = useQuery({ queryKey: ["plans"], queryFn: endpoints.plans });
  if (!data) return null;

  const buy = async (code: string) => {
    if (!user) return nav("/register");
    setBusy(code);
    try {
      const r = await endpoints.checkout({ purpose: period === "month" ? "plan_month" : "plan_year", plan_code: code });
      nav(r.checkout_url);
    } catch {
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      <div role="group" className="mb-5 inline-flex rounded-ctl border border-paper-deep bg-white p-0.5">
        {(["month", "year"] as const).map((p) => (
          <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}
            className={cx("h-8 rounded-[8px] px-4 text-sm font-medium", period === p ? "bg-brand text-paper" : "text-graphite hover:text-ink")}>
            {t(p === "month" ? "pricing.month" : "pricing.year")}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.map((p) => {
          const current = p.code === currentCode;
          const price = period === "month" ? p.price_som : (p.price_year_som ?? 0);
          return (
            <div key={p.code} className={cx("flex flex-col rounded-panel border bg-white p-6", p.code === "pro" ? "border-brand" : "border-paper-deep")}>
              <h3 className="font-display text-lg font-medium text-ink">{i18n.language === "ky" ? p.name_ky : p.name_ru}</h3>
              <p className="mt-3 text-ink">
                {p.code === "school" ? <span className="text-xl font-semibold">{t("pricing.byContract")}</span>
                  : price === 0 ? <span className="text-xl font-semibold">{t("pricing.free")}</span>
                  : <><span className="text-3xl font-semibold">{price}</span> <span className="text-graphite">{t(period === "month" ? "pricing.perMonth" : "pricing.perYear")}</span></>}
              </p>
              <ul className="mt-5 flex flex-col gap-2 text-[15px] text-ink">
                {[t("pricing.generations", { count: p.monthly_generations }), t("pricing.allTools"), t("pricing.export")].map((f) => (
                  <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden />{f}</li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                {current ? (
                  <p className="rounded-ctl bg-paper-tint px-3 py-2 text-center text-sm font-medium text-ink">{t("pricing.current")}</p>
                ) : p.code === "school" ? (
                  <a href="/app/organization" className="flex h-10 w-full items-center justify-center rounded-ctl border border-paper-deep text-sm font-medium text-ink hover:border-brand/40">{t("org.create")}</a>
                ) : price > 0 ? (
                  <button type="button" onClick={() => buy(p.code)} disabled={busy === p.code} className="h-10 w-full rounded-ctl bg-brand font-medium text-paper hover:bg-brand-deep disabled:opacity-60">{t("pricing.buy")}</button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
