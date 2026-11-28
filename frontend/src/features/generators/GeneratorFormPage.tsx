import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { ArrowDown, ArrowLeft, ArrowUp, Star } from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { FieldSchema, Lang } from "@/api/types";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { cx } from "@/ui/cx";
import { Modal } from "@/ui/Modal";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { iconFor } from "./catalog";
import { CurriculumPicker } from "./CurriculumPicker";
import { DynamicField, type Value } from "./DynamicField";
import { CLASSIC_STAGES, HIDDEN, pick } from "./forms/overrides";
import { JobStatus } from "./JobStatus";

const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}-0000-0000-000000000000`);

function initialValues(fields: FieldSchema[]): Record<string, Value> {
  const v: Record<string, Value> = {};
  for (const f of fields) {
    if (f.default !== undefined && f.default !== null) v[f.name] = f.default as Value;
  }
  return v;
}

function isEmpty(v: Value) {
  return v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
}

function buildParams(fields: FieldSchema[], values: Record<string, Value>, stageOrder: string[] | null) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = values[f.name];
    if (isEmpty(v)) continue;
    if (f.type === "list" && Array.isArray(v)) {
      const items = v.map((s) => s.trim()).filter(Boolean);
      if (items.length) out[f.name] = items;
      continue;
    }
    if (f.name === "difficulty_mix" && v && typeof v === "object" && !Array.isArray(v)) {
      const entries = Object.entries(v).filter(([, n]) => n !== "");
      if (entries.length) out[f.name] = Object.fromEntries(entries.map(([k, n]) => [k, Number(n)]));
      continue;
    }
    out[f.name] = typeof v === "string" ? v.trim() : v;
  }
  if (stageOrder && out.model === "classic") out.stage_order = stageOrder;
  return out;
}

function StageOrder({ order, onChange }: { order: string[]; onChange: (o: string[]) => void }) {
  const { t, i18n } = useTranslation();
  const label = (k: string) => pick(CLASSIC_STAGES.find((s) => s.key === k)?.label, i18n.language, k);
  const move = (i: number, d: number) => {
    const next = [...order];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">{pick(["Этаптардын тартиби", "Порядок этапов"], i18n.language, "")}</legend>
      <ol className="flex flex-col gap-1">
        {order.map((k, i) => (
          <li key={k} className="flex items-center gap-2 rounded-ctl border border-paper-deep bg-white px-3 py-1.5 text-[15px]">
            <span className="w-5 text-graphite">{i + 1}.</span>
            <span className="flex-1">{label(k)}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("form.moveUp")} className="rounded p-1 text-graphite hover:bg-paper-tint disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={t("form.moveDown")} className="rounded p-1 text-graphite hover:bg-paper-tint disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
          </li>
        ))}
      </ol>
    </fieldset>
  );
}

export function GeneratorFormPage() {
  const { code = "" } = useParams();
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const gens = useQuery({ queryKey: ["generators"], queryFn: endpoints.generators, staleTime: Infinity });
  const gen = gens.data?.find((g) => g.code === code);
  const fields = useMemo(() => (gen?.fields_schema ?? []).filter((f) => !HIDDEN.has(f.name)), [gen]);

  const [values, setValues] = useState<Record<string, Value> | null>(null);
  const [language, setLanguage] = useState<Lang>(i18n.language === "ky" ? "ky" : "ru");
  const [stageOrder, setStageOrder] = useState<string[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [jobId, setJobId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const key = useRef(newKey());
  const inFlight = useRef(false);

  const [search] = useSearchParams();
  const qc = useQueryClient();
  const presets = useQuery({ queryKey: ["presets", code], queryFn: () => endpoints.presets(code) });
  const favorites = useQuery({ queryKey: ["favorites"], queryFn: endpoints.favorites });
  const isFav = !!favorites.data?.includes(code);
  const toggleFav = async () => {
    await (isFav ? endpoints.removeFavorite(code) : endpoints.addFavorite(code));
    qc.invalidateQueries({ queryKey: ["favorites"] });
  };
  const [presetName, setPresetName] = useState("");

  const vals = values ?? { ...initialValues(fields), ...(search.get("template") ? { template: search.get("template")! } : {}) };
  const setValue = (name: string, v: Value) => setValues({ ...vals, [name]: v });
  const patchValues = (patch: Record<string, Value>) => setValues((prev) => ({ ...(prev ?? vals), ...patch }));
  // lesson plans: class → subject → topic from the calendar plan instead of three free-text inputs
  const PICKER = new Set(["subject", "grade", "topic", "quarter"]);
  const usePicker = code === "lesson_plan" && fields.some((f) => f.name === "topic");
  const shown = usePicker ? fields.filter((f) => !PICKER.has(f.name)) : fields;
  // optional inputs that still belong in the main block: the user's source text and business-document fields
  const PRIMARY = new Set(["source_upload_id", "source_text", "mode", "template", "fields", "kind"]);
  const required = shown.filter((f) => f.required || PRIMARY.has(f.name));
  const optional = shown.filter((f) => !f.required && !PRIMARY.has(f.name));
  const complete = fields.filter((f) => f.required).every((f) => !isEmpty(vals[f.name]));

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!complete || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setErrors({});
    try {
      const res = await endpoints.createJob({ generator_type: code, language, parameters: buildParams(fields, vals, stageOrder) }, key.current);
      setJobId(res.id);
    } catch (err) {
      const r = (err as AxiosError<Record<string, unknown>>).response;
      if (r?.status === 402) setLimitOpen(true);
      else if (r?.status === 403) toast.show({ kind: "error", text: t("limits.notInPlan") });
      else if (r?.status === 400 && r.data) {
        const p = (r.data.parameters ?? r.data) as Record<string, unknown>;
        const errs: Record<string, string> = {};
        for (const [k, v] of Object.entries(p)) errs[k] = Array.isArray(v) ? String(v[0]) : typeof v === "object" ? JSON.stringify(v) : String(v);
        setErrors(errs);
        if (errs.non_field_errors) toast.show({ kind: "error", text: errs.non_field_errors });
      } else toast.show({ kind: "error", text: t("common.networkError") });
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const savePreset = async () => {
    if (!presetName.trim()) return;
    await endpoints.savePreset(code, presetName.trim(), buildParams(fields, vals, stageOrder));
    setPresetName("");
    qc.invalidateQueries({ queryKey: ["presets", code] });
    toast.show({ kind: "success", text: t("preset.saved") });
  };

  const retry = () => {
    key.current = newKey();
    setJobId(null);
    setTimeout(() => submit(), 0);
  };

  if (gens.isLoading) return <Spinner />;
  if (!gen) return <p className="text-graphite">{t("generators.notFound")}</p>;
  const Icon = iconFor(code);

  const renderField = (f: FieldSchema) => (
    <div key={f.name} className={cx(["text", "list", "multichoice", "object"].includes(f.type) || ["model", "style", "source_upload_id"].includes(f.name) ? "sm:col-span-2" : "")}>
      <DynamicField field={f} value={vals[f.name]} onChange={(v) => setValue(f.name, v)} error={errors[f.name]} extra={{ questionsCount: Number(vals.questions_count) || 0, template: vals.template as string | undefined }} />
      {f.name === "model" && vals.model === "classic" && (
        <div className="mt-4"><StageOrder order={stageOrder ?? CLASSIC_STAGES.map((s) => s.key)} onChange={setStageOrder} /></div>
      )}
    </div>
  );

  return (
    <div className="max-w-3xl">
      <Link to="/app/generators" className="inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"><ArrowLeft className="h-4 w-4" />{t("nav.generators")}</Link>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-ctl bg-brand/[0.07] text-ink"><Icon className="h-6 w-6" /></span>
        <div className="flex-1">
          <h1 className="page-title">{t(`gen.${code}`)}</h1>
          <p className="text-graphite">{t(`gen.${code}.d`)}</p>
        </div>
        <button type="button" onClick={toggleFav} aria-pressed={isFav} aria-label={isFav ? t("fav.remove") : t("fav.add")} title={isFav ? t("fav.remove") : t("fav.add")}
          className="rounded-ctl p-2 text-graphite hover:bg-paper-tint">
          <Star className={cx("h-5 w-5", isFav && "fill-sun text-sun")} />
        </button>
      </div>
      {!jobId && presets.data && presets.data.length > 0 && (
        <label className="mt-6 flex max-w-sm flex-col gap-1.5 text-sm font-medium text-ink">
          {t("preset.load")}
          <select className="h-10 rounded-ctl border border-paper-deep bg-white px-3" defaultValue="" onChange={(e) => {
            const p = presets.data!.find((x) => x.id === e.target.value);
            if (p) setValues({ ...initialValues(fields), ...(p.parameters as Record<string, Value>) });
          }}>
            <option value="">—</option>
            {presets.data.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}

      {jobId ? (
        <div className="mt-8"><JobStatus jobId={jobId} onRetry={retry} /></div>
      ) : (
        <form onSubmit={submit} className="mt-8 flex flex-col gap-6" noValidate>
          <Card className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-6">
            {usePicker && <CurriculumPicker values={vals} onChange={patchValues} errors={errors} language={language} />}
            {required.map(renderField)}
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium text-ink">{t("form.language")}</legend>
              <div className="flex gap-2">
                {(["ky", "ru"] as const).map((l) => (
                  <label key={l} className={cx("inline-flex cursor-pointer items-center gap-2 rounded-ctl border px-3 py-2 text-[15px]", language === l ? "border-brand ring-1 ring-brand" : "border-paper-deep")}>
                    <input type="radio" name="language" checked={language === l} onChange={() => setLanguage(l)} className="accent-[#2563EB]" />
                    {t(`lang.${l}`)}
                  </label>
                ))}
              </div>
            </fieldset>
          </Card>
          {optional.length > 0 && (
            <details className="group rounded-panel border border-paper-deep bg-white">
              <summary className="cursor-pointer select-none px-5 py-4 font-medium text-ink sm:px-6">{t("form.optional")}</summary>
              <div className="grid grid-cols-1 gap-5 border-t border-paper-deep p-5 sm:grid-cols-2 sm:p-6">{optional.map(renderField)}</div>
            </details>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" loading={submitting} disabled={!complete}>{submitting ? t("form.creating") : t("form.create")}</Button>
            <span className="ml-auto flex items-center gap-2">
              <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder={t("preset.name")} aria-label={t("preset.name")}
                className="h-10 w-48 rounded-ctl border border-paper-deep bg-white px-3 text-sm" />
              <Button variant="secondary" onClick={savePreset} disabled={!presetName.trim()}>{t("preset.save")}</Button>
            </span>
          </div>
        </form>
      )}

      <Modal open={limitOpen} onClose={() => setLimitOpen(false)} title={t("limits.exceededTitle")} footer={
        <Button onClick={() => nav("/pricing")}>{t("limits.seePlans")}</Button>
      }>
        <p className="text-graphite">{t("limits.exceededText")}</p>
      </Modal>
    </div>
  );
}
