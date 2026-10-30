import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Input } from "@/ui/Field";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";

export function OrganizationPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const org = useQuery({ queryKey: ["my-org"], queryFn: endpoints.myOrg });
  const id = org.data?.id;
  const admin = org.data && org.data.role !== "member";
  const members = useQuery({ queryKey: ["org-members", id], queryFn: () => endpoints.orgMembers(id!), enabled: !!id });
  const usage = useQuery({ queryKey: ["org-usage", id], queryFn: () => endpoints.orgUsage(id!), enabled: !!id && !!admin });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");

  if (org.isLoading) return <Spinner />;

  if (!org.data) {
    const create = async (e: FormEvent) => {
      e.preventDefault();
      try {
        await endpoints.createOrg(name.trim());
        qc.invalidateQueries({ queryKey: ["my-org"] });
        qc.invalidateQueries({ queryKey: ["subscription"] });
      } catch (err) {
        toast.show({ kind: "error", text: errorMessage(err, t("common.error")) });
      }
    };
    return (
      <div className="max-w-xl">
        <h1 className="page-title">{t("org.title")}</h1>
        <p className="mt-2 text-graphite">{t("org.createLead")}</p>
        <form onSubmit={create} className="mt-6 flex flex-col gap-4">
          <Input label={t("org.name")} value={name} onChange={(e) => setName(e.target.value)} required />
          <div><Button type="submit" disabled={!name.trim()}>{t("org.create")}</Button></div>
        </form>
      </div>
    );
  }

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = await endpoints.orgInvite(id!, email.trim());
      setLink(`${window.location.origin}${r.link}`);
      setEmail("");
    } catch (err) {
      toast.show({ kind: "error", text: errorMessage(err, t("common.error")) });
    }
  };
  const remove = async (userId: string) => {
    await endpoints.orgRemove(id!, userId);
    qc.invalidateQueries({ queryKey: ["org-members", id] });
    qc.invalidateQueries({ queryKey: ["my-org"] });
  };

  return (
    <div className="max-w-4xl">
      <h1 className="page-title">{org.data.name}</h1>
      <p className="mt-2 text-graphite">{t("org.seats", { used: org.data.members_count, total: org.data.seats })}</p>
      {admin && (
        <Card className="mt-6 p-5">
          <form onSubmit={invite} className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1"><Input label={t("org.inviteEmail")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <Button type="submit" disabled={!email.includes("@")}>{t("org.invite")}</Button>
          </form>
          {link && (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink">
              {t("org.inviteLink")} <code className="rounded bg-paper-tint px-2 py-1">{link}</code>
              <button type="button" aria-label={t("common.copy")} onClick={() => navigator.clipboard?.writeText(link)} className="rounded p-1 text-graphite hover:bg-paper-tint"><Copy className="h-4 w-4" /></button>
            </p>
          )}
        </Card>
      )}
      <section className="mt-8">
        <h2 className="section-title">{t("org.members")}</h2>
        <ul className="mt-3 divide-y divide-paper-deep rounded-panel border border-paper-deep bg-white">
          {members.data?.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1"><span className="block text-ink">{m.full_name || m.email}</span><span className="text-2xs text-graphite">{m.email}</span></span>
              <span className="text-sm text-graphite">{t(`org.role.${m.role}`)}</span>
              {admin && m.role !== "owner" && <Button size="sm" variant="ghost" onClick={() => remove(m.user_id)}>{t("org.remove")}</Button>}
            </li>
          ))}
        </ul>
      </section>
      {admin && usage.data && (
        <section className="mt-8">
          <h2 className="section-title">{t("org.usage")}: {usage.data.used} / {usage.data.limit ?? "—"}</h2>
          <p className="mt-1 text-sm text-graphite">{t("org.usageNote")}</p>
          <table className="mt-3 w-full border-collapse overflow-hidden rounded-panel bg-white text-sm">
            <thead><tr className="bg-paper-tint text-left"><th className="px-4 py-2 font-medium">{t("org.members")}</th><th className="px-4 py-2 font-medium">{t("org.generations")}</th><th className="px-4 py-2 font-medium" /></tr></thead>
            <tbody>
              {usage.data.members.map((m) => (
                <tr key={m.email} className="border-t border-paper-deep">
                  <td className="px-4 py-2 text-ink">{m.full_name || m.email}</td>
                  <td className="px-4 py-2 tabular-nums text-ink">{m.generations}</td>
                  <td className="px-4 py-2 text-graphite">{Object.entries(m.by_type).map(([k, v]) => `${t(`gen.${k}`)}: ${v}`).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
