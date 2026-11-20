import { ArrowDown, ArrowUp, Copy, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PresentationContent, Slide } from "@/api/types";
import { cx } from "@/ui/cx";

const SCHEMES: Record<PresentationContent["color_scheme"], { accent: string; tint: string }> = {
  blue: { accent: "#1F4E8C", tint: "#E8F0FA" },
  green: { accent: "#2E7D4F", tint: "#E9F5EE" },
  orange: { accent: "#C2571A", tint: "#FDF0E6" },
  purple: { accent: "#5B3A8C", tint: "#F1ECF8" },
};
const LAYOUTS: Slide["layout"][] = ["title", "bullets", "two_column", "table", "quote", "section"];

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `s-${Date.now()}-${Math.random()}`);

function themeFor(content: PresentationContent, layout: Slide["layout"]) {
  const s = SCHEMES[content.color_scheme] ?? SCHEMES.blue;
  const dark = content.style === "creative" && ["title", "section", "quote"].includes(layout);
  return {
    background: dark ? s.accent : content.style === "medium" ? s.tint : "#FFFFFF",
    title: dark ? "#FFFFFF" : s.accent,
    text: dark ? "#FFFFFF" : "#1E2430",
  };
}

function Thumb({ slide, content }: { slide: Slide; content: PresentationContent }) {
  const th = themeFor(content, slide.layout);
  return (
    <span className="block aspect-video w-full overflow-hidden rounded border border-paper-deep p-1.5 text-left" style={{ background: th.background }}>
      <span className="block truncate text-[9px] font-semibold" style={{ color: th.title }}>{slide.title || "…"}</span>
      {slide.bullets.slice(0, 3).map((b, i) => <span key={i} className="block truncate text-[7px] opacity-70" style={{ color: th.text }}>• {b}</span>)}
    </span>
  );
}

function BulletsEditor({ bullets, onChange, color }: { bullets: string[]; onChange: (b: string[]) => void; color: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1.5">
      {bullets.map((b, i) => (
        <div key={i} className="group flex items-center gap-2">
          <span style={{ color }} aria-hidden>•</span>
          <input value={b} onChange={(e) => onChange(bullets.map((x, j) => (j === i ? e.target.value : x)))} placeholder={t("pres.bulletPlaceholder")}
            aria-label={`${t("pres.bulletPlaceholder")} ${i + 1}`}
            className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[clamp(13px,1.6vw,18px)] hover:border-black/10 focus:border-black/20 focus:outline-none" style={{ color }} />
          <button type="button" onClick={() => onChange(bullets.filter((_, j) => j !== i))} aria-label={t("common.delete")} className="rounded p-1 opacity-0 hover:bg-black/5 group-hover:opacity-60 focus:opacity-100" style={{ color }}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...bullets, ""])} className="inline-flex w-fit items-center gap-1 rounded px-1 py-0.5 text-sm opacity-60 hover:opacity-100" style={{ color }}>
        <Plus className="h-3.5 w-3.5" /> {t("pres.addBullet")}
      </button>
    </div>
  );
}

function TableEditor({ table, onChange }: { table: NonNullable<Slide["table"]>; onChange: (t: NonNullable<Slide["table"]>) => void }) {
  const { t } = useTranslation();
  const cell = "w-full bg-transparent px-2 py-1 text-sm focus:outline-none";
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse bg-white/80 text-sm">
        <thead>
          <tr>{table.header.map((h, j) => (
            <th key={j} className="border border-paper-deep bg-paper-tint p-0">
              <input aria-label={`header ${j + 1}`} className={cx(cell, "font-semibold")} value={h} onChange={(e) => onChange({ ...table, header: table.header.map((x, k) => (k === j ? e.target.value : x)) })} />
            </th>
          ))}</tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => (
              <td key={j} className="border border-paper-deep p-0">
                <input aria-label={`cell ${i + 1}-${j + 1}`} className={cell} value={c} onChange={(e) => onChange({ ...table, rows: table.rows.map((row, ri) => (ri === i ? row.map((x, k) => (k === j ? e.target.value : x)) : row)) })} />
              </td>
            ))}</tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={() => onChange({ ...table, rows: [...table.rows, table.header.map(() => "")] })} className="mt-1 inline-flex items-center gap-1 text-sm text-graphite hover:text-ink">
        <Plus className="h-3.5 w-3.5" /> {t("editor.addRow")}
      </button>
    </div>
  );
}

function Canvas({ content, slide, update }: { content: PresentationContent; slide: Slide; update: (patch: Partial<Slide>) => void }) {
  const { t } = useTranslation();
  const th = themeFor(content, slide.layout);
  const half = Math.ceil(slide.bullets.length / 2);
  const center = ["title", "section", "quote"].includes(slide.layout);
  return (
    <div data-testid="slide-canvas" data-style={content.style} className="relative aspect-video w-full overflow-hidden rounded-[6px] border border-paper-deep" style={{ background: th.background }}>
      {content.style === "creative" && !center && <div className="absolute inset-y-0 left-0 w-2" style={{ background: SCHEMES[content.color_scheme].accent }} aria-hidden />}
      <div className={cx("flex h-full flex-col gap-4 overflow-y-auto p-[5%]", center && "justify-center")}>
        <input value={slide.title} onChange={(e) => update({ title: e.target.value })} placeholder={t("pres.titlePlaceholder")} aria-label={t("pres.titlePlaceholder")}
          className={cx("w-full rounded border border-transparent bg-transparent px-1 font-display font-medium hover:border-black/10 focus:border-black/20 focus:outline-none",
            slide.layout === "title" ? "text-[clamp(20px,3.4vw,40px)]" : "text-[clamp(17px,2.4vw,28px)]", center && "text-center")}
          style={{ color: th.title }} />
        {slide.layout === "two_column" ? (
          <div className="grid grid-cols-2 gap-6">
            <BulletsEditor bullets={slide.bullets.slice(0, half)} color={th.text} onChange={(b) => update({ bullets: [...b, ...slide.bullets.slice(half)] })} />
            <BulletsEditor bullets={slide.bullets.slice(half)} color={th.text} onChange={(b) => update({ bullets: [...slide.bullets.slice(0, half), ...b] })} />
          </div>
        ) : slide.layout === "table" ? (
          <TableEditor table={slide.table ?? { header: ["", ""], rows: [["", ""]] }} onChange={(table) => update({ table })} />
        ) : slide.layout === "quote" ? (
          <textarea value={slide.bullets.join("\n")} onChange={(e) => update({ bullets: e.target.value.split("\n") })} rows={3}
            className="w-full resize-none rounded border border-transparent bg-transparent text-center text-[clamp(16px,2.2vw,26px)] italic hover:border-black/10 focus:outline-none" style={{ color: th.text }} />
        ) : (
          <div className={center ? "mx-auto" : ""}><BulletsEditor bullets={slide.bullets} color={th.text} onChange={(bullets) => update({ bullets })} /></div>
        )}
      </div>
    </div>
  );
}

export function PresentationEditor({ content, onChange, onRegenerateSlide, busy }: {
  content: PresentationContent; onChange: (c: PresentationContent) => void; onRegenerateSlide: (id: string) => void; busy: boolean;
}) {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState(content.slides[0]?.id);
  const index = Math.max(0, content.slides.findIndex((s) => s.id === activeId));
  const slide = content.slides[index];

  const setSlides = (slides: Slide[]) => onChange({ ...content, slides });
  const update = (patch: Partial<Slide>) => setSlides(content.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const move = (i: number, d: number) => {
    const next = [...content.slides];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setSlides(next);
  };
  const add = () => {
    const s: Slide = { id: newId(), layout: "bullets", title: "", bullets: [""], table: null, notes: "" };
    setSlides([...content.slides.slice(0, index + 1), s, ...content.slides.slice(index + 1)]);
    setActiveId(s.id);
  };
  const duplicate = () => {
    const s = { ...slide, id: newId() };
    setSlides([...content.slides.slice(0, index + 1), s, ...content.slides.slice(index + 1)]);
    setActiveId(s.id);
  };
  const remove = () => {
    if (content.slides.length <= 1) return;
    const next = content.slides.filter((_, i) => i !== index);
    setSlides(next);
    setActiveId(next[Math.min(index, next.length - 1)].id);
  };
  const changeLayout = (layout: Slide["layout"]) =>
    update({ layout, table: layout === "table" ? slide.table ?? { header: ["", ""], rows: slide.bullets.map((b) => [b, ""]) } : slide.table });

  if (!slide) return null;
  const selectCls = "h-8 rounded-md border border-paper-deep bg-white px-2 text-sm";

  return (
    <div className="grid grid-cols-1 gap-0 md:grid-cols-[200px_minmax(0,1fr)]">
      <div className="border-b border-paper-deep p-3 md:border-b-0 md:border-r">
        <ol aria-label={t("pres.slides")} className="flex gap-2 overflow-x-auto md:max-h-[70vh] md:flex-col md:overflow-y-auto">
          {content.slides.map((s, i) => (
            <li key={s.id} className={cx("group relative w-36 shrink-0 rounded-md p-1 md:w-auto", s.id === slide.id ? "bg-brand/10 ring-1 ring-brand" : "hover:bg-paper-tint")}>
              <button type="button" onClick={() => setActiveId(s.id)} aria-label={`${i + 1}. ${s.title}`} aria-current={s.id === slide.id} className="flex w-full items-start gap-1.5">
                <span className="w-4 pt-0.5 text-2xs text-graphite">{i + 1}</span>
                <Thumb slide={s} content={content} />
              </button>
              <span className="absolute right-1 top-1 flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("form.moveUp")} className="rounded bg-white/90 p-0.5 text-graphite shadow-sm disabled:hidden"><ArrowUp className="h-3 w-3" /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === content.slides.length - 1} aria-label={t("form.moveDown")} className="rounded bg-white/90 p-0.5 text-graphite shadow-sm disabled:hidden"><ArrowDown className="h-3 w-3" /></button>
              </span>
            </li>
          ))}
        </ol>
        <button type="button" onClick={add} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-paper-deep py-2 text-sm text-ink hover:border-brand/40">
          <Plus className="h-4 w-4" /> {t("pres.addSlide")}
        </button>
      </div>

      <div className="flex flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-graphite">
            {t("pres.style")}
            <select aria-label={t("pres.style")} className={selectCls} value={content.style} onChange={(e) => onChange({ ...content, style: e.target.value as PresentationContent["style"] })}>
              {(["simple", "medium", "creative"] as const).map((s) => <option key={s} value={s}>{t(`pres.style.${s}`)}</option>)}
            </select>
          </label>
          <span className="flex items-center gap-1" role="radiogroup" aria-label="Color">
            {(Object.keys(SCHEMES) as PresentationContent["color_scheme"][]).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={content.color_scheme === c} aria-label={c} onClick={() => onChange({ ...content, color_scheme: c })}
                className={cx("h-6 w-6 rounded-full border-2", content.color_scheme === c ? "border-brand" : "border-white")} style={{ background: SCHEMES[c].accent }} />
            ))}
          </span>
          <label className="flex items-center gap-1.5 text-sm text-graphite">
            {t("pres.layout")}
            <select aria-label={t("pres.layout")} className={selectCls} value={slide.layout} onChange={(e) => changeLayout(e.target.value as Slide["layout"])}>
              {LAYOUTS.map((l) => <option key={l} value={l}>{t(`pres.layout.${l}`)}</option>)}
            </select>
          </label>
          <span className="ml-auto flex items-center gap-1">
            <button type="button" onClick={() => onRegenerateSlide(slide.id)} disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-ink hover:bg-paper-tint disabled:opacity-40">
              <RefreshCw className={cx("h-4 w-4", busy && "animate-spin")} /> {t("pres.regenSlide")}
            </button>
            <button type="button" onClick={duplicate} aria-label={t("pres.duplicateSlide")} title={t("pres.duplicateSlide")} className="rounded-md p-2 text-graphite hover:bg-paper-tint"><Copy className="h-4 w-4" /></button>
            <button type="button" onClick={remove} disabled={content.slides.length <= 1} aria-label={t("pres.deleteSlide")} title={t("pres.deleteSlide")} className="rounded-md p-2 text-graphite hover:bg-margin-soft hover:text-margin disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
          </span>
        </div>

        <Canvas content={content} slide={slide} update={update} />

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{t("pres.notes")}</span>
          <textarea value={slide.notes} onChange={(e) => update({ notes: e.target.value })} placeholder={t("pres.notesPlaceholder")} rows={3}
            className="rounded-ctl border border-paper-deep px-3 py-2 text-[15px] focus:border-brand focus:outline-none" />
        </label>
      </div>
    </div>
  );
}
