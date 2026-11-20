import { useState } from "react";
import { cx } from "@/ui/cx";

/** Single-series column chart: one ink hue, 4px rounded tops on the baseline, 2px gaps, per-bar hover tooltip, table fallback. */
export function BarChart({ title, data, height = 140 }: { title: string; data: { date: string; value: number }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const label = (iso: string) => iso.slice(8, 10) + "." + iso.slice(5, 7);
  return (
    <figure className="rounded-panel border border-paper-deep bg-white p-5">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-ink">{title}</span>
        <span className="tabular-nums text-sm text-graphite">{total}</span>
      </figcaption>
      <div className="relative mt-4" style={{ height }} onMouseLeave={() => setHover(null)}>
        <div className="absolute inset-x-0 bottom-0 border-t border-paper-deep" aria-hidden />
        <div className="absolute inset-0 flex items-end gap-[2px]" role="img" aria-label={`${title}: ${total}`}>
          {data.map((d, i) => (
            <div key={d.date} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
              <div className={cx("w-full rounded-t-[4px] transition-opacity", hover !== null && hover !== i ? "bg-ink/40" : "bg-brand")}
                style={{ height: d.value ? `${Math.max(3, (d.value / max) * 100)}%` : 0 }} />
            </div>
          ))}
        </div>
        {hover !== null && (
          <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md border border-paper-deep bg-white px-2 py-1 text-2xs shadow-sm"
            style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}>
            <span className="text-graphite">{label(data[hover].date)}</span> <span className="font-semibold tabular-nums text-ink">{data[hover].value}</span>
          </div>
        )}
      </div>
      <div className="mt-1 flex justify-between text-2xs text-graphite"><span>{data[0] && label(data[0].date)}</span><span>{data.at(-1) && label(data.at(-1)!.date)}</span></div>
      <details className="mt-2 text-2xs text-graphite">
        <summary className="cursor-pointer">Таблица</summary>
        <table className="mt-1 w-full"><tbody>{data.map((d) => <tr key={d.date}><td>{d.date}</td><td className="text-right tabular-nums">{d.value}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
