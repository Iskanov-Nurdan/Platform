import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { AttemptAnswerResult } from "@/api/types";
import { Button } from "@/ui/Button";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

function formatAnswer(a: AttemptAnswerResult, value: unknown, t: (k: string) => string): string {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return t("test.noAnswer");
  const opts = Object.fromEntries((a.payload.options ?? []).map((o) => [o.id, o.text]));
  if (a.kind === "single") return opts[value as string] ?? String(value);
  if (a.kind === "multiple") return (value as string[]).map((v) => opts[v] ?? v).join("; ");
  if (a.kind === "true_false") return value ? t("test.true") : t("test.false");
  if (a.kind === "matching") return (a.payload.left ?? []).map((l, i) => `${l} — ${(value as string[])[i] ?? "?"}`).join("; ");
  if (Array.isArray(value)) return value.join(a.kind === "ordering" ? " → " : ", ");
  return String(value);
}

function Review({ attemptId, a }: { attemptId: string; a: AttemptAnswerResult }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [points, setPoints] = useState("");
  const send = async () => {
    const r = await endpoints.review(attemptId, a.question_id, Number(points));
    qc.setQueryData(["attempt", attemptId], r);
    toast.show({ kind: "success", text: t("test.reviewed") });
  };
  return (
    <div className="mt-3 flex items-center gap-2">
      <input type="number" min={0} max={a.points} value={points} onChange={(e) => setPoints(e.target.value)} aria-label={`${t("test.review")} (0–${a.points})`}
        className="h-9 w-20 rounded-ctl border border-paper-deep px-2" />
      <span className="text-sm text-graphite">/ {a.points}</span>
      <Button size="sm" onClick={send} disabled={points === ""}>{t("test.review")}</Button>
    </div>
  );
}

export function ResultPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ["attempt", id], queryFn: () => endpoints.attempt(id) });
  if (q.isLoading) return <Spinner />;
  if (!q.data || !q.data.submitted_at) return <p className="text-graphite">{t("common.error")}</p>;
  const r = q.data;
  const pct = r.max_score ? Math.round((r.score / r.max_score) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-graphite">{r.title} · {t("test.variant", { label: r.variant_label })}{r.can_review ? ` · ${r.user_email}` : ""}</p>
      <h1 className="page-title mt-1">{t("test.result")}</h1>
      <div className="mt-6 flex flex-wrap items-center gap-6 rounded-panel border border-paper-deep bg-white p-6">
        <div className="relative h-24 w-24" aria-hidden>
          <svg viewBox="0 0 36 36" className="h-24 w-24 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#EEF2F7" strokeWidth="3.2" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#2563EB" strokeWidth="3.2" strokeDasharray={`${pct} 100`} strokeLinecap="round" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-lg font-medium text-ink">{pct}%</span>
        </div>
        <div>
          <p className="font-display text-2xl font-medium text-ink">{t("test.score", { score: r.score, max: r.max_score })}</p>
          {r.answers.some((a) => a.needs_review) && <p className="mt-1 text-sm text-sun">{t("test.pending")}</p>}
        </div>
      </div>

      <section className="mt-8">
        <h2 className="section-title">{t("test.byTopic")}</h2>
        <ul className="mt-3 flex flex-col gap-3">
          {Object.entries(r.by_topic).map(([topic, v]) => (
            <li key={topic}>
              <div className="flex justify-between text-sm"><span className="text-ink">{topic}</span><span className="text-graphite tabular-nums">{v.score} / {v.max}</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper-tint"><div className="h-full rounded-full bg-brand" style={{ width: `${v.max ? (v.score / v.max) * 100 : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 flex flex-col gap-3">
        {r.answers.map((a, i) => (
          <article key={a.question_id} className="rounded-panel border border-paper-deep bg-white p-5">
            <div className="flex items-start gap-3">
              {a.needs_review ? <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sun" /> : a.is_correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-leaf" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-margin" />}
              <div className="min-w-0 flex-1">
                <p className="text-ink"><span className="font-medium">{i + 1}.</span> {a.text}</p>
                <dl className="mt-2 grid gap-1 text-sm">
                  <div><dt className="inline text-graphite">{t("test.yourAnswer")}: </dt><dd className="inline text-ink">{formatAnswer(a, a.response, t)}</dd></div>
                  {!a.needs_review && a.kind !== "long" && <div><dt className="inline text-graphite">{t("test.correct")}: </dt><dd className="inline text-ink">{formatAnswer(a, a.kind === "short" ? (a.correct_answer as string[])?.[0] : a.correct_answer, t)}</dd></div>}
                  {a.kind === "long" && <div><dt className="inline text-graphite">{t("test.rubric")}: </dt><dd className="inline text-ink">{String(a.correct_answer ?? "")}</dd></div>}
                  {a.explanation && <div className="text-graphite">{a.explanation}</div>}
                </dl>
                {a.needs_review && <p className="mt-2 text-sm font-medium text-sun">{t("test.pending")}</p>}
                {a.needs_review && r.can_review && <Review attemptId={r.id} a={a} />}
              </div>
              <span className="shrink-0 text-sm tabular-nums text-graphite">{a.points_awarded} / {a.points}</span>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
