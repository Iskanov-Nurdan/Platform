import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { ConfirmModal } from "@/ui/Modal";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { initialResponse, QuestionInput } from "./QuestionInput";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function TakeTestPage() {
  const { testId = "" } = useParams();
  const { t } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const test = useQuery({ queryKey: ["public-test", testId], queryFn: () => endpoints.test(testId) });
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [deadline, setDeadline] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);

  const start = async () => {
    if (!test.data) return;
    setBusy(true);
    try {
      const a = await endpoints.startAttempt(testId);
      setAttemptId(a.id);
      setAnswers(Object.fromEntries(test.data.questions.map((q) => [q.id, initialResponse(q)])));
      const end = Date.now() + test.data.time_limit_min * 60_000;
      setDeadline(end);
      setLeft(Math.ceil((end - Date.now()) / 1000));
    } catch (err) {
      const r = (err as { response?: { status?: number; data?: { attempt_id?: string } } }).response;
      if (r?.status === 409 && r.data?.attempt_id) return nav(`/app/attempts/${r.data.attempt_id}`, { replace: true });
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  const submit = useCallback(async () => {
    if (!attemptId || submitted.current) return;
    submitted.current = true;
    setBusy(true);
    try {
      await endpoints.submitAttempt(attemptId, Object.entries(answers).map(([question_id, response]) => ({ question_id, response })));
      nav(`/app/attempts/${attemptId}`, { replace: true });
    } catch {
      submitted.current = false;
      toast.show({ kind: "error", text: t("common.networkError") });
      setBusy(false);
    }
  }, [attemptId, answers, nav, t, toast]);

  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) void submit();
    }, 500);
    return () => clearInterval(id);
  }, [deadline, submit]);

  if (test.isLoading) return <Spinner />;
  if (!test.data) return <p className="text-graphite">{t("common.error")}</p>;
  const data = test.data;

  if (!attemptId) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <h1 className="page-title">{data.title}</h1>
        <p className="mt-2 text-graphite">{t("test.variant", { label: data.variant_label })} · {t("test.startInfo", { count: data.questions.length, min: data.time_limit_min })}</p>
        <Button size="lg" className="mt-8" onClick={start} loading={busy}>{t("test.start")}</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <div className="sticky top-14 z-20 -mx-4 flex items-center justify-between gap-4 border-b border-paper-deep bg-paper/95 px-4 py-3 backdrop-blur lg:top-0">
        <h1 className="truncate font-display text-lg font-medium text-ink">{data.title} · {data.variant_label}</h1>
        <span role="timer" className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium tabular-nums", left < 60 ? "bg-margin-soft text-margin" : "bg-paper-tint text-ink")}>
          <Clock className="h-4 w-4" /> {t("test.timeLeft", { time: fmt(left) })}
        </span>
      </div>
      <div className="mt-6 flex flex-col gap-5">
        {data.questions.map((q, i) => (
          <fieldset key={q.id} role="group" aria-label={`${t("test.question")} ${i + 1}`} className="rounded-panel border border-paper-deep bg-white p-5">
            <legend className="sr-only">{`${t("test.question")} ${i + 1}`}</legend>
            <p className="flex gap-2 text-ink">
              <span className="font-display font-medium">{i + 1}.</span>
              <span className="flex-1 whitespace-pre-line">{q.text}</span>
              <span className="shrink-0 text-2xs text-graphite">{t("test.points", { count: q.points })}</span>
            </p>
            <div className="mt-4"><QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} /></div>
          </fieldset>
        ))}
      </div>
      <div className="mt-8"><Button size="lg" onClick={() => setConfirm(true)} loading={busy}>{t("test.submit")}</Button></div>
      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={() => { setConfirm(false); void submit(); }}
        title={t("test.submit")} text={t("test.submitConfirm")} confirmLabel={t("test.submit")} />
    </div>
  );
}
