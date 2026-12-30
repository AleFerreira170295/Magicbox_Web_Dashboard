"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cable, History } from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";
import { useLanguage } from "@/features/i18n/i18n-context";
import { cn } from "@/lib/utils";

const messages = {
  es: { history: "Envíos recibidos", cable: "Sincronizar por cable" },
  en: { history: "Received uploads", cable: "Sync by cable" },
  pt: { history: "Envios recebidos", cable: "Sincronizar por cabo" },
};

const cableRoles = new Set(["teacher", "director", "researcher", "family", "admin", "institution-admin", "government-viewer"]);

export function SyncNavigation() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { language } = useLanguage();
  const t = messages[language];
  const canUseCableSync = user?.roles.some((role) => cableRoles.has(role)) || false;

  return (
    // Selector de dos pestañas (historial / por cable), al estilo del portal:
    // una píldora compacta en lugar de una tarjeta a todo el ancho.
    <nav aria-label="Navegación de sincronizaciones" className="inline-flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-border/70 bg-card p-1 shadow-[0_6px_18px_rgba(31,42,55,0.05)]">
      <Link
        href="/syncs"
        aria-current={pathname === "/syncs" ? "page" : undefined}
        className={cn(tabClass(pathname === "/syncs"))}
      >
        <History className="size-4" />
        {t.history}
      </Link>
      {canUseCableSync ? (
        <Link
          href="/syncs/cable"
          aria-current={pathname.startsWith("/syncs/cable") ? "page" : undefined}
          className={cn(tabClass(pathname.startsWith("/syncs/cable")))}
        >
          <Cable className="size-4" />
          {t.cable}
        </Link>
      ) : null}
    </nav>
  );
}

function tabClass(active: boolean) {
  return cn(
    "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
    active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary hover:text-primary",
  );
}
