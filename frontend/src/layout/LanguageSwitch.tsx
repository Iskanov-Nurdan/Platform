import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { Lang } from "@/api/types";
import { useAuth } from "@/features/auth/AuthContext";
import { cx } from "@/ui/cx";

export function LanguageSwitch({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const change = (lng: Lang) => {
    if (lng === i18n.language) return;
    i18n.changeLanguage(lng);
    if (user) endpoints.updateMe({ profile: { language: lng } }).catch(() => {});
  };
  return (
    <div role="group" aria-label="Тил / Язык" className={cx("inline-flex rounded-ctl border border-paper-deep bg-white p-0.5", className)}>
      {(["ky", "ru"] as const).map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => change(lng)}
          aria-pressed={i18n.language === lng}
          className={cx(
            "h-7 rounded-[8px] px-2.5 text-2xs font-semibold",
            i18n.language === lng ? "bg-ink text-paper" : "text-graphite hover:text-ink",
          )}
        >
          {lng === "ky" ? "KG" : "RU"}
        </button>
      ))}
    </div>
  );
}
