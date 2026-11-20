import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { OwnerUser } from "@/api/types";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate } from "@/lib/format";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Field";
import { Spinner } from "@/ui/Spinner";
import { useToast } from "@/ui/Toast";
import { som } from "./parts";

const FILTERS = ["", "buyer", "seller", "admin", "owner"];
const MAIN_ROLES = ["buyer", "seller", "admin"] as const;

function RoleToggles({ u }: { u: OwnerUser }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const m = useMutation({
    mutationFn: (data: { roles?: string[]; is_active?: boolean }) => endpoints.ownerUpdateUser(u.id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["owner-users"] }),
    onError: (err) => toast.show({ kind: "error", text: errorMessage(err, t("common.networkError")) }),
  });
  if (u.roles.includes("owner")) return <Badge tone="ink">{t("role.owner")}</Badge>;
  const assignable = u.roles.filter((r) => !["registered", "owner"].includes(r));
  const toggle = (r: string) => m.mutate({ roles: assignable.includes(r) ? assignable.filter((x) => x !== r) : [...assignable, r] });
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {MAIN_ROLES.map((r) => {
        const on = u.roles.includes(r);
        return (
          <button key={r} type="button" disabled={m.isPending} onClick={() => toggle(r)} aria-pressed={on}
            className={`rounded-full border px-2.5 py-0.5 text-2xs font-medium transition-colors ${on ? "border-brand bg-brand text-paper" : "border-paper-deep text-graphite hover:border-brand/40"}`}>
            {t(`role.${r}`)}
          </button>
        );
      })}
      <Button size="sm" variant="ghost" className={u.is_active ? "text-margin" : "text-leaf"} disabled={m.isPending}
        onClick={() => (u.is_active ? window.confirm(t("mk.confirmBlock", { email: u.email })) : true) && m.mutate({ is_active: !u.is_active })}>
        {u.is_active ? t("mk.block") : t("mk.unblock")}
      </Button>
    </div>
  );
}

export function OwnerUsersPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const isOwner = !!user?.roles.includes("owner");
  const list = useQuery({
    queryKey: ["owner-users", q, role, page],
    queryFn: () => endpoints.ownerUsers({ q: q || undefined, role: role || undefined, page }),
    enabled: isOwner,
    placeholderData: keepPreviousData,
  });
  if (!isOwner) return <p className="text-graphite">403</p>;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / 20)) : 1;

  return (
    <div>
      <h1 className="page-title">{t("mk.users.title")}</h1>
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("mk.users.search")} aria-label={t("mk.users.search")}
            className="h-10 w-full rounded-ctl border border-paper-deep bg-white pl-9 pr-3 text-[15px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" />
        </label>
        <div className="w-48">
          <Select aria-label={t("mk.users.role")} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            {FILTERS.map((r) => <option key={r} value={r}>{r ? t(`role.${r}`) : t("mk.users.all")}</option>)}
          </Select>
        </div>
        {list.data && <span className="pb-2 text-sm text-graphite">{t("mk.users.found", { count: list.data.count })}</span>}
      </div>

      {!list.data ? <Spinner /> : (
        <div className="mt-4 overflow-x-auto rounded-panel border border-paper-deep bg-white">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-paper-tint text-left text-2xs uppercase tracking-wide text-graphite">
              <tr>
                <th className="px-4 py-2 font-medium">{t("mk.users.user")}</th>
                <th className="px-4 py-2 font-medium">{t("mk.users.registered")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("mk.users.spent")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("mk.users.earned")}</th>
                <th className="px-4 py-2 font-medium">{t("mk.users.roles")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-deep">
              {list.data.results.map((u) => (
                <tr key={u.id} className={u.is_active ? "" : "bg-paper-tint/60 text-graphite"}>
                  <td className="px-4 py-2.5">
                    <span className="block font-medium text-ink">{u.full_name || "—"}</span>
                    <span className="text-2xs text-graphite">{u.email}</span>
                    {!u.is_active && <Badge tone="margin" className="ml-2">{t("mk.blocked")}</Badge>}
                    {u.roles.includes("seller") && (
                      <span className="block text-2xs text-graphite">
                        {u.seller_active_until ? t("mk.users.sellerUntil", { date: formatDate(u.seller_active_until, false) }) : t("mk.users.sellerUnpaid")}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-graphite">{formatDate(u.created_at, false)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{som(u.spent_som)}<span className="block text-2xs text-graphite">{t("mk.users.purchases", { count: u.purchases_count })}</span></td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{u.sales_count ? <>{som(u.earned_som)}<span className="block text-2xs text-graphite">{t("mk.salesN", { count: u.sales_count })}</span></> : "—"}</td>
                  <td className="px-4 py-2.5"><RoleToggles u={u} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center gap-2">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>←</Button>
          <span className="text-sm text-graphite tabular-nums">{page} / {pages}</span>
          <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>→</Button>
        </div>
      )}
    </div>
  );
}
