import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";

/** Return page after the provider: polls the server, never trusts the redirect itself. */
export function CheckoutStatusPage() {
  const { paymentId = "" } = useParams();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["payment", paymentId],
    queryFn: () => endpoints.payment(paymentId),
    refetchInterval: (s) => (s.state.data?.status === "pending" || !s.state.data ? 1500 : false),
  });
  const st = q.data?.status;
  useEffect(() => {
    if (st === "succeeded") {
      qc.invalidateQueries({ queryKey: ["subscription"] });
      qc.invalidateQueries({ queryKey: ["course"] });
    }
  }, [st, qc]);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      {(!st || st === "pending") && (
        <>
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-ink" />
          <p className="mt-4 font-medium text-ink">{t("pay.waiting")}</p>
          <p className="mt-2 text-sm text-graphite">{t("pay.waitingNote")}</p>
        </>
      )}
      {st === "succeeded" && (
        <>
          <CheckCircle2 className="mx-auto h-12 w-12 text-leaf" />
          <p className="mt-4 font-display text-xl font-medium text-ink">{t("pay.succeeded")}</p>
          <Link to={q.data?.course_slug ? `/app/courses/${q.data.course_slug}` : "/app"} className="mt-6 inline-flex h-10 items-center rounded-ctl bg-brand px-5 font-medium text-paper">
            {q.data?.course_slug ? t("pay.toCourse") : t("pay.toWorkspace")}
          </Link>
        </>
      )}
      {(st === "failed" || st === "refunded") && (
        <>
          <XCircle className="mx-auto h-12 w-12 text-margin" />
          <p className="mt-4 font-display text-xl font-medium text-ink">{t("pay.failed")}</p>
          <Link to="/pricing" className="mt-6 inline-flex h-10 items-center rounded-ctl border border-paper-deep px-5 font-medium text-ink">{t("nav.pricing")}</Link>
        </>
      )}
    </div>
  );
}
