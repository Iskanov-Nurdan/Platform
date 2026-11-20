import { FileUp, Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";

export function UploadField({ value, onChange }: { value: string | undefined; onChange: (id: string | undefined) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [info, setInfo] = useState<{ name: string; chars: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const up = await endpoints.upload(file);
      setInfo({ name: up.filename, chars: up.chars });
      onChange(up.id);
    } catch {
      setError(t("upload.failed"));
      onChange(undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">{t("upload.label")}</label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-ctl border border-dashed border-brand/40 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-paper-tint">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          {t("upload.choose")}
          <input id={id} type="file" accept=".txt,.docx,.pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {value && info ? <span className="text-sm text-leaf">{t("upload.done", { name: info.name, chars: info.chars })}</span> : <span className="text-sm text-graphite">{t("upload.or")}</span>}
      </div>
      {error && <p className="text-sm text-margin">{error}</p>}
    </div>
  );
}
