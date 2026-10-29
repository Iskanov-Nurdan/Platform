import { EditorContent, useEditor } from "@tiptap/react";
import { forwardRef, useEffect, useImperativeHandle } from "react";
import type { PMDoc } from "@/api/types";
import { extensions } from "./extensions";
import { moveSection } from "./sections";
import { Toolbar } from "./Toolbar";

export interface TextEditorHandle { setContent: (doc: PMDoc) => void }

export const TextEditor = forwardRef<TextEditorHandle, { initial: PMDoc; onChange: (doc: PMDoc) => void; placeholder?: string; readOnly?: boolean }>(
  function TextEditor({ initial, onChange, placeholder, readOnly = false }, ref) {
    const editor = useEditor({
      extensions: extensions(placeholder),
      content: initial,
      editable: !readOnly,
      onUpdate: ({ editor }) => onChange(editor.getJSON() as PMDoc),
    });

    // locked while a regeneration runs so edits are not overwritten by its result
    useEffect(() => {
      editor?.setEditable(!readOnly);
    }, [editor, readOnly]);

    useImperativeHandle(ref, () => ({
      setContent: (doc: PMDoc) => editor?.commands.setContent(doc, false),
    }), [editor]);

    const onMoveSection = (dir: -1 | 1) => {
      if (!editor) return;
      const index = editor.state.selection.$from.index(0);
      const next = moveSection(editor.getJSON() as PMDoc, index, dir);
      if (!next) return;
      editor.commands.setContent(next, true);
    };

    return (
      <div className="doc-sheet">
        <Toolbar editor={editor} onMoveSection={onMoveSection} />
        <EditorContent editor={editor} className="px-6 py-8 sm:px-14 sm:py-10" />
      </div>
    );
  },
);

export function ReadOnlyDoc({ doc }: { doc: PMDoc }) {
  const editor = useEditor({ extensions: extensions(), content: doc, editable: false });
  return <div className="doc-sheet"><EditorContent editor={editor} /></div>;
}
