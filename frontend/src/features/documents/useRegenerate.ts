import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { AxiosError } from "axios";
import { endpoints } from "@/api/endpoints";
import type { DocumentFull } from "@/api/types";
import { useToast } from "@/ui/Toast";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Start a regeneration job for a document and resolve with the reloaded document once it finishes. */
export function useRegenerate(docId: string, onDone: (doc: DocumentFull) => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const run = async (body: { section?: string; mode?: "full" | "shorter" | "longer" | "translate"; parameters?: Record<string, unknown> }, beforeStart?: () => Promise<void>) => {
    setBusy(true);
    try {
      await beforeStart?.();
      const job = await endpoints.regenerate(docId, body);
      toast.show({ text: t("regen.started") });
      for (let i = 0; i < 120; i++) {
        const j = await endpoints.job(job.id);
        if (j.status === "completed") {
          const doc = await endpoints.document(docId);
          qc.setQueryData(["document", docId], doc);
          qc.invalidateQueries({ queryKey: ["subscription"] });
          onDone(doc);
          toast.show({ kind: "success", text: t("regen.done") });
          return;
        }
        if (j.status === "failed" || j.status === "cancelled") {
          toast.show({ kind: "error", text: t("job.failedText") });
          return;
        }
        await wait(1500);
      }
    } catch (err) {
      const status = (err as AxiosError).response?.status;
      toast.show({ kind: "error", text: status === 402 ? t("limits.exceededTitle") : t("common.error") });
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}
