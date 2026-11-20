import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg rounded-panel bg-white shadow-[0_12px_40px_-12px_rgba(15,23,42,0.35)] outline-none">
        <div className="flex items-start justify-between gap-4 border-b border-paper-deep px-5 py-4">
          <h2 className="font-display text-lg font-medium text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="rounded-ctl p-1 text-graphite hover:bg-paper-tint">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-paper-deep px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, onClose, onConfirm, title, text, confirmLabel, danger, loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; text: string; confirmLabel: string; danger?: boolean; loading?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={title} footer={
      <>
        <button type="button" onClick={onClose} className="h-10 rounded-ctl px-4 text-ink hover:bg-paper-tint">{t("common.cancel")}</button>
        <button type="button" onClick={onConfirm} disabled={loading} className={`h-10 rounded-ctl px-4 font-medium text-paper ${danger ? "bg-margin" : "bg-brand"}`}>{confirmLabel}</button>
      </>
    }>
      <p className="text-graphite">{text}</p>
    </Modal>
  );
}
