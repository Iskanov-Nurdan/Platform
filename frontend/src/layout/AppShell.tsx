import { useQuery } from "@tanstack/react-query";
import { BarChart3, Store, Users, Wallet, Building2, CreditCard, Library, ShieldCheck, BookOpen, ClipboardCheck, FileText, GraduationCap, Home, LayoutGrid, LayoutTemplate, LifeBuoy, LogOut, Menu, MessagesSquare, Shield, Sparkles, Tag, User as UserIcon, X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, matchPath, useLocation } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { cx } from "@/ui/cx";
import { confirmLeave } from "@/lib/unsavedGuard";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { LanguageSwitch } from "./LanguageSwitch";

/** One app section. `external` sections live outside the SPA (Django admin) and use a plain link. */
interface NavEntry {
  to: string;
  icon: LucideIcon;
  label: string;
  /** short label for the mobile bottom bar */
  short?: string;
  external?: boolean;
}

/** Sections the mobile bottom bar shows directly; everything else goes into "More". */
const PRIMARY = ["/app", "/app/generators", "/app/documents", "/app/courses"];

/** All sections the current user may open, in sidebar order; each inner array is a divider-separated group. */
function useNavGroups(): NavEntry[][] {
  const { t } = useTranslation();
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const isAdmin = roles.some((r) => r === "admin" || r === "owner");
  const isOwner = roles.includes("owner");
  const isSeller = roles.includes("seller");
  const isModerator = roles.some((r) => ["methodist", "admin", "owner"].includes(r));
  const only = (cond: boolean, e: NavEntry) => (cond ? [e] : []);
  return [
    [
      { to: "/app", icon: Home, label: t("nav.workspace"), short: t("nav.short.home") },
      { to: "/app/generators", icon: Sparkles, label: t("nav.generators"), short: t("nav.short.generators") },
      { to: "/app/documents", icon: FileText, label: t("nav.documents"), short: t("nav.short.documents") },
    ],
    [{ to: "/app/templates", icon: LayoutTemplate, label: t("nav.templates") }],
    [
      { to: "/app/courses", icon: GraduationCap, label: t("nav.courses"), short: t("nav.short.courses") },
      { to: "/app/students", icon: BookOpen, label: t("nav.students") },
      { to: "/app/self-tests", icon: ClipboardCheck, label: t("nav.freeTests") },
      { to: "/app/consultations", icon: MessagesSquare, label: t("nav.consultations") },
      ...only(isSeller, { to: "/app/seller", icon: Store, label: t("nav.seller") }),
    ],
    [{ to: "/app/library", icon: Library, label: t("nav.library") }],
    [
      { to: "/pricing", icon: Tag, label: t("nav.pricing") },
      { to: "/app/payments", icon: CreditCard, label: t("nav.payments") },
      { to: "/app/organization", icon: Building2, label: t("nav.organization") },
      { to: "/app/profile", icon: UserIcon, label: t("nav.profile") },
      ...only(isModerator, { to: "/app/library/moderation", icon: ShieldCheck, label: t("lib.moderation") }),
      ...only(isOwner, { to: "/app/admin/finance", icon: Wallet, label: t("nav.ownerFinance") }),
      ...only(isOwner, { to: "/app/admin/users", icon: Users, label: t("nav.ownerUsers") }),
      ...only(isAdmin, { to: "/app/admin/analytics", icon: BarChart3, label: t("nav.analytics") }),
      ...only(isAdmin, { to: "/admin/", icon: Shield, label: t("nav.admin"), external: true }),
    ],
  ];
}

/** Click handler for nav links: leaving the editor with unsaved edits asks first and cancels if the user stays. */
function useGuardedNav(onDone?: () => void) {
  const { t } = useTranslation();
  return (e: MouseEvent) => {
    if (!confirmLeave(t("editor.leaveWarning"))) return e.preventDefault();
    onDone?.();
  };
}

function NavItem({ entry, onClick }: { entry: NavEntry; onClick?: () => void }) {
  const guard = useGuardedNav(onClick);
  const Icon = entry.icon;
  if (entry.external) {
    return (
      <a href={entry.to} className="flex items-center gap-3 rounded-ctl px-3 py-2 text-[15px] text-ink-soft hover:bg-paper-tint hover:text-ink">
        <span className="opacity-80"><Icon className="h-[18px] w-[18px]" /></span>
        {entry.label}
      </a>
    );
  }
  return (
    <NavLink
      to={entry.to}
      end={entry.to === "/app"}
      onClick={guard}
      className={({ isActive }) =>
        cx(
          "flex items-center gap-3 rounded-ctl px-3 py-2 text-[15px] transition-colors",
          isActive ? "bg-brand-soft font-medium text-brand" : "text-ink-soft hover:bg-paper-tint hover:text-ink",
        )
      }
    >
      <span className="opacity-80"><Icon className="h-[18px] w-[18px]" /></span>
      {entry.label}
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
    <Link to="/pricing" className="block rounded-ctl border border-paper-deep bg-paper-tint px-3 py-2.5 hover:border-brand/30">
      <p className="text-sm font-medium text-ink">{t("limits.left", { count: data.remaining })}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-tint" aria-hidden>
        <div className={cx("h-full rounded-full", data.remaining === 0 ? "bg-margin" : "bg-brand")} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-2xs text-graphite">{t("limits.of", { used: data.used, total })}</p>
    </Link>
  );
}

function LogoutButton() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  return (
    <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-ctl px-2 py-1.5 text-sm text-graphite hover:text-ink">
      <LogOut className="h-4 w-4" />
      {t("nav.logout")}
    </button>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const groups = useNavGroups();
  return (
    <div className="flex min-h-full flex-col gap-5 px-4 py-5">
      <Link to="/app" onClick={onNavigate} className="flex items-center gap-2.5 px-2">
        <img src="/favicon.svg" alt="" className="h-8 w-8" />
        <span className="font-display text-[15px] font-semibold leading-tight text-ink">{t("app.name")}</span>
      </Link>
      <nav aria-label={t("nav.menu")} className="flex flex-col gap-0.5">
        {groups.map((group, i) => (
          <div key={i} className={cx("flex flex-col gap-0.5", i > 0 && "mt-2 border-t border-paper-deep pt-2")}>
            {group.map((entry) => <NavItem key={entry.to} entry={entry} onClick={onNavigate} />)}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-3">
        <LimitMeter />
        <div className="flex items-center justify-between gap-2 px-1">
          <LanguageSwitch />
          {user && <NotificationBell />}
          {user && <LogoutButton />}
        </div>
        <a href="mailto:support@konstruktiv.kg" className="flex items-center gap-2 px-1 text-2xs text-graphite hover:text-ink">
          <LifeBuoy className="h-3.5 w-3.5" /> support@konstruktiv.kg
        </a>
      </div>
    </div>
  );
}

/** Phones (< 768px): fixed dark bottom bar with four main sections and a "More" bottom sheet for the rest. */
function MobileBottomNav() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const close = () => setMoreOpen(false);
  const guard = useGuardedNav(close);

  const all = useNavGroups().flat();
  const primary = PRIMARY.map((to) => all.find((e) => e.to === to)!).filter(Boolean);
  const rest = all.filter((e) => !PRIMARY.includes(e.to));
  const onPrimary = primary.some((e) => matchPath({ path: e.to, end: e.to === "/app" }, pathname));

  // close on route change (back button, links inside the page) and on Escape; lock page scroll while open
  useEffect(close, [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const tab = "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[10.5px] font-medium leading-none tracking-tight transition-colors";
  const indicator = <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-brand" aria-hidden />;

  return (
    <div className="md:hidden">
      {/* backdrop */}
      <div
        onClick={close}
        aria-hidden
        className={cx("fixed inset-0 z-40 bg-ink/40 transition-opacity duration-300", moreOpen ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      {/* "More" bottom sheet: slides up from behind the bar */}
      <div
        id="mobile-more-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("nav.more")}
        aria-hidden={!moreOpen}
        // React 18 has no typed `inert`; an empty string renders the attribute, undefined removes it
        {...({ inert: moreOpen ? undefined : "" } as object)}
        className={cx(
          "fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-40 max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-t-2xl bg-white shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.35)]",
          "transition-[transform,opacity,visibility] duration-300 ease-out",
          moreOpen ? "visible translate-y-0 opacity-100" : "invisible translate-y-full opacity-0",
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-paper-deep" aria-hidden />
        <nav aria-label={t("nav.more")} className="grid grid-cols-3 gap-1 p-3 min-[380px]:grid-cols-4">
          {rest.map((entry) => {
            const Icon = entry.icon;
            const cls = (active: boolean) =>
              cx(
                "flex flex-col items-center gap-1.5 rounded-panel px-1 py-3 text-center text-[12px] leading-tight transition-colors",
                active ? "bg-brand-soft font-medium text-brand" : "text-ink-soft active:bg-paper-tint",
              );
            const body = (
              <>
                <Icon className="h-[22px] w-[22px]" />
                <span className="line-clamp-2 break-words">{entry.label}</span>
              </>
            );
            return entry.external ? (
              <a key={entry.to} href={entry.to} onClick={close} className={cls(false)}>{body}</a>
            ) : (
              <NavLink key={entry.to} to={entry.to} onClick={guard} className={({ isActive }) => cls(isActive)}>{body}</NavLink>
            );
          })}
        </nav>
        <div className="flex flex-col gap-3 border-t border-paper-deep p-4">
          <LimitMeter />
          <div className="flex items-center justify-between gap-2">
            <LanguageSwitch />
            {user && <NotificationBell />}
            {user && <LogoutButton />}
          </div>
        </div>
      </div>

      {/* the bar itself */}
      <nav
        aria-label={t("nav.menu")}
        className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-ink pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch">
          {primary.map((entry) => {
            const Icon = entry.icon;
            return (
              <NavLink
                key={entry.to}
                to={entry.to}
                end={entry.to === "/app"}
                onClick={guard}
                className={({ isActive }) => cx(tab, isActive && !moreOpen ? "text-white" : "text-slate-400 active:text-slate-200")}
              >
                {({ isActive }) => (
                  <>
                    {isActive && !moreOpen && indicator}
                    <Icon className="h-[22px] w-[22px]" aria-hidden />
                    <span className="max-w-full truncate">{entry.short ?? entry.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-sheet"
            className={cx(tab, moreOpen || !onPrimary ? "text-white" : "text-slate-400 active:text-slate-200")}
          >
            {(moreOpen || !onPrimary) && indicator}
            {moreOpen ? <X className="h-[22px] w-[22px]" aria-hidden /> : <LayoutGrid className="h-[22px] w-[22px]" aria-hidden />}
            <span>{t("nav.more")}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export function AppShell({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-paper-tint">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-[272px] overflow-y-auto border-r border-paper-deep bg-white lg:block">
        <Sidebar />
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-paper-deep bg-white/95 px-4 backdrop-blur lg:hidden">
        <Link to="/app" className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="font-display text-sm font-medium text-ink">{t("app.name")}</span>
        </Link>
        {/* tablets keep the drawer; phones use the bottom bar instead */}
        <button type="button" onClick={() => setOpen(true)} aria-label={t("nav.menu")} className="hidden rounded-ctl p-2 text-ink hover:bg-paper-tint md:inline-flex">
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[86vw] max-w-[300px] overflow-y-auto border-r border-paper-deep bg-white">
            <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")} className="absolute right-3 top-4 rounded-ctl p-1.5 text-graphite hover:bg-paper-tint">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <main className="pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pb-0 lg:pl-[272px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children ?? <Outlet />}</div>
      </main>
      <MobileBottomNav />
    </div>
  );
}
