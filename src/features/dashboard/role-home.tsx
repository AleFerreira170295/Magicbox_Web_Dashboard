"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Circle, Gamepad2, RefreshCw, Smartphone, Target, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { GuideLink } from "@/features/help/help-components";
import { HELP_CENTER_PATH } from "@/features/help/guides";
import type { GameRecord } from "@/features/games/types";
import {
  idleBoxes,
  type IdleBox,
  answerAccuracy,
  cardsToPractice,
  deckPerformance,
  gamesInLastDays,
  latestSyncTime,
  playDaysInLastDays,
  quietPlayers,
  relativeDays,
} from "@/features/dashboard/home-insights";

export type HomeRole = "family" | "teacher" | "institution";

type SyncLike = { syncedAt?: string | null; capturedAt?: string | null; endedAt?: string | null };

const text: Record<AppLanguage, {
  firstSteps: string; firstStepsHint: (done: number, total: number) => string; hide: string;
  steps: Record<HomeRole, Array<{ label: string; href: string; guide: string }>>;
  games: Record<HomeRole, string>; gamesHint: Record<HomeRole, string>; playDays: string; playDaysHint: string;
  accuracy: string; accuracyHint: (correct: number, total: number) => string; noAnswers: string;
  lastSync: string; lastSyncHint: string; neverSynced: string; syncNow: string;
  practice: string; practiceHint: string; practiceEmpty: string; card: string; errors: (n: number, of: number) => string;
  decks: string; decksHint: string; decksEmpty: string; best: string; hardest: string;
  quiet: string; quietHint: string; quietEmpty: string; lastPlayed: (when: string) => string;
  boxesActive: string; boxesActiveHint: string; idleBoxes: string; idleBoxesHint: string; idleBoxesEmpty: string; noOwner: string; neverPlayed: string;
  guidesTitle: string; guidesHint: string; allGuides: string;
}> = {
  es: {
    firstSteps: "Primeros pasos", firstStepsHint: (done, total) => `${done} de ${total} listos. Cada paso tiene su guía corta.`, hide: "Ocultar",
    steps: {
      family: [
        { label: "Conectá tu MagicBox a la app", href: "/devices", guide: "conectar-caja-app" },
        { label: "Creá el perfil de cada jugador", href: "/profiles", guide: "crear-grupo-alumnos" },
        { label: "Jugá la primera partida", href: "/games", guide: "primera-partida" },
        { label: "Sincronizá para ver los resultados", href: "/syncs", guide: "sincronizar-partidas" },
      ],
      teacher: [
        { label: "Conectá la caja a la app", href: "/devices", guide: "conectar-caja-app" },
        { label: "Cargá tu grupo de alumnos", href: "/profiles", guide: "crear-grupo-alumnos" },
        { label: "Jugá la primera partida con el grupo", href: "/games", guide: "primera-partida" },
        { label: "Sincronizá las partidas", href: "/syncs", guide: "sincronizar-partidas" },
      ],
      institution: [
        { label: "Completá los datos de la institución", href: "/institutions", guide: "uso-institucion" },
        { label: "Dá de alta a los docentes", href: "/users", guide: "alta-docentes-roles" },
        { label: "Asigná cada caja a un responsable", href: "/devices", guide: "asignar-cajas" },
        { label: "Recibí la primera partida", href: "/games", guide: "sincronizar-partidas" },
      ],
    },
    games: { family: "Partidas este mes", teacher: "Partidas esta semana", institution: "Partidas este mes" },
    gamesHint: { family: "Últimos 30 días.", teacher: "Últimos 7 días, todos tus grupos.", institution: "Últimos 30 días, toda la institución." },
    playDays: "Días con juego", playDaysHint: "En las últimas dos semanas.",
    accuracy: "Respuestas correctas", accuracyHint: (c, t) => `${c} de ${t} en los últimos 30 días.`, noAnswers: "Sin respuestas todavía.",
    lastSync: "Último envío de la caja", lastSyncHint: "Sincronizá después de jugar para ver todo al día.", neverSynced: "Nunca", syncNow: "Sincronizar",
    practice: "Para practicar", practiceHint: "Cartas con tres errores o más en los últimos dos meses.",
    practiceEmpty: "Ninguna carta llegó a tres errores. ¡Buen ritmo!", card: "Carta", errors: (n, of) => `${n} errores en ${of} intentos`,
    decks: "Cómo va cada mazo", decksHint: "Acierto por mazo en los últimos dos meses.", decksEmpty: "Hace falta jugar un poco más para comparar mazos.",
    best: "Mejor", hardest: "Más difícil",
    quiet: "Alumnos sin jugar", quietHint: "Jugaron en los últimos dos meses, pero no en las últimas dos semanas.",
    quietEmpty: "Todos los alumnos jugaron en las últimas dos semanas.", lastPlayed: (when) => `Última partida ${when}`,
    boxesActive: "Cajas con juego", boxesActiveHint: "Jugaron en las últimas dos semanas.",
    idleBoxes: "Cajas sin partidas", idleBoxesHint: "Sin partidas en las últimas dos semanas.", idleBoxesEmpty: "Todas las cajas tuvieron partidas en las últimas dos semanas.", noOwner: "Sin responsable", neverPlayed: "Nunca jugó",
    guidesTitle: "Guías para empezar", guidesHint: "Videos y pasos cortos.", allGuides: "Ir al Centro de ayuda",
  },
  en: {
    firstSteps: "First steps", firstStepsHint: (done, total) => `${done} of ${total} done. Each step has a short guide.`, hide: "Hide",
    steps: {
      family: [
        { label: "Connect your MagicBox to the app", href: "/devices", guide: "conectar-caja-app" },
        { label: "Create a profile for each player", href: "/profiles", guide: "crear-grupo-alumnos" },
        { label: "Play your first game", href: "/games", guide: "primera-partida" },
        { label: "Sync to see the results", href: "/syncs", guide: "sincronizar-partidas" },
      ],
      teacher: [
        { label: "Connect the box to the app", href: "/devices", guide: "conectar-caja-app" },
        { label: "Add your class", href: "/profiles", guide: "crear-grupo-alumnos" },
        { label: "Play the first game with the class", href: "/games", guide: "primera-partida" },
        { label: "Sync the games", href: "/syncs", guide: "sincronizar-partidas" },
      ],
      institution: [
        { label: "Complete the institution's details", href: "/institutions", guide: "uso-institucion" },
        { label: "Add your teachers", href: "/users", guide: "alta-docentes-roles" },
        { label: "Assign each box to someone", href: "/devices", guide: "asignar-cajas" },
        { label: "Receive the first game", href: "/games", guide: "sincronizar-partidas" },
      ],
    },
    games: { family: "Games this month", teacher: "Games this week", institution: "Games this month" },
    gamesHint: { family: "Last 30 days.", teacher: "Last 7 days, all your groups.", institution: "Last 30 days, whole institution." },
    playDays: "Days with play", playDaysHint: "In the last two weeks.",
    accuracy: "Correct answers", accuracyHint: (c, t) => `${c} of ${t} in the last 30 days.`, noAnswers: "No answers yet.",
    lastSync: "Last box upload", lastSyncHint: "Sync after playing to keep everything up to date.", neverSynced: "Never", syncNow: "Sync",
    practice: "To practice", practiceHint: "Cards with three or more mistakes in the last two months.",
    practiceEmpty: "No card reached three mistakes. Great pace!", card: "Card", errors: (n, of) => `${n} mistakes in ${of} tries`,
    decks: "How each deck is going", decksHint: "Accuracy per deck in the last two months.", decksEmpty: "Play a bit more to compare decks.",
    best: "Best", hardest: "Hardest",
    quiet: "Students not playing", quietHint: "Played in the last two months, but not in the last two weeks.",
    quietEmpty: "Every student played in the last two weeks.", lastPlayed: (when) => `Last game ${when}`,
    boxesActive: "Boxes in use", boxesActiveHint: "Played in the last two weeks.",
    idleBoxes: "Boxes without games", idleBoxesHint: "No games in the last two weeks.", idleBoxesEmpty: "Every box had games in the last two weeks.", noOwner: "No responsible person", neverPlayed: "Never played",
    guidesTitle: "Guides to get started", guidesHint: "Short videos and steps.", allGuides: "Go to the Help center",
  },
  pt: {
    firstSteps: "Primeiros passos", firstStepsHint: (done, total) => `${done} de ${total} prontos. Cada passo tem seu guia curto.`, hide: "Ocultar",
    steps: {
      family: [
        { label: "Conecte sua MagicBox ao app", href: "/devices", guide: "conectar-caja-app" },
        { label: "Crie o perfil de cada jogador", href: "/profiles", guide: "crear-grupo-alumnos" },
        { label: "Jogue a primeira partida", href: "/games", guide: "primera-partida" },
        { label: "Sincronize para ver os resultados", href: "/syncs", guide: "sincronizar-partidas" },
      ],
      teacher: [
        { label: "Conecte a caixa ao app", href: "/devices", guide: "conectar-caja-app" },
        { label: "Cadastre sua turma", href: "/profiles", guide: "crear-grupo-alumnos" },
        { label: "Jogue a primeira partida com a turma", href: "/games", guide: "primera-partida" },
        { label: "Sincronize as partidas", href: "/syncs", guide: "sincronizar-partidas" },
      ],
      institution: [
        { label: "Complete os dados da instituição", href: "/institutions", guide: "uso-institucion" },
        { label: "Cadastre os docentes", href: "/users", guide: "alta-docentes-roles" },
        { label: "Atribua cada caixa a um responsável", href: "/devices", guide: "asignar-cajas" },
        { label: "Receba a primeira partida", href: "/games", guide: "sincronizar-partidas" },
      ],
    },
    games: { family: "Partidas este mês", teacher: "Partidas esta semana", institution: "Partidas este mês" },
    gamesHint: { family: "Últimos 30 dias.", teacher: "Últimos 7 dias, todas as suas turmas.", institution: "Últimos 30 dias, toda a instituição." },
    playDays: "Dias com jogo", playDaysHint: "Nas últimas duas semanas.",
    accuracy: "Respostas corretas", accuracyHint: (c, t) => `${c} de ${t} nos últimos 30 dias.`, noAnswers: "Ainda sem respostas.",
    lastSync: "Último envio da caixa", lastSyncHint: "Sincronize depois de jogar para ver tudo em dia.", neverSynced: "Nunca", syncNow: "Sincronizar",
    practice: "Para praticar", practiceHint: "Cartas com três erros ou mais nos últimos dois meses.",
    practiceEmpty: "Nenhuma carta chegou a três erros. Bom ritmo!", card: "Carta", errors: (n, of) => `${n} erros em ${of} tentativas`,
    decks: "Como vai cada baralho", decksHint: "Acerto por baralho nos últimos dois meses.", decksEmpty: "Falta jogar um pouco mais para comparar baralhos.",
    best: "Melhor", hardest: "Mais difícil",
    quiet: "Alunos sem jogar", quietHint: "Jogaram nos últimos dois meses, mas não nas últimas duas semanas.",
    quietEmpty: "Todos os alunos jogaram nas últimas duas semanas.", lastPlayed: (when) => `Última partida ${when}`,
    boxesActive: "Caixas em uso", boxesActiveHint: "Jogaram nas últimas duas semanas.",
    idleBoxes: "Caixas sem partidas", idleBoxesHint: "Sem partidas nas últimas duas semanas.", idleBoxesEmpty: "Todas as caixas tiveram partidas nas últimas duas semanas.", noOwner: "Sem responsável", neverPlayed: "Nunca jogou",
    guidesTitle: "Guias para começar", guidesHint: "Vídeos e passos curtos.", allGuides: "Ir para a Central de ajuda",
  },
};

const guidesByRole: Record<HomeRole, string[]> = {
  family: ["primera-partida", "modos-de-juego", "leer-resultados"],
  teacher: ["crear-grupo-alumnos", "sincronizar-partidas", "leer-resultados"],
  institution: ["alta-docentes-roles", "asignar-cajas", "uso-institucion"],
};

function storageKey(userId: string | null | undefined) {
  return `mb.firstSteps.hidden.${userId || "anon"}`;
}

function readHidden(userId: string | null | undefined) {
  try { return window.localStorage.getItem(storageKey(userId)) === "1"; } catch { return false; }
}

/** Lista de primeros pasos tildables según lo que ya hizo el usuario. */
function FirstStepsCard({ role, done, userId }: { role: HomeRole; done: boolean[]; userId?: string | null }) {
  const { language } = useLanguage();
  const t = text[language];
  const [hidden, setHidden] = useState(() => (typeof window === "undefined" ? false : readHidden(userId)));
  const completed = done.filter(Boolean).length;
  if (hidden || completed === done.length) return null;

  function hide() {
    try { window.localStorage.setItem(storageKey(userId), "1"); } catch { /* sin almacenamiento: solo se oculta ahora */ }
    setHidden(true);
  }

  return (
    <Card className="overflow-hidden border-border/80" data-first-steps>
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
        <div>
          <CardTitle className="text-lg">{t.firstSteps}</CardTitle>
          <CardDescription className="mt-1">{t.firstStepsHint(completed, done.length)}</CardDescription>
          <div className="mt-3 h-2 w-56 max-w-full overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--mb-sky),var(--mb-blue))]" style={{ width: `${(completed / done.length) * 100}%` }} />
          </div>
        </div>
        <button type="button" onClick={hide} aria-label={t.hide} title={t.hide} className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
          <X className="size-4" />
        </button>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {t.steps[role].map((step, index) => {
          const ok = done[index];
          return (
            <div key={step.href} className={ok ? "rounded-2xl border border-[#bfe9d8] bg-[var(--mb-green-bg)] p-4" : "rounded-2xl border border-border bg-white p-4"}>
              <div className="flex items-start gap-2.5">
                {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[var(--mb-green-ink)]" /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}
                <div className="min-w-0">
                  <p className={ok ? "text-sm font-semibold text-[var(--mb-green-ink)]" : "text-sm font-semibold text-foreground"}>{index + 1}. {step.label}</p>
                  {!ok ? (
                    <div className="mt-2 flex flex-col gap-1">
                      <Link href={step.href} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                        {language === "en" ? "Go" : "Ir"} <ArrowRight className="size-3.5" />
                      </Link>
                      <GuideLink slug={step.guide} className="text-[13px] font-medium" />
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function StatCard({ tone, icon: Icon, label, value, hint, action }: {
  tone: string; icon: typeof Gamepad2; label: string; value: string; hint: string; action?: { label: string; href: string };
}) {
  return (
    <Card data-mb-stat={tone} className="soft-panel">
      <CardContent className="relative z-[1] p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <span data-mb-stat-icon className="flex size-10 items-center justify-center rounded-xl bg-white/80"><Icon className="size-5" /></span>
        </div>
        <p className="mt-1 text-[1.75rem] font-bold leading-tight text-foreground">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
        {action ? (
          <Link href={action.href} className="mt-3 inline-flex h-8 items-center rounded-full border border-border bg-white px-3 text-xs font-semibold text-foreground hover:text-primary">
            {action.label}
          </Link>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * Parte de arriba del inicio de familia y docente: primeros pasos, cuatro cifras
 * que responden «¿cómo venimos?», qué practicar y las guías del rol.
 */
export function RoleHomeOverview({
  role, games, syncs, devicesCount, profilesCount, isLoading, userId, devices = [], teachersCount = 0, institutionsComplete = false,
}: {
  role: HomeRole;
  /** Solo institución: cajas para ver cuáles no tienen partidas. */
  devices?: Array<{ id: string; name: string; ownerUserId?: string | null; ownerUserName?: string | null }>;
  teachersCount?: number;
  institutionsComplete?: boolean;
  games: GameRecord[];
  syncs: SyncLike[];
  devicesCount: number;
  profilesCount: number;
  isLoading: boolean;
  userId?: string | null;
}) {
  const { language } = useLanguage();
  const t = text[language];
  const now = Date.now();

  const insights = useMemo(() => {
    const lastSync = latestSyncTime(syncs);
    return {
      games: gamesInLastDays(games, role === "family" ? 30 : 7, now),
      playDays: playDaysInLastDays(games, 14, now),
      accuracy: answerAccuracy(games, 30, now),
      lastSync,
      practice: cardsToPractice(games, { now }),
      decks: deckPerformance(games, { now }),
      quiet: role === "teacher" ? quietPlayers(games, { now }) : [],
      idle: role === "institution" ? idleBoxes(games, devices, 14, now) : { active: 0, idle: [] as IdleBox[] },
    };
    // `now` cambia en cada render; los cálculos dependen de los datos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, syncs, role, devices]);

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-36 rounded-2xl" />)}
      </div>
    );
  }

  const steps = role === "institution"
    ? [institutionsComplete, teachersCount > 0, devices.some((device) => device.ownerUserId), games.length > 0]
    : [devicesCount > 0, profilesCount > 0, games.length > 0, syncs.length > 0];
  const bestDeck = insights.decks[0];
  const hardestDeck = insights.decks.length > 1 ? insights.decks[insights.decks.length - 1] : null;

  return (
    <div className="space-y-6" data-role-home={role}>
      <FirstStepsCard role={role} done={steps} userId={userId} />

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <StatCard tone="sky" icon={Gamepad2} label={t.games[role]} value={String(insights.games)} hint={t.gamesHint[role]} />
        {role === "institution" ? (
          <StatCard tone="mint" icon={Smartphone} label={t.boxesActive} value={`${insights.idle.active} / ${devices.length}`} hint={t.boxesActiveHint} />
        ) : (
          <StatCard tone="mint" icon={CalendarDays} label={t.playDays} value={`${insights.playDays} / 14`} hint={t.playDaysHint} />
        )}
        <StatCard
          tone="violet"
          icon={Target}
          label={t.accuracy}
          value={insights.accuracy ? `${insights.accuracy.percent}%` : "—"}
          hint={insights.accuracy ? t.accuracyHint(insights.accuracy.correct, insights.accuracy.total) : t.noAnswers}
        />
        <StatCard
          tone="amber"
          icon={RefreshCw}
          label={t.lastSync}
          value={relativeDays(insights.lastSync, language, now) ?? t.neverSynced}
          hint={t.lastSyncHint}
          action={{ label: t.syncNow, href: "/syncs/cable" }}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">{t.practice}</CardTitle>
            <CardDescription>{t.practiceHint}</CardDescription>
          </CardHeader>
          <CardContent>
            {insights.practice.length === 0 ? (
              <p className="rounded-2xl bg-[var(--mb-green-bg)] p-4 text-sm font-medium text-[var(--mb-green-ink)]">{t.practiceEmpty}</p>
            ) : (
              <ul className="divide-y divide-border">
                {insights.practice.map((item) => (
                  <li key={item.cardId} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{t.card} {item.cardId}</span>
                      {item.deckName ? <span className="block text-xs text-muted-foreground">{item.deckName}</span> : null}
                    </span>
                    <span className="shrink-0 rounded-full bg-[var(--mb-coral-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--mb-coral-ink)]">
                      {t.errors(item.errors, item.attempts)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {role === "institution" ? (
          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{t.idleBoxes}</CardTitle>
              <CardDescription>{t.idleBoxesHint}</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.idle.idle.length === 0 ? (
                <p className="rounded-2xl bg-[var(--mb-green-bg)] p-4 text-sm font-medium text-[var(--mb-green-ink)]">{t.idleBoxesEmpty}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {insights.idle.idle.slice(0, 6).map((box) => (
                    <li key={box.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground">{box.name}</span>
                        <span className="block text-xs text-muted-foreground">{box.owner || t.noOwner}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {box.lastPlayed ? t.lastPlayed(relativeDays(box.lastPlayed, language, now) ?? "") : t.neverPlayed}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : role === "teacher" ? (
          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{t.quiet}</CardTitle>
              <CardDescription>{t.quietHint}</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.quiet.length === 0 ? (
                <p className="rounded-2xl bg-[var(--mb-green-bg)] p-4 text-sm font-medium text-[var(--mb-green-ink)]">{t.quietEmpty}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {insights.quiet.slice(0, 6).map((player) => (
                    <li key={player.name} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm font-semibold text-foreground">{player.name}</span>
                      <span className="text-xs text-muted-foreground">{t.lastPlayed(relativeDays(player.lastPlayed, language, now) ?? "")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{t.decks}</CardTitle>
              <CardDescription>{t.decksHint}</CardDescription>
            </CardHeader>
            <CardContent>
              {!bestDeck ? (
                <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">{t.decksEmpty}</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#bfe9d8] bg-[var(--mb-green-bg)] p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--mb-green-ink)]">{t.best}</p>
                    <p className="mt-1 text-base font-bold text-foreground">{bestDeck.deckName}</p>
                    <p className="text-sm text-muted-foreground">{bestDeck.percent}% · {bestDeck.correct}/{bestDeck.total}</p>
                  </div>
                  {hardestDeck ? (
                    <div className="rounded-2xl border border-[#f1dda2] bg-[var(--mb-amber-bg)] p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--mb-amber-ink)]">{t.hardest}</p>
                      <p className="mt-1 text-base font-bold text-foreground">{hardestDeck.deckName}</p>
                      <p className="text-sm text-muted-foreground">{hardestDeck.percent}% · {hardestDeck.correct}/{hardestDeck.total}</p>
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="border-border/80">
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-base font-bold text-foreground">{t.guidesTitle}</p>
            <p className="text-sm text-muted-foreground">{t.guidesHint}</p>
          </div>
          <div className="flex flex-col gap-1.5 md:flex-row md:flex-wrap md:gap-5">
            {guidesByRole[role].map((slug) => <GuideLink key={slug} slug={slug} />)}
          </div>
          <Link href={HELP_CENTER_PATH} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-white px-4 text-sm font-semibold text-foreground hover:bg-secondary hover:text-primary">
            {t.allGuides} <ArrowRight className="size-4" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
