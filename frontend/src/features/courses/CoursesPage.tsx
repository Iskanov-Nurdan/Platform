import { useQuery } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { CourseCard } from "@/api/types";
import { usePick } from "@/lib/pick";
import { Badge } from "@/ui/Badge";
import { cx } from "@/ui/cx";
import { EmptyState } from "@/ui/EmptyState";
import { Spinner } from "@/ui/Spinner";

function CourseTile({ c }: { c: CourseCard }) {
  const { t } = useTranslation();
  const pick = usePick();
  return (
    <Link to={`/app/courses/${c.slug}`} className="flex flex-col rounded-panel border border-paper-deep bg-white p-5 hover:border-brand/40">
      <div className="flex items-start justify-between gap-3">
        <GraduationCap className="h-7 w-7 text-ink" aria-hidden />
        {c.price_som > 0 ? <Badge tone="sun">{t("courses.price", { price: c.price_som })}</Badge> : <Badge tone="leaf">{t("courses.free")}</Badge>}
      </div>
      <h3 className="mt-3 font-display text-[17px] font-medium leading-snug text-ink">{pick(c, "title")}</h3>
      <p className="mt-2 line-clamp-3 text-sm text-graphite">{pick(c, "description")}</p>
      <p className="mt-auto pt-4 text-2xs text-graphite">{t("courses.hours", { count: c.duration_hours })}</p>
      {c.enrolled && (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-paper-tint"><div className="h-full rounded-full bg-brand" style={{ width: `${c.progress ?? 0}%` }} /></div>
          <p className="mt-1 text-2xs text-graphite">{t("courses.progress", { p: c.progress ?? 0 })}</p>
        </div>
      )}
    </Link>
  );
}

export function CoursesPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"all" | "my">("all");
  const all = useQuery({ queryKey: ["courses"], queryFn: endpoints.courses });
  const my = useQuery({ queryKey: ["my-courses"], queryFn: endpoints.myCourses, enabled: tab === "my" });
  const data = tab === "all" ? all : my;
  return (
    <div>
      <h1 className="page-title">{t("courses.title")}</h1>
      <p className="mt-2 max-w-prose text-graphite">{t("courses.lead")}</p>
      <div role="tablist" className="mt-6 flex gap-1 border-b border-paper-deep">
        {(["all", "my"] as const).map((k) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cx("-mb-px border-b-2 px-4 py-2 text-sm font-medium", tab === k ? "border-brand text-ink" : "border-transparent text-graphite hover:text-ink")}>
            {t(k === "all" ? "courses.all" : "courses.my")}
          </button>
        ))}
      </div>
      {data.isLoading && <Spinner />}
      {data.data?.length === 0 && <div className="mt-6"><EmptyState title={t("courses.empty")} /></div>}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.data?.map((c) => <CourseTile key={c.slug} c={c} />)}
      </div>
    </div>
  );
}
