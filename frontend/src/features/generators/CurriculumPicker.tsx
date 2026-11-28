import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { CalendarDays, Check, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import type { CalendarPlanItem, CalendarTopic, Lang } from "@/api/types";
import { Button } from "@/ui/Button";
import { cx } from "@/ui/cx";
import { Input, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { pick } from "./forms/overrides";
import type { Value } from "./DynamicField";

type L = [ky: string, ru: string];
const GRADES = Array.from({ length: 11 }, (_, i) => String(i + 1));
const COMMON_SUBJECTS: L[] = [
  ["Кыргыз тили", "Кыргызский язык"], ["Кыргыз адабияты", "Кыргызская литература"], ["Орус тили", "Русский язык"],
  ["Орус адабияты", "Русская литература"], ["Англис тили", "Английский язык"], ["Математика", "Математика"],
  ["Алгебра", "Алгебра"], ["Геометрия", "Геометрия"], ["Физика", "Физика"], ["Химия", "Химия"], ["Биология", "Биология"],
  ["География", "География"], ["Кыргызстан тарыхы", "История Кыргызстана"], ["Дүйнө тарыхы", "Всемирная история"],
  ["Информатика", "Информатика"], ["Мекен таануу", "Родиноведение"], ["Табият таануу", "Естествознание"],
  ["Адам жана коом", "Человек и общество"], ["Музыка", "Музыка"], ["Сүрөт искусствосу", "Изобразительное искусство"],
  ["Технология", "Технология"], ["Дене тарбия", "Физическая культура"],
];
const STORE = { grade: "lp.grade", subject: "lp.subject" };

const SOURCE: Record<CalendarPlanItem["source"], L> = {
  own: ["Менин планым", "Мой план"], ktp: ["Менин ЖТП", "Мой КТП"], shared: ["Жалпы план", "Общий план"],
};

function remember(key: string, v: string) {
  try { localStorage.setItem(key, v); } catch { /* storage may be blocked */ }
}
function recall(key: string) {
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
}
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

interface Props {
  values: Record<string, Value>;
  onChange: (patch: Record<string, Value>) => void;
  errors: Record<string, string>;
  language: Lang;
}

/** Класс → предмет → тема из календарного плана (свой план, свой КТП или общий план от администратора). */
export function CurriculumPicker({ values, onChange, errors, language }: Props) {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const tr = (l: L) => pick(l, lang, l[1]);
  const grade = (values.grade as string) ?? "";
  const subject = (values.subject as string) ?? "";
  const topic = (values.topic as string) ?? "";
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  // prefill the teacher's last class and subject so they are not typed every time
  useEffect(() => {
    const patch: Record<string, Value> = {};
    if (!grade && recall(STORE.grade)) patch.grade = recall(STORE.grade);
    if (!subject && recall(STORE.subject)) patch.subject = recall(STORE.subject);
    if (Object.keys(patch).length) onChange(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validGrade = GRADES.includes(grade);
  const plans = useQuery({ queryKey: ["calendar-plans", grade], queryFn: () => endpoints.calendarPlans(grade), enabled: validGrade });

  const subjects = useMemo(() => {
    const out = [...(plans.data?.subjects ?? [])];
    for (const s of COMMON_SUBJECTS.map(tr)) if (!out.some((x) => same(x, s))) out.push(s);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans.data, lang]);

  const visible = (plans.data?.plans ?? []).filter((p) => !subject.trim() || same(p.subject, subject));
  const q = query.trim().toLowerCase();

  const setGrade = (g: string) => { remember(STORE.grade, g); onChange({ grade: g, topic: "", quarter: undefined }); };
  const setSubject = (s: string) => { remember(STORE.subject, s); onChange({ subject: s }); };
  const choose = (plan: CalendarPlanItem, tp: CalendarTopic) => {
    if (plan.subject) remember(STORE.subject, plan.subject);
    onChange({ topic: tp.title, quarter: tp.quarter, ...(plan.subject ? { subject: plan.subject } : {}) });
  };

  return (
    <div className="flex flex-col gap-5 sm:col-span-2">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">{tr(["Класс", "Класс"])}<span className="ml-0.5 text-margin" aria-hidden>*</span></legend>
        <div role="radiogroup" aria-label={tr(["Класс", "Класс"])} className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {GRADES.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={grade === g} onClick={() => setGrade(g)}
              className={cx("h-10 rounded-ctl border text-[15px] font-medium", grade === g ? "border-brand bg-brand text-paper" : "border-paper-deep bg-white text-ink hover:border-brand/40")}>
              {g}
            </button>
          ))}
        </div>
        {errors.grade && <p className="mt-1.5 text-sm text-margin">{errors.grade}</p>}
      </fieldset>

      <div>
        <Input label={tr(["Предмет", "Предмет"])} required list="lp-subjects" value={subject} maxLength={100}
          onChange={(e) => setSubject(e.target.value)} error={errors.subject} />
        <datalist id="lp-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      </div>

      <div className="flex flex-col gap-2">
        <Input label={tr(["Тема", "Тема"])} required value={topic} maxLength={200} error={errors.topic}
          hint={tr(["Календардык пландан тандаңыз же өзүңүз жазыңыз", "Выберите из календарного плана или впишите сами"])}
          onChange={(e) => onChange({ topic: e.target.value, quarter: undefined })} />

        {validGrade ? (
          <div className="rounded-ctl border border-paper-deep bg-paper-tint/40">
            <div className="flex flex-wrap items-center gap-2 border-b border-paper-deep px-3 py-2">
              <CalendarDays className="h-4 w-4 text-graphite" aria-hidden />
              <span className="text-sm font-medium text-ink">
                {tr(["Календардык пландагы темалар", "Темы из календарного плана"])} · {grade}-{tr(["класс", "класс"])}
              </span>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" />{tr(["План кошуу", "Добавить план"])}
              </Button>
            </div>
            {plans.isLoading ? (
              <p className="px-3 py-3 text-sm text-graphite">…</p>
            ) : visible.length === 0 ? (
              <p className="px-3 py-3 text-sm text-graphite">
                {tr([
                  "Бул класс жана предмет үчүн календардык план азырынча жок. «План кошуу» баскычы менен темаларды чаптап коюңуз же ЖТП генераторунда план түзүңүз.",
                  "Для этого класса и предмета календарного плана пока нет. Вставьте темы кнопкой «Добавить план» или создайте КТП в генераторе.",
                ])}
              </p>
            ) : (
              <>
                <label className="relative block px-3 pt-2">
                  <Search className="pointer-events-none absolute left-5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-graphite" aria-hidden />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label={tr(["Теманы издөө", "Поиск темы"])}
                    placeholder={tr(["Теманы издөө…", "Поиск темы…"])}
                    className="h-9 w-full rounded-ctl border border-paper-deep bg-white pl-8 pr-3 text-sm focus:border-brand focus:outline-none" />
                </label>
                <div className="max-h-80 overflow-y-auto px-1 py-2">
                  {visible.map((plan) => (
                    <PlanTopics key={plan.id} plan={plan} query={q} selected={topic} onPick={(tp) => choose(plan, tp)} tr={tr}
                      onDeleted={() => plans.refetch()} />
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <p className="text-sm text-graphite">{tr(["Темаларды көрүү үчүн классты тандаңыз.", "Выберите класс, чтобы увидеть темы."])}</p>
        )}
      </div>

      <AddPlanModal open={addOpen} onClose={() => setAddOpen(false)} grade={grade} subject={subject} language={language} tr={tr}
        onSaved={(s) => { setAddOpen(false); if (s) setSubject(s); }} />
    </div>
  );
}

function PlanTopics({ plan, query, selected, onPick, onDeleted, tr }: {
  plan: CalendarPlanItem; query: string; selected: string; onPick: (t: CalendarTopic) => void; onDeleted: () => void; tr: (l: L) => string;
}) {
  const topics = plan.topics.map((t, i) => ({ ...t, n: i + 1 })).filter((t) => !query || t.title.toLowerCase().includes(query));
  if (!topics.length) return null;
  const quarters = [...new Set(topics.map((t) => t.quarter ?? 0))];
  const remove = async () => {
    if (!window.confirm(tr(["Бул планды өчүрөсүзбү?", "Удалить этот план?"]))) return;
    await endpoints.deleteCalendarPlan(plan.id);
    onDeleted();
  };
  return (
    <section className="mb-2">
      <div className="flex items-center gap-2 px-2 py-1">
        <span className="text-sm font-semibold text-ink">{plan.subject}</span>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-graphite ring-1 ring-paper-deep">{tr(SOURCE[plan.source])}</span>
        {plan.editable && (
          <button type="button" onClick={remove} aria-label={tr(["Планды өчүрүү", "Удалить план"])} className="ml-auto rounded p-1 text-graphite hover:text-margin">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      {quarters.map((q) => (
        <div key={q}>
          {q > 0 && <p className="px-2 pt-1 text-xs font-medium uppercase tracking-wide text-graphite">{q}-{tr(["чейрек", "четверть"])}</p>}
          <ul>
            {topics.filter((t) => (t.quarter ?? 0) === q).map((t) => {
              const on = same(t.title, selected);
              return (
                <li key={t.n}>
                  <button type="button" onClick={() => onPick(t)} aria-pressed={on}
                    className={cx("flex w-full items-start gap-2 rounded-ctl px-2 py-1.5 text-left text-[15px]", on ? "bg-brand/10 text-ink" : "text-ink hover:bg-white")}>
                    <span className="w-6 shrink-0 text-right text-sm text-graphite">{t.n}.</span>
                    <span className="flex-1">{t.title}</span>
                    {t.hours ? <span className="shrink-0 text-xs text-graphite">{t.hours} {tr(["саат", "ч"])}</span> : null}
                    {on && <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

function AddPlanModal({ open, onClose, grade, subject, language, onSaved, tr }: {
  open: boolean; onClose: () => void; grade: string; subject: string; language: Lang; onSaved: (subject: string) => void; tr: (l: L) => string;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [subj, setSubj] = useState(subject);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setSubj(subject); setError(""); } }, [open, subject]);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await endpoints.createCalendarPlan({ subject: subj.trim(), grade, language, text });
      await qc.invalidateQueries({ queryKey: ["calendar-plans", grade] });
      setText("");
      toast.show({ kind: "success", text: tr(["Календардык план сакталды", "Календарный план сохранён"]) });
      onSaved(subj.trim());
    } catch (e) {
      const d = (e as AxiosError<Record<string, string[] | string>>).response?.data;
      const first = d && Object.values(d)[0];
      setError(Array.isArray(first) ? first[0] : String(first ?? tr(["Сактоо мүмкүн болгон жок", "Не удалось сохранить"])));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`${tr(["Календардык план", "Календарный план"])} · ${grade}-${tr(["класс", "класс"])}`} footer={
      <>
        <Button variant="ghost" onClick={onClose}>{tr(["Жокко чыгаруу", "Отмена"])}</Button>
        <Button onClick={save} loading={saving} disabled={!subj.trim() || !text.trim()}>{tr(["Сактоо", "Сохранить"])}</Button>
      </>
    }>
      <div className="flex flex-col gap-4">
        <Input label={tr(["Предмет", "Предмет"])} required value={subj} onChange={(e) => setSubj(e.target.value)} list="lp-subjects" />
        <Textarea label={tr(["Темалар", "Темы"])} required rows={10} value={text} onChange={(e) => setText(e.target.value)} error={error}
          placeholder={tr(["1-чейрек\n1. Натурал сандар (2 саат)\n2. Бөлчөктөр\n2-чейрек\n3. Ондук бөлчөктөр", "1 четверть\n1. Натуральные числа (2 ч)\n2. Дроби\n2 четверть\n3. Десятичные дроби"])}
          hint={tr(["Бир сапка бир тема. «2-чейрек» сабы жаңы чейректи баштайт. Word же Excel'ден таблицаны түз эле чаптасаңыз болот.",
                    "Одна тема — одна строка. Строка «2 четверть» начинает новую четверть. Можно вставить таблицу прямо из Word или Excel."])} />
      </div>
    </Modal>
  );
}
