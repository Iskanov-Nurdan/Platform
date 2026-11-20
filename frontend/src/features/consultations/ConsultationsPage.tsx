import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate } from "@/lib/format";
import { usePick } from "@/lib/pick";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Input, Select, Textarea } from "@/ui/Field";
import { useToast } from "@/ui/Toast";

export const CATEGORIES = ["sources", "manipulation", "fakes", "privacy", "ai_safety", "other"];
export const statusTone = { new: "sun", in_progress: "ink", answered: "leaf", closed: "neutral" } as const;

export function ConsultationsPage() {
  const { t } = useTranslation();
  const pick = usePick();
  const toast = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const staff = !!user?.roles.some((r) => ["methodist", "admin", "owner"].includes(r));
  const list = useQuery({ queryKey: ["consultations"], queryFn: endpoints.consultations });
  const materials = useQuery({ queryKey: ["materials"], queryFn: endpoints.materials, staleTime: Infinity });
  const [form, setForm] = useState({ category: "fakes", subject: "", body: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await endpoints.createConsultation(form);
      setForm({ category: form.category, subject: "", body: "" });
      qc.invalidateQueries({ queryKey: ["consultations"] });
      toast.show({ kind: "success", text: t("cons.send") });
    } catch {
      toast.show({ kind: "error", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="page-title">{t("cons.title")}</h1>
      <p className="mt-2 max-w-prose text-graphite">{t("cons.lead")}</p>
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <h2 className="section-title">{t("cons.new")}</h2>
          <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
            <Select label={t("cons.category")} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cons.cat.${c}`)}</option>)}
            </Select>
            <Input label={t("cons.subject")} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required maxLength={200} />
            <Textarea label={t("cons.body")} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required maxLength={5000} />
            <div><Button type="submit" loading={busy} disabled={!form.subject.trim() || !form.body.trim()}>{t("cons.send")}</Button></div>
          </form>
        </Card>
        <section>
          <h2 className="section-title">{staff ? t("cons.queue") : t("cons.my")}</h2>
          {list.data?.length === 0 && <p className="mt-3 text-graphite">{t("cons.empty")}</p>}
          <ul className="mt-3 flex flex-col gap-2">
            {list.data?.map((c) => (
              <li key={c.id}>
                <Link to={`/app/consultations/${c.id}`} className="flex items-center gap-3 rounded-ctl border border-paper-deep bg-white px-4 py-3 hover:border-brand/30">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{c.subject}</span>
                    <span className="text-2xs text-graphite">{t(`cons.cat.${c.category}`)}{staff ? ` · ${c.user_email}` : ""}{c.updated_at ? ` · ${formatDate(c.updated_at)}` : ""}</span>
                  </span>
                  <Badge tone={statusTone[c.status]}>{t(`cons.st.${c.status}`)}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="mt-12">
        <h2 className="section-title">{t("cons.materials")}</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {materials.data?.map((m) => (
            <article key={m.slug} className="rounded-panel border border-paper-deep bg-white p-5">
              <h3 className="font-medium text-ink">{pick(m, "title")}</h3>
              <p className="mt-2 leading-relaxed text-graphite">{pick(m, "body")}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
