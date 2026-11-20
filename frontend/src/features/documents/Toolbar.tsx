import type { Editor } from "@tiptap/react";
import { ArrowDownToLine, ArrowUpToLine, Bold, Italic, List, ListOrdered, Redo2, Table as TableIcon, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "@/ui/cx";

function Btn({ label, onClick, active, disabled, children }: { label: string; onClick: () => void; active?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx("inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md px-1.5 max-md:h-11 max-md:min-w-11 text-ink hover:bg-paper-tint disabled:opacity-30", active && "bg-brand/10")}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-5 w-px bg-paper-deep" aria-hidden />;

export function Toolbar({ editor, onMoveSection }: { editor: Editor | null; onMoveSection: (dir: -1 | 1) => void }) {
  const { t } = useTranslation();
  if (!editor) return null;
  const chain = () => editor.chain().focus();
  const level = [1, 2, 3].find((l) => editor.isActive("heading", { level: l }));
  const inTable = editor.isActive("table");
  return (
    <div role="toolbar" aria-label="Formatting" className="sticky top-14 z-20 flex flex-wrap items-center gap-0.5 overflow-x-auto border-b max-md:flex-nowrap max-md:[scrollbar-width:none] border-paper-deep bg-white/95 px-2 py-1.5 backdrop-blur lg:top-0">
      <Btn label={t("editor.undo")} onClick={() => chain().undo().run()} disabled={!editor.can().undo()}><Undo2 className="h-4 w-4" /></Btn>
      <Btn label={t("editor.redo")} onClick={() => chain().redo().run()} disabled={!editor.can().redo()}><Redo2 className="h-4 w-4" /></Btn>
      <Sep />
      <select
        aria-label={t("editor.paragraph")}
        value={level ? `h${level}` : "p"}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") chain().setParagraph().run();
          else chain().setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 }).run();
        }}
        className="h-8 shrink-0 rounded-md border border-paper-deep bg-white px-2 text-sm"
      >
        <option value="p">{t("editor.paragraph")}</option>
        <option value="h1">{t("editor.h1")}</option>
        <option value="h2">{t("editor.h2")}</option>
        <option value="h3">{t("editor.h3")}</option>
      </select>
      <Btn label={t("editor.bold")} onClick={() => chain().toggleBold().run()} active={editor.isActive("bold")}><Bold className="h-4 w-4" /></Btn>
      <Btn label={t("editor.italic")} onClick={() => chain().toggleItalic().run()} active={editor.isActive("italic")}><Italic className="h-4 w-4" /></Btn>
      <Btn label={t("editor.bullet")} onClick={() => chain().toggleBulletList().run()} active={editor.isActive("bulletList")}><List className="h-4 w-4" /></Btn>
      <Btn label={t("editor.ordered")} onClick={() => chain().toggleOrderedList().run()} active={editor.isActive("orderedList")}><ListOrdered className="h-4 w-4" /></Btn>
      <Sep />
      <Btn label={t("editor.table")} onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon className="h-4 w-4" /></Btn>
      {inTable && (
        <>
          <button type="button" onClick={() => chain().addRowAfter().run()} className="h-8 rounded-md px-2 text-sm hover:bg-paper-tint">{t("editor.addRow")}</button>
          <button type="button" onClick={() => chain().addColumnAfter().run()} className="h-8 rounded-md px-2 text-sm hover:bg-paper-tint">{t("editor.addCol")}</button>
          <button type="button" onClick={() => chain().deleteRow().run()} className="h-8 rounded-md px-2 text-sm hover:bg-paper-tint">{t("editor.delRow")}</button>
          <button type="button" onClick={() => chain().deleteColumn().run()} className="h-8 rounded-md px-2 text-sm hover:bg-paper-tint">{t("editor.delCol")}</button>
          <button type="button" onClick={() => chain().deleteTable().run()} className="h-8 rounded-md px-2 text-sm text-margin hover:bg-margin-soft">{t("editor.delTable")}</button>
        </>
      )}
      <Sep />
      <Btn label={t("editor.sectionUp")} onClick={() => onMoveSection(-1)}><ArrowUpToLine className="h-4 w-4" /></Btn>
      <Btn label={t("editor.sectionDown")} onClick={() => onMoveSection(1)}><ArrowDownToLine className="h-4 w-4" /></Btn>
    </div>
  );
}
