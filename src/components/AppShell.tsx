"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, ArrowLeftRight, Map, ShieldCheck, Fingerprint,
  FileText, FileSpreadsheet, UserCog, KeyRound, ScrollText, Settings, BookOpen,
  PanelLeftClose, PanelLeftOpen, ChevronUp, ChevronDown, Menu, X, LogOut, CircleUserRound, Languages,
} from "lucide-react";
import { MENUS, MENU_GROUPS, GROUP_KEYS, hasPerm, type PermMap } from "@/lib/menus";
import type { Lang } from "@/lib/i18n";
import type { SessionUser } from "@/lib/types";
import { PermProvider } from "@/components/perm";
import { LangProvider, useI18n } from "@/components/lang";
import { cn } from "@/components/ui";

const ICONS: Record<string, ReactNode> = {
  dashboard: <LayoutDashboard className="h-[18px] w-[18px]" />,
  voters: <Users className="h-[18px] w-[18px]" />,
  transfers: <ArrowLeftRight className="h-[18px] w-[18px]" />,
  constituencies: <Map className="h-[18px] w-[18px]" />,
  verification: <ShieldCheck className="h-[18px] w-[18px]" />,
  biometrics: <Fingerprint className="h-[18px] w-[18px]" />,
  report: <FileText className="h-[18px] w-[18px]" />,
  excel: <FileSpreadsheet className="h-[18px] w-[18px]" />,
  users: <UserCog className="h-[18px] w-[18px]" />,
  roles: <KeyRound className="h-[18px] w-[18px]" />,
  audit: <ScrollText className="h-[18px] w-[18px]" />,
  settings: <Settings className="h-[18px] w-[18px]" />,
  docs: <BookOpen className="h-[18px] w-[18px]" />,
};

function Shell({ user, perms, orgName, children }: { user: SessionUser; perms: PermMap; orgName: string; children: ReactNode }) {
  const pathname = usePathname();
  const { lang, t, setLang } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setCollapsed(localStorage.getItem("pv-sidebar-collapsed") === "1");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem("pv-sidebar-collapsed", c ? "0" : "1");
      return !c;
    });
  };

  const scrollNav = (dir: 1 | -1) => navRef.current?.scrollBy({ top: dir * 260, behavior: "smooth" });

  const activeMenu = MENUS.find((m) => pathname === m.href || pathname.startsWith(`${m.href}/`));
  const initials = user.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const menuLabel = (m: (typeof MENUS)[number]) => (lang === "ur" ? m.labelUr : m.label);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  const sidebar = (
    <aside
      className={cn(
        "flex h-full flex-col bg-brand-900 text-brand-100 transition-[width] duration-200",
        collapsed ? "w-[76px]" : "w-[264px]",
      )}
    >
      <div className="flex items-center gap-2.5 border-b border-brand-800 px-4 py-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Paradise VoteRoll logo" className="h-9 w-9 shrink-0 rounded-lg" />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-extrabold tracking-tight text-white">{t("app.name")}</div>
            <div className="truncate text-[10px] uppercase tracking-widest text-gold-400">{t("app.tagline")}</div>
          </div>
        )}
        <button
          onClick={toggleCollapsed}
          className="hidden rounded-lg p-1.5 text-brand-300 hover:bg-brand-800 hover:text-white lg:block"
          title={collapsed ? t("shell.expand") : t("shell.collapse")}
          aria-label={collapsed ? t("shell.expand") : t("shell.collapse")}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4 rtl:rotate-180" /> : <PanelLeftClose className="h-4 w-4 rtl:rotate-180" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-brand-300 hover:bg-brand-800 hover:text-white lg:hidden"
          aria-label={t("shell.closeMenu")}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav ref={navRef} className="dark-scroll flex-1 overflow-y-auto px-2.5 py-3" aria-label={t("shell.openMenu")}>
        {MENU_GROUPS.map((group) => {
          const items = MENUS.filter((m) => m.group === group && hasPerm(perms, m.key, "view"));
          if (!items.length) return null;
          return (
            <div key={group} className="mb-3">
              {collapsed ? (
                <div className="mx-2 mb-2 border-t border-brand-800" />
              ) : (
                <div className="mb-1 px-2 text-[10px] font-bold uppercase tracking-widest text-brand-400">{t(GROUP_KEYS[group])}</div>
              )}
              <ul className="space-y-0.5">
                {items.map((m) => {
                  const active = pathname === m.href || pathname.startsWith(`${m.href}/`);
                  return (
                    <li key={m.key}>
                      <Link
                        href={m.href}
                        title={collapsed ? menuLabel(m) : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                          active
                            ? "bg-brand-700 text-white shadow-sm ring-1 ring-brand-600"
                            : "text-brand-200 hover:bg-brand-800 hover:text-white",
                          collapsed && "justify-center px-0",
                        )}
                      >
                        <span className={cn(active ? "text-gold-400" : "text-brand-300")}>{ICONS[m.icon]}</span>
                        {!collapsed && <span className="truncate">{menuLabel(m)}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="flex items-center justify-between gap-1 border-t border-brand-800 px-3 py-2.5">
        {!collapsed && <span className="text-[10px] text-brand-400">v1.1.0 · {t("shell.secure")}</span>}
        <div className={cn("flex items-center gap-1", collapsed && "mx-auto")}>
          <button onClick={() => scrollNav(-1)} className="rounded-lg p-1.5 text-brand-300 hover:bg-brand-800 hover:text-white" title={t("shell.scrollUp")} aria-label={t("shell.scrollUp")}>
            <ChevronUp className="h-4 w-4" />
          </button>
          <button onClick={() => scrollNav(1)} className="rounded-lg p-1.5 text-brand-300 hover:bg-brand-800 hover:text-white" title={t("shell.scrollDown")} aria-label={t("shell.scrollDown")}>
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <PermProvider user={user} perms={perms}>
      <div className="flex h-screen overflow-hidden">
        <div className="hidden shrink-0 lg:block">{sidebar}</div>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-brand-950/60" onClick={() => setMobileOpen(false)} />
            <div className="absolute inset-y-0 start-0 shadow-2xl">{sidebar}</div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label={t("shell.openMenu")}>
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-brand-900">{activeMenu ? menuLabel(activeMenu) : t("app.name")}</div>
                <div className="hidden truncate text-[11px] text-slate-400 sm:block">{orgName}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {/* Language switcher */}
              <button
                onClick={() => setLang(lang === "en" ? "ur" : "en")}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:border-brand-400 hover:text-brand-700"
                title={t("c.language")}
                aria-label={t("c.language")}
              >
                <Languages className="h-4 w-4 text-gold-500" />
                {lang === "en" ? "اردو" : "English"}
              </button>
              <div className="hidden items-center gap-2.5 sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{initials}</span>
                <div className="leading-tight">
                  <div className="text-xs font-bold text-slate-800">{user.fullName}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-gold-600">{user.roleName}</div>
                </div>
              </div>
              <Link href="/account" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700" title={t("app.myAccount")} aria-label={t("app.myAccount")}>
                <CircleUserRound className="h-5 w-5" />
              </Link>
              <button onClick={logout} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600" title={t("app.signOut")} aria-label={t("app.signOut")}>
                <LogOut className="h-5 w-5 rtl:rotate-180" />
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1440px] p-4 lg:p-6">{children}</div>
          </main>
        </div>
      </div>
    </PermProvider>
  );
}

export default function AppShell({ user, perms, orgName, lang, children }: { user: SessionUser; perms: PermMap; orgName: string; lang: Lang; children: ReactNode }) {
  return (
    <LangProvider lang={lang}>
      <Shell user={user} perms={perms} orgName={orgName}>{children}</Shell>
    </LangProvider>
  );
}
