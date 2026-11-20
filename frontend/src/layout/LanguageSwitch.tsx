import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { UiLang } from "@/api/types";
import { useAuth } from "@/features/auth/AuthContext";
import { cx } from "@/ui/cx";

export function LanguageSwitch({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const change = (lng: UiLang) => {
    if (lng === i18n.language) return;
    i18n.changeLanguage(lng);
    if (user) endpoints.updateMe({ profile: { language: lng } }).catch(() => {});
  };
  return (
    <div role="group" aria-label="Тил / Язык / Til" className={cx("inline-flex rounded-ctl border border-paper-deep bg-white p-0.5", className)}>
      {(["ky", "ru", "uz"] as const).map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => change(lng)}
          aria-pressed={i18n.language === lng}
          className={cx(
            "h-7 rounded-[8px] px-2.5 text-2xs font-semibold max-md:h-11 max-md:px-3 max-md:text-sm",
            i18n.language === lng ? "bg-brand text-paper" : "text-graphite hover:text-ink",
          )}
        >
          {{ ky: "KG", ru: "RU", uz: "UZ" }[lng]}
        </button>
      ))}
    </div>
  );
}
