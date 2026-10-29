import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { JobStatus as Status } from "@/api/types";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";

const STEPS: Status[] = ["queued", "processing", "completed"];

export function JobStatus({ jobId, onRetry }: { jobId: string; onRetry: () => void }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => endpoints.job(jobId),
    refetchInterval: (q) => (q.state.data && ["completed", "failed", "cancelled"].includes(q.state.data.status) ? false : 1500),
  });
  const status: Status = data?.status ?? "queued";

  useEffect(() => {
    if (status === "completed" && data?.document_id) {
      qc.invalidateQueries({ queryKey: ["subscription"] });
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      nav(`/app/documents/${data.document_id}`, { replace: true });
    }
    if (status === "failed") qc.invalidateQueries({ queryKey: ["subscription"] });
  }, [status, data?.document_id, nav, qc]);

  if (status === "failed" || status === "cancelled") {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-panel border border-margin/40 bg-margin-soft/50 p-5">
        <p className="flex items-center gap-2 font-medium text-margin"><AlertTriangle className="h-5 w-5" /> {t(`job.${status}`)}</p>
        <p className="text-ink">{t("job.failedText")}</p>
        <Button onClick={onRetry}>{t("common.retry")}</Button>
      </div>
    );
  }

  const current = STEPS.indexOf(status);
  return (
    <div className="rounded-panel border border-paper-deep bg-white p-5" aria-live="polite">
      <ol className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {STEPS.map((s, i) => (
          <li key={s} className={cx("flex items-center gap-2 text-[15px]", i <= current ? "font-medium text-ink" : "text-graphite-light")}>
            {i < current || s === "completed" && i === current ? <CheckCircle2 className="h-5 w-5 text-leaf" /> : i === current ? <Loader2 className="h-5 w-5 animate-spin" /> : <span className="h-5 w-5 rounded-full border-2 border-paper-deep" />}
            {t(`job.${s}`)}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-graphite">{t("job.waiting")}</p>
    </div>
  );
}
