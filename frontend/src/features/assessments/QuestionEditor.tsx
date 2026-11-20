import { Plus, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Difficulty, QuestionKind, TestQuestion, Thinking } from "@/api/types";
import { Textarea } from "@/ui/Field";

export const KINDS: QuestionKind[] = ["single", "multiple", "true_false", "matching", "ordering", "fill_blank", "short", "long"];
const DIFFS: Difficulty[] = ["basic", "medium", "advanced", "creative"];
const THINKING: Thinking[] = ["informational", "practical", "problem", "logical", "creative"];

const optId = () => `o${Math.random().toString(36).slice(2, 8)}`;
const csv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Reshape a question when its kind changes so `answer` always matches the backend's format for that kind. */
export function convertKind(q: TestQuestion, kind: QuestionKind): TestQuestion {
  const options = q.options.length >= 2 ? q.options : [{ id: optId(), text: "" }, { id: optId(), text: "" }];
  switch (kind) {
    case "single": return { ...q, kind, options, answer: options[0].id };
    case "multiple": return { ...q, kind, options, answer: [options[0].id] };
    case "true_false": return { ...q, kind, answer: true };
    case "matching": {
      const pairs = q.pairs.length ? q.pairs : [{ left: "", right: "" }, { left: "", right: "" }];
      return { ...q, kind, pairs, answer: pairs.map((p) => p.right) };
    }
    case "ordering": {
      const items = q.items.length ? q.items : ["", ""];
      return { ...q, kind, items, answer: items };
    }
    case "fill_blank": return { ...q, kind, answer: [] };
    case "short": return { ...q, kind, answer: [] };
    case "long": return { ...q, kind, answer: "" };
  }
}

export function QuestionEditor({ index, question: q, onChange, onDelete }: { index: number; question: TestQuestion; onChange: (q: TestQuestion) => void; onDelete: () => void }) {
  const { t } = useTranslation();
  const set = (patch: Partial<TestQuestion>) => onChange({ ...q, ...patch });
  const sel = "h-8 rounded-md border border-paper-deep bg-white px-2 text-sm";
  const field = "h-9 min-w-0 flex-1 rounded-ctl border border-paper-deep bg-white px-3 text-[15px] focus:border-brand focus:outline-none";

  return (
    <article className="rounded-panel border border-paper-deep bg-white p-4 sm:p-5" aria-label={`${t("test.question")} ${index + 1}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 font-display text-sm font-medium text-ink">{index + 1}</span>
        <label className="text-sm text-graphite">
          <span className="sr-only">{t("test.kind")}</span>
          <select aria-label={t("test.kind")} className={sel} value={q.kind} onChange={(e) => onChange(convertKind(q, e.target.value as QuestionKind))}>
            {KINDS.map((k) => <option key={k} value={k}>{t(`test.kind.${k}`)}</option>)}
          </select>
        </label>
        <select aria-label={t("test.difficulty")} className={sel} value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>
          {DIFFS.map((d) => <option key={d} value={d}>{t(`test.diff.${d}`)}</option>)}
        </select>
        <select aria-label={t("test.thinking")} className={sel} value={q.thinking} onChange={(e) => set({ thinking: e.target.value as Thinking })}>
          {THINKING.map((d) => <option key={d} value={d}>{t(`test.th.${d}`)}</option>)}
        </select>
        <label className="flex items-center gap-1 text-sm text-graphite">
          <input type="number" min={0} max={20} aria-label={t("test.points", { count: q.points })} value={q.points} onChange={(e) => set({ points: Math.max(0, Number(e.target.value) || 0) })} className="h-8 w-14 rounded-md border border-paper-deep px-2" />
          {t("test.points", { count: q.points }).replace(String(q.points), "").trim()}
        </label>
        <button type="button" onClick={onDelete} aria-label={t("common.delete")} className="ml-auto rounded-md p-2 text-graphite hover:bg-margin-soft hover:text-margin"><Trash2 className="h-4 w-4" /></button>
      </div>

      <div className="mt-3">
        <Textarea aria-label={t("test.question")} value={q.text} onChange={(e) => set({ text: e.target.value })} className="min-h-[64px]" />
      </div>

      <div className="mt-3">
        {(q.kind === "single" || q.kind === "multiple") && (
          <div className="flex flex-col gap-2">
            {q.options.map((o, i) => {
              const checked = q.kind === "single" ? q.answer === o.id : Array.isArray(q.answer) && (q.answer as string[]).includes(o.id);
              const toggle = () => {
                if (q.kind === "single") set({ answer: o.id });
                else {
                  const cur = (q.answer as string[]) ?? [];
                  set({ answer: checked ? cur.filter((x) => x !== o.id) : [...cur, o.id] });
                }
              };
              return (
                <div key={o.id} className="flex items-center gap-2">
                  <input type={q.kind === "single" ? "radio" : "checkbox"} name={`correct-${q.id}`} checked={checked} onChange={toggle}
                    aria-label={`${t("test.correct")} ${i + 1}`} className="h-4 w-4 accent-[#2F7D5B]" />
                  <input value={o.text} aria-label={`${t("test.option")} ${i + 1}`} onChange={(e) => set({ options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} className={field} />
                  <button type="button" disabled={q.options.length <= 2} onClick={() => {
                    const options = q.options.filter((x) => x.id !== o.id);
                    const answer = q.kind === "single" ? (q.answer === o.id ? options[0].id : q.answer) : ((q.answer as string[]) ?? []).filter((x) => x !== o.id);
                    set({ options, answer });
                  }} aria-label={t("common.delete")} className="rounded p-1.5 text-graphite hover:bg-paper-tint disabled:opacity-30"><X className="h-4 w-4" /></button>
                </div>
              );
            })}
            <button type="button" onClick={() => set({ options: [...q.options, { id: optId(), text: "" }] })} className="inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-sm text-ink hover:bg-paper-tint">
              <Plus className="h-4 w-4" /> {t("test.addOption")}
            </button>
          </div>
        )}
        {q.kind === "true_false" && (
          <label className="flex items-center gap-2 text-sm text-ink">
            {t("test.correct")}
            <select aria-label={t("test.correct")} className={sel} value={q.answer ? "true" : "false"} onChange={(e) => set({ answer: e.target.value === "true" })}>
              <option value="true">{t("test.true")}</option>
              <option value="false">{t("test.false")}</option>
            </select>
          </label>
        )}
        {q.kind === "matching" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm text-graphite">{t("test.pairs")}</legend>
            {q.pairs.map((p, i) => {
              const update = (patch: Partial<typeof p>) => {
                const pairs = q.pairs.map((x, j) => (j === i ? { ...x, ...patch } : x));
                set({ pairs, answer: pairs.map((x) => x.right) });
              };
              return (
                <div key={i} className="flex items-center gap-2">
                  <input value={p.left} aria-label={`left ${i + 1}`} onChange={(e) => update({ left: e.target.value })} className={field} />
                  <span className="text-graphite">—</span>
                  <input value={p.right} aria-label={`right ${i + 1}`} onChange={(e) => update({ right: e.target.value })} className={field} />
                </div>
              );
            })}
            <button type="button" onClick={() => { const pairs = [...q.pairs, { left: "", right: "" }]; set({ pairs, answer: pairs.map((x) => x.right) }); }} className="inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-sm text-ink hover:bg-paper-tint">
              <Plus className="h-4 w-4" /> {t("common.add")}
            </button>
          </fieldset>
        )}
        {q.kind === "ordering" && (
          <Textarea label={t("test.items")} value={q.items.join("\n")} onChange={(e) => { const items = e.target.value.split("\n"); set({ items, answer: items.filter((x) => x.trim()) }); }} />
        )}
        {q.kind === "fill_blank" && (
          <textarea aria-label={t("test.blanks")} value={((q.answer as string[]) ?? []).join(", ")} onChange={(e) => set({ answer: csv(e.target.value) })}
            placeholder={t("test.blanks")} className="w-full rounded-ctl border border-paper-deep px-3 py-2 text-[15px] focus:border-brand focus:outline-none" rows={1} />
        )}
        {q.kind === "short" && (
          <textarea aria-label={t("test.acceptable")} value={((q.answer as string[]) ?? []).join(", ")} onChange={(e) => set({ answer: csv(e.target.value) })}
            placeholder={t("test.acceptable")} className="w-full rounded-ctl border border-paper-deep px-3 py-2 text-[15px] focus:border-brand focus:outline-none" rows={1} />
        )}
        {q.kind === "long" && (
          <Textarea label={t("test.rubric")} value={String(q.answer ?? "")} onChange={(e) => set({ answer: e.target.value })} />
        )}
      </div>

      <div className="mt-3">
        <Textarea label={t("test.explanation")} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} className="min-h-[56px]" />
      </div>
    </article>
  );
}
