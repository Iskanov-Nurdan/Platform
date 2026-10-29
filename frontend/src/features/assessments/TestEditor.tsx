import type { DocumentFull, TestContent } from "@/api/types";

/** Placeholder until the test editor lands (Task 20). */
export function TestEditor({ content }: { doc: DocumentFull; content: TestContent; onChange: (c: TestContent) => void; beforePublish: () => Promise<void> }) {
  return <div className="p-8">{content.variants.map((v) => <p key={v.label}>{v.label}: {v.questions.length}</p>)}</div>;
}
