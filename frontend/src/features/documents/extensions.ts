import Heading from "@tiptap/extension-heading";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import StarterKit from "@tiptap/starter-kit";

/** Headings keep `section` (used for section regeneration) and `stage` attributes from generated documents. */
const SectionHeading = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      section: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-section"),
        renderHTML: (attrs) => (attrs.section ? { "data-section": attrs.section } : {}),
      },
      stage: {
        default: null,
        parseHTML: (el) => (el.getAttribute("data-stage") ? true : null),
        renderHTML: (attrs) => (attrs.stage ? { "data-stage": "1" } : {}),
      },
    };
  },
}).configure({ levels: [1, 2, 3] });

export const extensions = (placeholder = "") => [
  StarterKit.configure({ heading: false }),
  SectionHeading,
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  Placeholder.configure({ placeholder }),
];
