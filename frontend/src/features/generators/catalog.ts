import { BookMarked, CalendarRange, ClipboardList, FileQuestion, FileSignature, FileStack, FileText, Layers, Mic, NotebookPen, NotebookText, Presentation, ScrollText, SquareStack, TextQuote } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface CatalogItem { code: string; icon: LucideIcon; soon?: boolean }

export const GENERATORS: CatalogItem[] = [
  { code: "lesson_plan", icon: NotebookPen },
  { code: "ktp", icon: CalendarRange },
  { code: "presentation", icon: Presentation },
  { code: "test", icon: FileQuestion },
  { code: "umk", icon: BookMarked },
  { code: "syllabus", icon: ScrollText },
  { code: "exam", icon: ClipboardList },
  { code: "module_work", icon: Layers },
  { code: "worksheet", icon: FileStack },
  { code: "cards", icon: SquareStack },
];

export const STUDENT_TOOLS: CatalogItem[] = [
  { code: "summary", icon: TextQuote },
  { code: "referat", icon: NotebookText },
  { code: "srs", icon: FileText },
  { code: "business_doc", icon: FileSignature },
  { code: "speech", icon: Mic },
];

export const iconFor = (code: string): LucideIcon => [...GENERATORS, ...STUDENT_TOOLS].find((g) => g.code === code)?.icon ?? NotebookPen;
