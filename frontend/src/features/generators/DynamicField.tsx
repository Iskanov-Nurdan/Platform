import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { FieldSchema } from "@/api/types";
import { cx } from "@/ui/cx";
import { Input, Select, Textarea } from "@/ui/Field";
import { BusinessFields } from "./BusinessFields";
import { CHOICE_LABELS, FIELD_LABELS, MODEL_HINTS, pick } from "./forms/overrides";
import { UploadField } from "./UploadField";

export type Value = string | number | boolean | string[] | Record<string, number | ""> | Record<string, string> | undefined;

interface Props { field: FieldSchema; value: Value; onChange: (v: Value) => void; error?: string; extra?: { questionsCount?: number; template?: string } }

export function fieldLabel(field: FieldSchema, lang: string) {
  return pick(FIELD_LABELS[field.name], lang, field.label);
}

function choiceLabel(field: string, choice: string, lang: string) {
  return pick(CHOICE_LABELS[field]?.[choice], lang, choice);
}

function ListEditor({ value, onChange, label }: { value: string[]; onChange: (v: string[]) => void; label: string }) {
  const { t } = useTranslation();
  const move = (i: number, d: number) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium text-ink">{label}</legend>
      {value.map((item, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-6 text-right text-sm text-graphite">{i + 1}.</span>
          <input
            value={item}
            aria-label={`${label} ${i + 1}`}
            placeholder={t("form.topicPlaceholder")}
            onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-9 min-w-0 flex-1 rounded-ctl border border-paper-deep bg-white px-3 text-[15px] focus:border-brand focus:outline-none"
          />
          <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("form.moveUp")} className="rounded p-1.5 text-graphite hover:bg-paper-tint disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
          <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={t("form.moveDown")} className="rounded p-1.5 text-graphite hover:bg-paper-tint disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={t("common.delete")} className="rounded p-1.5 text-graphite hover:bg-margin-soft hover:text-margin"><X className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, ""])} className="inline-flex w-fit items-center gap-1.5 rounded-ctl px-2 py-1.5 text-sm font-medium text-ink hover:bg-paper-tint">
        <Plus className="h-4 w-4" /> {t("form.addTopic")}
      </button>
    </fieldset>
  );
}

export function DynamicField({ field, value, onChange, error, extra }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const label = fieldLabel(field, lang);

  if (field.name === "source_upload_id") {
    return <UploadField value={value as string | undefined} onChange={onChange} />;
  }

  if (field.name === "fields" && field.type === "object") {
    return <BusinessFields template={extra?.template} value={(value as Record<string, string>) ?? {}} onChange={onChange as (v: Record<string, string>) => void} error={error} />;
  }

  if (field.name === "model" || field.name === "style") {
    return (
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">{label}{field.required && <span className="ml-0.5 text-margin">*</span>}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(field.choices ?? []).map((c) => {
            const checked = value === c;
            return (
              <label key={c} className={cx("flex cursor-pointer items-start gap-3 rounded-ctl border bg-white p-3", checked ? "border-brand ring-1 ring-brand" : "border-paper-deep hover:border-brand/40")}>
                <input type="radio" name={field.name} value={c} checked={checked} onChange={() => onChange(c)} className="mt-1 accent-[#2563EB]" />
                <span>
                  <span className="block font-medium text-ink">{choiceLabel(field.name, c, lang)}</span>
                  {field.name === "model" && <span className="block text-sm text-graphite">{pick(MODEL_HINTS[c], lang, "")}</span>}
                  {field.name === "style" && <StylePreview style={c} />}
                </span>
              </label>
            );
          })}
        </div>
        {error && <p className="mt-1.5 text-sm text-margin">{error}</p>}
      </fieldset>
    );
  }

  if (field.type === "multichoice") {
    const arr = (value as string[] | undefined) ?? [];
    return (
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">{label}</legend>
        <div className="flex flex-wrap gap-2">
          {(field.choices ?? []).map((c) => {
            const on = arr.includes(c);
            return (
              <label key={c} className={cx("inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm", on ? "border-brand bg-brand text-paper" : "border-paper-deep bg-white text-ink hover:border-brand/40")}>
                <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? arr.filter((x) => x !== c) : [...arr, c])} />
                {choiceLabel(field.name, c, lang)}
              </label>
            );
          })}
        </div>
        {error && <p className="mt-1.5 text-sm text-margin">{error}</p>}
      </fieldset>
    );
  }

  if (field.type === "list") {
    return <ListEditor label={label} value={(value as string[] | undefined) ?? []} onChange={onChange} />;
  }

  if (field.name === "difficulty_mix") {
    const mix = (value as Record<string, number | ""> | undefined) ?? {};
    const sum = Object.values(mix).reduce<number>((s, v) => s + (Number(v) || 0), 0);
    const total = extra?.questionsCount ?? 0;
    const any = Object.values(mix).some((v) => v !== "" && v !== undefined);
    return (
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">{label}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {["basic", "medium", "advanced", "creative"].map((d) => (
            <Input key={d} type="number" min={0} label={choiceLabel("difficulty_mix", d, lang)} value={mix[d] ?? ""} onChange={(e) => onChange({ ...mix, [d]: e.target.value === "" ? "" : Number(e.target.value) })} />
          ))}
        </div>
        {any && (
          <p className={cx("mt-1.5 text-sm", sum === total ? "text-graphite" : "text-margin")}>
            {t("form.mixSum", { sum, total })}{sum !== total && ` — ${t("form.mixMismatch")}`}
          </p>
        )}
        {error && <p className="mt-1.5 text-sm text-margin">{error}</p>}
      </fieldset>
    );
  }

  if (field.type === "boolean") {
    return (
      <label className="inline-flex cursor-pointer items-center gap-2.5 text-[15px] text-ink">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#2563EB]" />
        {label}
      </label>
    );
  }

  if (field.type === "choice") {
    return (
      <Select label={label} required={field.required} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value || undefined)} error={error}>
        {!field.required || value === undefined ? <option value="">—</option> : null}
        {(field.choices ?? []).map((c) => <option key={c} value={c}>{choiceLabel(field.name, c, lang)}</option>)}
      </Select>
    );
  }

  if (field.type === "text") {
    return <Textarea label={label} required={field.required} maxLength={field.max ?? undefined} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} error={error} />;
  }

  if (field.type === "integer") {
    return (
      <Input label={label} type="number" required={field.required} min={field.min ?? undefined} max={field.max ?? undefined}
        value={value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} error={error} />
    );
  }

  return (
    <Input label={label} type={field.type === "date" ? "date" : "text"} required={field.required} maxLength={field.max ?? undefined}
      placeholder={field.name === "academic_year" ? "2026-2027" : undefined}
      value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} error={error} />
  );
}

function StylePreview({ style }: { style: string }) {
  const cls = style === "creative" ? "bg-brand" : style === "medium" ? "bg-paper-tint" : "bg-white";
  const bar = style === "creative" ? "bg-paper" : "bg-brand";
  return (
    <span aria-hidden className={cx("mt-2 flex h-12 w-20 flex-col justify-center gap-1 rounded border border-paper-deep px-2", cls)}>
      <span className={cx("h-1.5 w-10 rounded-full", bar)} />
      <span className={cx("h-1 w-14 rounded-full opacity-40", bar)} />
      {style !== "simple" && <span className={cx("h-1 w-8 rounded-full opacity-40", bar)} />}
    </span>
  );
}
