import { useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { PrintSettingsValue } from "@/api/types";
import { Button } from "@/ui/Button";
import { useToast } from "@/ui/Toast";

export function PrintSettings({ docId, docType, value, onSaved }: { docId: string; docType: string; value: PrintSettingsValue; onSaved: (v: PrintSettingsValue) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [v, setV] = useState<PrintSettingsValue>(value);
  const [busy, setBusy] = useState(false);
  const sel = "h-9 rounded-ctl border border-paper-deep bg-white px-2 text-sm";
  const save = async () => {
    setBusy(true);
    try {
      await endpoints.savePrint(docId, v);
      onSaved(v);
      toast.show({ kind: "success", text: t("print.saved") });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className="flex flex-col gap-1 text-sm text-ink">{t("print.page")}
        <select className={sel} value={v.page} onChange={(e) => setV({ ...v, page: e.target.value as PrintSettingsValue["page"] })}><option>A4</option><option>A5</option></select>
      </label>
      {docType === "cards" && (
        <label className="flex flex-col gap-1 text-sm text-ink">{t("print.perSheet")}
          <select aria-label={t("print.perSheet")} className={sel} value={v.per_sheet} onChange={(e) => setV({ ...v, per_sheet: Number(e.target.value) as PrintSettingsValue["per_sheet"] })}>
            {[1, 2, 4, 6, 8].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm text-ink">{t("print.margins")}
        <input type="number" min={5} max={25} className={`${sel} w-20`} value={v.margins_mm} onChange={(e) => setV({ ...v, margins_mm: Math.min(25, Math.max(5, Number(e.target.value) || 5)) })} />
      </label>
      <label className="flex h-9 items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={v.answers} onChange={(e) => setV({ ...v, answers: e.target.checked })} className="h-4 w-4 accent-[#1C2B5A]" />
        {t("print.answers")}
      </label>
      <Button size="sm" onClick={save} loading={busy}>{t("common.save")}</Button>
    </div>
  );
}
