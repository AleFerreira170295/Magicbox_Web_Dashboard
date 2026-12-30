"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, CirclePlay, Clock3, LifeBuoy, Search, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useAuth } from "@/features/auth/auth-context";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { LanguageSwitcher } from "@/features/i18n/language-switcher";
import { cn } from "@/lib/utils";
import {
  HELP_CENTER_PATH,
  audienceForRoles,
  audienceLabels,
  findGuide,
  guideSearchText,
  guidesForScreen,
  helpCategories,
  helpGuides,
  type HelpAudience,
  type HelpGuide,
} from "@/features/help/guides";

const copy: Record<AppLanguage, {
  help: string; helpCenter: string; helpTitle: string; helpIntro: string; noGuides: string; allGuides: string;
  search: string; searchPlaceholder: string; all: string; noResults: string; videoSoon: string; minutes: (n: number) => string;
  steps: string; back: string; related: string; contact: string; contactText: string; heroTitle: string; heroText: string;
  signIn: string; goToPlatform: string; close: string; guideCount: (n: number) => string; forWho: string;
}> = {
  es: {
    help: "Ayuda", helpCenter: "Centro de ayuda", helpTitle: "Ayuda para esta pantalla",
    helpIntro: "Guías cortas para lo que podés hacer acá.", noGuides: "Esta pantalla todavía no tiene una guía propia.",
    allGuides: "Ver todas las guías", search: "Buscar", searchPlaceholder: "Buscá una guía: sincronizar, Rush, alumnos…",
    all: "Todas", noResults: "No encontramos guías con esa búsqueda. Probá con otra palabra o escribinos.",
    videoSoon: "Video en preparación", minutes: (n) => `${n} min`, steps: "Paso a paso", back: "Volver al Centro de ayuda",
    related: "Otras guías", contact: "¿No encontraste lo que buscabas?",
    contactText: "Escribinos por WhatsApp o por correo y te ayudamos.",
    heroTitle: "Centro de ayuda MagicBox", heroText: "Guías y videos cortos para empezar, jugar y gestionar tus cajas.",
    signIn: "Ingresar", goToPlatform: "Ir a la plataforma", close: "Cerrar", guideCount: (n) => `${n} guía${n === 1 ? "" : "s"}`,
    forWho: "Para",
  },
  en: {
    help: "Help", helpCenter: "Help center", helpTitle: "Help for this screen",
    helpIntro: "Short guides for what you can do here.", noGuides: "This screen doesn't have its own guide yet.",
    allGuides: "See all guides", search: "Search", searchPlaceholder: "Search a guide: sync, Rush, students…",
    all: "All", noResults: "No guides match that search. Try another word or contact us.",
    videoSoon: "Video coming soon", minutes: (n) => `${n} min`, steps: "Step by step", back: "Back to the Help center",
    related: "More guides", contact: "Didn't find what you were looking for?",
    contactText: "Message us on WhatsApp or by email and we'll help.",
    heroTitle: "MagicBox Help center", heroText: "Short guides and videos to get started, play, and manage your boxes.",
    signIn: "Sign in", goToPlatform: "Go to the platform", close: "Close", guideCount: (n) => `${n} guide${n === 1 ? "" : "s"}`,
    forWho: "For",
  },
  pt: {
    help: "Ajuda", helpCenter: "Central de ajuda", helpTitle: "Ajuda para esta tela",
    helpIntro: "Guias curtos para o que você pode fazer aqui.", noGuides: "Esta tela ainda não tem um guia próprio.",
    allGuides: "Ver todos os guias", search: "Buscar", searchPlaceholder: "Busque um guia: sincronizar, Rush, alunos…",
    all: "Todos", noResults: "Não encontramos guias com essa busca. Tente outra palavra ou fale conosco.",
    videoSoon: "Vídeo em preparação", minutes: (n) => `${n} min`, steps: "Passo a passo", back: "Voltar à Central de ajuda",
    related: "Outros guias", contact: "Não encontrou o que procurava?",
    contactText: "Fale conosco pelo WhatsApp ou por e-mail e ajudamos você.",
    heroTitle: "Central de ajuda MagicBox", heroText: "Guias e vídeos curtos para começar, jogar e gerenciar suas caixas.",
    signIn: "Entrar", goToPlatform: "Ir para a plataforma", close: "Fechar", guideCount: (n) => `${n} guia${n === 1 ? "" : "s"}`,
    forWho: "Para",
  },
};

export function useHelpCopy() {
  const { language } = useLanguage();
  return { language, h: copy[language] };
}

/** Video de la guía: incrustado si ya está publicado; si no, un lugar reservado. */
function GuideVideo({ guide }: { guide: HelpGuide }) {
  const { h } = useHelpCopy();
  if (guide.videoUrl) {
    return (
      <div className="aspect-video overflow-hidden rounded-2xl border border-border bg-black">
        <iframe src={guide.videoUrl} title={guide.title.es} className="size-full" allow="fullscreen; picture-in-picture" loading="lazy" />
      </div>
    );
  }
  return (
    <div className="flex aspect-video items-center justify-center rounded-2xl border border-dashed border-border bg-[linear-gradient(135deg,#eaf6fd,#ffffff)]">
      <div className="text-center">
        <CirclePlay className="mx-auto size-10 text-primary/60" />
        <p className="mt-2 text-sm font-semibold text-muted-foreground">{h.videoSoon}</p>
      </div>
    </div>
  );
}

export function GuideSteps({ guide, compact = false }: { guide: HelpGuide; compact?: boolean }) {
  const { language } = useHelpCopy();
  return (
    <ol className={cn("space-y-3", compact && "space-y-2")}>
      {guide.steps[language].map((step, index) => (
        <li key={index} className="flex gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold text-primary">{index + 1}</span>
          <span className={cn("pt-0.5 text-[15px] leading-6 text-foreground", compact && "text-sm leading-5")}>{step}</span>
        </li>
      ))}
    </ol>
  );
}

function GuideMeta({ guide }: { guide: HelpGuide }) {
  const { language, h } = useHelpCopy();
  const category = helpCategories.find((item) => item.key === guide.category);
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
      {category ? <span className="rounded-full bg-secondary px-2.5 py-1 text-primary">{category.label[language]}</span> : null}
      <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" />{h.minutes(guide.minutes)}</span>
      {guide.videoUrl ? <span className="inline-flex items-center gap-1 text-[var(--mb-green-ink)]"><CirclePlay className="size-3.5" />Video</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel lateral "Ayuda" de cada pantalla                              */
/* ------------------------------------------------------------------ */

export function HelpButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { h } = useHelpCopy();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={h.help}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary",
          className,
        )}
      >
        <LifeBuoy className="size-4 text-primary" />
        {compact ? null : h.help}
      </button>
      {open ? <HelpPanel onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function HelpPanel({ onClose }: { onClose: () => void }) {
  const pathname = usePathname() || "/dashboard";
  const { user } = useAuth();
  const { language, h } = useHelpCopy();
  const guides = useMemo(() => guidesForScreen(pathname, user?.roles), [pathname, user?.roles]);
  const [openSlug, setOpenSlug] = useState<string | null>(guides[0]?.slug ?? null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <button type="button" aria-label={h.close} className="absolute inset-0 bg-[rgba(20,35,60,0.28)]" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mb-help-title"
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-white shadow-[0_20px_60px_rgba(20,35,60,0.18)] outline-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{h.help}</p>
            <h2 id="mb-help-title" className="mt-1 text-lg font-bold text-foreground">{h.helpTitle}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{h.helpIntro}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={h.close} className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {guides.length === 0 ? <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">{h.noGuides}</p> : null}
          {guides.map((guide) => {
            const expanded = openSlug === guide.slug;
            return (
              <div key={guide.slug} className={cn("rounded-2xl border transition-colors", expanded ? "border-primary/30 bg-[#fbfdff]" : "border-border bg-white")}>
                <button
                  type="button"
                  onClick={() => setOpenSlug(expanded ? null : guide.slug)}
                  aria-expanded={expanded}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left"
                >
                  <BookOpen className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{guide.title[language]}</span>
                    <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground">{guide.summary[language]}</span>
                  </span>
                </button>
                {expanded ? (
                  <div className="space-y-3 px-4 pb-4">
                    <GuideVideo guide={guide} />
                    <GuideSteps guide={guide} compact />
                    <Link href={`${HELP_CENTER_PATH}/${guide.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                      {h.helpCenter} <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="border-t border-border px-5 py-4">
          <Link href={HELP_CENTER_PATH} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            {h.allGuides} <ArrowRight className="size-4" />
          </Link>
          <p className="mt-3 text-center text-xs text-muted-foreground">{h.contactText}</p>
        </div>
      </div>
    </div>
  );
}

/** Enlace corto a una guía, para estados vacíos y mensajes de error. */
export function GuideLink({ slug, className }: { slug: string; className?: string }) {
  const { language } = useHelpCopy();
  const guide = findGuide(slug);
  if (!guide) return null;
  return (
    <Link href={`${HELP_CENTER_PATH}/${guide.slug}`} className={cn("inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline", className)}>
      <CirclePlay className="size-4" />
      {guide.title[language]}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Página pública /ayuda                                               */
/* ------------------------------------------------------------------ */

function PublicHeader() {
  const { h } = useHelpCopy();
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href={HELP_CENTER_PATH} className="flex items-center gap-2.5" aria-label={h.helpCenter}>
          <BrandLogo variant="icon" className="w-8" />
          <BrandLogo className="w-[104px]" />
          <span className="hidden rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-primary sm:inline">{h.helpCenter}</span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher className="rounded-xl border border-border bg-white px-2.5 py-1.5" />
          <Link href={user ? "/dashboard" : "/login"} className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            {user ? h.goToPlatform : h.signIn}
          </Link>
        </div>
      </div>
    </header>
  );
}

/**
 * Contacto de soporte. Se configura con NEXT_PUBLIC_SUPPORT_EMAIL y
 * NEXT_PUBLIC_SUPPORT_WHATSAPP (número con código de país, solo dígitos).
 * Sin configurar, la tarjeta muestra el texto sin botones.
 */
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
const SUPPORT_WHATSAPP = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "").replace(/\D/g, "");

function ContactCard() {
  const { h } = useHelpCopy();
  return (
    <div className="flex flex-col items-start gap-3 rounded-[20px] border border-border bg-white p-6 shadow-[var(--mb-shadow)] sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-base font-bold text-foreground">{h.contact}</p>
        <p className="mt-1 text-sm text-muted-foreground">{h.contactText}</p>
      </div>
      {SUPPORT_WHATSAPP || SUPPORT_EMAIL ? (
        <div className="flex flex-wrap gap-2">
          {SUPPORT_WHATSAPP ? (
            <a href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--mb-mint)] px-4 text-sm font-semibold text-white hover:opacity-90">
              WhatsApp
            </a>
          ) : null}
          {SUPPORT_EMAIL ? (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-secondary hover:text-primary">
              <LifeBuoy className="size-4 text-primary" /> {SUPPORT_EMAIL}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function HelpCenter() {
  const { language, h } = useHelpCopy();
  const { user } = useAuth();
  const defaultAudience = audienceForRoles(user?.roles).find((item) => item !== "admin") ?? null;
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState<HelpAudience | null>(defaultAudience);

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return helpGuides.filter((guide) => {
      if (audience && !guide.audience.includes(audience)) return false;
      if (!words.length) return true;
      const text = guideSearchText(guide, language);
      return words.every((word) => text.includes(word));
    });
  }, [audience, language, query]);

  const audiences: HelpAudience[] = ["family", "teacher", "institution"];

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-5 py-8">
        <section className="mb-hero px-6 py-8 md:px-10 md:py-10">
          <div className="relative max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{h.helpCenter}</p>
            <h1 className="mt-1 text-[2rem] font-bold leading-tight tracking-[-0.02em] text-foreground sm:text-[2.4rem]">{h.heroTitle}</h1>
            <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{h.heroText}</p>
            <label className="relative mt-5 block">
              <span className="sr-only">{h.search}</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={h.searchPlaceholder}
                className="h-14 w-full rounded-2xl border border-border bg-white pl-12 pr-4 text-base text-foreground shadow-[var(--mb-shadow)] outline-none focus:border-[var(--mb-blue)] focus:ring-4 focus:ring-[rgba(8,117,209,0.14)]"
              />
            </label>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={h.forWho}>
              <FilterChip active={audience === null} onClick={() => setAudience(null)}>{h.all}</FilterChip>
              {audiences.map((item) => (
                <FilterChip key={item} active={audience === item} onClick={() => setAudience(item)}>
                  {audienceLabels[item][language]}
                </FilterChip>
              ))}
            </div>
          </div>
        </section>

        <p className="text-sm font-medium text-muted-foreground" aria-live="polite">{h.guideCount(filtered.length)}</p>

        {filtered.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-white p-6 text-sm text-muted-foreground">{h.noResults}</p>
        ) : (
          helpCategories.map((category) => {
            const items = filtered.filter((guide) => guide.category === category.key);
            if (!items.length) return null;
            return (
              <section key={category.key} aria-labelledby={`cat-${category.key}`}>
                <h2 id={`cat-${category.key}`} className="text-xl font-bold tracking-[-0.02em] text-foreground">{category.label[language]}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{category.description[language]}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((guide) => (
                    <Link
                      key={guide.slug}
                      href={`${HELP_CENTER_PATH}/${guide.slug}`}
                      className="group flex flex-col rounded-[20px] border border-border bg-white p-5 shadow-[var(--mb-shadow)] transition-shadow hover:shadow-[var(--mb-shadow-hover)]"
                    >
                      <GuideMeta guide={guide} />
                      <span className="mt-3 text-base font-bold text-foreground group-hover:text-primary">{guide.title[language]}</span>
                      <span className="mt-1 flex-1 text-sm leading-5 text-muted-foreground">{guide.summary[language]}</span>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                        {h.steps} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })
        )}

        <ContactCard />
      </main>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-9 rounded-full border px-4 text-sm font-semibold transition-colors",
        active ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-white text-foreground/80 hover:bg-secondary hover:text-primary",
      )}
    >
      {children}
    </button>
  );
}

export function HelpGuidePage({ slug }: { slug: string }) {
  const { language, h } = useHelpCopy();
  const guide = findGuide(slug);
  const related = useMemo(
    () => (guide ? helpGuides.filter((item) => item.slug !== guide.slug && item.category === guide.category).slice(0, 3) : []),
    [guide],
  );

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-8">
        <Link href={HELP_CENTER_PATH} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="size-4" /> {h.back}
        </Link>
        {!guide ? (
          <p className="rounded-2xl border border-dashed border-border bg-white p-6 text-sm text-muted-foreground">{h.noResults}</p>
        ) : (
          <>
            <article className="space-y-5 rounded-[24px] border border-border bg-white p-6 shadow-[var(--mb-shadow)] md:p-8">
              <GuideMeta guide={guide} />
              <div>
                <h1 className="text-[1.75rem] font-bold leading-tight tracking-[-0.02em] text-foreground">{guide.title[language]}</h1>
                <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{guide.summary[language]}</p>
                <p className="mt-2 text-xs font-semibold text-muted-foreground">
                  {h.forWho}: {guide.audience.filter((item) => item !== "admin").map((item) => audienceLabels[item][language]).join(" · ")}
                </p>
              </div>
              <GuideVideo guide={guide} />
              <div>
                <h2 className="mb-3 text-lg font-bold text-foreground">{h.steps}</h2>
                <GuideSteps guide={guide} />
              </div>
            </article>
            {related.length ? (
              <section>
                <h2 className="text-lg font-bold text-foreground">{h.related}</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {related.map((item) => (
                    <Link key={item.slug} href={`${HELP_CENTER_PATH}/${item.slug}`} className="rounded-2xl border border-border bg-white p-4 text-sm font-semibold text-foreground shadow-[var(--mb-shadow)] hover:text-primary">
                      {item.title[language]}
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
        <ContactCard />
      </main>
    </div>
  );
}
