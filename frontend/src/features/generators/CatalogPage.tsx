import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { GENERATORS, type CatalogItem } from "./catalog";

export function GeneratorCard({ item }: { item: CatalogItem }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  const body = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl ${item.soon ? "bg-paper-tint text-graphite-light" : "bg-brand/[0.07] text-ink"}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`font-medium ${item.soon ? "text-graphite" : "text-ink"}`}>{t(`gen.${item.code}`)}</span>
          {item.soon && <span className="rounded-full bg-paper-deep px-2 py-0.5 text-2xs text-graphite">{t("common.soon")}</span>}
        </span>
        {!item.soon && <span className="mt-1 block text-sm leading-snug text-graphite">{t(`gen.${item.code}.d`)}</span>}
      </span>
    </>
  );
  if (item.soon) {
    return <div aria-disabled="true" className="flex items-start gap-3 rounded-panel border border-dashed border-paper-deep p-4">{body}</div>;
  }
  return (
    <Link to={`/app/generators/${item.code}`} className="group flex items-start gap-3 rounded-panel border border-paper-deep bg-white p-4 transition-colors hover:border-brand/40">
      {body}
    </Link>
  );
}

export function CatalogPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return GENERATORS;
    return GENERATORS.filter((g) => `${t(`gen.${g.code}`)} ${g.soon ? "" : t(`gen.${g.code}.d`)}`.toLowerCase().includes(needle));
  }, [q, t]);
  const ready = items.filter((i) => !i.soon);
  const soon = items.filter((i) => i.soon);

  return (
    <div>
      <h1 className="page-title">{t("generators.title")}</h1>
      <p className="mt-2 max-w-prose text-graphite">{t("generators.lead")}</p>
      <label className="relative mt-6 block max-w-md">
        <span className="sr-only">{t("generators.searchPlaceholder")}</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-light" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("generators.searchPlaceholder")}
          className="h-11 w-full rounded-ctl border border-paper-deep bg-white pl-9 pr-3 text-[15px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
        />
      </label>
      {items.length === 0 && <p className="mt-8 text-graphite">{t("generators.notFound")}</p>}
      {ready.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ready.map((g) => <GeneratorCard key={g.code} item={g} />)}
        </div>
      )}
      {soon.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {soon.map((g) => <GeneratorCard key={g.code} item={g} />)}
        </div>
      )}
    </div>
  );
}
