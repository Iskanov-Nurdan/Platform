import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import { formatDate } from "@/lib/format";
import { usePick } from "@/lib/pick";
import { Badge } from "@/ui/Badge";
import { EmptyState } from "@/ui/EmptyState";

const tone = { pending: "sun", succeeded: "leaf", failed: "margin", refunded: "neutral" } as const;

export function PaymentsPage() {
  const { t } = useTranslation();
  const pick = usePick();
  const q = useQuery({ queryKey: ["payments"], queryFn: endpoints.payments });
  return (
    <div className="max-w-3xl">
      <h1 className="page-title">{t("pay.history")}</h1>
      {q.data?.length === 0 && <div className="mt-6"><EmptyState title={t("pay.empty")} /></div>}
      <ul className="mt-6 divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white">
        {q.data?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink">{pick(p, "title")}</span>
              <span className="text-2xs text-graphite">{formatDate(p.created_at)} · {p.purpose === "plan_year" ? t("pricing.year") : p.purpose === "plan_month" ? t("pricing.month") : p.purpose === "seller_month" ? t("pay.sellerMonth") : t("nav.courses")}</span>
            </span>
            <span className="tabular-nums text-ink">{p.amount_som} сом</span>
            <Badge tone={tone[p.status]}>{t(`pay.st.${p.status}`)}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
