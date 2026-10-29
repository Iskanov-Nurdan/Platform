import { useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { DiffOp, VersionItem } from "@/api/types";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";

const style = { same: "text-graphite", added: "bg-leaf-soft text-ink", removed: "bg-margin-soft text-ink line-through decoration-margin/60", changed: "bg-sun-soft text-ink" };

export function CompareVersions({ docId, versions }: { docId: string; versions: VersionItem[] }) {
  const { t } = useTranslation();
  const [a, setA] = useState(versions[versions.length - 1]?.number ?? 1);
  const [b, setB] = useState(versions[0]?.number ?? 1);
  const [ops, setOps] = useState<DiffOp[] | null>(null);
  const sel = "h-8 rounded-md border border-paper-deep bg-white px-2 text-sm";
  const run = async () => setOps(await endpoints.compare(docId, a, b));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="A" className={sel} value={a} onChange={(e) => setA(Number(e.target.value))}>{versions.map((v) => <option key={v.number} value={v.number}>{v.number}</option>)}</select>
        <span className="text-graphite">→</span>
        <select aria-label="B" className={sel} value={b} onChange={(e) => setB(Number(e.target.value))}>{versions.map((v) => <option key={v.number} value={v.number}>{v.number}</option>)}</select>
        <Button size="sm" onClick={run}>{t("compare.run")}</Button>
      </div>
      {ops && ops.every((o) => o.op === "same") && <p className="text-sm text-graphite">{t("compare.nochanges")}</p>}
      {ops && (
        <ol className="flex flex-col gap-1 text-sm">
          {ops.map((o, i) => (
            <li key={i} data-op={o.op} className={cx("rounded px-2 py-1", style[o.op])}>
              {o.op === "changed" ? (
                <><span className="block text-graphite line-through">{o.a_text}</span><span className="block">{o.b_text}</span></>
              ) : (
                <span>{o.op === "removed" ? o.a_text : o.b_text || o.a_text}</span>
              )}
              {o.op !== "same" && <span className="ml-2 text-2xs text-graphite">· {t(`compare.${o.op}`)}</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
