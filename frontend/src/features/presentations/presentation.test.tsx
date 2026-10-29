import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import i18n from "@/i18n";
import type { PresentationContent } from "@/api/types";
import { PresentationEditor } from "./PresentationEditor";

const content: PresentationContent = {
  type: "presentation", style: "simple", color_scheme: "blue",
  slides: [
    { id: "s1", layout: "title", title: "Суу айлануусу", bullets: ["География"], table: null, notes: "" },
    { id: "s2", layout: "bullets", title: "План", bullets: ["Буулануу", "Конденсация"], table: null, notes: "Кыскача айтыңыз" },
    { id: "s3", layout: "bullets", title: "Жыйынтык", bullets: ["Суроолор"], table: null, notes: "" },
  ],
};

function Harness({ onRegen = vi.fn(), spy = vi.fn() }: { onRegen?: (id: string) => void; spy?: (c: PresentationContent) => void }) {
  const [c, setC] = useState(content);
  return <PresentationEditor content={c} onChange={(n) => { setC(n); spy(n); }} onRegenerateSlide={onRegen} busy={false} />;
}

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("reordering slides updates content order", async () => {
  const spy = vi.fn();
  render(<Harness spy={spy} />);
  const list = screen.getByRole("list", { name: "Слайды" });
  const second = within(list).getAllByRole("listitem")[1];
  await userEvent.click(within(second).getByRole("button", { name: "Выше" }));
  const last = spy.mock.calls.at(-1)![0] as PresentationContent;
  expect(last.slides.map((s) => s.id)).toEqual(["s2", "s1", "s3"]);
});

test("editing bullet updates content", async () => {
  const spy = vi.fn();
  render(<Harness spy={spy} />);
  await userEvent.click(within(screen.getByRole("list", { name: "Слайды" })).getAllByRole("listitem")[1].querySelector("button")!);
  const bullet = screen.getByDisplayValue("Буулануу");
  fireEvent.change(bullet, { target: { value: "Буулануу процесси" } });
  const last = spy.mock.calls.at(-1)![0] as PresentationContent;
  expect(last.slides[1].bullets[0]).toBe("Буулануу процесси");
});

test("regenerate slide sends section=slide.id", async () => {
  const onRegen = vi.fn();
  render(<Harness onRegen={onRegen} />);
  await userEvent.click(within(screen.getByRole("list", { name: "Слайды" })).getAllByRole("listitem")[2].querySelector("button")!);
  await userEvent.click(screen.getByRole("button", { name: "Перегенерировать слайд" }));
  expect(onRegen).toHaveBeenCalledWith("s3");
});

test("style class changes with style", async () => {
  const spy = vi.fn();
  render(<Harness spy={spy} />);
  expect(screen.getByTestId("slide-canvas")).toHaveAttribute("data-style", "simple");
  await userEvent.selectOptions(screen.getByLabelText("Стиль"), "creative");
  expect(screen.getByTestId("slide-canvas")).toHaveAttribute("data-style", "creative");
  expect((spy.mock.calls.at(-1)![0] as PresentationContent).style).toBe("creative");
});

test("add and delete slides, edit notes", async () => {
  const spy = vi.fn();
  render(<Harness spy={spy} />);
  await userEvent.click(screen.getByRole("button", { name: "Добавить слайд" }));
  expect((spy.mock.calls.at(-1)![0] as PresentationContent).slides).toHaveLength(4);
  await userEvent.click(screen.getByRole("button", { name: "Удалить слайд" }));
  expect((spy.mock.calls.at(-1)![0] as PresentationContent).slides).toHaveLength(3);
  fireEvent.change(screen.getByLabelText("Заметки докладчика"), { target: { value: "Жаңы эскертме" } });
  expect((spy.mock.calls.at(-1)![0] as PresentationContent).slides.some((s) => s.notes === "Жаңы эскертме")).toBe(true);
});
