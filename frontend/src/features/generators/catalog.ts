import { BookMarked, CalendarRange, ClipboardList, FileQuestion, FileStack, Layers, NotebookPen, Presentation, ScrollText, SquareStack } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface CatalogItem { code: string; icon: LucideIcon; soon?: boolean }

export const GENERATORS: CatalogItem[] = [
  { code: "lesson_plan", icon: NotebookPen },
  { code: "ktp", icon: CalendarRange },
  { code: "presentation", icon: Presentation },
  { code: "test", icon: FileQuestion },
  { code: "umk", icon: BookMarked },
  { code: "syllabus", icon: ScrollText },
  { code: "exam", icon: ClipboardList, soon: true },
  { code: "module", icon: Layers, soon: true },
  { code: "worksheet", icon: FileStack, soon: true },
  { code: "cards", icon: SquareStack, soon: true },
];

export const iconFor = (code: string): LucideIcon => GENERATORS.find((g) => g.code === code)?.icon ?? NotebookPen;
