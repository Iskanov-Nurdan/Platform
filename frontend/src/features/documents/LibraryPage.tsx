import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Folder as FolderIcon, FolderPlus, Pencil, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { DocType, DocumentListItem } from "@/api/types";
import { iconFor } from "@/features/generators/catalog";
import { formatDate } from "@/lib/format";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { EmptyState } from "@/ui/EmptyState";
import { Input } from "@/ui/Field";
import { ConfirmModal, Modal } from "@/ui/Modal";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

const TYPES: (DocType | "")[] = ["", "lesson_plan", "ktp", "umk", "syllabus", "presentation", "test"];

export function LibraryPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [type, setType] = useState<DocType | "">("");
  const [folder, setFolder] = useState<string>("");
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<DocumentListItem | null>(null);
  const [toRename, setToRename] = useState<DocumentListItem | null>(null);
  const [newName, setNewName] = useState("");
  const [folderModal, setFolderModal] = useState(false);
  const [folderName, setFolderName] = useState("");

  const folders = useQuery({ queryKey: ["folders"], queryFn: endpoints.folders });
  const docs = useQuery({
    queryKey: ["documents", "library", type, folder, search],
    queryFn: () => endpoints.documents({ doc_type: type || undefined, folder: folder || undefined, search: search || undefined, ordering: "-updated_at", page_size: 50 }),
    placeholderData: keepPreviousData,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["documents"] });

  const remove = async () => {
    if (!toDelete) return;
    await endpoints.deleteDocument(toDelete.id);
    setToDelete(null);
    toast.show({ kind: "success", text: t("docs.deleted") });
    refresh();
  };
  const rename = async () => {
    if (!toRename || !newName.trim()) return;
    await endpoints.updateDocument(toRename.id, { title: newName.trim() });
    setToRename(null);
    refresh();
  };
  const duplicate = async (d: DocumentListItem) => {
    await endpoints.duplicate(d.id);
    toast.show({ kind: "success", text: t("docs.duplicated") });
    refresh();
  };
  const move = async (d: DocumentListItem, f: string) => {
    await endpoints.updateDocument(d.id, { folder: f || null });
    refresh();
  };
  const createFolder = async () => {
    if (!folderName.trim()) return;
    const f = await endpoints.createFolder(folderName.trim());
    setFolderModal(false);
    setFolderName("");
    qc.invalidateQueries({ queryKey: ["folders"] });
    setFolder(f.id);
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="page-title">{t("docs.title")}</h1>
        <label className="relative w-full max-w-xs">
          <span className="sr-only">{t("common.search")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-light" aria-hidden />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("common.search")}
            className="h-10 w-full rounded-ctl border border-paper-deep bg-white pl-9 pr-3 focus:border-brand focus:outline-none" />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={t("docs.title")}>
        {TYPES.map((dt) => (
          <button key={dt || "all"} type="button" onClick={() => setType(dt)} aria-pressed={type === dt}
            className={cx("h-8 rounded-full border px-3 text-sm", type === dt ? "border-brand bg-brand text-paper" : "border-paper-deep bg-white text-ink hover:border-brand/40")}>
            {dt ? t(`docType.${dt}`) : t("common.all")}
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Folders" className="flex flex-row flex-wrap gap-1 lg:flex-col">
          <button type="button" onClick={() => setFolder("")} className={cx("flex items-center gap-2 rounded-ctl px-3 py-2 text-left text-sm", folder === "" ? "bg-white font-medium text-ink shadow-[inset_3px_0_0_#2563EB]" : "text-graphite hover:text-ink")}>
            <FolderIcon className="h-4 w-4" /> {t("docs.allFolders")}
          </button>
          {folders.data?.map((f) => (
            <button key={f.id} type="button" onClick={() => setFolder(f.id)} className={cx("flex items-center gap-2 rounded-ctl px-3 py-2 text-left text-sm", folder === f.id ? "bg-white font-medium text-ink shadow-[inset_3px_0_0_#2563EB]" : "text-graphite hover:text-ink")}>
              <FolderIcon className="h-4 w-4" /> {f.name}
            </button>
          ))}
          <button type="button" onClick={() => setFolderModal(true)} className="flex items-center gap-2 rounded-ctl px-3 py-2 text-sm text-ink hover:bg-paper-tint">
            <FolderPlus className="h-4 w-4" /> {t("docs.newFolder")}
          </button>
        </nav>

        <div>
          {docs.isLoading ? <Spinner /> : docs.data && docs.data.results.length === 0 ? (
            <EmptyState title={t("docs.empty")} action={<Link to="/app/generators" className="inline-flex h-10 items-center rounded-ctl bg-brand px-4 font-medium text-paper">{t("nav.generators")}</Link>} />
          ) : (
            <ul className="divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white">
              {docs.data?.results.map((d) => {
                const Icon = iconFor(d.doc_type);
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Icon className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />
                    <Link to={`/app/documents/${d.id}`} className="min-w-0 flex-1 basis-56">
                      <span className="block truncate font-medium text-ink hover:underline">{d.title}</span>
                      <span className="text-2xs text-graphite">{t(`docType.${d.doc_type}`)} · {t("docs.updated", { date: formatDate(d.updated_at) })}</span>
                    </Link>
                    <select aria-label={t("docs.moveTo")} value={d.folder ?? ""} onChange={(e) => move(d, e.target.value)} className="h-8 max-w-[150px] rounded-md border border-paper-deep bg-white px-2 text-sm text-graphite">
                      <option value="">{t("docs.noFolder")}</option>
                      {folders.data?.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                    <div className="flex items-center">
                      <button type="button" aria-label={t("common.rename")} title={t("common.rename")} onClick={() => { setToRename(d); setNewName(d.title); }} className="rounded-md p-2 text-graphite hover:bg-paper-tint hover:text-ink"><Pencil className="h-4 w-4" /></button>
                      <button type="button" aria-label={t("docs.duplicate")} title={t("docs.duplicate")} onClick={() => duplicate(d)} className="rounded-md p-2 text-graphite hover:bg-paper-tint hover:text-ink"><Copy className="h-4 w-4" /></button>
                      <button type="button" aria-label={t("common.delete")} title={t("common.delete")} onClick={() => setToDelete(d)} className="rounded-md p-2 text-graphite hover:bg-margin-soft hover:text-margin"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <ConfirmModal open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} danger title={t("common.delete")}
        text={t("docs.deleteConfirm", { title: toDelete?.title ?? "" })} confirmLabel={t("common.delete")} />
      <Modal open={!!toRename} onClose={() => setToRename(null)} title={t("common.rename")} footer={
        <><Button variant="ghost" onClick={() => setToRename(null)}>{t("common.cancel")}</Button><Button onClick={rename}>{t("common.save")}</Button></>
      }>
        <Input label={t("editor.titlePlaceholder")} value={newName} onChange={(e) => setNewName(e.target.value)} />
      </Modal>
      <Modal open={folderModal} onClose={() => setFolderModal(false)} title={t("docs.newFolder")} footer={
        <><Button variant="ghost" onClick={() => setFolderModal(false)}>{t("common.cancel")}</Button><Button onClick={createFolder}>{t("common.save")}</Button></>
      }>
        <Input label={t("docs.folderName")} value={folderName} onChange={(e) => setFolderName(e.target.value)} />
      </Modal>
    </div>
  );
}
