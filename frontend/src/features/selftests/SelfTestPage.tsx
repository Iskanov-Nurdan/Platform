import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { SelfTestResultData } from "@/api/types";
import { usePick } from "@/lib/pick";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

const tone = { developing: "sun", confident: "ink", high: "leaf" } as const;

export function SelfTestPage() {
  const { code = "" } = useParams();
  const { t, i18n } = useTranslation();
  const pick = usePick();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["self-test", code], queryFn: () => endpoints.selfTest(code) });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<SelfTestResultData | null>(null);
  const [busy, setBusy] = useState(false);

  if (q.isLoading) return <Spinner />;
  if (!q.data) return <p className="text-graphite">{t("common.error")}</p>;
  const total = q.data.questions.length;
  const answered = Object.keys(answers).length;

  const submit = async () => {
    setBusy(true);
    try {
      setResult(await endpoints.submitSelfTest(code, answers));
      qc.invalidateQueries({ queryKey: ["self-history"] });
      window.scrollTo?.({ top: 0 });
    } catch {
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="page-title">{t("self.result")}</h1>
        <p className="mt-1 text-graphite">{pick(q.data, "title")}</p>
        <div className="mt-6 flex flex-col gap-4">
          {Object.entries(result.scores).map(([key, s]) => (
            <div key={key} className="rounded-panel border border-paper-deep bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-medium text-ink">{pick(s, "title")}</h2>
                <Badge tone={tone[s.level]}>{t(`self.level.${s.level}`)}</Badge>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-tint" aria-hidden>
                <div className="h-full rounded-full bg-brand" style={{ width: `${(s.score / s.max) * 100}%` }} />
              </div>
              <p className="mt-2 text-sm text-graphite">{s.score} / {s.max} · {pick(s, "description")}</p>
            </div>
          ))}
        </div>
        <section className="mt-8">
          <h2 className="section-title">{t("self.recommendations")}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {result.recommendations.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-ctl border border-paper-deep bg-white px-4 py-3">
                <span className="text-ink">{pick(r, "title")}</span>
                <Link to={`/app/courses/${r.course_slug}`} className="text-sm font-medium text-ink underline underline-offset-4">{t("self.openCourse")}</Link>
              </li>
            ))}
          </ul>
        </section>
        <p className="mt-8 rounded-ctl bg-sun-soft px-4 py-3 text-sm text-ink">{i18n.language === "ky" ? result.disclaimer.ky : result.disclaimer.ru}</p>
        <Button className="mt-6" variant="secondary" onClick={() => { setResult(null); setAnswers({}); }}>{t("self.retake")}</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-20">
      <h1 className="page-title">{pick(q.data, "title")}</h1>
      <p className="mt-2 text-graphite">{t("self.minutes", { count: total, min: q.data.minutes })}</p>
      <ol className="mt-8 flex flex-col gap-4">
        {q.data.questions.map((qq, i) => (
          <li key={qq.id} className="rounded-panel border border-paper-deep bg-white p-5">
            <p className="text-ink"><span className="font-display font-medium">{i + 1}.</span> {pick(qq, "text")}</p>
            <div role="radiogroup" aria-label={pick(qq, "text")} className="mt-4 flex items-center gap-2">
              <span className="hidden w-28 text-right text-2xs text-graphite sm:block">{t("self.scale1")}</span>
              {[1, 2, 3, 4, 5].map((v) => (
                <label key={v} className={cx("flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border text-sm font-medium",
                  answers[qq.id] === v ? "border-brand bg-brand text-paper" : "border-paper-deep text-ink hover:border-brand/40")}>
                  <input type="radio" name={qq.id} value={v} aria-label={String(v)} className="sr-only" checked={answers[qq.id] === v} onChange={() => setAnswers((a) => ({ ...a, [qq.id]: v }))} />
                  {v}
                </label>
              ))}
              <span className="hidden w-28 text-2xs text-graphite sm:block">{t("self.scale5")}</span>
            </div>
          </li>
        ))}
      </ol>
      <div className="sticky bottom-0 -mx-4 mt-6 flex items-center justify-between gap-3 border-t border-paper-deep bg-paper/95 px-4 py-3 backdrop-blur">
        <span className="text-sm text-graphite">{t("self.answered", { n: answered, total })}</span>
        <Button onClick={submit} loading={busy} disabled={answered < total}>{t("self.submit")}</Button>
      </div>
    </div>
  );
}
