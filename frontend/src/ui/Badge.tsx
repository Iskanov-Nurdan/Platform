import type { ReactNode } from "react";
import { cx } from "./cx";

type Tone = "neutral" | "ink" | "margin" | "leaf" | "sun";
const tones: Record<Tone, string> = {
  neutral: "bg-paper-tint text-graphite",
  ink: "bg-brand/10 text-ink",
  margin: "bg-margin-soft text-margin",
  leaf: "bg-leaf-soft text-leaf",
  sun: "bg-sun-soft text-sun",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-medium", tones[tone], className)}>{children}</span>;
}
