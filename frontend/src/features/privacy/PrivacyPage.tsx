import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { LanguageSwitch } from "@/layout/LanguageSwitch";
import { Spinner } from "@/ui/Spinner";

interface Policy { version: string; ky: { title: string; body: string }[]; ru: { title: string; body: string }[] }

export function PrivacyPage() {
  const { t, i18n } = useTranslation();
  const q = useQuery({ queryKey: ["privacy"], queryFn: () => api.get<Policy>("/privacy-policy/").then((r) => r.data), staleTime: Infinity });
  const sections = q.data ? (i18n.language === "ky" ? q.data.ky : q.data.ru) : [];
  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
        <Link to="/" className="flex items-center gap-2"><img src="/favicon.svg" alt="" className="h-7 w-7" /><span className="font-display text-sm font-medium max-[400px]:hidden text-ink">{t("app.name")}</span></Link>
        <LanguageSwitch />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <h1 className="page-title mt-6">{t("privacy.title")}</h1>
        {q.data && <p className="mt-2 text-sm text-graphite">{t("privacy.version", { v: q.data.version })}</p>}
        {q.isLoading && <Spinner />}
        {sections.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="section-title">{s.title}</h2>
            <p className="mt-2 max-w-prose leading-relaxed text-ink">{s.body}</p>
          </section>
        ))}
      </main>
    </div>
  );
}
