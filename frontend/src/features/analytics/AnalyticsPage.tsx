import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { Spinner } from "@/ui/Spinner";
import { BarChart } from "./BarChart";

const pct = (v: number | null) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`);

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-panel border border-paper-deep bg-white p-4">
      <p className="font-display text-2xl font-medium tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-sm text-graphite">{label}</p>
    </div>
  );
}

export function AnalyticsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isAdmin = !!user?.roles.some((r) => r === "admin" || r === "owner");
  const s = useQuery({ queryKey: ["summary"], queryFn: endpoints.summary, enabled: isAdmin });
  const metrics = ["registrations", "generations", "payments"];
  const results = useQueries({ queries: metrics.map((m) => ({ queryKey: ["ts", m], queryFn: () => endpoints.timeseries(m), enabled: isAdmin })) });
  const series = metrics.map((m, i) => ({ m, q: results[i] }));
  if (!isAdmin) return <p className="text-graphite">403</p>;
  if (s.isLoading || !s.data) return <Spinner />;
  const d = s.data;
  const gens = Object.entries(d.by_generator).sort((a, b) => b[1] - a[1]);
  const gmax = Math.max(1, ...gens.map(([, v]) => v));
  return (
    <div>
      <h1 className="page-title">{t("an.title")}</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Tile label={t("an.users")} value={d.users_total} />
        <Tile label={t("an.new7")} value={d.users_new_7d} />
        <Tile label={t("an.active7")} value={d.active_users_7d} />
        <Tile label={t("an.active30")} value={d.active_users_30d} />
        <Tile label={t("an.retention")} value={pct(d.retention_2w)} />
        <Tile label={t("an.success")} value={pct(d.success_rate)} />
        <Tile label={t("an.genTime")} value={d.avg_generation_seconds === null ? "—" : t("an.sec", { v: d.avg_generation_seconds })} />
        <Tile label={t("an.conversion")} value={pct(d.payment_conversion)} />
        <Tile label={t("an.completion")} value={pct(d.course_completion_rate)} />
        <Tile label={t("an.rating")} value={d.avg_rating === null ? "—" : String(d.avg_rating)} />
      </div>
      <p className="mt-8 text-sm text-graphite">{t("an.days")}</p>
      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {series.map(({ m, q }) => q.data && <BarChart key={m} title={t(`an.${m}`)} data={q.data} />)}
      </div>
      {gens.length > 0 && (
        <section className="mt-8 rounded-panel border border-paper-deep bg-white p-5">
          <h2 className="font-medium text-ink">{t("an.byGenerator")}</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {gens.map(([k, v]) => (
              <li key={k} className="grid grid-cols-[160px_minmax(0,1fr)_40px] items-center gap-3 text-sm" title={`${t(`gen.${k}`)}: ${v}`}>
                <span className="truncate text-ink">{t(`gen.${k}`)}</span>
                <span className="h-3 rounded-r-[4px] bg-brand" style={{ width: `${(v / gmax) * 100}%` }} />
                <span className="text-right tabular-nums text-graphite">{v}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
