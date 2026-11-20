import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Check, CloudOff, History, LayoutTemplate, Loader2, Printer, Save } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { DocContent, DocumentFull, PMDoc, PresentationContent, PrintSettingsValue, TestContent } from "@/api/types";
import { TestEditor } from "@/features/assessments/TestEditor";
import { PresentationEditor } from "@/features/presentations/PresentationEditor";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { confirmLeave } from "@/lib/unsavedGuard";
import { ExportMenu } from "./ExportMenu";
import { PrintSettings } from "./PrintSettings";
import { RateAndShare } from "./RateAndShare";
import { RegenerateMenu } from "./RegenerateMenu";
import { TextEditor, type TextEditorHandle } from "./TextEditor";
import { useAutosave, type SaveState } from "./useAutosave";
import { useRegenerate } from "./useRegenerate";
import { VersionsPanel } from "./VersionsPanel";

function SaveIndicator({ state }: { state: SaveState }) {
  const { t } = useTranslation();
  const map = {
    saved: { icon: <Check className="h-4 w-4 text-leaf" />, text: t("editor.saved"), cls: "text-graphite" },
    saving: { icon: <Loader2 className="h-4 w-4 animate-spin" />, text: t("editor.saving"), cls: "text-graphite" },
    unsaved: { icon: <span className="h-2 w-2 rounded-full bg-sun" />, text: t("editor.unsaved"), cls: "text-sun" },
    error: { icon: <CloudOff className="h-4 w-4" />, text: t("editor.saveError"), cls: "text-margin" },
  }[state];
  return <span role="status" className={`inline-flex items-center gap-1.5 text-sm ${map.cls}`}>{map.icon}<span>{map.text}</span></span>;
}

function Editor({ doc }: { doc: DocumentFull }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [content, setContent] = useState<DocContent>(doc.content);
  const [title, setTitle] = useState(doc.title);
  const [meta, setMeta] = useState(doc.meta);
  const [current, setCurrent] = useState(doc);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versionModal, setVersionModal] = useState(false);
  const [note, setNote] = useState("");
  const [savingVersion, setSavingVersion] = useState(false);
  const textRef = useRef<TextEditorHandle>(null);
  // remount the non-text editors when content is replaced from the server
  const [epoch, setEpoch] = useState(0);

  const save = useCallback((c: DocContent) => endpoints.updateDocument(doc.id, { content: c, autosave: true } as never), [doc.id]);
  const autosave = useAutosave({ value: content, save });

  const replace = useCallback((d: DocumentFull) => {
    autosave.reset(d.content);
    setContent(d.content);
    setMeta(d.meta);
    setCurrent(d);
    if (d.content.type === "doc") textRef.current?.setContent(d.content as PMDoc);
    else setEpoch((e) => e + 1);
  }, [autosave]);

  const regen = useRegenerate(doc.id, replace);

  const saveTitle = async () => {
    const tt = title.trim();
    if (!tt || tt === current.title) return setTitle(current.title);
    const d = await endpoints.updateDocument(doc.id, { title: tt });
    setCurrent((c) => ({ ...c, title: d.title }));
    qc.invalidateQueries({ queryKey: ["documents"] });
  };

  const saveVersion = async () => {
    setSavingVersion(true);
    try {
      await autosave.saveNow();
      const d = await endpoints.updateDocument(doc.id, { content, note: note.trim() });
      autosave.reset(d.content);
      setCurrent(d);
      setVersionModal(false);
      setNote("");
      toast.show({ kind: "success", text: t("editor.versionSaved") });
    } catch {
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setSavingVersion(false);
    }
  };

  const warnings = (meta?.warnings ?? []) as string[];
  const [printOpen, setPrintOpen] = useState(false);
  const printable = current.doc_type === "worksheet" || current.doc_type === "cards";
  const saveTemplate = async () => {
    await endpoints.saveAsTemplate(doc.id, current.title);
    toast.show({ kind: "success", text: t("tpl.saved") });
  };

  return (
    <div className="-mx-4 -my-6 sm:-mx-6 lg:-mx-10 lg:-my-10">
      <div className="flex flex-wrap items-center gap-3 border-b border-paper-deep bg-paper px-4 py-3 sm:px-6 lg:px-10">
        <Link to="/app/documents" onClick={(e) => !confirmLeave(t("editor.leaveWarning")) && e.preventDefault()} aria-label={t("common.back")} className="rounded-ctl p-1.5 text-graphite max-md:inline-flex max-md:h-11 max-md:w-11 max-md:items-center max-md:justify-center hover:bg-paper-tint hover:text-ink"><ArrowLeft className="h-5 w-5" /></Link>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          aria-label={t("editor.titlePlaceholder")}
          className="min-w-0 flex-1 basis-60 rounded-ctl border border-transparent bg-transparent px-2 py-1 font-display text-lg font-medium text-ink hover:border-paper-deep focus:border-brand focus:bg-white focus:outline-none"
        />
        <SaveIndicator state={autosave.state} />
        <div className="flex flex-wrap items-center gap-2">
          {content.type === "doc" && !["custom", "business_doc"].includes(current.doc_type) && (
            <RegenerateMenu doc={current} content={content as PMDoc} busy={regen.busy} onRun={(b) => regen.run(b, autosave.saveNow)} />
          )}
          {content.type === "presentation" && (
            <RegenerateMenu doc={current} content={{ type: "doc", content: [] }} busy={regen.busy} onRun={(b) => regen.run(b, autosave.saveNow)} />
          )}
          <Button variant="secondary" size="sm" onClick={() => setVersionsOpen(true)} aria-label={t("versions.title")}>
            <History className="h-4 w-4" /><span className="hidden sm:inline">{t("versions.title")}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setVersionModal(true)}>
            <Save className="h-4 w-4" /><span className="hidden sm:inline">{t("editor.saveVersion")}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={saveTemplate} aria-label={t("tpl.save")} title={t("tpl.save")}>
            <LayoutTemplate className="h-4 w-4" /><span className="hidden xl:inline">{t("tpl.save")}</span>
          </Button>
          {printable && (
            <Button variant="secondary" size="sm" onClick={() => setPrintOpen((o) => !o)} aria-expanded={printOpen}>
              <Printer className="h-4 w-4" /><span className="hidden sm:inline">{t("print.title")}</span>
            </Button>
          )}
          <ExportMenu doc={current} beforeExport={autosave.saveNow} />
        </div>
      </div>

      {printable && printOpen && (
        <div className="border-b border-paper-deep bg-white px-4 py-3 sm:px-6 lg:px-10">
          <PrintSettings docId={doc.id} docType={current.doc_type} value={(meta?.print as PrintSettingsValue) ?? { page: "A4", per_sheet: current.doc_type === "cards" ? 4 : 1, margins_mm: 10, answers: false }}
            onSaved={(v) => setMeta((m) => ({ ...m, print: v }))} />
        </div>
      )}
      {warnings.length > 0 && (
        <div role="alert" className="mx-4 mt-4 rounded-ctl border border-sun/40 bg-sun-soft px-4 py-3 sm:mx-6 lg:mx-10">
          <p className="flex items-center gap-2 font-medium text-sun"><AlertTriangle className="h-4 w-4" />{t("editor.warnings")}</p>
          <ul className="mt-1 list-disc pl-6 text-sm text-ink">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}

      <div className="grid-paper min-h-[calc(100vh-64px)] px-2 py-6 sm:px-6 lg:px-10">
        <div className={`relative mx-auto rounded-[6px] ${content.type === "doc" ? "max-w-[860px]" : "max-w-[1120px]"} border border-paper-deep bg-white shadow-[0_18px_50px_-30px_rgba(15,23,42,0.45)]`}>
          {content.type === "doc" && (
            <TextEditor ref={textRef} initial={content as PMDoc} onChange={setContent} readOnly={regen.busy} />
          )}
          {content.type !== "doc" && regen.busy && <div className="absolute inset-0 z-10 cursor-wait rounded-[6px] bg-white/60" aria-hidden />}
          {content.type === "presentation" && (
            <PresentationEditor key={epoch} content={content as PresentationContent} onChange={setContent} busy={regen.busy}
              onRegenerateSlide={(id) => regen.run({ section: id }, autosave.saveNow)} />
          )}
          {content.type === "test" && (
            <TestEditor key={epoch} doc={current} content={content as TestContent} onChange={setContent} beforePublish={autosave.saveNow} />
          )}
        </div>
        <RateAndShare doc={current} />
      </div>

      <VersionsPanel doc={current} open={versionsOpen} onClose={() => setVersionsOpen(false)} onRestored={replace} />
      <Modal open={versionModal} onClose={() => setVersionModal(false)} title={t("editor.saveVersion")} footer={
        <>
          <Button variant="ghost" onClick={() => setVersionModal(false)}>{t("common.cancel")}</Button>
          <Button onClick={saveVersion} loading={savingVersion}>{t("common.save")}</Button>
        </>
      }>
        <Input label={t("editor.versionNote")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
      </Modal>
    </div>
  );
}

export function EditorPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ["document", id], queryFn: () => endpoints.document(id), staleTime: Infinity, refetchOnMount: "always" });
  const [loadedId, setLoadedId] = useState<string | null>(null);
  useEffect(() => {
    if (q.data) setLoadedId(q.data.id);
  }, [q.data]);
  if (q.isLoading || (q.data && loadedId !== q.data.id && !q.isFetched)) return <Spinner />;
  if (q.isError || !q.data) return <p className="text-graphite">{t("common.error")}</p>;
  return <Editor key={q.data.id} doc={q.data} />;
}
