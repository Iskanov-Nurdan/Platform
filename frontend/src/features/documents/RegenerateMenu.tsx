import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DocumentFull, PMDoc } from "@/api/types";
import { Menu, type MenuItem } from "@/ui/Menu";
import { sectionsForRegeneration } from "./sections";

type Body = { section?: string; mode?: "full" | "shorter" | "longer" | "translate"; parameters?: Record<string, unknown> };

export function RegenerateMenu({ doc, content, onRun, busy }: { doc: DocumentFull; content: PMDoc; onRun: (b: Body) => void; busy: boolean }) {
  const { t } = useTranslation();
  const other = doc.language === "ky" ? "ru" : "ky";
  const sections = sectionsForRegeneration(content);
  const items: (MenuItem | "divider")[] = [
    { label: t("regen.full"), onSelect: () => onRun({ mode: "full" }), disabled: busy },
    { label: t("regen.shorter"), onSelect: () => onRun({ mode: "shorter" }), disabled: busy },
    { label: t("regen.longer"), onSelect: () => onRun({ mode: "longer" }), disabled: busy },
    { label: t("regen.translate", { lang: t(`lang.${other}`) }), onSelect: () => onRun({ mode: "translate" }), disabled: busy },
  ];
  const overrides: [string, string, string][] = doc.doc_type === "lesson_plan"
    ? [["student_level", "low", "regen.level"], ["student_level", "medium", "regen.level"], ["student_level", "high", "regen.level"]]
    : doc.doc_type === "presentation"
      ? [["style", "simple", "regen.style"], ["style", "medium", "regen.style"], ["style", "creative", "regen.style"]]
      : [];
  if (overrides.length) {
    items.push("divider");
    for (const [field, value, key] of overrides) {
      const label = field === "style" ? t(`pres.style.${value}`) : t(`test.diff.${value === "low" ? "basic" : value === "high" ? "advanced" : "medium"}`);
      items.push({ label: t(key, { v: label }), hint: t("regen.params"), onSelect: () => onRun({ mode: "full", parameters: { [field]: value } }), disabled: busy });
    }
  }
  if (sections.length) {
    items.push("divider");
    for (const s of sections) items.push({ label: s.title, hint: t("regen.section"), onSelect: () => onRun({ section: s.id }), disabled: busy });
  }
  return <Menu label={t("regen.title")} icon={<RefreshCw className={busy ? "h-4 w-4 animate-spin" : "h-4 w-4"} />} items={items} />;
}
