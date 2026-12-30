"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, CornerDownLeft, HelpCircle, LayoutGrid, Search, X } from "lucide-react";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { HELP_CENTER_PATH, guideSearchText, helpGuides } from "@/features/help/guides";
import { faqEntries } from "@/features/help/faq";
import { normalize, scoreFaq } from "@/features/help/assistant-match";
import { cn } from "@/lib/utils";

export type SearchScreen = { href: string; label: string; summary?: string };

type Result =
  | { kind: "screen"; id: string; title: string; subtitle?: string; href: string }
  | { kind: "guide"; id: string; title: string; subtitle?: string; href: string }
  | { kind: "faq"; id: string; title: string; answer: string; href?: string };

const copy: Record<AppLanguage, { open: string; placeholder: string; screens: string; guides: string; faq: string; empty: string; hint: string; close: string }> = {
  es: { open: "Buscar", placeholder: "Buscá una pantalla, una guía o una pregunta…", screens: "Pantallas", guides: "Guías", faq: "Preguntas frecuentes", empty: "Sin resultados. Probá con otra palabra o preguntale al asistente.", hint: "para abrir", close: "Cerrar" },
  en: { open: "Search", placeholder: "Search a screen, a guide, or a question…", screens: "Screens", guides: "Guides", faq: "FAQ", empty: "No results. Try another word or ask the assistant.", hint: "to open", close: "Close" },
  pt: { open: "Buscar", placeholder: "Busque uma tela, um guia ou uma pergunta…", screens: "Telas", guides: "Guias", faq: "Perguntas frequentes", empty: "Sem resultados. Tente outra palavra ou pergunte ao assistente.", hint: "para abrir", close: "Fechar" },
};

/** Busca en pantallas, guías y preguntas frecuentes. Exportada para probarla. */
export function searchEverything(query: string, screens: SearchScreen[], language: AppLanguage): Result[] {
  const words = normalize(query).split(" ").filter((word) => word.length > 1);
  if (!words.length) return [];
  // Raíz de cada palabra para que «sincronizar» encuentre «sincronizaciones».
  const stems = words.map((word) => (word.length > 5 ? word.slice(0, Math.max(5, word.length - 2)) : word));
  const matches = (text: string) => {
    const haystack = normalize(text);
    return stems.every((stem) => haystack.includes(stem));
  };
  const screenResults: Result[] = screens
    .filter((screen) => matches(`${screen.label} ${screen.summary || ""}`))
    .slice(0, 4)
    .map((screen) => ({ kind: "screen", id: `s-${screen.href}`, title: screen.label, subtitle: screen.summary, href: screen.href }));
  const guideResults: Result[] = helpGuides
    .filter((guide) => matches(guideSearchText(guide, language)))
    .slice(0, 4)
    .map((guide) => ({ kind: "guide", id: `g-${guide.slug}`, title: guide.title[language], subtitle: guide.summary[language], href: `${HELP_CENTER_PATH}/${guide.slug}` }));
  const faqResults: Result[] = faqEntries
    .map((entry) => ({ entry, score: scoreFaq(entry, query, language) + (matches(`${entry.question[language]} ${entry.answer[language]}`) ? 3 : 0) }))
    .filter((item) => item.score >= 3)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3)
    .map(({ entry }) => ({
      kind: "faq",
      id: `f-${entry.id}`,
      title: entry.question[language],
      answer: entry.answer[language],
      href: entry.guide ? `${HELP_CENTER_PATH}/${entry.guide}` : undefined,
    }));
  return [...screenResults, ...guideResults, ...faqResults];
}

export function GlobalSearch({ screens, compact = false }: { screens: SearchScreen[]; compact?: boolean }) {
  const { language } = useLanguage();
  const t = copy[language];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
    else { setQuery(""); setActive(0); setExpanded(null); }
  }, [open]);

  const results = useMemo(() => searchEverything(query, screens, language), [language, query, screens]);

  function choose(result: Result | undefined) {
    if (!result) return;
    if (result.kind === "faq") {
      setExpanded((current) => (current === result.id ? null : result.id));
      return;
    }
    setOpen(false);
    router.push(result.href);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown") { event.preventDefault(); setActive((value) => Math.min(value + 1, results.length - 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((value) => Math.max(value - 1, 0)); }
    else if (event.key === "Enter") { event.preventDefault(); choose(results[active]); }
  }

  const groups: Array<{ kind: Result["kind"]; label: string; icon: typeof LayoutGrid }> = [
    { kind: "screen", label: t.screens, icon: LayoutGrid },
    { kind: "guide", label: t.guides, icon: BookOpen },
    { kind: "faq", label: t.faq, icon: HelpCircle },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.open}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-white px-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary",
          !compact && "min-w-[220px] justify-between",
        )}
      >
        <span className="inline-flex items-center gap-2"><Search className="size-4" />{compact ? null : t.open}</span>
        {compact ? null : <kbd className="rounded-md border border-border bg-muted px-1.5 text-[11px] font-semibold text-muted-foreground">Ctrl K</kbd>}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-start justify-center bg-[rgba(20,35,60,0.3)] p-3 pt-[10vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label={t.open} className="w-full max-w-xl overflow-hidden rounded-[22px] border border-border bg-white shadow-[0_24px_60px_rgba(20,35,60,0.22)]">
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="size-5 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActive(0); setExpanded(null); }}
                onKeyDown={onKeyDown}
                placeholder={t.placeholder}
                aria-label={t.placeholder}
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls="mb-search-results"
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none"
                style={{ outline: "none", boxShadow: "none" }}
              />
              <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
                <X className="size-4" />
              </button>
            </div>
            <div id="mb-search-results" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
              {query.trim() && results.length === 0 ? <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t.empty}</p> : null}
              {groups.map((group) => {
                const items = results.filter((result) => result.kind === group.kind);
                if (!items.length) return null;
                const GroupIcon = group.icon;
                return (
                  <div key={group.kind} className="py-1">
                    <p className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"><GroupIcon className="size-3.5" />{group.label}</p>
                    {items.map((result) => {
                      const index = results.indexOf(result);
                      const isActive = index === active;
                      return (
                        <div key={result.id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setActive(index)}
                            onClick={() => choose(result)}
                            className={cn("flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left", isActive ? "bg-secondary" : "hover:bg-muted/60")}
                          >
                            <span className="min-w-0 flex-1">
                              <span className={cn("block text-sm font-semibold", isActive ? "text-primary" : "text-foreground")}>{result.title}</span>
                              {"subtitle" in result && result.subtitle ? <span className="block truncate text-xs text-muted-foreground">{result.subtitle}</span> : null}
                            </span>
                            {isActive ? <CornerDownLeft className="mt-0.5 size-4 shrink-0 text-primary" aria-label={t.hint} /> : null}
                          </button>
                          {result.kind === "faq" && expanded === result.id ? (
                            <div className="mx-3 mb-2 rounded-xl bg-muted/60 p-3 text-sm leading-6 text-foreground">
                              {result.answer}
                              {result.href ? (
                                <button type="button" onClick={() => { setOpen(false); router.push(result.href as string); }} className="mt-1 block text-sm font-semibold text-primary hover:underline">
                                  {t.guides} →
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
