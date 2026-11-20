import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LanguageSwitch } from "./LanguageSwitch";

export function AuthLayout({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-1 min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      <div className="grid-paper relative hidden border-r border-paper-deep lg:block">
        <div className="absolute inset-x-12 top-12 flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-9 w-9" />
          <span className="font-display text-lg font-medium text-ink">{t("app.name")}</span>
        </div>
        <div className="absolute inset-x-12 bottom-16 max-w-xl">
          <p className="font-display text-[34px] font-medium leading-[1.15] text-ink">{t("landing.title")}</p>
          <p className="mt-4 text-lg leading-relaxed text-graphite">{t("app.tagline")}</p>
        </div>
      </div>
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 lg:invisible">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            <span className="font-display text-sm font-medium text-ink max-[400px]:hidden">{t("app.name")}</span>
          </Link>
          <LanguageSwitch />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="page-title">{title}</h1>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-sm text-graphite">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
