import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate } from "@/lib/format";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { Spinner } from "@/ui/Spinner";
import { statusTone } from "./ConsultationsPage";

export function ConsultationPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { user } = useAuth();
  const staff = !!user?.roles.some((r) => ["methodist", "admin", "owner"].includes(r));
  const q = useQuery({ queryKey: ["consultation", id], queryFn: () => endpoints.consultation(id) });
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  if (q.isLoading) return <Spinner />;
  if (!q.data) return <p className="text-graphite">{t("common.error")}</p>;
  const c = q.data;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      qc.setQueryData(["consultation", id], await endpoints.replyConsultation(id, body.trim()));
      setBody("");
      qc.invalidateQueries({ queryKey: ["consultations"] });
    } finally {
      setBusy(false);
    }
  };
  const setStatus = async (s: string) => qc.setQueryData(["consultation", id], await endpoints.setConsultationStatus(id, s));

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/app/consultations" className="inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"><ArrowLeft className="h-4 w-4" />{t("nav.consultations")}</Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="page-title flex-1">{c.subject}</h1>
        <Badge tone={statusTone[c.status]}>{t(`cons.st.${c.status}`)}</Badge>
        {staff && (
          <select aria-label="status" value={c.status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-ctl border border-paper-deep bg-white px-2 text-sm">
            {["new", "in_progress", "answered", "closed"].map((s) => <option key={s} value={s}>{t(`cons.st.${s}`)}</option>)}
          </select>
        )}
      </div>
      <p className="mt-1 text-sm text-graphite">{t(`cons.cat.${c.category}`)}{staff ? ` · ${c.user_email}` : ""}</p>
      <ol className="mt-6 flex flex-col gap-3">
        {c.messages?.map((m) => (
          <li key={m.id} className={cx("max-w-[85%] rounded-panel border px-4 py-3", m.is_staff ? "self-start border-leaf/30 bg-leaf-soft/40" : "self-end border-paper-deep bg-white")}>
            <p className="text-2xs font-medium text-graphite">{m.is_staff ? t("cons.staff") : t("cons.you")}{m.created_at ? ` · ${formatDate(m.created_at)}` : ""}</p>
            <p className="mt-1 whitespace-pre-line text-ink">{m.body}</p>
          </li>
        ))}
      </ol>
      {c.status === "closed" ? (
        <p className="mt-6 text-graphite">{t("cons.closed")}</p>
      ) : (
        <form onSubmit={send} className="mt-6 flex flex-col gap-3">
          <label className="text-sm font-medium text-ink" htmlFor="reply">{t("cons.reply")}</label>
          <textarea id="reply" value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="rounded-ctl border border-paper-deep px-3 py-2 focus:border-brand focus:outline-none" />
          <div><Button type="submit" loading={busy} disabled={!body.trim()}>{t("cons.send")}</Button></div>
        </form>
      )}
    </div>
  );
}
