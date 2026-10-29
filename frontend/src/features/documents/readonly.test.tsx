import { render, waitFor } from "@testing-library/react";
import { TextEditor } from "./TextEditor";

const doc = { type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text: "текст" }] }] };

test("editor is locked while a regeneration runs", async () => {
  const { container, rerender } = render(<TextEditor initial={doc} onChange={() => {}} readOnly />);
  await waitFor(() => expect(container.querySelector(".ProseMirror")).toHaveAttribute("contenteditable", "false"));
  rerender(<TextEditor initial={doc} onChange={() => {}} readOnly={false} />);
  await waitFor(() => expect(container.querySelector(".ProseMirror")).toHaveAttribute("contenteditable", "true"));
});
