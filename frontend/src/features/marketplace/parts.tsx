import { cx } from "@/ui/cx";

export const som = (v: number) => `${v.toLocaleString("ru-RU")} сом`;

export function Tile({ label, value, hint, strong, tone }: { label: string; value: string | number; hint?: string; strong?: boolean; tone?: "plus" | "minus" }) {
  return (
    <div className={cx("rounded-panel border bg-white p-4", strong ? "border-brand/30" : "border-paper-deep")}>
      <p className={cx("font-display text-2xl font-medium tabular-nums", tone === "minus" ? "text-margin" : tone === "plus" ? "text-leaf" : "text-ink")}>{value}</p>
      <p className="mt-1 text-sm text-graphite">{label}</p>
      {hint && <p className="mt-0.5 text-2xs text-graphite-light">{hint}</p>}
    </div>
  );
}
