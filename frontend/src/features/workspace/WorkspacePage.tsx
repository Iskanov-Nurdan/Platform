import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { GENERATORS, iconFor } from "@/features/generators/catalog";
import { JobStatusBadge } from "@/features/generators/JobStatusBadge";
import { formatDate } from "@/lib/format";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { Spinner } from "@/ui/Spinner";

export function WorkspacePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const docs = useQuery({ queryKey: ["documents", "recent"], queryFn: () => endpoints.documents({ ordering: "-updated_at", page_size: 6 }) });
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: endpoints.jobs });
  const sub = useQuery({ queryKey: ["subscription"], queryFn: endpoints.subscription });
  const firstName = (user?.profile.full_name || user?.email || "").split(" ")[0];
  const quick = GENERATORS.filter((g) => !g.soon).slice(0, 4);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">{t("workspace.hello", { name: firstName })}</h1>
          {sub.data && (
            <p className="mt-2 flex flex-wrap gap-x-3 text-graphite">
              <span className="font-medium text-ink">{t("limits.left", { count: sub.data.remaining })}</span>
              <span>{t("limits.of", { used: sub.data.used, total: sub.data.plan.monthly_generations })}</span>
            </p>
          )}
        </div>
      </div>

      <section aria-labelledby="quick">
        <h2 id="quick" className="section-title">{t("workspace.quick")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {quick.map((g) => {
            const Icon = g.icon;
            return (
              <Link key={g.code} to={`/app/generators/${g.code}`} className="flex flex-col gap-3 rounded-panel border border-paper-deep bg-white p-4 hover:border-brand/40">
                <Icon className="h-6 w-6 text-ink" aria-hidden />
                <span className="font-medium text-ink">{t(`gen.${g.code}`)}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="recent">
          <div className="flex items-baseline justify-between">
            <h2 id="recent" className="section-title">{t("workspace.recent")}</h2>
            <Link to="/app/documents" className="text-sm text-graphite hover:text-ink">{t("workspace.allDocs")}</Link>
          </div>
          <div className="mt-4">
            {docs.isLoading ? <Spinner /> : docs.data && docs.data.results.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title={t("workspace.emptyTitle")}
                text={t("workspace.emptyText")}
                action={<Link to="/app/generators/lesson_plan" className="inline-flex h-10 items-center rounded-ctl bg-brand px-4 font-medium text-paper hover:bg-brand-deep">{t("gen.lesson_plan")}</Link>}
              />
            ) : (
              <Card className="divide-y divide-paper-deep">
                {docs.data?.results.map((d) => {
                  const Icon = iconFor(d.doc_type);
                  return (
                    <Link key={d.id} to={`/app/documents/${d.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
                      <Icon className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{d.title}</span>
                        <span className="text-2xs text-graphite">{t(`docType.${d.doc_type}`)} · {formatDate(d.updated_at)}</span>
                      </span>
                    </Link>
                  );
                })}
              </Card>
            )}
          </div>
        </section>

        <section aria-labelledby="history">
          <h2 id="history" className="section-title">{t("workspace.history")}</h2>
          <div className="mt-4">
            {jobs.data && jobs.data.results.length === 0 && <p className="text-graphite">{t("workspace.noHistory")}</p>}
            <ul className="flex flex-col gap-2">
              {jobs.data?.results.map((j) => {
                const label = (j.parameters.topic as string) || (j.parameters.subject as string) || (j.parameters.discipline as string) || "";
                const inner = (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{t(`gen.${j.generator_type}`)}{label ? `: ${label}` : ""}</span>
                      <span className="text-2xs text-graphite">{formatDate(j.created_at)}</span>
                    </span>
                    <JobStatusBadge status={j.status} />
                  </>
                );
                return (
                  <li key={j.id}>
                    {j.document_id ? (
                      <Link to={`/app/documents/${j.document_id}`} className="flex items-center gap-3 rounded-ctl border border-paper-deep bg-white px-3 py-2 hover:border-brand/30">{inner}</Link>
                    ) : (
                      <div className="flex items-center gap-3 rounded-ctl border border-paper-deep bg-white px-3 py-2">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
