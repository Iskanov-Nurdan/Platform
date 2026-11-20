import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PublicQuestion } from "@/api/types";

export function initialResponse(q: PublicQuestion): unknown {
  if (q.kind === "ordering") return [...(q.payload.items ?? [])];
  if (q.kind === "multiple") return [];
  if (q.kind === "matching") return (q.payload.left ?? []).map(() => "");
  if (q.kind === "fill_blank") return Array.from({ length: q.payload.blanks ?? 1 }, () => "");
  return undefined;
}

export function QuestionInput({ q, value, onChange }: { q: PublicQuestion; value: unknown; onChange: (v: unknown) => void }) {
  const { t } = useTranslation();
  const field = "h-10 w-full rounded-ctl border border-paper-deep bg-white px-3 text-[15px] focus:border-brand focus:outline-none";
  const name = `q-${q.id}`;
  switch (q.kind) {
    case "single":
      return (
        <div className="flex flex-col gap-2">
          {(q.payload.options ?? []).map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-3 rounded-ctl border border-paper-deep bg-white px-3 py-2 has-[:checked]:border-brand">
              <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="accent-[#2563EB]" />
              {o.text}
            </label>
          ))}
        </div>
      );
    case "multiple": {
      const arr = (value as string[]) ?? [];
      return (
        <div className="flex flex-col gap-2">
          {(q.payload.options ?? []).map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-3 rounded-ctl border border-paper-deep bg-white px-3 py-2 has-[:checked]:border-brand">
              <input type="checkbox" checked={arr.includes(o.id)} onChange={() => onChange(arr.includes(o.id) ? arr.filter((x) => x !== o.id) : [...arr, o.id])} className="accent-[#2563EB]" />
              {o.text}
            </label>
          ))}
        </div>
      );
    }
    case "true_false":
      return (
        <div className="flex gap-2">
          {[true, false].map((b) => (
            <label key={String(b)} className="flex cursor-pointer items-center gap-2 rounded-ctl border border-paper-deep bg-white px-4 py-2 has-[:checked]:border-brand">
              <input type="radio" name={name} checked={value === b} onChange={() => onChange(b)} className="accent-[#2563EB]" />
              {b ? t("test.true") : t("test.false")}
            </label>
          ))}
        </div>
      );
    case "matching": {
      const arr = (value as string[]) ?? [];
      return (
        <div className="flex flex-col gap-2">
          {(q.payload.left ?? []).map((l, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3">
              <span className="text-ink">{l}</span>
              <select aria-label={l} value={arr[i] ?? ""} onChange={(e) => onChange(arr.map((x, j) => (j === i ? e.target.value : x)))} className={field}>
                <option value="">{t("test.select")}</option>
                {(q.payload.right ?? []).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          ))}
        </div>
      );
    }
    case "ordering": {
      const arr = (value as string[]) ?? [];
      const move = (i: number, d: number) => {
        const next = [...arr];
        [next[i], next[i + d]] = [next[i + d], next[i]];
        onChange(next);
      };
      return (
        <ol className="flex flex-col gap-1.5" aria-describedby={`${name}-hint`}>
          {arr.map((item, i) => (
            <li key={item + i} className="flex items-center gap-2 rounded-ctl border border-paper-deep bg-white px-3 py-1.5">
              <span className="w-5 text-graphite">{i + 1}.</span>
              <span className="flex-1 text-ink">{item}</span>
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("form.moveUp")} className="rounded p-1 text-graphite hover:bg-paper-tint disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === arr.length - 1} aria-label={t("form.moveDown")} className="rounded p-1 text-graphite hover:bg-paper-tint disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
            </li>
          ))}
          <p id={`${name}-hint`} className="text-2xs text-graphite">{t("test.dragHint")}</p>
        </ol>
      );
    }
    case "fill_blank": {
      const arr = (value as string[]) ?? [];
      return (
        <div className="flex flex-wrap gap-2">
          {arr.map((v, i) => <input key={i} aria-label={`${i + 1}`} value={v} onChange={(e) => onChange(arr.map((x, j) => (j === i ? e.target.value : x)))} className={`${field} max-w-[220px]`} />)}
        </div>
      );
    }
    case "short":
      return <input aria-label={t("test.yourAnswer")} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} className={field} />;
    case "long":
      return <textarea aria-label={t("test.yourAnswer")} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} rows={5} className="w-full rounded-ctl border border-paper-deep bg-white px-3 py-2 text-[15px] focus:border-brand focus:outline-none" />;
  }
}
