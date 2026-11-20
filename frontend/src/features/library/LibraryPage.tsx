import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { iconFor } from "@/features/generators/catalog";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

export function LibraryPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ q: "", subject: "", grade: "", doc_type: "" });
  const q = useQuery({ queryKey: ["library", f], queryFn: () => endpoints.library({ q: f.q || undefined, subject: f.subject || undefined, grade: f.grade || undefined, doc_type: f.doc_type || undefined }), placeholderData: keepPreviousData });
  const copy = async (id: string) => {
    const d = await endpoints.libraryCopy(id);
    toast.show({ kind: "success", text: t("lib.copied") });
    nav(`/app/documents/${d.id}`);
  };
  const field = "h-10 rounded-ctl border border-paper-deep bg-white px-3 text-sm";
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">{t("lib.title")}</h1>
          <p className="mt-2 max-w-prose text-graphite">{t("lib.lead")}</p>
        </div>
        <Link to="/app/library/mine" className="text-sm text-graphite hover:text-ink">{t("lib.mine")}</Link>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-light" />
          <input type="search" aria-label={t("common.search")} placeholder={t("common.search")} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} className={`${field} pl-9`} />
        </label>
        <input aria-label={t("lib.subject")} placeholder={t("lib.subject")} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} className={field} />
        <input aria-label={t("lib.grade")} placeholder={t("lib.grade")} value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })} className={`${field} w-24`} />
        <select aria-label="type" value={f.doc_type} onChange={(e) => setF({ ...f, doc_type: e.target.value })} className={field}>
          <option value="">{t("common.all")}</option>
          {["lesson_plan", "ktp", "presentation", "test", "worksheet", "cards", "exam"].map((d) => <option key={d} value={d}>{t(`docType.${d}`)}</option>)}
        </select>
      </div>
      {q.isLoading && <Spinner />}
      {q.data?.length === 0 && <div className="mt-6"><EmptyState title={t("lib.empty")} /></div>}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {q.data?.map((i) => {
          const Icon = iconFor(i.doc_type);
          return (
            <article key={i.id} className="flex flex-col rounded-panel border border-paper-deep bg-white p-5">
              <Icon className="h-6 w-6 text-ink" aria-hidden />
              <h3 className="mt-3 font-medium text-ink">{i.title}</h3>
              <p className="mt-1 text-2xs text-graphite">{t(`docType.${i.doc_type}`)}{i.subject ? ` · ${i.subject}` : ""}{i.grade ? ` · ${i.grade}` : ""} · {i.author}</p>
              <p className="mt-auto pt-4 text-2xs text-graphite">{t("lib.copies", { count: i.copies })}</p>
              <Button size="sm" className="mt-2 w-fit" onClick={() => copy(i.id)}>{t("lib.copy")}</Button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function MyPublicationsPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ["library-mine"], queryFn: endpoints.libraryMine });
  return (
    <div className="max-w-3xl">
      <h1 className="page-title">{t("lib.mine")}</h1>
      {q.data?.length === 0 && <div className="mt-6"><EmptyState title={t("lib.empty")} /></div>}
      <ul className="mt-6 divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white">
        {q.data?.map((i) => (
          <li key={i.id} className="px-4 py-3">
            <span className="font-medium text-ink">{i.title}</span>
            <span className="ml-3 text-sm text-graphite">{t(`lib.st.${i.status}`)}</span>
            {i.moderator_comment && <p className="mt-1 text-sm text-graphite">{i.moderator_comment}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
