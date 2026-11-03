import { useQuery } from "@tanstack/react-query";
import { BarChart3, Store, Users, Wallet, Building2, CreditCard, Library, ShieldCheck, BookOpen, ClipboardCheck, FileText, GraduationCap, Home, LayoutTemplate, LifeBuoy, LogOut, Menu, MessagesSquare, Shield, Sparkles, Tag, User as UserIcon, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { cx } from "@/ui/cx";
import { confirmLeave } from "@/lib/unsavedGuard";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { LanguageSwitch } from "./LanguageSwitch";

function NavItem({ to, icon, children, onClick }: { to: string; icon: ReactNode; children: ReactNode; onClick?: () => void }) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={to}
      end={to === "/app"}
      onClick={(e) => {
        if (!confirmLeave(t("editor.leaveWarning"))) return e.preventDefault();
        onClick?.();
      }}
      className={({ isActive }) =>
        cx(
          "flex items-center gap-3 rounded-ctl px-3 py-2 text-[15px] transition-colors",
          isActive ? "bg-white font-medium text-ink shadow-[inset_3px_0_0_#1C2B5A]" : "text-graphite hover:bg-white/60 hover:text-ink",
        )
      }
    >
      <span className="text-ink-faint">{icon}</span>
      {children}
    </NavLink>
  );
}

function LimitMeter() {
  const { t } = useTranslation();
  const { data } = useQuery({ queryKey: ["subscription"], queryFn: endpoints.subscription });
  if (!data) return null;
  const total = data.plan.monthly_generations;
  const pct = total ? Math.min(100, (data.used / total) * 100) : 0;
  return (
    <Link to="/pricing" className="block rounded-ctl border border-paper-deep bg-white px-3 py-2.5 hover:border-ink/30">
      <p className="text-sm font-medium text-ink">{t("limits.left", { count: data.remaining })}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-tint" aria-hidden>
        <div className={cx("h-full rounded-full", data.remaining === 0 ? "bg-margin" : "bg-ink")} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-2xs text-graphite">{t("limits.of", { used: data.used, total })}</p>
    </Link>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const isAdmin = user?.roles.some((r) => r === "admin" || r === "owner");
  const isOwner = !!user?.roles.includes("owner");
  const isSeller = !!user?.roles.includes("seller");
  const isModerator = user?.roles.some((r) => ["methodist", "admin", "owner"].includes(r));
  return (
    <div className="flex min-h-full flex-col gap-5 px-4 py-5">
      <Link to="/app" onClick={onNavigate} className="flex items-center gap-2.5 px-2">
        <img src="/favicon.svg" alt="" className="h-8 w-8" />
        <span className="font-display text-[15px] font-medium leading-tight text-ink">{t("app.name")}</span>
      </Link>
      <nav aria-label={t("nav.menu")} className="flex flex-col gap-0.5">
        <NavItem to="/app" icon={<Home className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.workspace")}</NavItem>
        <NavItem to="/app/generators" icon={<Sparkles className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.generators")}</NavItem>
        <NavItem to="/app/documents" icon={<FileText className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.documents")}</NavItem>
        <div className="my-2 border-t border-paper-deep" />
        <NavItem to="/app/templates" icon={<LayoutTemplate className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.templates")}</NavItem>
        <div className="my-2 border-t border-paper-deep" />
        <NavItem to="/app/courses" icon={<GraduationCap className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.courses")}</NavItem>
        <NavItem to="/app/students" icon={<BookOpen className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.students")}</NavItem>
        <NavItem to="/app/self-tests" icon={<ClipboardCheck className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.freeTests")}</NavItem>
        <NavItem to="/app/consultations" icon={<MessagesSquare className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.consultations")}</NavItem>
        {isSeller && <NavItem to="/app/seller" icon={<Store className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.seller")}</NavItem>}
        <div className="my-2 border-t border-paper-deep" />
        <NavItem to="/app/library" icon={<Library className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.library")}</NavItem>
        <div className="my-2 border-t border-paper-deep" />
        <NavItem to="/pricing" icon={<Tag className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.pricing")}</NavItem>
        <NavItem to="/app/payments" icon={<CreditCard className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.payments")}</NavItem>
        <NavItem to="/app/organization" icon={<Building2 className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.organization")}</NavItem>
        <NavItem to="/app/profile" icon={<UserIcon className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.profile")}</NavItem>
        {isModerator && <NavItem to="/app/library/moderation" icon={<ShieldCheck className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("lib.moderation")}</NavItem>}
        {isOwner && <NavItem to="/app/admin/finance" icon={<Wallet className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.ownerFinance")}</NavItem>}
        {isOwner && <NavItem to="/app/admin/users" icon={<Users className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.ownerUsers")}</NavItem>}
        {isAdmin && <NavItem to="/app/admin/analytics" icon={<BarChart3 className="h-[18px] w-[18px]" />} onClick={onNavigate}>{t("nav.analytics")}</NavItem>}
        {isAdmin && (
          <a href="/admin/" className="flex items-center gap-3 rounded-ctl px-3 py-2 text-[15px] text-graphite hover:bg-white/60 hover:text-ink">
            <Shield className="h-[18px] w-[18px] text-ink-faint" />
            {t("nav.admin")}
          </a>
        )}
      </nav>
      <div className="mt-auto flex flex-col gap-3">
        <LimitMeter />
        <div className="flex items-center justify-between gap-2 px-1">
          <LanguageSwitch />
          {user && <NotificationBell />}
          {user && (
            <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-ctl px-2 py-1.5 text-sm text-graphite hover:text-ink">
              <LogOut className="h-4 w-4" />
              {t("nav.logout")}
            </button>
          )}
        </div>
        <a href="mailto:support@konstruktiv.kg" className="flex items-center gap-2 px-1 text-2xs text-graphite hover:text-ink">
          <LifeBuoy className="h-3.5 w-3.5" /> support@konstruktiv.kg
        </a>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-paper">
      {/* desktop sidebar; the red rule on its edge is the exercise-book margin */}
      <aside className="fixed inset-y-0 left-0 hidden w-[272px] overflow-y-auto border-r-2 border-margin/70 bg-paper-tint lg:block">
        <Sidebar />
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-paper-deep bg-paper/95 px-4 backdrop-blur lg:hidden">
        <Link to="/app" className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="font-display text-sm font-medium text-ink">{t("app.name")}</span>
        </Link>
        <button type="button" onClick={() => setOpen(true)} aria-label={t("nav.menu")} className="rounded-ctl p-2 text-ink hover:bg-paper-tint">
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[86vw] max-w-[300px] overflow-y-auto border-r-2 border-margin/70 bg-paper-tint">
            <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")} className="absolute right-3 top-4 rounded-ctl p-1.5 text-graphite hover:bg-white">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <main className="lg:pl-[272px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children ?? <Outlet />}</div>
      </main>
    </div>
  );
}
