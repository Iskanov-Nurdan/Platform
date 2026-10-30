import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { PMDoc } from "@/api/types";
import { ReadOnlyDoc } from "@/features/documents/TextEditor";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";

export function ModerationPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["moderation"], queryFn: endpoints.moderationQueue });
  const [comments, setComments] = useState<Record<string, string>>({});
  const act = async (id: string, status: "approved" | "rejected") => {
    await endpoints.moderate(id, status, comments[id] ?? "");
    qc.invalidateQueries({ queryKey: ["moderation"] });
  };
  return (
    <div className="max-w-4xl">
      <h1 className="page-title">{t("lib.moderation")}</h1>
      {q.data?.length === 0 && <div className="mt-6"><EmptyState title={t("lib.empty")} /></div>}
      <div className="mt-6 flex flex-col gap-4">
        {q.data?.map((i) => (
          <article key={i.id} className="rounded-panel border border-paper-deep bg-white p-5">
            <h2 className="font-medium text-ink">{i.title}</h2>
            <p className="text-2xs text-graphite">{t(`docType.${i.doc_type}`)} · {i.subject} · {i.grade} · {i.author}</p>
            {i.content && i.content.type === "doc" && <details className="mt-3"><summary className="cursor-pointer text-sm text-graphite">{t("versions.preview")}</summary><div className="mt-2 max-h-80 overflow-y-auto rounded border border-paper-deep p-4"><ReadOnlyDoc doc={i.content as PMDoc} /></div></details>}
            <textarea aria-label="comment" rows={2} value={comments[i.id] ?? ""} onChange={(e) => setComments({ ...comments, [i.id]: e.target.value })} className="mt-3 w-full rounded-ctl border border-paper-deep px-3 py-2 text-sm" />
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={() => act(i.id, "approved")}>{t("lib.approve")}</Button>
              <Button size="sm" variant="secondary" onClick={() => act(i.id, "rejected")}>{t("lib.reject")}</Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
