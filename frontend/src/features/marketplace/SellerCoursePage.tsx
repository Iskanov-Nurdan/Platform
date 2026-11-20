import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { SellerCourse } from "@/api/types";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Input, Textarea } from "@/ui/Field";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { som } from "./parts";

type Form = Pick<SellerCourse, "title_ru" | "title_ky" | "description_ru" | "description_ky" | "goals_ru" | "goals_ky"> & { price_som: string; duration_hours: string };

const toForm = (c: SellerCourse): Form => ({
  title_ru: c.title_ru, title_ky: c.title_ky, description_ru: c.description_ru, description_ky: c.description_ky, goals_ru: c.goals_ru, goals_ky: c.goals_ky,
  price_som: String(c.price_som), duration_hours: String(c.duration_hours),
});

export function SellerCoursePage() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["seller-course", slug], queryFn: () => endpoints.sellerCourse(slug) });
  const me = useQuery({ queryKey: ["seller-me"], queryFn: endpoints.sellerMe });
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lesson, setLesson] = useState({ title: "", text: "", video_url: "" });

  useEffect(() => {
    if (q.data && !form) setForm(toForm(q.data));
  }, [q.data, form]);

  const put = (c: SellerCourse) => {
    qc.setQueryData(["seller-course", slug], c);
    qc.invalidateQueries({ queryKey: ["seller-courses"] });
  };
  const fail = (err: unknown) => {
    const data = (err as { response?: { data?: Record<string, string> } }).response?.data;
    setErrors(data && typeof data === "object" ? data : {});
    toast.show({ kind: "error", text: errorMessage(err, t("common.networkError")) });
  };

  const save = useMutation({
    mutationFn: (extra: Partial<SellerCourse> = {}) =>
      endpoints.updateSellerCourse(slug, { ...form!, price_som: Number(form!.price_som), duration_hours: Number(form!.duration_hours), ...extra }),
    onSuccess: (c) => { put(c); setErrors({}); toast.show({ kind: "success", text: t("mk.saved") }); },
    onError: fail,
  });
  const addLesson = useMutation({
    mutationFn: () => endpoints.addSellerLesson(slug, lesson),
    onSuccess: (c) => { put(c); setLesson({ title: "", text: "", video_url: "" }); },
    onError: fail,
  });
  const delLesson = useMutation({ mutationFn: (id: string) => endpoints.deleteSellerLesson(id), onSuccess: put, onError: fail });
  const remove = useMutation({
    mutationFn: () => endpoints.deleteSellerCourse(slug),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["seller-courses"] }); nav("/app/seller"); },
    onError: fail,
  });

  if (!q.data || !form || !me.data) return <Spinner />;
  const c = q.data;
  const price = Number(form.price_som) || 0;
  const commission = Math.floor((price * me.data.commission_percent + 50) / 100);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f!, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({});
  };

  return (
    <div className="max-w-3xl">
      <Link to="/app/seller" className="inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"><ArrowLeft className="h-4 w-4" />{t("mk.seller.title")}</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="page-title min-w-0 flex-1">{c.title_ru}</h1>
        <Badge tone={c.is_published ? "leaf" : "neutral"}>{c.is_published ? t("mk.published") : t("mk.draft")}</Badge>
        {c.is_published ? (
          <Button variant="secondary" onClick={() => save.mutate({ is_published: false })}>{t("mk.unpublish")}</Button>
        ) : (
          <Button onClick={() => save.mutate({ is_published: true })} disabled={!me.data.active || c.lessons.length === 0}
            title={!me.data.active ? t("mk.seller.inactive") : c.lessons.length === 0 ? t("mk.needLesson") : undefined}>{t("mk.publish")}</Button>
        )}
      </div>
      {!me.data.active && <p className="mt-2 text-sm text-sun">{t("mk.seller.inactive")} <Link to="/app/seller" className="underline">{t("mk.seller.payShort")}</Link></p>}
      {errors.is_published && <p className="mt-2 text-sm text-margin">{errors.is_published}</p>}

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4 rounded-panel border border-paper-deep bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label={t("mk.course.titleRu")} value={form.title_ru} onChange={set("title_ru")} error={errors.title_ru} />
          <Input label={t("mk.course.titleKy")} value={form.title_ky} onChange={set("title_ky")} />
          <Textarea label={t("mk.course.descRu")} rows={3} value={form.description_ru} onChange={set("description_ru")} />
          <Textarea label={t("mk.course.descKy")} rows={3} value={form.description_ky} onChange={set("description_ky")} />
          <Input label={t("mk.course.price")} type="number" min={0} value={form.price_som} onChange={set("price_som")} error={errors.price_som}
            hint={price > 0 ? t("mk.split", { price: som(price), pct: me.data.commission_percent, fee: som(commission), you: som(price - commission) }) : t("mk.free")} />
          <Input label={t("mk.course.hours")} type="number" min={1} value={form.duration_hours} onChange={set("duration_hours")} error={errors.duration_hours} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={save.isPending}>{t("common.save")}</Button>
          {c.sales_count === 0 && (
            <Button variant="ghost" className="text-margin" onClick={() => window.confirm(t("mk.confirmDelete")) && remove.mutate()}>
              <Trash2 className="h-4 w-4" />{t("mk.deleteCourse")}
            </Button>
          )}
        </div>
      </form>

      <section className="mt-8">
        <h2 className="text-lg font-medium text-ink">{t("mk.lessons")}</h2>
        <ol className="mt-3 divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white empty:hidden">
          {c.lessons.map((l, i) => (
            <li key={l.id} className="flex items-start gap-3 px-4 py-3">
              <span className="w-6 shrink-0 tabular-nums text-graphite">{i + 1}.</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-ink">{l.title_ru}</span>
                {l.text && <span className="line-clamp-2 text-sm text-graphite">{l.text}</span>}
              </span>
              <button type="button" aria-label={t("common.delete")} onClick={() => delLesson.mutate(l.id)} className="rounded-ctl p-1.5 text-graphite hover:bg-margin-soft hover:text-margin">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ol>
        <form onSubmit={(e) => { e.preventDefault(); if (lesson.title.trim()) addLesson.mutate(); }} className="mt-3 flex flex-col gap-3 rounded-panel border border-dashed border-paper-deep p-4">
          <Input label={t("mk.lessonTitle")} value={lesson.title} onChange={(e) => setLesson((l) => ({ ...l, title: e.target.value }))} error={errors.title} />
          <Textarea label={t("mk.lessonText")} rows={4} value={lesson.text} onChange={(e) => setLesson((l) => ({ ...l, text: e.target.value }))} />
          <Input label={t("mk.lessonVideo")} placeholder="https://" value={lesson.video_url} onChange={(e) => setLesson((l) => ({ ...l, video_url: e.target.value }))} error={errors.video_url} />
          <div><Button type="submit" variant="secondary" loading={addLesson.isPending} disabled={!lesson.title.trim()}>{t("mk.addLesson")}</Button></div>
        </form>
      </section>
    </div>
  );
}
