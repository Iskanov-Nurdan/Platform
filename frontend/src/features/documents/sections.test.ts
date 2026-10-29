import type { PMDoc } from "@/api/types";
import { moveSection, sectionsForRegeneration } from "./sections";

const h = (level: number, text: string, section?: string) => ({ type: "heading", attrs: { level, section }, content: [{ type: "text", text }] });
const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const doc: PMDoc = { type: "doc", content: [h(1, "T"), h(2, "A", "a"), p("a1"), h(2, "B", "b"), p("b1"), p("b2"), h(2, "C")] };
const texts = (d: PMDoc | null) => d!.content.map((n) => n.content?.[0]?.text);

test("moves a section down past its neighbour", () => {
  expect(texts(moveSection(doc, 2, 1))).toEqual(["T", "B", "b1", "b2", "A", "a1", "C"]);
});

test("moves a section up", () => {
  expect(texts(moveSection(doc, 4, -1))).toEqual(["T", "B", "b1", "b2", "A", "a1", "C"]);
});

test("returns null at the edges or outside sections", () => {
  expect(moveSection(doc, 1, -1)).toBeNull();
  expect(moveSection(doc, 0, 1)).toBeNull();
});

test("lists only sections that carry an id", () => {
  expect(sectionsForRegeneration(doc)).toEqual([{ id: "a", title: "A" }, { id: "b", title: "B" }]);
});
