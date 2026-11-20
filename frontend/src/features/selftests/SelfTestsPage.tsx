import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate } from "@/lib/format";
import { usePick } from "@/lib/pick";
import { Spinner } from "@/ui/Spinner";

export function SelfTestsPage() {
  const { t } = useTranslation();
  const pick = usePick();
  const { user } = useAuth();
  const list = useQuery({ queryKey: ["self-tests"], queryFn: endpoints.selfTests });
  const history = useQuery({ queryKey: ["self-history"], queryFn: endpoints.selfTestHistory, enabled: !!user });
  return (
    <div>
      <h1 className="page-title">{t("self.title")}</h1>
      <p className="mt-2 max-w-prose text-graphite">{t("self.lead")}</p>
      {list.isLoading && <Spinner />}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {list.data?.map((x) => (
          <Link key={x.code} to={`/app/self-tests/${x.code}`} className="flex gap-4 rounded-panel border border-paper-deep bg-white p-5 hover:border-brand/40">
            <ClipboardCheck className="h-8 w-8 shrink-0 text-ink" aria-hidden />
            <span>
              <span className="block font-display text-lg font-medium text-ink">{pick(x, "title")}</span>
              <span className="mt-1 block text-sm text-graphite">{t("self.minutes", { count: x.questions_count, min: x.minutes })}</span>
            </span>
          </Link>
        ))}
      </div>
      {history.data && history.data.length > 0 && (
        <section className="mt-10">
          <h2 className="section-title">{t("self.history")}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {history.data.map((h) => (
              <li key={h.id} className="rounded-ctl border border-paper-deep bg-white px-4 py-3 text-sm">
                <span className="font-medium text-ink">{pick(list.data?.find((x) => x.code === h.test_code), "title")}</span>
                <span className="ml-3 text-graphite">{formatDate(h.created_at)}</span>
                <span className="mt-1 flex flex-wrap gap-x-4 text-graphite">
                  {Object.values(h.scores).map((s) => <span key={s.title_ru}>{pick(s, "title")}: {s.score}/{s.max}</span>)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
