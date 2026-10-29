import type { PMDoc, PMNode } from "@/api/types";

const isH2 = (n: PMNode) => n.type === "heading" && Number(n.attrs?.level) === 2;
const isBoundary = (n: PMNode) => n.type === "heading" && Number(n.attrs?.level) <= 2;

/** Top-level [start, end) ranges of h2-delimited sections. */
export function sectionRanges(doc: PMDoc): { start: number; end: number; node: PMNode }[] {
  const nodes = doc.content ?? [];
  const out: { start: number; end: number; node: PMNode }[] = [];
  nodes.forEach((n, i) => {
    if (!isH2(n)) return;
    let j = i + 1;
    while (j < nodes.length && !isBoundary(nodes[j])) j++;
    out.push({ start: i, end: j, node: n });
  });
  return out;
}

/** Move the section that contains top-level block `index` up (-1) or down (+1) among adjacent sections. */
export function moveSection(doc: PMDoc, index: number, dir: -1 | 1): PMDoc | null {
  const ranges = sectionRanges(doc);
  const k = ranges.findIndex((r) => index >= r.start && index < r.end);
  const other = k + dir;
  if (k < 0 || other < 0 || other >= ranges.length) return null;
  const [a, b] = dir < 0 ? [ranges[other], ranges[k]] : [ranges[k], ranges[other]];
  if (a.end !== b.start) return null; // only swap directly adjacent sections
  const nodes = doc.content;
  const content = [...nodes.slice(0, a.start), ...nodes.slice(b.start, b.end), ...nodes.slice(a.start, a.end), ...nodes.slice(b.end)];
  return { ...doc, content };
}

export function sectionsForRegeneration(doc: PMDoc) {
  return sectionRanges(doc)
    .filter((r) => r.node.attrs?.section)
    .map((r) => ({ id: String(r.node.attrs!.section), title: (r.node.content ?? []).map((c) => c.text ?? "").join("") }));
}
