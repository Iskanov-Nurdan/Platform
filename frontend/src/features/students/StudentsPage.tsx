import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { GeneratorCard } from "@/features/generators/CatalogPage";
import { STUDENT_TOOLS } from "@/features/generators/catalog";
import { usePick } from "@/lib/pick";

export function StudentsPage() {
  const { t } = useTranslation();
  const pick = usePick();
  const tpls = useQuery({ queryKey: ["business-templates"], queryFn: endpoints.businessTemplates, staleTime: Infinity });
  return (
    <div>
      <h1 className="page-title">{t("students.title")}</h1>
      <p className="mt-2 max-w-prose text-graphite">{t("students.lead")}</p>
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {STUDENT_TOOLS.map((g) => <GeneratorCard key={g.code} item={g} />)}
      </div>
      <section className="mt-12">
        <h2 className="section-title">{t("students.templates")}</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {tpls.data?.map((tpl) => (
            <article key={tpl.code} className="flex flex-col rounded-panel border border-paper-deep bg-white p-5">
              <h3 className="font-medium text-ink">{pick(tpl, "title")}</h3>
              <p className="mt-2 text-sm leading-relaxed text-graphite">{pick(tpl, "explanation")}</p>
              <p className="mt-3 rounded-ctl bg-paper-tint p-3 text-sm italic text-ink"><span className="not-italic text-graphite">{t("students.example")}: </span>{pick(tpl, "example")}</p>
              <Link to={`/app/generators/business_doc?template=${tpl.code}`} className="mt-4 inline-flex h-9 w-fit items-center rounded-ctl bg-brand px-4 text-sm font-medium text-paper hover:bg-brand-deep">{t("students.fill")}</Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
