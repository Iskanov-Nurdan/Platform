import { useTranslation } from "react-i18next";
import type { JobStatus } from "@/api/types";
import { Badge } from "@/ui/Badge";

const tone = { completed: "leaf", failed: "margin", cancelled: "neutral", queued: "sun", processing: "ink", draft: "neutral" } as const;

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const { t } = useTranslation();
  return <Badge tone={tone[status]}>{t(`job.${status}`)}</Badge>;
}
