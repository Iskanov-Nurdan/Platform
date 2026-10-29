import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import { cx } from "@/ui/cx";

export function PlanCards({ currentCode }: { currentCode?: string }) {
  const { t, i18n } = useTranslation();
  const { data } = useQuery({ queryKey: ["plans"], queryFn: endpoints.plans });
  if (!data) return null;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {data.map((p) => {
        const current = p.code === currentCode;
        const featured = p.code === "pro";
        return (
          <div key={p.code} className={cx("flex flex-col rounded-panel border bg-white p-6", featured ? "border-ink" : "border-paper-deep")}>
            <h3 className="font-display text-lg font-medium text-ink">{i18n.language === "ky" ? p.name_ky : p.name_ru}</h3>
            <p className="mt-3 text-ink">
              {p.code === "school" ? (
                <span className="text-xl font-semibold">{t("pricing.byContract")}</span>
              ) : p.price_som === 0 ? (
                <span className="text-xl font-semibold">{t("pricing.free")}</span>
              ) : (
                <><span className="text-3xl font-semibold">{p.price_som}</span> <span className="text-graphite">{t("pricing.perMonth")}</span></>
              )}
            </p>
            <ul className="mt-5 flex flex-col gap-2 text-[15px] text-ink">
              {[t("pricing.generations", { count: p.monthly_generations }), t("pricing.allTools"), t("pricing.export")].map((f) => (
                <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden />{f}</li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              {current ? (
                <p className="rounded-ctl bg-paper-tint px-3 py-2 text-center text-sm font-medium text-ink">{t("pricing.current")}</p>
              ) : p.price_som > 0 || p.code === "school" ? (
                <>
                  <button type="button" disabled className="h-10 w-full cursor-not-allowed rounded-ctl border border-paper-deep text-graphite-light">{t("pricing.choose")}</button>
                  <p className="mt-2 text-center text-2xs text-graphite">{t("pricing.payLater")}</p>
                </>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
