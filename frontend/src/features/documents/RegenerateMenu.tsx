import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DocumentFull, PMDoc } from "@/api/types";
import { Menu, type MenuItem } from "@/ui/Menu";
import { sectionsForRegeneration } from "./sections";

type Body = { section?: string; mode?: "full" | "shorter" | "longer" | "translate" };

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
  if (sections.length) {
    items.push("divider");
    for (const s of sections) items.push({ label: s.title, hint: t("regen.section"), onSelect: () => onRun({ section: s.id }), disabled: busy });
  }
  return <Menu label={t("regen.title")} icon={<RefreshCw className={busy ? "h-4 w-4 animate-spin" : "h-4 w-4"} />} items={items} />;
}
