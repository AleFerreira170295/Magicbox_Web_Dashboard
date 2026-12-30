"use client";

import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Building2,
  Cable,
  ClipboardCheck,
  Database,
  KeyRound,
  LifeBuoy,
  LogOut,
  Settings,
  ShieldAlert,
  Sparkles,
  Smartphone,
  UserRound,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { AuthGuard } from "@/components/auth-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { canAccessPermissionsModule, canReadFeature, canReadFeatureOrOwnedHome } from "@/features/auth/permission-contract";
import { useLanguage } from "@/features/i18n/i18n-context";
import { LanguageSwitcher } from "@/features/i18n/language-switcher";
import type { AppRole } from "@/features/auth/types";
import { completeTutorial, hasCompletedTutorial } from "@/features/tutorial/storage";
import { WebOnboardingTour } from "@/features/tutorial/web-onboarding-tour";
import { HelpButton, useHelpCopy } from "@/features/help/help-components";
import { HelpAssistant } from "@/features/help/help-assistant";
import { GlobalSearch } from "@/components/global-search";
import { HELP_CENTER_PATH } from "@/features/help/guides";
import { cn } from "@/lib/utils";

type NavigationRole = AppRole;
type NavigationSection = "summary" | "operation" | "governance" | "technical";

type NavigationItem = {
  href: string;
  label: string;
  summary: string;
  section: NavigationSection;
  icon: ComponentType<{ className?: string }>;
  roles: NavigationRole[];
  isVisible?: (user: { roles?: string[]; permissions?: string[]; userType?: string | null } | null | undefined) => boolean;
};

const navigationSections: NavigationSection[] = ["summary", "operation", "governance", "technical"];

function getExperienceMeta(
  user: { roles?: string[]; permissions?: string[] } | null | undefined,
  experienceMeta: ReturnType<typeof useLanguage>["t"]["appShell"]["experienceMeta"],
) {
  if (user?.roles?.includes("government-viewer")) return experienceMeta.government;
  if (user?.roles?.includes("researcher")) return experienceMeta.researcher;
  if (user?.roles?.includes("family")) return experienceMeta.family;
  if (user?.roles?.includes("teacher")) return experienceMeta.teacher;
  if (user?.roles?.includes("institution-admin") || user?.roles?.includes("director")) return experienceMeta.institution;
  if (user?.roles?.includes("admin")) return experienceMeta.platform;
  return experienceMeta.fallback;
}

function buildNavigation(t: ReturnType<typeof useLanguage>["t"]): NavigationItem[] {
  return [
  {
    href: "/profile",
    label: t.appShell.navigation.profile.label,
    summary: t.appShell.navigation.profile.summary,
    section: "summary",
    icon: UserRound,
    roles: ["teacher", "director", "researcher", "family", "admin", "institution-admin", "government-viewer"] satisfies NavigationRole[],
  },
  {
    href: "/dashboard",
    label: t.appShell.navigation.dashboard.label,
    summary: t.appShell.navigation.dashboard.summary,
    section: "summary",
    icon: BarChart3,
    roles: ["teacher", "director", "researcher", "family", "admin", "institution-admin", "government-viewer"] satisfies NavigationRole[],
  },
  {
    href: "/territorial-alerts",
    label: t.appShell.navigation.territorialAlerts.label,
    summary: t.appShell.navigation.territorialAlerts.summary,
    section: "summary",
    icon: ShieldAlert,
    roles: ["government-viewer"] satisfies NavigationRole[],
  },
  {
    href: "/territorial-overview",
    label: t.appShell.navigation.territorialOverview.label,
    summary: t.appShell.navigation.territorialOverview.summary,
    section: "summary",
    icon: Building2,
    roles: ["government-viewer"] satisfies NavigationRole[],
  },
  {
    href: "/devices",
    label: t.appShell.navigation.devices.label,
    summary: t.appShell.navigation.devices.summary,
    section: "operation",
    icon: Smartphone,
    isVisible: (user) => canReadFeatureOrOwnedHome(user, "ble_device"),
    roles: ["teacher", "director", "admin", "institution-admin", "family"] satisfies NavigationRole[],
  },
  {
    href: "/games",
    label: t.appShell.navigation.games.label,
    summary: t.appShell.navigation.games.summary,
    section: "operation",
    icon: Database,
    isVisible: (user) => canReadFeatureOrOwnedHome(user, "game_data"),
    roles: ["teacher", "director", "researcher", "family", "admin", "institution-admin"] satisfies NavigationRole[],
  },
  {
    href: "/evaluations",
    label: t.appShell.navigation.evaluations.label,
    summary: t.appShell.navigation.evaluations.summary,
    section: "operation",
    icon: ClipboardCheck,
    isVisible: (user) => canReadFeature(user, "evaluation"),
    roles: ["teacher", "director", "researcher", "admin", "institution-admin"] satisfies NavigationRole[],
  },
  {
    href: "/syncs",
    label: t.appShell.navigation.syncs.label,
    summary: t.appShell.navigation.syncs.summary,
    section: "operation",
    icon: Cable,
    isVisible: (user) => canReadFeatureOrOwnedHome(user, "ble_device"),
    roles: ["teacher", "director", "researcher", "family", "admin", "institution-admin", "government-viewer"] satisfies NavigationRole[],
  },
  {
    href: "/users",
    label: t.appShell.navigation.users.label,
    summary: t.appShell.navigation.users.summary,
    section: "governance",
    icon: Users,
    isVisible: (user) => canReadFeature(user, "user"),
    roles: ["admin", "institution-admin", "family"] satisfies NavigationRole[],
  },
  {
    href: "/institutions",
    label: t.appShell.navigation.institutions.label,
    summary: t.appShell.navigation.institutions.summary,
    section: "governance",
    icon: Building2,
    isVisible: (user) => canReadFeature(user, "educational_center"),
    roles: ["admin", "institution-admin", "director"] satisfies NavigationRole[],
  },
  {
    href: "/profiles",
    label: t.appShell.navigation.profiles.label,
    summary: t.appShell.navigation.profiles.summary,
    section: "governance",
    icon: UserRound,
    isVisible: (user) => canReadFeature(user, "user"),
    roles: ["admin", "institution-admin", "director"] satisfies NavigationRole[],
  },
  {
    href: "/permissions",
    label: t.appShell.navigation.permissions.label,
    summary: t.appShell.navigation.permissions.summary,
    section: "governance",
    icon: KeyRound,
    roles: ["admin", "institution-admin"] satisfies NavigationRole[],
    isVisible: (user) => canAccessPermissionsModule(user),
  },
  {
    href: "/health",
    label: t.appShell.navigation.health.label,
    summary: t.appShell.navigation.health.summary,
    section: "technical",
    icon: Activity,
    roles: ["admin"] satisfies NavigationRole[],
  },
  {
    href: "/settings",
    label: t.appShell.navigation.settings.label,
    summary: t.appShell.navigation.settings.summary,
    section: "technical",
    icon: Settings,
    roles: ["admin"] satisfies NavigationRole[],
  },
  ];
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { h } = useHelpCopy();
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const experienceMeta = getExperienceMeta(user, t.appShell.experienceMeta);
  const navigation = useMemo(() => buildNavigation(t), [t]);
  const hasTutorialPending = Boolean(user?.id && !hasCompletedTutorial(user.id));
  const tutorialVisible = isTutorialOpen;

  const visibleNavigation = useMemo(
    () =>
      navigation.filter((item) => {
        if (item.isVisible) return item.isVisible(user);
        return item.roles.some((role) => user?.roles.includes(role));
      }),
    [navigation, user],
  );

  const groupedNavigation = useMemo(
    () =>
      navigationSections
        .map((section) => ({
          section,
          items: visibleNavigation.filter((item) => item.section === section),
        }))
        .filter((group) => group.items.length > 0),
    [visibleNavigation],
  );

  const searchScreens = useMemo(
    () => visibleNavigation.map((item) => ({ href: item.href, label: item.label, summary: item.summary })),
    [visibleNavigation],
  );

  const currentItem = useMemo(
    () =>
      visibleNavigation
        .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
        .sort((left, right) => right.href.length - left.href.length)[0] ??
      visibleNavigation[0] ??
      null,
    [pathname, visibleNavigation],
  );

  function finishTutorial() {
    if (user?.id) {
      completeTutorial(user.id);
    }
    setIsTutorialOpen(false);
  }

  const initials = (user?.fullName || user?.email || "M").trim().charAt(0).toUpperCase();
  const roleLabel = user?.roles?.length ? (t.appShell.roleLabels[user.roles[0]] ?? user.roles[0]) : null;

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-background">
        {tutorialVisible ? <WebOnboardingTour user={user} onSkip={finishTutorial} onComplete={finishTutorial} /> : null}

        <div className="grid min-h-screen xl:grid-cols-[248px_minmax(0,1fr)]">
          {/* Menú lateral DS 2.0: igual que el portal de gestión. */}
          <aside className="hidden border-r border-border bg-sidebar text-sidebar-foreground xl:block">
            <div className="sticky top-0 flex h-screen flex-col px-3 py-5">
              <Link href="/dashboard" className="flex items-center gap-2.5 px-2" aria-label="MagicBox">
                <BrandLogo variant="icon" className="w-8" />
                <BrandLogo className="w-[104px]" />
                {roleLabel ? (
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">{roleLabel}</span>
                ) : null}
              </Link>

              <nav className="mt-7 flex-1 space-y-5 overflow-y-auto" aria-label={t.appShell.desktopTitle}>
                {groupedNavigation.map((group) => (
                  <div key={group.section}>
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t.appShell.sections[group.section]}</p>
                    <div className="mt-1.5 space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex min-h-10 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors duration-150",
                              active
                                ? "bg-secondary text-primary"
                                : "text-foreground/80 hover:bg-muted hover:text-foreground",
                            )}
                          >
                            <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-muted-foreground")} />
                            <span className="min-w-0 truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              <button
                type="button"
                onClick={() => setIsTutorialOpen(true)}
                className="mt-4 flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium text-foreground/80 transition-colors hover:bg-muted"
              >
                <Sparkles className="size-[18px] text-primary" />
                <span className="flex-1">{hasTutorialPending ? t.appShell.viewTutorial : t.appShell.reopenTutorial}</span>
                {hasTutorialPending ? <Badge>{t.appShell.newBadge}</Badge> : null}
              </button>

              <Link
                href={HELP_CENTER_PATH}
                className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium text-foreground/80 transition-colors hover:bg-muted"
              >
                <LifeBuoy className="size-[18px] text-primary" />
                <span className="flex-1">{h.helpCenter}</span>
              </Link>

              <div className="mt-3 flex items-center gap-3 border-t border-border px-2 pt-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--mb-violet-bg)] text-sm font-semibold text-[var(--mb-violet-ink)]">
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{user?.fullName || user?.email}</p>
                  <p className="truncate text-xs text-muted-foreground">{experienceMeta.title}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t.appShell.logout}
                  title={t.appShell.logout}
                  className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <LogOut className="size-4" />
                </button>
              </div>
            </div>
          </aside>

          <div className="flex min-h-screen min-w-0 flex-col">
            {/* Escritorio: ayuda de la pantalla e idioma. El título lo pone cada pantalla. */}
            <div className="container-shell hidden items-center justify-end gap-2 pt-5 xl:flex">
              <div className="mr-auto"><GlobalSearch screens={searchScreens} /></div>
              <HelpButton />
              <LanguageSwitcher className="rounded-xl border border-border bg-white px-3 py-1.5" />
            </div>

            {/* Celular y tablet: barra con marca, pantalla actual y menú en fila. */}
            <header data-mb-sticky-header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-md xl:hidden">
              <div className="container-shell flex items-center justify-between gap-3 py-3">
                <Link href="/dashboard" className="flex min-w-0 items-center gap-2" aria-label="MagicBox">
                  <BrandLogo variant="icon" className="w-8" />
                  <h2 className="truncate text-base font-semibold text-foreground">{currentItem?.label || "MagicBox"}</h2>
                </Link>
                <div className="flex items-center gap-2">
                  <GlobalSearch screens={searchScreens} compact />
                  <HelpButton compact />
                  <LanguageSwitcher className="rounded-xl border border-border bg-white px-2.5 py-1.5" />
                  <Button type="button" variant="outline" size="sm" onClick={handleLogout} aria-label={t.appShell.logout}>
                    <LogOut className="size-4" />
                  </Button>
                </div>
              </div>
              <div className="container-shell flex gap-2 overflow-x-auto pb-3">
                {visibleNavigation.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium whitespace-nowrap",
                        active ? "border-transparent bg-secondary text-primary" : "border-border bg-white text-foreground/80",
                      )}
                    >
                      <Icon className="size-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </header>

            <main className="container-shell min-w-0 flex-1 py-6 lg:py-8">{children}</main>
            <HelpAssistant />
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
