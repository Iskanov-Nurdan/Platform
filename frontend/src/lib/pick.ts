import { useTranslation } from "react-i18next";

/** Returns a picker that reads `<field>_ky` / `<field>_ru` from an object according to the interface language. */
export function usePick() {
  const { i18n } = useTranslation();
  const lang = i18n.language === "ky" ? "ky" : "ru";
  return <T extends object>(obj: T | null | undefined, field: string): string =>
    obj ? String((obj as Record<string, unknown>)[`${field}_${lang}`] ?? (obj as Record<string, unknown>)[`${field}_ru`] ?? "") : "";
}
