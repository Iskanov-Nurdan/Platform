import { useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { usePick } from "@/lib/pick";
import { Button } from "@/ui/Button";
import { Spinner } from "@/ui/Spinner";

/** Stand-in for the payment provider's hosted page. */
export function DemoPayPage() {
  const { paymentId = "" } = useParams();
  const { t } = useTranslation();
  const pick = usePick();
  const nav = useNavigate();
  const q = useQuery({ queryKey: ["payment", paymentId], queryFn: () => endpoints.payment(paymentId) });
  const [busy, setBusy] = useState(false);
  const act = async (result: "success" | "fail") => {
    setBusy(true);
    await endpoints.simulatePayment(paymentId, result).catch(() => {});
    nav(`/app/checkout/${paymentId}`, { replace: true });
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper-tint px-4">
      <div className="w-full max-w-sm rounded-panel border border-paper-deep bg-white p-6">
        <p className="flex items-center gap-2 font-display text-lg font-medium text-ink"><CreditCard className="h-5 w-5" />{t("pay.title")}</p>
        {q.isLoading ? <Spinner /> : q.data && (
          <>
            <p className="mt-4 text-ink">{pick(q.data, "title")}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{t("pay.amount", { amount: q.data.amount_som })}</p>
          </>
        )}
        <p className="mt-4 rounded-ctl bg-sun-soft px-3 py-2 text-2xs text-ink">{t("pay.note")}</p>
        <div className="mt-6 flex gap-2">
          <Button className="flex-1" onClick={() => act("success")} loading={busy}>{t("pay.success")}</Button>
          <Button variant="secondary" onClick={() => act("fail")} disabled={busy}>{t("pay.fail")}</Button>
        </div>
      </div>
    </div>
  );
}
