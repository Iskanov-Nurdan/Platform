import type { ReactNode } from "react";

export function EmptyState({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-panel border border-dashed border-paper-deep bg-paper px-6 py-8">
      {icon && <div className="text-ink-faint">{icon}</div>}
      <div>
        <p className="font-medium text-ink">{title}</p>
        {text && <p className="mt-1 max-w-prose text-graphite">{text}</p>}
      </div>
      {action}
    </div>
  );
}
