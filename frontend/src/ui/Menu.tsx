import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";

export interface MenuItem { label: ReactNode; onSelect: () => void; disabled?: boolean; hint?: ReactNode }

export function Menu({ label, icon, items, align = "right", variant = "secondary" }: {
  label: string; icon?: ReactNode; items: (MenuItem | "divider")[]; align?: "left" | "right"; variant?: "secondary" | "ghost";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "inline-flex h-9 items-center gap-1.5 rounded-ctl px-3 text-sm font-medium text-ink",
          variant === "secondary" ? "border border-paper-deep bg-white hover:border-brand/40" : "hover:bg-paper-tint",
        )}
      >
        {icon}
        <span className={icon ? "hidden sm:inline" : ""}>{label}</span>
      </button>
      {open && (
        <div role="menu" className={cx("absolute z-40 mt-1 min-w-[220px] rounded-ctl border border-paper-deep bg-white py-1 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)]", align === "right" ? "right-0" : "left-0")}>
          {items.map((it, i) =>
            it === "divider" ? (
              <div key={i} className="my-1 border-t border-paper-deep" />
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
                className="flex w-full flex-col items-start px-3 py-2 text-left text-sm text-ink hover:bg-paper-tint disabled:text-graphite-light"
              >
                <span>{it.label}</span>
                {it.hint && <span className="text-2xs text-graphite">{it.hint}</span>}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
