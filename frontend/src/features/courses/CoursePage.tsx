import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { ArrowLeft, CheckCircle2, Circle, Lock } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { downloadFile, endpoints } from "@/api/endpoints";
import { usePick } from "@/lib/pick";
import { Button } from "@/ui/Button";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

export function CoursePage() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const pick = usePick();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["course", slug], queryFn: () => endpoints.course(slug) });
  const [busy, setBusy] = useState(false);
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <p className="text-graphite">{t("common.error")}</p>;
  const c = q.data;
  const open = c.enrolled && c.has_access;
  const firstOpen = c.modules.flatMap((m) => m.lessons).find((l) => !l.completed) ?? c.modules[0]?.lessons[0];

  const enroll = async () => {
    setBusy(true);
    try {
      await endpoints.enroll(slug);
      await qc.invalidateQueries({ queryKey: ["course", slug] });
    } catch (err) {
      if ((err as AxiosError).response?.status === 402) buy();
      else toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };
  const buy = async () => {
    try {
      const { api } = await import("@/api/client");
      const r = await api.post<{ payment_id: string; checkout_url: string }>("/payments/checkout/", { purpose: "course", course_slug: slug });
      nav(r.data.checkout_url);
    } catch {
      toast.show({ kind: "error", text: t("pricing.payLater") });
    }
  };

  return (
    <div className="max-w-4xl">
      <Link to="/app/courses" className="inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"><ArrowLeft className="h-4 w-4" />{t("courses.title")}</Link>
      <h1 className="page-title mt-4">{pick(c, "title")}</h1>
      <p className="mt-3 max-w-prose leading-relaxed text-graphite">{pick(c, "description")}</p>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div><dt className="inline text-graphite">{t("courses.teacher")}: </dt><dd className="inline text-ink">{c.teacher_name || "—"}</dd></div>
        <div><dt className="inline text-graphite">{t("courses.hours", { count: c.duration_hours })}</dt></div>
        <div><dd className="inline font-medium text-ink">{c.price_som > 0 ? t("courses.price", { price: c.price_som }) : t("courses.free")}</dd></div>
      </dl>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {open ? (
          firstOpen && <Button onClick={() => nav(`/app/courses/${slug}/lessons/${firstOpen.id}`)}>{t("courses.continue")}</Button>
        ) : c.access === "paid" && !c.has_access ? (
          <Button onClick={buy}>{t("courses.buy")} · {t("courses.price", { price: c.price_som })}</Button>
        ) : (
          <Button onClick={enroll} loading={busy}>{t("courses.enroll")}</Button>
        )}
        {c.enrolled && <span className="text-sm text-graphite">{t("courses.progress", { p: c.progress ?? 0 })}</span>}
      </div>
      {!open && <p className="mt-4 flex items-center gap-2 rounded-ctl bg-paper-tint px-4 py-3 text-sm text-ink"><Lock className="h-4 w-4" />{c.access === "paid" && !c.has_access ? t("courses.paidLocked") : t("courses.locked")}</p>}

      {pick(c, "goals") && (
        <section className="mt-8"><h2 className="section-title">{t("courses.goals")}</h2><p className="mt-2 text-graphite">{pick(c, "goals")}</p></section>
      )}
      <section className="mt-8">
        <h2 className="section-title">{t("courses.program")}</h2>
        <ol className="mt-4 flex flex-col gap-4">
          {c.modules.map((m, mi) => (
            <li key={m.id} className="rounded-panel border border-paper-deep bg-white p-5">
              <h3 className="font-medium text-ink">{mi + 1}. {pick(m, "title")}</h3>
              <ul className="mt-3 flex flex-col gap-1">
                {m.lessons.map((l) => (
                  <li key={l.id} className="flex items-center gap-2 text-[15px]">
                    {l.completed ? <CheckCircle2 className="h-4 w-4 text-leaf" /> : open ? <Circle className="h-4 w-4 text-graphite-light" /> : <Lock className="h-4 w-4 text-graphite-light" />}
                    {open ? <Link to={`/app/courses/${slug}/lessons/${l.id}`} className="text-ink hover:underline">{pick(l, "title")}</Link> : <span className="text-graphite">{pick(l, "title")}</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
      {c.has_final_test && c.final_test_id && open && (
        <section className="mt-6"><Link to={`/app/tests/${c.final_test_id}/take`} className="font-medium text-ink underline underline-offset-4">{t("courses.finalTest")}</Link></section>
      )}
      {c.enrolled && (
        <section className="mt-8 rounded-panel border border-paper-deep bg-white p-5">
          <p className="text-sm text-graphite">{t("courses.certificateHint")}</p>
          <Button className="mt-3" variant="secondary" disabled={(c.progress ?? 0) < 100}
            onClick={() => downloadFile(`/courses/${slug}/certificate/`, "certificate.pdf").then(() => qc.invalidateQueries({ queryKey: ["course", slug] })).catch(() => toast.show({ kind: "error", text: t("courses.certificateHint") }))}>
            {t("courses.certificate")}
          </Button>
          {c.certificate_number && <p className="mt-2 text-2xs text-graphite">№ {c.certificate_number} · <Link className="underline" to={`/certificates/${c.certificate_number}`}>{t("cert.title")}</Link></p>}
        </section>
      )}
    </div>
  );
}
