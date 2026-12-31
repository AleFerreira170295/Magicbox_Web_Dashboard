"use client";

import type { ComponentType, ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { statTone } from "@/lib/stat-tone";
import { cn } from "@/lib/utils";

/*
 * Piezas comunes de los listados del admin: tarjetas de resumen compactas,
 * barra de filtros única, estados en una sola línea, fechas legibles y la
 * tarjeta de tabla con paginación al pie.
 */

// ---------------------------------------------------------------- resumen

export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-4", className)}>{children}</div>;
}

export function StatTile({
  label,
  value,
  icon: Icon,
  hint,
  onSelect,
  isActive = false,
}: {
  label: string;
  value: string | number;
  icon: ComponentType<{ className?: string }>;
  hint?: string;
  onSelect?: () => void;
  isActive?: boolean;
}) {
  const body = (
    <>
      <div data-mb-stat-icon className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-2xl font-bold leading-tight tracking-tight text-foreground tabular-nums">{value}</p>
        {hint ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </>
  );
  const base = cn(
    "soft-panel mb-stat-tile relative flex w-full items-center gap-3.5 overflow-hidden rounded-2xl border border-border/80 bg-card px-4 py-3.5 text-left",
    isActive && "border-primary/50 ring-2 ring-primary/15",
  );
  if (onSelect) {
    return (
      <button type="button" data-mb-stat={statTone(Icon)} onClick={onSelect} aria-pressed={isActive}
        className={cn(base, "transition hover:border-primary/40 hover:shadow-[0_8px_24px_rgba(31,42,55,0.08)]")}>
        {body}
      </button>
    );
  }
  return <div data-mb-stat={statTone(Icon)} className={base}>{body}</div>;
}

// ---------------------------------------------------------------- estados

export type PillTone = "neutral" | "info" | "success" | "warning" | "danger";

const pillTones: Record<PillTone, string> = {
  neutral: "bg-slate-100 text-slate-700",
  info: "bg-sky-100 text-sky-800",
  success: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-rose-100 text-rose-800",
};
const dotTones: Record<PillTone, string> = {
  neutral: "bg-slate-400",
  info: "bg-sky-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
};

export function StatusPill({ tone = "neutral", children, dot = true, title }: { tone?: PillTone; children: ReactNode; dot?: boolean; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", pillTones[tone])}>
      {dot ? <span className={cn("size-1.5 rounded-full", dotTones[tone])} /> : null}
      {children}
    </span>
  );
}

const accessText: Record<AppLanguage, { own: string; institution: string; shared: string; unassigned: string; personal: string }> = {
  es: { own: "Mis cajas", institution: "Mi institución", shared: "Compartida", unassigned: "Sin asignar", personal: "Mi historial" },
  en: { own: "My boxes", institution: "My institution", shared: "Shared", unassigned: "Unassigned", personal: "My history" },
  pt: { own: "Minhas caixas", institution: "Minha instituição", shared: "Compartilhada", unassigned: "Sem atribuição", personal: "Meu histórico" },
};

/** Traduce la relación de acceso interna a una etiqueta corta y un tono. */
export function accessView(relation: string | null | undefined, language: AppLanguage): { label: string; tone: PillTone } {
  const r = (relation || "").toLowerCase();
  const t = accessText[language];
  if (r.includes("historial") || r.includes("personal")) return { label: t.personal, tone: "neutral" };
  if (r.includes("mis ") || r.includes("my ") || r.includes("meus") || r.includes("minhas")) return { label: t.own, tone: "success" };
  if (r.includes("instituc") || r.includes("institution") || r.includes("institui")) return { label: t.institution, tone: "info" };
  if (r.includes("compart") || r.includes("shared")) return { label: t.shared, tone: "neutral" };
  return { label: t.unassigned, tone: "warning" };
}

const deviceStatusText: Record<AppLanguage, Record<string, string>> = {
  es: { online: "En línea", idle: "En reposo", charging: "Cargando", offline: "Sin conexión", error: "Con error", syncing: "Sincronizando", none: "Sin datos" },
  en: { online: "Online", idle: "Idle", charging: "Charging", offline: "Offline", error: "Error", syncing: "Syncing", none: "No data" },
  pt: { online: "On-line", idle: "Em repouso", charging: "Carregando", offline: "Sem conexão", error: "Com erro", syncing: "Sincronizando", none: "Sem dados" },
};

export function deviceStatusView(status: string | null | undefined, language: AppLanguage): { label: string; tone: PillTone } {
  const s = (status || "").toLowerCase().trim();
  const t = deviceStatusText[language];
  if (s === "online" || s === "connected" || s === "active") return { label: t.online, tone: "success" };
  if (s === "charging") return { label: t.charging, tone: "info" };
  if (s === "idle" || s === "standby") return { label: t.idle, tone: "neutral" };
  if (s === "syncing") return { label: t.syncing, tone: "info" };
  if (s === "offline" || s === "disconnected") return { label: t.offline, tone: "neutral" };
  if (s.includes("error") || s === "failed") return { label: t.error, tone: "danger" };
  return { label: t.none, tone: "neutral" };
}

const roleText: Record<AppLanguage, Record<string, string>> = {
  es: { admin: "Administrador", superadmin: "Administrador", teacher: "Docente", director: "Dirección", "institution-admin": "Admin. de institución", institution_admin: "Admin. de institución", family: "Familia", researcher: "Investigador", student: "Estudiante", government: "Gobierno" },
  en: { admin: "Administrator", superadmin: "Administrator", teacher: "Teacher", director: "Principal", "institution-admin": "Institution admin", institution_admin: "Institution admin", family: "Family", researcher: "Researcher", student: "Student", government: "Government" },
  pt: { admin: "Administrador", superadmin: "Administrador", teacher: "Professor", director: "Direção", "institution-admin": "Admin. da instituição", institution_admin: "Admin. da instituição", family: "Família", researcher: "Pesquisador", student: "Estudante", government: "Governo" },
};

export function roleLabel(role: string, language: AppLanguage) {
  return roleText[language][role.toLowerCase()] || role;
}

// ---------------------------------------------------------------- fechas

const locales: Record<AppLanguage, string> = { es: "es-UY", en: "en-US", pt: "pt-BR" };

export function formatListDate(value: string | null | undefined, language: AppLanguage, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  const d = new Intl.DateTimeFormat(locales[language], { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(date).replace(".", "");
  if (!withTime) return d;
  const h = new Intl.DateTimeFormat(locales[language], { hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
  return `${d} · ${h}`;
}

export function DateCell({ value, withTime = true }: { value?: string | null; withTime?: boolean }) {
  const { language } = useLanguage();
  return <span className="whitespace-nowrap tabular-nums text-foreground/85">{formatListDate(value, language, withTime)}</span>;
}

// ---------------------------------------------------------------- celdas

export function NameCell({ title, subtitle, leading }: { title: ReactNode; subtitle?: ReactNode; leading?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {leading}
      <div className="min-w-0">
        <p className="truncate font-semibold text-foreground">{title}</p>
        {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
    </div>
  );
}

export function Initials({ text, icon: Icon }: { text?: string; icon?: ComponentType<{ className?: string }> }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
      {Icon ? <Icon className="size-4" /> : text}
    </span>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

// ---------------------------------------------------------------- filtros

const toolbarText: Record<AppLanguage, { clear: string; results: (n: number, total: number, noun: string) => string }> = {
  es: { clear: "Limpiar filtros", results: (n, total, noun) => (n === total ? `${total} ${noun}` : `${n} de ${total} ${noun}`) },
  en: { clear: "Clear filters", results: (n, total, noun) => (n === total ? `${total} ${noun}` : `${n} of ${total} ${noun}`) },
  pt: { clear: "Limpar filtros", results: (n, total, noun) => (n === total ? `${total} ${noun}` : `${n} de ${total} ${noun}`) },
};

export function ToolbarSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  disabled?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-10 min-w-0 rounded-xl border border-input bg-white px-3 text-sm text-foreground disabled:opacity-60"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

/**
 * Barra de filtros única arriba de la tabla: búsqueda, selectores y,
 * cuando hay filtros activos, un botón para limpiarlos.
 */
export function ListToolbar({
  query,
  onQuery,
  placeholder,
  children,
  activeCount = 0,
  onClear,
  extra,
}: {
  query?: string;
  onQuery?: (value: string) => void;
  placeholder?: string;
  children?: ReactNode;
  activeCount?: number;
  onClear?: () => void;
  extra?: ReactNode;
}) {
  const { language } = useLanguage();
  return (
    <Card className="border-border/80 bg-card p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        {onQuery ? (
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="sr-only">{placeholder}</span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query || ""} onChange={(event) => onQuery(event.target.value)} placeholder={placeholder} className="h-10 rounded-xl pl-9" />
            </div>
          </label>
        ) : null}
        {children ? <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:flex lg:flex-none lg:[&>*]:w-48">{children}</div> : null}
        {activeCount > 0 && onClear ? (
          <button type="button" onClick={onClear} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-primary transition hover:bg-primary/8">
            <X className="size-4" />
            {toolbarText[language].clear}
          </button>
        ) : null}
      </div>
      {extra ? <div className="mt-3 border-t border-border/60 pt-3">{extra}</div> : null}
    </Card>
  );
}

/** Pestañas compactas para cortes rápidos (ej. "Todos · Sin asignar"). */
export function QuickFilters<T extends string>({ value, onChange, options }: { value: T; onChange: (value: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button key={option.value} type="button" role="tab" aria-selected={active} onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-medium transition",
              active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white text-foreground hover:border-primary/40",
            )}>
            {option.label}
            {option.count != null ? <span className={cn("tabular-nums text-xs", active ? "text-primary-foreground/80" : "text-muted-foreground")}>{option.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function resultsText(language: AppLanguage, n: number, total: number, noun: string) {
  return toolbarText[language].results(n, total, noun);
}

// ---------------------------------------------------------------- tabla

export function ListCard({ title, count, actions, children, footer }: { title: ReactNode; count?: ReactNode; actions?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <Card className="overflow-hidden border-border/80 bg-card p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
        <div className="flex min-w-0 items-baseline gap-3">
          <h2 className="text-base font-bold text-foreground">{title}</h2>
          {count ? <span className="text-sm text-muted-foreground" aria-live="polite">{count}</span> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className="overflow-x-auto">{children}</div>
      {footer ? <div className="border-t border-border/70 px-5 py-3">{footer}</div> : null}
    </Card>
  );
}
