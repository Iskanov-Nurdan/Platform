import { Star } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { DocumentFull } from "@/api/types";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { Input } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";

export function RateAndShare({ doc }: { doc: DocumentFull }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState(String((doc as unknown as { meta?: { subject?: string } }).meta?.subject ?? ""));
  const [grade, setGrade] = useState("");
  const rate = async (v: number) => {
    setRating(v);
    await endpoints.feedback(doc.id, v).catch(() => {});
    toast.show({ kind: "success", text: t("rate.thanks") });
  };
  const publish = async () => {
    await endpoints.libraryPublish(doc.id, subject.trim(), grade.trim());
    setOpen(false);
    toast.show({ kind: "success", text: t("lib.published") });
  };
  return (
    <div className="mx-auto mt-6 flex max-w-[860px] flex-wrap items-center justify-between gap-4 px-2">
      <div className="flex items-center gap-2" role="group" aria-label={t("rate.title")}>
        <span className="text-sm text-graphite">{t("rate.title")}</span>
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} type="button" aria-label={String(v)} aria-pressed={rating >= v} onClick={() => rate(v)} className="rounded p-0.5">
            <Star className={cx("h-5 w-5", rating >= v ? "fill-sun text-sun" : "text-graphite-light")} />
          </button>
        ))}
      </div>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t("lib.publish")}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("lib.publish")} footer={<><Button variant="ghost" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button onClick={publish}>{t("lib.publish")}</Button></>}>
        <div className="flex flex-col gap-3">
          <Input label={t("lib.subject")} value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Input label={t("lib.grade")} value={grade} onChange={(e) => setGrade(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
