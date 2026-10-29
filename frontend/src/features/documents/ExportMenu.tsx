import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { downloadFile, endpoints } from "@/api/endpoints";
import type { DocumentFull } from "@/api/types";
import { Menu, type MenuItem } from "@/ui/Menu";
import { useToast } from "@/ui/Toast";

export function ExportMenu({ doc, beforeExport }: { doc: DocumentFull; beforeExport?: () => Promise<void> }) {
  const { t } = useTranslation();
  const toast = useToast();
  const run = (format: "docx" | "pdf" | "pptx" | "xlsx", answers = false) => async () => {
    try {
      await beforeExport?.();
      await downloadFile(endpoints.exportUrl(doc.id, format, answers), `${doc.title}.${format}`);
    } catch {
      toast.show({ kind: "error", text: t("export.failed") });
    }
  };
  const items: MenuItem[] = [];
  if (doc.doc_type === "presentation") items.push({ label: t("export.pptx"), onSelect: run("pptx") });
  if (doc.doc_type === "ktp") items.push({ label: "Excel (XLSX)", onSelect: run("xlsx") });
  items.push({ label: t("export.docx"), onSelect: run("docx") }, { label: t("export.pdf"), onSelect: run("pdf") });
  if (doc.doc_type === "test" || doc.doc_type === "worksheet" || doc.doc_type === "cards") {
    items.push(
      { label: `${t("export.docx")} — ${t("export.withAnswers")}`, onSelect: run("docx", true) },
      { label: `${t("export.pdf")} — ${t("export.withAnswers")}`, onSelect: run("pdf", true) },
    );
  }
  return <Menu label={t("export.title")} icon={<Download className="h-4 w-4" />} items={items} />;
}
