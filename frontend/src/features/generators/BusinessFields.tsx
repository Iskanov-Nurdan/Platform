import { useQuery } from "@tanstack/react-query";
import { endpoints } from "@/api/endpoints";
import { usePick } from "@/lib/pick";
import { Input, Textarea } from "@/ui/Field";

export function BusinessFields({ template, value, onChange, error }: {
  template: string | undefined; value: Record<string, string>; onChange: (v: Record<string, string>) => void; error?: string;
}) {
  const pick = usePick();
  const { data } = useQuery({ queryKey: ["business-templates"], queryFn: endpoints.businessTemplates, staleTime: Infinity });
  const tpl = data?.find((x) => x.code === template);
  if (!tpl) return null;
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-ctl bg-paper-tint p-3 text-sm text-graphite">
        <p>{pick(tpl, "explanation")}</p>
        <p className="mt-2 italic">{pick(tpl, "example")}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {tpl.fields.map((f) => {
          const props = { key: f.name, label: pick(f, "label"), required: f.required, value: value[f.name] ?? "", onChange: (e: { target: { value: string } }) => onChange({ ...value, [f.name]: e.target.value }) };
          return f.long ? <div key={f.name} className="sm:col-span-2"><Textarea {...props} /></div> : <Input {...props} />;
        })}
      </div>
      {error && <p className="text-sm text-margin">{error}</p>}
    </div>
  );
}
