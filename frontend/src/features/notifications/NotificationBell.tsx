import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { formatDate } from "@/lib/format";
import { cx } from "@/ui/cx";

export function NotificationBell() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const q = useQuery({ queryKey: ["notifications"], queryFn: endpoints.notifications, refetchInterval: 30_000 });
  const unread = q.data?.unread_count ?? 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const go = async (id: string, link: string) => {
    await endpoints.readNotification(id).catch(() => {});
    qc.invalidateQueries({ queryKey: ["notifications"] });
    setOpen(false);
    if (link) nav(link);
  };
  const readAll = async () => {
    await endpoints.readAllNotifications();
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t("nav.notifications")}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-ctl text-ink hover:bg-white">
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-margin px-1 text-center text-[11px] font-semibold leading-[18px] text-paper">{unread}</span>}
      </button>
      {open && (
        <div className="absolute bottom-11 left-0 z-50 w-[min(86vw,340px)] rounded-ctl border border-paper-deep bg-white shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] lg:bottom-auto lg:top-11">
          <div className="flex items-center justify-between border-b border-paper-deep px-3 py-2">
            <span className="text-sm font-medium text-ink">{t("nav.notifications")}</span>
            {unread > 0 && <button type="button" onClick={readAll} className="text-2xs text-graphite hover:text-ink">{t("notif.readAll")}</button>}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {q.data?.results.length === 0 && <li className="px-3 py-4 text-sm text-graphite">{t("notif.empty")}</li>}
            {q.data?.results.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => go(n.id, n.link)} className={cx("flex w-full flex-col items-start px-3 py-2 text-left hover:bg-paper-tint", !n.is_read && "bg-brand/[0.04]")}>
                  <span className={cx("text-sm", n.is_read ? "text-graphite" : "font-medium text-ink")}>{n.title}</span>
                  {n.body && <span className="line-clamp-2 text-2xs text-graphite">{n.body}</span>}
                  <span className="text-2xs text-graphite-light">{formatDate(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
