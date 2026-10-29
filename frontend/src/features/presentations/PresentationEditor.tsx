import type { PresentationContent } from "@/api/types";

/** Placeholder until the slide editor lands (Task 19). */
export function PresentationEditor({ content }: { content: PresentationContent; onChange: (c: PresentationContent) => void; onRegenerateSlide: (id: string) => void; busy: boolean }) {
  return <ol className="list-decimal p-8 pl-12">{content.slides.map((s) => <li key={s.id}>{s.title}</li>)}</ol>;
}
