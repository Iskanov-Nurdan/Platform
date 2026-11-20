import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ExternalLink } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { ReadOnlyDoc } from "@/features/documents/TextEditor";
import { usePick } from "@/lib/pick";
import { Button } from "@/ui/Button";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

function embedUrl(url: string) {
  const m = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/.exec(url);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

/** Keyed by lesson id so editor content and per-lesson state never leak between lessons. */
export function LessonPage() {
  const { id = "" } = useParams();
  return <LessonView key={id} />;
}

function LessonView() {
  const { slug = "", id = "" } = useParams();
  const { t } = useTranslation();
  const pick = usePick();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const lesson = useQuery({ queryKey: ["lesson", id], queryFn: () => endpoints.lesson(slug, id) });
  const course = useQuery({ queryKey: ["course", slug], queryFn: () => endpoints.course(slug) });
  const [progress, setProgress] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  if (lesson.isLoading) return <Spinner />;
  if (!lesson.data) return <p className="text-graphite">{t("courses.locked")}</p>;
  const l = lesson.data;
  const all = course.data?.modules.flatMap((m) => m.lessons) ?? [];
  const idx = all.findIndex((x) => x.id === id);
  const next = idx >= 0 ? all[idx + 1] : undefined;
  const done = all[idx]?.completed;
  const video = l.video_url ? embedUrl(l.video_url) : null;

  const complete = async () => {
    const r = await endpoints.completeLesson(id);
    setProgress(r.progress);
    qc.invalidateQueries({ queryKey: ["course", slug] });
    qc.invalidateQueries({ queryKey: ["my-courses"] });
  };
  const submit = async (aid: string) => {
    await endpoints.submitAssignment(aid, answers[aid] ?? "");
    toast.show({ kind: "success", text: t("courses.submitted") });
    qc.invalidateQueries({ queryKey: ["lesson", id] });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/app/courses/${slug}`} className="inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"><ArrowLeft className="h-4 w-4" />{pick(course.data, "title")}</Link>
      <h1 className="page-title mt-4">{pick(l, "title")}</h1>
      {video && <div className="mt-6 aspect-video overflow-hidden rounded-panel border border-paper-deep"><iframe src={video} title={pick(l, "title")} className="h-full w-full" allowFullScreen /></div>}
      <article className="mt-6 rounded-panel border border-paper-deep bg-white px-6 py-6"><ReadOnlyDoc doc={l.body} /></article>
      {l.materials.length > 0 && (
        <section className="mt-6">
          <h2 className="section-title">{t("courses.materials")}</h2>
          <ul className="mt-2 flex flex-col gap-1">{l.materials.map((m) => <li key={m.url}><a href={m.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink underline">{m.title}<ExternalLink className="h-3.5 w-3.5" /></a></li>)}</ul>
        </section>
      )}
      {l.assignments.map((a) => (
        <section key={a.id} className="mt-6 rounded-panel border border-paper-deep bg-white p-5">
          <h2 className="font-medium text-ink">{t("courses.assignment")}: {pick(a, "title")}</h2>
          <p className="mt-1 text-graphite">{pick(a, "description")}</p>
          {a.my_submission ? (
            <div className="mt-3 rounded-ctl bg-paper-tint p-3 text-sm">
              <p className="whitespace-pre-line text-ink">{a.my_submission.text}</p>
              {a.my_submission.grade && <p className="mt-2 font-medium text-leaf">{t("courses.grade", { g: a.my_submission.grade })} {a.my_submission.feedback}</p>}
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              <textarea aria-label={pick(a, "title")} rows={4} value={answers[a.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [a.id]: e.target.value })}
                className="rounded-ctl border border-paper-deep px-3 py-2 focus:border-brand focus:outline-none" />
              <div><Button size="sm" onClick={() => submit(a.id)} disabled={!(answers[a.id] ?? "").trim()}>{t("courses.submit")}</Button></div>
            </div>
          )}
        </section>
      ))}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        {done && progress === null ? (
          <span className="inline-flex items-center gap-1.5 text-leaf"><CheckCircle2 className="h-5 w-5" />{t("courses.completed")}</span>
        ) : (
          <Button onClick={complete}>{t("courses.complete")}</Button>
        )}
        {progress !== null && <span className="text-sm text-graphite">{t("courses.progress", { p: progress })}</span>}
        {next && <Button variant="secondary" className="ml-auto" onClick={() => nav(`/app/courses/${slug}/lessons/${next.id}`)}>{t("courses.next")}</Button>}
      </div>
    </div>
  );
}
