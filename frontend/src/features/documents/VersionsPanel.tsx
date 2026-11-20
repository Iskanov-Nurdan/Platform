import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { DocumentFull, PMDoc, VersionItem } from "@/api/types";
import { formatDate } from "@/lib/format";
import { ConfirmModal, Modal } from "@/ui/Modal";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { CompareVersions } from "./CompareVersions";
import { ReadOnlyDoc } from "./TextEditor";

function noteLabel(v: VersionItem, t: (k: string, o?: Record<string, unknown>) => string) {
  if (!v.note) return "";
  if (v.note.startsWith("restore:")) return t("versions.note.restore", { n: v.note.split(":")[1] });
  if (v.note.startsWith("regenerate")) return t("versions.note.regenerate");
  if (v.note === "autosave") return t("editor.saved");
  return v.note;
}

export function VersionsPanel({ doc, open, onClose, onRestored }: { doc: DocumentFull; open: boolean; onClose: () => void; onRestored: (d: DocumentFull) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const ref = useRef<HTMLDivElement>(null);
  const versions = useQuery({ queryKey: ["versions", doc.id, doc.current_version], queryFn: () => endpoints.versions(doc.id), enabled: open });
  const [confirm, setConfirm] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const previewQ = useQuery({ queryKey: ["version", doc.id, preview], queryFn: () => endpoints.version(doc.id, preview!), enabled: preview !== null });

  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  if (!open) return null;

  const restore = async () => {
    if (confirm === null) return;
    setBusy(true);
    try {
      const updated = await endpoints.restore(doc.id, confirm);
      qc.setQueryData(["document", doc.id], updated);
      onRestored(updated);
      toast.show({ kind: "success", text: t("versions.restored", { n: confirm }) });
      setConfirm(null);
      onClose();
    } catch {
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-brand/20" onClick={onClose} />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-label={t("versions.title")} className="fixed inset-y-0 right-0 z-50 flex w-[min(92vw,380px)] flex-col border-l border-paper-deep bg-white outline-none">
        <div className="flex items-center justify-between border-b border-paper-deep px-5 py-4">
          <h2 className="font-display text-lg font-medium text-ink">{t("versions.title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="rounded-ctl p-1 text-graphite hover:bg-paper-tint"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {versions.isLoading && <Spinner />}
          <ol className="flex flex-col gap-1">
            {versions.data?.map((v) => {
              const current = v.number === doc.current_version;
              return (
                <li key={v.number} className="flex items-center gap-3 rounded-ctl px-2 py-2 hover:bg-paper">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-paper-deep text-sm font-semibold text-ink">{v.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink">{formatDate(v.created_at)}{current && <span className="ml-2 text-2xs text-leaf">· {t("versions.current")}</span>}</span>
                    {noteLabel(v, t) && <span className="block truncate text-2xs text-graphite">{noteLabel(v, t)}</span>}
                  </span>
                  <button type="button" onClick={() => setPreview(v.number)} className="rounded-md px-2 py-1 text-2xs text-graphite hover:bg-paper-tint hover:text-ink">{t("versions.preview")}</button>
                  {!current && (
                    <button type="button" onClick={() => setConfirm(v.number)} className="rounded-md px-2 py-1 text-2xs font-medium text-ink hover:bg-paper-tint">{t("versions.restore")}</button>
                  )}
                </li>
              );
            })}
          </ol>
          {versions.data && versions.data.length > 1 && doc.content.type === "doc" && (
            <section className="mt-4 border-t border-paper-deep px-2 pt-4">
              <h3 className="mb-2 text-sm font-medium text-ink">{t("compare.title")}</h3>
              <CompareVersions docId={doc.id} versions={versions.data} />
            </section>
          )}
        </div>
      </aside>
      <ConfirmModal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={restore}
        loading={busy}
        title={t("versions.restore")}
        text={t("versions.restoreConfirm", { n: confirm })}
        confirmLabel={t("versions.restore")}
      />
      <Modal open={preview !== null} onClose={() => setPreview(null)} title={`${t("versions.preview")} · ${preview ?? ""}`}>
        <div className="max-h-[60vh] overflow-y-auto">
          {previewQ.isLoading && <Spinner />}
          {previewQ.data && (previewQ.data.content as PMDoc).type === "doc" ? (
            <ReadOnlyDoc doc={previewQ.data.content as PMDoc} />
          ) : previewQ.data ? (
            <pre className="whitespace-pre-wrap text-2xs text-graphite">{JSON.stringify(previewQ.data.content, null, 1).slice(0, 4000)}</pre>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
