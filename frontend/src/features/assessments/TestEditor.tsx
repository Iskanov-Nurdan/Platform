import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, Send } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { DocumentFull, TestContent, TestQuestion } from "@/api/types";
import { formatDate } from "@/lib/format";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { useToast } from "@/ui/Toast";
import { QuestionEditor } from "./QuestionEditor";

const newQuestion = (topic: string): TestQuestion => ({
  id: crypto.randomUUID ? crypto.randomUUID() : `q-${Date.now()}`, kind: "single", text: "", difficulty: "basic", thinking: "informational",
  points: 1, topic, options: [{ id: "o0", text: "" }, { id: "o1", text: "" }], pairs: [], items: [], answer: "o0", explanation: "",
});

function Attempts({ testId }: { testId: string }) {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ["attempts", testId], queryFn: () => endpoints.testAttempts(testId) });
  if (!q.data) return null;
  if (!q.data.length) return <p className="text-sm text-graphite">{t("test.noAttempts")}</p>;
  return (
    <ul className="flex flex-col gap-1">
      {q.data.map((a) => (
        <li key={a.id}>
          <Link to={`/app/attempts/${a.id}`} className="flex flex-wrap items-center gap-x-3 rounded-md px-2 py-1 text-sm hover:bg-paper-tint">
            <span className="text-ink">{a.user_email}</span>
            <span className="text-graphite">{t("test.score", { score: a.score, max: a.max_score })}</span>
            {a.submitted_at && <span className="text-2xs text-graphite">{formatDate(a.submitted_at)}</span>}
            {a.pending_review > 0 && <span className="rounded-full bg-sun-soft px-2 text-2xs text-sun">{t("test.pending")}: {a.pending_review}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TestEditor({ doc, content, onChange, beforePublish }: { doc: DocumentFull; content: TestContent; onChange: (c: TestContent) => void; beforePublish: () => Promise<void> }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const published = useQuery({ queryKey: ["published", doc.id], queryFn: () => endpoints.testsOfDocument(doc.id) });
  const variant = content.variants[Math.min(active, content.variants.length - 1)];

  const setQuestions = (questions: TestQuestion[]) =>
    onChange({ ...content, variants: content.variants.map((v, i) => (i === active ? { ...v, questions } : v)) });

  const publish = async () => {
    setBusy(true);
    try {
      await beforePublish();
      await endpoints.publishTest(doc.id);
      await qc.invalidateQueries({ queryKey: ["published", doc.id] });
      toast.show({ kind: "success", text: t("test.published") });
    } catch {
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  const link = (id: string) => `${window.location.origin}/app/tests/${id}/take`;
  const copy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(link(id));
      toast.show({ kind: "success", text: t("common.copied") });
    } catch {
      toast.show({ text: link(id) });
    }
  };

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <input value={content.title} onChange={(e) => onChange({ ...content, title: e.target.value })} aria-label={t("editor.titlePlaceholder")}
            className="w-full rounded border border-transparent bg-transparent px-1 font-display text-2xl font-medium text-ink hover:border-paper-deep focus:border-brand focus:outline-none" />
          <label className="mt-1 flex items-center gap-2 px-1 text-sm text-graphite">
            <input type="number" min={5} max={240} value={content.time_limit_min} onChange={(e) => onChange({ ...content, time_limit_min: Number(e.target.value) || 30 })}
              className="h-8 w-16 rounded-md border border-paper-deep px-2 text-ink" aria-label={t("test.startInfo", { count: 0, min: "" })} />
            {t("test.startInfo", { count: variant.questions.length, min: content.time_limit_min })}
          </label>
        </div>
        <Button onClick={publish} loading={busy}><Send className="h-4 w-4" />{t("test.publish")}</Button>
      </div>

      {published.data && published.data.length > 0 && (
        <div className="mt-5 rounded-panel border border-leaf/30 bg-leaf-soft/40 p-4">
          <p className="text-sm font-medium text-ink">{t("test.published")}</p>
          <ul className="mt-2 flex flex-col gap-3">
            {published.data.map((p) => (
              <li key={p.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{t("test.variant", { label: p.variant_label })}</span>
                  <Link to={`/app/tests/${p.id}/take`} className="truncate text-sm text-ink underline underline-offset-4">{link(p.id)}</Link>
                  <button type="button" onClick={() => copy(p.id)} aria-label={t("common.copy")} className="rounded p-1 text-graphite hover:bg-white"><Copy className="h-4 w-4" /></button>
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-sm text-graphite">{t("test.attempts")}</summary>
                  <div className="mt-1"><Attempts testId={p.id} /></div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div role="tablist" className="mt-6 flex gap-1 border-b border-paper-deep">
        {content.variants.map((v, i) => (
          <button key={v.label} role="tab" type="button" aria-selected={i === active} onClick={() => setActive(i)}
            className={cx("-mb-px border-b-2 px-4 py-2 text-sm font-medium", i === active ? "border-brand text-ink" : "border-transparent text-graphite hover:text-ink")}>
            {t("test.variant", { label: v.label })}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-4" role="tabpanel">
        {variant.questions.map((q, i) => (
          <QuestionEditor key={q.id} index={i} question={q}
            onChange={(n) => setQuestions(variant.questions.map((x) => (x.id === q.id ? n : x)))}
            onDelete={() => setQuestions(variant.questions.filter((x) => x.id !== q.id))} />
        ))}
        <button type="button" onClick={() => setQuestions([...variant.questions, newQuestion(variant.questions[0]?.topic ?? "")])}
          className="inline-flex items-center justify-center gap-1.5 rounded-panel border border-dashed border-paper-deep py-3 text-sm text-ink hover:border-brand/40">
          <Plus className="h-4 w-4" /> {t("common.add")}
        </button>
      </div>
    </div>
  );
}
