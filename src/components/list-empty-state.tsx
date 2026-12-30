"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { FilterX, Inbox } from "lucide-react";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { GuideLink } from "@/features/help/help-components";

type Localized = Record<AppLanguage, string>;

/**
 * Qué decir cuando una lista está vacía, por pantalla.
 * "none" = todavía no hay datos: explica por qué y cuál es el paso siguiente.
 * La versión filtrada la arma el componente (los filtros ocultan todo).
 */
export const emptyStateCopy = {
  games: {
    title: { es: "Todavía no hay partidas", en: "No games yet", pt: "Ainda não há partidas" },
    description: {
      es: "Las partidas aparecen acá después de jugar con la caja y sincronizarla desde la app o por cable.",
      en: "Games show up here after playing with the box and syncing it from the app or by cable.",
      pt: "As partidas aparecem aqui depois de jogar com a caixa e sincronizá-la pelo app ou por cabo.",
    },
    action: { label: { es: "Sincronizar por cable", en: "Sync by cable", pt: "Sincronizar por cabo" }, href: "/syncs/cable" },
    guides: ["primera-partida", "sincronizar-partidas"],
  },
  syncs: {
    title: { es: "Todavía no llegó ningún envío", en: "No uploads yet", pt: "Ainda não chegou nenhum envio" },
    description: {
      es: "Cada vez que una caja envía sus partidas queda registrado acá. Podés hacerlo desde la app por Bluetooth o desde esta plataforma por cable.",
      en: "Every time a box sends its games it's recorded here. Do it from the app via Bluetooth or from this platform by cable.",
      pt: "Cada vez que uma caixa envia suas partidas fica registrado aqui. Faça pelo app via Bluetooth ou por cabo nesta plataforma.",
    },
    action: { label: { es: "Sincronizar por cable", en: "Sync by cable", pt: "Sincronizar por cabo" }, href: "/syncs/cable" },
    guides: ["sincronizar-partidas", "caja-no-conecta"],
  },
  devices: {
    title: { es: "Todavía no hay cajas en tu cuenta", en: "No boxes in your account yet", pt: "Ainda não há caixas na sua conta" },
    description: {
      es: "La caja aparece acá cuando la conectás desde la app con tu cuenta o cuando tu institución te la asigna.",
      en: "A box shows up here when you connect it from the app with your account or when your institution assigns it to you.",
      pt: "A caixa aparece aqui quando você a conecta pelo app com sua conta ou quando sua instituição a atribui a você.",
    },
    action: null,
    guides: ["conectar-caja-app", "asignar-cajas"],
  },
  profiles: {
    title: { es: "Todavía no hay perfiles de jugadores", en: "No player profiles yet", pt: "Ainda não há perfis de jogadores" },
    description: {
      es: "Los perfiles guardan las partidas de cada jugador. Se crean al cargar alumnos en un grupo o desde la app.",
      en: "Profiles keep each player's games. They're created when adding students to a group or from the app.",
      pt: "Os perfis guardam as partidas de cada jogador. São criados ao cadastrar alunos em uma turma ou pelo app.",
    },
    action: null,
    guides: ["crear-grupo-alumnos"],
  },
} satisfies Record<string, { title: Localized; description: Localized; action: { label: Localized; href: string } | null; guides: string[] }>;

export type EmptyStateScreen = keyof typeof emptyStateCopy;

const filteredCopy = {
  title: { es: "Ningún resultado con estos filtros", en: "No results with these filters", pt: "Nenhum resultado com estes filtros" },
  description: {
    es: "Hay datos, pero los filtros elegidos los ocultan todos.",
    en: "There is data, but the selected filters hide all of it.",
    pt: "Há dados, mas os filtros escolhidos escondem todos.",
  },
  clear: { es: "Limpiar filtros", en: "Clear filters", pt: "Limpar filtros" },
};

export function ListEmptyState({
  screen,
  filtered,
  onClearFilters,
  icon: Icon = Inbox,
}: {
  screen: EmptyStateScreen;
  /** true cuando hay datos pero los filtros esconden todo. */
  filtered: boolean;
  onClearFilters?: () => void;
  icon?: ComponentType<{ className?: string }>;
}) {
  const { language } = useLanguage();
  const config = emptyStateCopy[screen];

  if (filtered) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><FilterX className="size-5" /></span>
        <p className="text-base font-semibold text-foreground">{filteredCopy.title[language]}</p>
        <p className="text-sm text-muted-foreground">{filteredCopy.description[language]}</p>
        {onClearFilters ? (
          <button type="button" onClick={onClearFilters} className="inline-flex h-9 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold text-foreground hover:bg-secondary hover:text-primary">
            {filteredCopy.clear[language]}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 px-4 py-12 text-center" data-empty-state={screen}>
      <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary"><Icon className="size-6" /></span>
      <p className="text-lg font-bold text-foreground">{config.title[language]}</p>
      <p className="text-sm leading-6 text-muted-foreground">{config.description[language]}</p>
      {config.action ? (
        <Link href={config.action.href} className="mt-1 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          {config.action.label[language]}
        </Link>
      ) : null}
      <div className="mt-1 flex flex-col items-center gap-1.5">
        {config.guides.map((slug) => <GuideLink key={slug} slug={slug} />)}
      </div>
    </div>
  );
}
