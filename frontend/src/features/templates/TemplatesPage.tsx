import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { iconFor } from "@/features/generators/catalog";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";
import { Spinner } from "@/ui/Spinner";

export function TemplatesPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["templates"], queryFn: endpoints.templates });
  const use = async (id: string) => nav(`/app/documents/${(await endpoints.useTemplate(id)).id}`);
  const remove = async (id: string) => {
    await endpoints.deleteTemplate(id);
    qc.invalidateQueries({ queryKey: ["templates"] });
  };
  return (
    <div>
      <h1 className="page-title">{t("tpl.title")}</h1>
      {q.isLoading && <Spinner />}
      {q.data?.length === 0 && <div className="mt-6"><EmptyState title={t("tpl.empty")} /></div>}
      <ul className="mt-6 divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white">
        {q.data?.map((tpl) => {
          const Icon = iconFor(tpl.doc_type);
          return (
            <li key={tpl.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Icon className="h-5 w-5 text-ink-faint" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{tpl.title}</span>
                <span className="text-2xs text-graphite">{t(`docType.${tpl.doc_type}`)}</span>
              </span>
              {tpl.is_institution && <Badge tone="ink">{t("tpl.institution")}</Badge>}
              <Button size="sm" onClick={() => use(tpl.id)}>{t("tpl.use")}</Button>
              {!tpl.is_institution && <button type="button" onClick={() => remove(tpl.id)} aria-label={t("common.delete")} className="rounded-md p-2 text-graphite hover:bg-margin-soft hover:text-margin"><Trash2 className="h-4 w-4" /></button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
