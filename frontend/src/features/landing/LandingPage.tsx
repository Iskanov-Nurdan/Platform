import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import { GENERATORS } from "@/features/generators/catalog";
import { GeneratorCard } from "@/features/generators/CatalogPage";
import { PlanCards } from "@/features/pricing/PlanCards";
import { LanguageSwitch } from "@/layout/LanguageSwitch";

/** A miniature of what the product produces: a 5E lesson plan on exercise-book paper. */
function SampleSheet() {
  const { t } = useTranslation();
  const ky = t("app.name").startsWith("Конструктивдүү");
  const stages = ky
    ? [["Engage — Кызыктыруу", "7 мүн."], ["Explore — Изилдөө", "11 мүн."], ["Explain — Түшүндүрүү", "9 мүн."], ["Elaborate — Колдонуу", "11 мүн."], ["Evaluate — Баалоо", "7 мүн."]]
    : [["Engage — Вовлечение", "7 мин."], ["Explore — Исследование", "11 мин."], ["Explain — Объяснение", "9 мин."], ["Elaborate — Применение", "11 мин."], ["Evaluate — Оценивание", "7 мин."]];
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md rounded-panel border border-paper-deep bg-white py-6 pl-14 pr-6 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.45)]">
      <div className="absolute inset-y-0 left-10 w-[2px] bg-brand/40" />
      <p className="font-display text-[15px] font-medium text-ink">{ky ? "Сабактын планы: Бөлчөктөр" : "План урока: Дроби"}</p>
      <p className="mt-1 text-2xs text-graphite">{ky ? "Математика · 5-класс · 45 мүн. · 5E модели" : "Математика · 5 класс · 45 мин. · модель 5E"}</p>
      <ol className="mt-4 flex flex-col">
        {stages.map(([name, min], i) => (
          <li key={name} className="flex items-baseline justify-between border-b border-dashed border-paper-deep py-2 text-sm">
            <span className="text-ink">{i + 1}. {name}</span>
            <span className="text-graphite">{min}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function LandingPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const startHref = user ? "/app" : "/register";
  const search = (e: FormEvent) => {
    e.preventDefault();
    nav(user ? `/app/generators?q=${encodeURIComponent(q)}` : "/register");
  };

  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span className="hidden font-display text-[15px] font-medium text-ink sm:inline">{t("app.name")}</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitch />
          <Link to="/pricing" className="hidden px-2 text-sm text-graphite hover:text-ink sm:inline">{t("nav.pricing")}</Link>
          {user ? (
            <Link to="/app" className="inline-flex h-11 items-center rounded-ctl bg-brand px-4 text-sm font-medium text-paper md:h-9">{t("nav.workspace")}</Link>
          ) : (
            <Link to="/login" className="inline-flex h-11 items-center rounded-ctl border border-paper-deep bg-white px-4 text-sm font-medium text-ink md:h-9">{t("auth.login")}</Link>
          )}
        </div>
      </header>

      <section className="grid-paper border-y border-paper-deep">
        <div className="mx-auto grid grid-cols-1 max-w-[1180px] items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <h1 className="max-w-[16ch] font-display text-[clamp(1.875rem,1.1rem+3.6vw,2.875rem)] font-bold leading-[1.1] tracking-tight text-ink">{t("landing.title")}</h1>
            <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-graphite">{t("landing.lead")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={startHref} className="inline-flex h-12 w-full items-center justify-center rounded-ctl bg-brand px-6 font-medium text-paper hover:bg-brand-deep sm:w-auto">{t("landing.start")}</Link>
              <form onSubmit={search} role="search" className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-light" aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("common.search")} placeholder={t("landing.searchPlaceholder")}
                  className="h-12 w-full rounded-ctl border border-paper-deep bg-white pl-9 pr-3 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" />
              </form>
            </div>
          </div>
          <div className="hidden sm:block"><SampleSheet /></div>
        </div>
      </section>

      <main className="mx-auto max-w-[1180px] px-4 sm:px-6">
        <section className="py-14">
          <h2 className="section-title text-xl">{t("landing.popular")}</h2>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GENERATORS.filter((g) => !g.soon).map((g) => <GeneratorCard key={g.code} item={g} />)}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-8 border-t border-paper-deep py-14 md:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]">
          <h2 className="section-title text-xl">{t("landing.why")}</h2>
          <dl className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n}>
                <dt className="font-semibold text-ink">{t(`landing.why${n}t`)}</dt>
                <dd className="mt-2 leading-relaxed text-graphite">{t(`landing.why${n}`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-paper-deep py-14">
          <h2 className="section-title text-xl">{t("landing.plans")}</h2>
          <div className="mt-6"><PlanCards /></div>
        </section>

        <section className="mb-14 flex flex-col items-start justify-between gap-6 rounded-panel bg-brand px-6 py-10 text-paper sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="font-display text-2xl font-medium">{t("landing.ctaTitle")}</h2>
            <p className="mt-2 text-paper/80">{t("landing.ctaText")}</p>
          </div>
          <Link to={startHref} className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-ctl bg-white px-6 sm:w-auto font-medium text-brand hover:bg-brand-soft">{t("landing.start")}</Link>
        </section>
      </main>

      <footer className="border-t border-paper-deep">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-2 px-4 py-6 text-sm text-graphite sm:flex-row sm:justify-between sm:px-6">
          <span>© 2026 {t("app.name")} · <Link to="/privacy" className="underline underline-offset-4">{t("privacy.link")}</Link></span>
          <span>{t("landing.ai")}</span>
        </div>
      </footer>
    </div>
  );
}
