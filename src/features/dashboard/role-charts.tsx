"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AppLanguage } from "@/features/i18n/i18n-context";
import type { DashboardTimeRange } from "@/features/dashboard/dashboard-analytics-shared";
import type { GameRecord } from "@/features/games/types";
import type { ProfileOverviewRecord } from "@/features/profiles/types";
import {
  activitySeries,
  cardHeatmap,
  deckAccuracy,
  filterGamesByDays,
  gamesPerPlayer,
  groupComparison,
  playDays,
  playerAccuracy,
  profileFunnel,
  rangeToDays,
  responseTimeByDeck,
  usageFunnel,
  weeklyAccuracy,
  type DeckAccuracy,
  type HeatRow,
} from "@/features/dashboard/learning-analytics";
import {
  ActivityPair,
  CardHeatmap,
  ChartGrid,
  ChartPanel,
  ChartsHeader,
  ColumnChart,
  FunnelChart,
  HBarChart,
  MiniTrend,
  PlayCalendar,
  PlayerDots,
  WeeklyAccuracyChart,
  CHART,
  useChartText,
  type HBarDatum,
} from "@/features/dashboard/learning-charts";
import { gameDate } from "@/features/dashboard/home-insights";

/*
 * Gráficos de cada panel por rol, según la propuesta «Gráficos del admin:
 * diagnóstico y propuesta». Cada panel tiene un único selector de período.
 */

function deckLabel(deck: string, word: string) {
  return /^(mazo|deck|baralho)\b/i.test(deck.trim()) ? deck : `${word} ${deck}`;
}

type Syncish = { syncedAt?: string | null; receivedAt?: string | null; startedAt?: string | null; source?: string | null; sourceType?: string | null; deviceId?: string | null; bleDeviceId?: string | null; device?: { id?: string | null; deviceId?: string | null } | null };
type Deviceish = { id: string; deviceId?: string | null };
type Userish = { createdAt?: string | null; lastLoginAt?: string | null };

const T: Record<AppLanguage, {
  section: Record<"family" | "teacher" | "director" | "researcher" | "admin", string>;
  noGames: string;
  activity: { title: string; answer: (games: number, pct: number | null) => string };
  decks: { title: string; answer: (best: DeckAccuracy, worst: DeckAccuracy | null) => string; empty: string };
  evolution: { title: string; answer: (from: number, to: number, weeks: number) => string; empty: string; home: string; group: string };
  days: { title: string; answer: (n: number, weeks: number) => string };
  heat: { title: string; answer: (deck: string, a: number, b: number, pct: number) => string; empty: string };
  players: { title: string; answer: (below: number, avg: number) => string; answerOk: (avg: number) => string; empty: string };
  groups: { title: string; answer: (name: string, games: number) => string; empty: string; display: (games: number, pct: number) => string };
  perPlayer: { title: string; answer: (once: number, total: number) => string; label: string; empty: string };
  profiles: { title: string; answer: (pct: number) => string; steps: [string, string, string]; empty: string };
  time: { title: string; answer: (deck: string, s: number) => string; empty: string };
  sources: { title: string; answer: (label: string, pct: number) => string; empty: string; labels: Record<"cable" | "ble" | "app" | "unknown", string> };
  signups: { title: string; answer: (n: number, logins: number) => string; created: string; logins: string; empty: string };
  trends: { title: string; answer: (syncs: number, games: number) => string; syncs: string; games: string; turns: string };
  usage: { title: string; answer: (pct: number) => string; steps: [string, string, string, string]; empty: string };
  institutions: { title: string; answer: (name: string, games: number) => string; empty: string; display: (games: number, pct: number) => string };
}> = {
  es: {
    section: { family: "Cómo vienen jugando", teacher: "Cómo viene tu grupo", director: "Cómo viene la institución", researcher: "Lo que muestra la muestra", admin: "Uso de la plataforma" },
    noGames: "Todavía no hay partidas en este período.",
    activity: { title: "¿Cuánto vienen jugando?", answer: (g, p) => `${g} ${g === 1 ? "partida" : "partidas"}${p != null ? ` y ${p}% de acierto` : ""} en el período` },
    decks: { title: "¿En qué mazos les va mejor y peor?", answer: (b, w) => (w && w.deck !== b.deck ? `Mejor: ${b.deck} (${b.percent}%). Para practicar: ${w.deck} (${w.percent}%)` : `${b.deck}: ${b.percent}% de acierto`), empty: "Hace falta jugar al menos 5 turnos con un mazo para medir su acierto." },
    evolution: { title: "¿Está mejorando?", answer: (a, b, w) => `De ${a}% a ${b}% en ${w} semanas`, empty: "Con dos semanas de partidas ya se ve la evolución.", home: "En casa", group: "El grupo" },
    days: { title: "¿Juegan seguido?", answer: (n, w) => `${n} ${n === 1 ? "día" : "días"} con partidas en las últimas ${w} semanas` },
    heat: { title: "¿Qué cartas conviene reforzar?", answer: (d, a, b, p) => `${deckLabel(d, "Mazo")}, cartas ${a} a ${b}: ${p}% de error`, empty: "Todavía no hay suficientes respuestas por carta." },
    players: { title: "¿Quién necesita ayuda?", answer: (n, a) => `${n} ${n === 1 ? "jugador" : "jugadores"} 10 puntos o más por debajo del promedio (${a}%)`, answerOk: (a) => `Todos cerca del promedio (${a}%)`, empty: "Hace falta que cada jugador tenga al menos 5 respuestas." },
    groups: { title: "¿Cómo va cada grupo?", answer: (n, g) => `${n} es el que más juega: ${g} partidas`, empty: "Todavía no hay partidas de estudiantes asignados a grupos.", display: (g, p) => `${g} · ${p}%` },
    perPlayer: { title: "¿Cuántas partidas jugó cada chico?", answer: (o, t) => `${o} de ${t} jugaron una sola vez`, label: "Jugadores", empty: "Todavía no hay jugadores identificados." },
    profiles: { title: "¿Cuántos perfiles ya juegan?", answer: (p) => `${p}% de los perfiles ya tiene partidas`, steps: ["Perfiles", "Con partidas", "Jugaron en 30 días"], empty: "Todavía no hay perfiles." },
    time: { title: "¿En qué mazos dudan más?", answer: (d, s) => `${d}: ${s} s por respuesta (mediana)`, empty: "Las cajas todavía no enviaron tiempos de respuesta." },
    sources: { title: "¿Cómo llegan las partidas?", answer: (l, p) => `${p}% ${l.toLowerCase()}`, empty: "Todavía no hay envíos en este período.", labels: { cable: "Por cable", ble: "Por Bluetooth", app: "Desde la app", unknown: "Sin identificar" } },
    signups: { title: "¿Entra gente nueva?", answer: (n, l) => `${n} ${n === 1 ? "alta" : "altas"} y ${l} ${l === 1 ? "acceso" : "accesos"} en el período`, created: "Altas", logins: "Accesos", empty: "No hay altas ni accesos en este período." },
    trends: { title: "¿Cómo viene el uso?", answer: (s, g) => `${s} envíos y ${g} partidas en el período`, syncs: "Envíos", games: "Partidas", turns: "Turnos" },
    usage: { title: "¿Cuántas cajas se usan de verdad?", answer: (p) => `${p}% de las cajas jugó más de 4 días en el último mes`, steps: ["Cajas", "Enviaron partidas alguna vez", "Con partidas en 30 días", "Más de 4 días de juego"], empty: "Todavía no hay cajas." },
    institutions: { title: "¿Qué instituciones juegan más?", answer: (n, g) => `${n}: ${g} partidas en el período`, empty: "Todavía no hay partidas de instituciones en este período.", display: (g, p) => `${g} · ${p}%` },
  },
  en: {
    section: { family: "How play is going", teacher: "How your group is doing", director: "How the institution is doing", researcher: "What the sample shows", admin: "Platform usage" },
    noGames: "No games in this period yet.",
    activity: { title: "How much are they playing?", answer: (g, p) => `${g} ${g === 1 ? "game" : "games"}${p != null ? ` and ${p}% accuracy` : ""} in the period` },
    decks: { title: "Which decks go best and worst?", answer: (b, w) => (w && w.deck !== b.deck ? `Best: ${b.deck} (${b.percent}%). To practice: ${w.deck} (${w.percent}%)` : `${b.deck}: ${b.percent}% accuracy`), empty: "A deck needs at least 5 answers to measure accuracy." },
    evolution: { title: "Is it improving?", answer: (a, b, w) => `From ${a}% to ${b}% in ${w} weeks`, empty: "Two weeks of games are enough to show progress.", home: "At home", group: "The group" },
    days: { title: "Do they play often?", answer: (n, w) => `${n} ${n === 1 ? "day" : "days"} with games in the last ${w} weeks` },
    heat: { title: "Which cards need practice?", answer: (d, a, b, p) => `${deckLabel(d, "Deck")}, cards ${a} to ${b}: ${p}% errors`, empty: "Not enough answers per card yet." },
    players: { title: "Who needs help?", answer: (n, a) => `${n} ${n === 1 ? "player" : "players"} 10+ points below average (${a}%)`, answerOk: (a) => `Everyone near the average (${a}%)`, empty: "Each player needs at least 5 answers." },
    groups: { title: "How is each group doing?", answer: (n, g) => `${n} plays the most: ${g} games`, empty: "No games from students assigned to groups yet.", display: (g, p) => `${g} · ${p}%` },
    perPlayer: { title: "How many games did each kid play?", answer: (o, t) => `${o} of ${t} played only once`, label: "Players", empty: "No identified players yet." },
    profiles: { title: "How many profiles already play?", answer: (p) => `${p}% of profiles already have games`, steps: ["Profiles", "With games", "Played in the last 30 days"], empty: "No profiles yet." },
    time: { title: "Where do they hesitate most?", answer: (d, s) => `${d}: ${s} s per answer (median)`, empty: "The boxes haven't sent response times yet." },
    sources: { title: "How do games arrive?", answer: (l, p) => `${p}% ${l.toLowerCase()}`, empty: "No syncs in this period yet.", labels: { cable: "By cable", ble: "By Bluetooth", app: "From the app", unknown: "Unknown" } },
    signups: { title: "Are new people joining?", answer: (n, l) => `${n} sign-ups and ${l} logins in the period`, created: "Sign-ups", logins: "Logins", empty: "No sign-ups or logins in this period." },
    trends: { title: "How is usage trending?", answer: (s, g) => `${s} syncs and ${g} games in the period`, syncs: "Syncs", games: "Games", turns: "Turns" },
    usage: { title: "How many boxes are really used?", answer: (p) => `${p}% of boxes played more than 4 days last month`, steps: ["Boxes", "Ever sent games", "Games in the last 30 days", "More than 4 play days"], empty: "No boxes yet." },
    institutions: { title: "Which institutions play the most?", answer: (n, g) => `${n}: ${g} games in the period`, empty: "No institution games in this period yet.", display: (g, p) => `${g} · ${p}%` },
  },
  pt: {
    section: { family: "Como vem o jogo", teacher: "Como vem a sua turma", director: "Como vem a instituição", researcher: "O que a amostra mostra", admin: "Uso da plataforma" },
    noGames: "Ainda não há partidas neste período.",
    activity: { title: "Quanto estão jogando?", answer: (g, p) => `${g} ${g === 1 ? "partida" : "partidas"}${p != null ? ` e ${p}% de acerto` : ""} no período` },
    decks: { title: "Em quais baralhos vão melhor e pior?", answer: (b, w) => (w && w.deck !== b.deck ? `Melhor: ${b.deck} (${b.percent}%). Para praticar: ${w.deck} (${w.percent}%)` : `${b.deck}: ${b.percent}% de acerto`), empty: "Um baralho precisa de pelo menos 5 respostas para medir o acerto." },
    evolution: { title: "Está melhorando?", answer: (a, b, w) => `De ${a}% a ${b}% em ${w} semanas`, empty: "Com duas semanas de partidas já se vê a evolução.", home: "Em casa", group: "A turma" },
    days: { title: "Jogam com frequência?", answer: (n, w) => `${n} ${n === 1 ? "dia" : "dias"} com partidas nas últimas ${w} semanas` },
    heat: { title: "Quais cartas convém reforçar?", answer: (d, a, b, p) => `${deckLabel(d, "Baralho")}, cartas ${a} a ${b}: ${p}% de erro`, empty: "Ainda não há respostas suficientes por carta." },
    players: { title: "Quem precisa de ajuda?", answer: (n, a) => `${n} ${n === 1 ? "jogador" : "jogadores"} 10 pontos ou mais abaixo da média (${a}%)`, answerOk: (a) => `Todos perto da média (${a}%)`, empty: "Cada jogador precisa de pelo menos 5 respostas." },
    groups: { title: "Como vai cada turma?", answer: (n, g) => `${n} é a que mais joga: ${g} partidas`, empty: "Ainda não há partidas de estudantes atribuídos a turmas.", display: (g, p) => `${g} · ${p}%` },
    perPlayer: { title: "Quantas partidas cada criança jogou?", answer: (o, t) => `${o} de ${t} jogaram uma só vez`, label: "Jogadores", empty: "Ainda não há jogadores identificados." },
    profiles: { title: "Quantos perfis já jogam?", answer: (p) => `${p}% dos perfis já têm partidas`, steps: ["Perfis", "Com partidas", "Jogaram em 30 dias"], empty: "Ainda não há perfis." },
    time: { title: "Em quais baralhos hesitam mais?", answer: (d, s) => `${d}: ${s} s por resposta (mediana)`, empty: "As caixas ainda não enviaram tempos de resposta." },
    sources: { title: "Como chegam as partidas?", answer: (l, p) => `${p}% ${l.toLowerCase()}`, empty: "Ainda não há envios neste período.", labels: { cable: "Por cabo", ble: "Por Bluetooth", app: "Pelo app", unknown: "Não identificado" } },
    signups: { title: "Está entrando gente nova?", answer: (n, l) => `${n} cadastros e ${l} acessos no período`, created: "Cadastros", logins: "Acessos", empty: "Não há cadastros nem acessos neste período." },
    trends: { title: "Como vem o uso?", answer: (s, g) => `${s} envios e ${g} partidas no período`, syncs: "Envios", games: "Partidas", turns: "Turnos" },
    usage: { title: "Quantas caixas são usadas de verdade?", answer: (p) => `${p}% das caixas jogaram mais de 4 dias no último mês`, steps: ["Caixas", "Já enviaram partidas", "Com partidas em 30 dias", "Mais de 4 dias de jogo"], empty: "Ainda não há caixas." },
    institutions: { title: "Quais instituições jogam mais?", answer: (n, g) => `${n}: ${g} partidas no período`, empty: "Ainda não há partidas de instituições neste período.", display: (g, p) => `${g} · ${p}%` },
  },
};

function toneFor(percent: number): HBarDatum["tone"] {
  return percent >= 70 ? "green" : percent >= 55 ? "amber" : "red";
}

function worstCell(rows: HeatRow[], bucketSize = 3) {
  let best: { deck: string; a: number; b: number; pct: number; answers: number } | null = null;
  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell.percent == null) continue;
      if (!best || cell.percent > best.pct || (cell.percent === best.pct && cell.answers > best.answers)) {
        best = { deck: row.deck, a: cell.bucket * bucketSize + 1, b: cell.bucket * bucketSize + bucketSize, pct: cell.percent, answers: cell.answers };
      }
    }
  }
  return best;
}

function sourceKind(source?: string | null): "cable" | "ble" | "app" | "unknown" {
  const s = (source || "").toLowerCase();
  if (s.includes("cable") || s.includes("usb") || s.includes("serial")) return "cable";
  if (s.includes("ble") || s.includes("bluetooth")) return "ble";
  if (s.includes("app") || s.includes("mobile") || s.includes("android") || s.includes("ios")) return "app";
  return "unknown";
}

function dailyCounts(times: number[], days: number, now = Date.now()) {
  const DAY = 86400000;
  const start = new Date(now - (days - 1) * DAY);
  start.setHours(0, 0, 0, 0);
  const points = Array.from({ length: days }, (_, i) => ({ time: start.getTime() + i * DAY, value: 0 }));
  for (const time of times) {
    const index = Math.floor((time - start.getTime()) / DAY);
    if (index >= 0 && index < days) points[index].value += 1;
  }
  return points;
}

function parseTime(value?: string | null) {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function syncSources(syncs: Syncish[], days: number, now = Date.now()) {
  const cutoff = now - days * 86400000;
  const counts = new Map<"cable" | "ble" | "app" | "unknown", number>();
  for (const sync of syncs) {
    const time = parseTime(sync.syncedAt || sync.receivedAt || sync.startedAt);
    if (time != null && time < cutoff) continue;
    const kind = sourceKind(sync.source || sync.sourceType);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return [...counts.entries()].map(([kind, value]) => ({ kind, value })).sort((x, y) => y.value - x.value);
}

// ------------------------------------------------------------ piezas comunes

function useRange(initial: DashboardTimeRange = "30d") {
  const [range, setRange] = useState<DashboardTimeRange>(initial);
  return { range, setRange, days: rangeToDays(range) ?? 30 };
}

function useDeckLink() {
  const router = useRouter();
  return (deck: string) => router.push(`/games?deck=${encodeURIComponent(deck)}`);
}

function ActivityPanel({ games, days }: { games: GameRecord[]; days: number }) {
  const { language } = useChartText();
  const t = T[language];
  const series = useMemo(() => activitySeries(games, days as 7 | 30 | 90), [games, days]);
  const answers = series.points.reduce((s, p) => s + p.answers, 0);
  const correct = series.points.reduce((s, p) => s + p.correct, 0);
  return (
    <ChartPanel
      title={t.activity.title}
      answer={t.activity.answer(games.length, answers ? Math.round((correct / answers) * 100) : null)}
      empty={games.length === 0}
      emptyText={t.noGames}
      csvRows={series.points.map((p) => ({ fecha: p.key, partidas: p.games, respuestas: p.answers, correctas: p.correct, acierto: p.percent ?? "" }))}
    >
      <ActivityPair points={series.points} unit={series.unit} />
    </ChartPanel>
  );
}

function DeckPanel({ games }: { games: GameRecord[] }) {
  const { language } = useChartText();
  const t = T[language];
  const goDeck = useDeckLink();
  const decks = useMemo(() => deckAccuracy(games), [games]);
  const worst = decks.length > 1 ? decks[decks.length - 1] : null;
  return (
    <ChartPanel
      title={t.decks.title}
      answer={decks[0] ? t.decks.answer(decks[0], worst) : undefined}
      empty={decks.length === 0}
      emptyText={games.length === 0 ? t.noGames : t.decks.empty}
      csvRows={decks.map((d) => ({ mazo: d.deck, partidas: d.games, respuestas: d.answers, correctas: d.correct, acierto: d.percent }))}
    >
      <HBarChart
        max={100}
        onSelect={goDeck}
        data={decks.slice(0, 10).map((d) => ({ label: d.deck, value: d.percent, display: `${d.percent}%`, tone: toneFor(d.percent), hint: `${d.percent}% · ${d.correct}/${d.answers}` }))}
      />
    </ChartPanel>
  );
}

function EvolutionPanel({ games, label }: { games: GameRecord[]; label: string }) {
  const { language } = useChartText();
  const t = T[language];
  const points = useMemo(() => weeklyAccuracy(games, 8), [games]);
  const known = points.filter((p) => p.percent != null);
  return (
    <ChartPanel
      title={t.evolution.title}
      answer={known.length >= 2 ? t.evolution.answer(known[0].percent as number, known[known.length - 1].percent as number, points.length) : undefined}
      empty={known.length < 2}
      emptyText={t.evolution.empty}
      csvRows={points.map((p) => ({ semana: p.key, respuestas: p.answers, acierto: p.percent ?? "" }))}
    >
      <WeeklyAccuracyChart points={points} focusLabel={label} />
    </ChartPanel>
  );
}

function DaysPanel({ games }: { games: GameRecord[] }) {
  const { language } = useChartText();
  const t = T[language];
  const days = useMemo(() => playDays(games, 12), [games]);
  const played = days.filter((d) => d.games > 0).length;
  return (
    <ChartPanel title={t.days.title} answer={t.days.answer(played, 12)} csvRows={days.map((d) => ({ dia: d.key, partidas: d.games }))}>
      <PlayCalendar days={days} />
    </ChartPanel>
  );
}

function HeatPanel({ games }: { games: GameRecord[] }) {
  const { language } = useChartText();
  const t = T[language];
  const goDeck = useDeckLink();
  const rows = useMemo(() => cardHeatmap(games), [games]);
  const worst = worstCell(rows);
  return (
    <ChartPanel
      className="xl:col-span-2"
      title={t.heat.title}
      answer={worst ? t.heat.answer(worst.deck, worst.a, worst.b, worst.pct) : undefined}
      empty={!worst}
      emptyText={games.length === 0 ? t.noGames : t.heat.empty}
      csvRows={rows.flatMap((r) => r.cells.map((c) => ({ mazo: r.deck, cartas: `${c.bucket * 3 + 1}-${c.bucket * 3 + 3}`, respuestas: c.answers, errores: c.errors, error: c.percent ?? "" })))}
    >
      <CardHeatmap rows={rows} onSelectDeck={goDeck} />
    </ChartPanel>
  );
}

function PlayersPanel({ games }: { games: GameRecord[] }) {
  const { language } = useChartText();
  const t = T[language];
  const { players, average } = useMemo(() => playerAccuracy(games), [games]);
  const below = average == null ? 0 : players.filter((p) => p.percent < average - 10).length;
  return (
    <ChartPanel
      className="xl:col-span-2"
      title={t.players.title}
      answer={average != null ? (below ? t.players.answer(below, average) : t.players.answerOk(average)) : undefined}
      empty={players.length === 0}
      emptyText={games.length === 0 ? t.noGames : t.players.empty}
      csvRows={players.map((p) => ({ jugador: p.name, partidas: p.games, respuestas: p.answers, acierto: p.percent }))}
    >
      <PlayerDots players={players.slice(0, 20)} average={average} />
    </ChartPanel>
  );
}

function PerPlayerPanel({ games }: { games: GameRecord[] }) {
  const { language } = useChartText();
  const t = T[language];
  const bins = useMemo(() => gamesPerPlayer(games), [games]);
  const total = bins.reduce((s, b) => s + b.value, 0);
  return (
    <ChartPanel
      title={t.perPlayer.title}
      answer={total ? t.perPlayer.answer(bins[0].value, total) : undefined}
      empty={total === 0}
      emptyText={games.length === 0 ? t.noGames : t.perPlayer.empty}
      csvRows={bins.map((b) => ({ partidas: b.label, jugadores: b.value }))}
    >
      <ColumnChart data={bins} label={t.perPlayer.label} />
    </ChartPanel>
  );
}

function ProfileFunnelPanel({ profiles }: { profiles: ProfileOverviewRecord[] }) {
  const { language } = useChartText();
  const t = T[language];
  const steps = useMemo(() => profileFunnel(profiles, t.profiles.steps), [profiles, t]);
  const pct = steps[0].value ? Math.round((steps[1].value / steps[0].value) * 100) : 0;
  return (
    <ChartPanel title={t.profiles.title} answer={t.profiles.answer(pct)} empty={profiles.length === 0} emptyText={t.profiles.empty} csvRows={steps.map((s) => ({ paso: s.label, perfiles: s.value }))}>
      <FunnelChart steps={steps} />
    </ChartPanel>
  );
}

// ------------------------------------------------------------ paneles por rol

type BaseProps = { games: GameRecord[] };

export function FamilyCharts({ games }: BaseProps) {
  const { language } = useChartText();
  const t = T[language];
  const { range, setRange, days } = useRange();
  const inRange = useMemo(() => filterGamesByDays(games, days), [games, days]);
  return (
    <section className="space-y-5" aria-label={t.section.family}>
      <ChartsHeader title={t.section.family} range={range} onRange={setRange} />
      <ChartGrid>
        <ActivityPanel games={inRange} days={days} />
        <DeckPanel games={inRange} />
        <EvolutionPanel games={games} label={t.evolution.home} />
        <DaysPanel games={games} />
        <HeatPanel games={inRange} />
      </ChartGrid>
    </section>
  );
}

export function TeacherCharts({ games }: BaseProps) {
  const { language } = useChartText();
  const t = T[language];
  const { range, setRange, days } = useRange();
  const inRange = useMemo(() => filterGamesByDays(games, days), [games, days]);
  return (
    <section className="space-y-5" aria-label={t.section.teacher}>
      <ChartsHeader title={t.section.teacher} range={range} onRange={setRange} />
      <ChartGrid>
        <ActivityPanel games={inRange} days={days} />
        <DeckPanel games={inRange} />
        <PlayersPanel games={inRange} />
        <HeatPanel games={inRange} />
        <EvolutionPanel games={games} label={t.evolution.group} />
        <DaysPanel games={games} />
      </ChartGrid>
    </section>
  );
}

export function DirectorCharts({
  games,
  profiles,
  students,
  groups,
}: BaseProps & { profiles: ProfileOverviewRecord[]; students: Array<{ id: string; classGroupId: string }>; groups: Array<{ id: string; name: string }> }) {
  const { language } = useChartText();
  const t = T[language];
  const { range, setRange, days } = useRange();
  const inRange = useMemo(() => filterGamesByDays(games, days), [games, days]);
  const groupStats = useMemo(() => groupComparison(inRange, students, groups), [inRange, students, groups]);
  return (
    <section className="space-y-5" aria-label={t.section.director}>
      <ChartsHeader title={t.section.director} range={range} onRange={setRange} />
      <ChartGrid>
        <ActivityPanel games={inRange} days={days} />
        <ChartPanel
          title={t.groups.title}
          answer={groupStats[0] ? t.groups.answer(groupStats[0].name, groupStats[0].games) : undefined}
          empty={groupStats.length === 0}
          emptyText={t.groups.empty}
          csvRows={groupStats.map((g) => ({ grupo: g.name, partidas: g.games, respuestas: g.answers, acierto: g.percent }))}
        >
          <HBarChart data={groupStats.slice(0, 10).map((g) => ({ label: g.name, value: g.games, display: t.groups.display(g.games, g.percent), tone: "blue", hint: t.groups.display(g.games, g.percent) }))} />
        </ChartPanel>
        <DeckPanel games={inRange} />
        <PerPlayerPanel games={inRange} />
        <ProfileFunnelPanel profiles={profiles} />
      </ChartGrid>
    </section>
  );
}

export function ResearcherCharts({ games, syncs, users }: BaseProps & { syncs: Syncish[]; users: Userish[] }) {
  const { language } = useChartText();
  const t = T[language];
  const { range, setRange, days } = useRange();
  const inRange = useMemo(() => filterGamesByDays(games, days), [games, days]);
  const times = useMemo(() => responseTimeByDeck(inRange), [inRange]);
  const sources = useMemo(() => syncSources(syncs, days), [syncs, days]);
  const sourceTotal = sources.reduce((s, x) => s + x.value, 0);
  const created = useMemo(() => dailyCounts(users.map((u) => parseTime(u.createdAt)).filter((x): x is number => x != null), days), [users, days]);
  const logins = useMemo(() => dailyCounts(users.map((u) => parseTime(u.lastLoginAt)).filter((x): x is number => x != null), days), [users, days]);
  const createdTotal = created.reduce((s, p) => s + p.value, 0);
  const loginTotal = logins.reduce((s, p) => s + p.value, 0);
  return (
    <section className="space-y-5" aria-label={t.section.researcher}>
      <ChartsHeader title={t.section.researcher} range={range} onRange={setRange} />
      <ChartGrid>
        <ActivityPanel games={inRange} days={days} />
        <DeckPanel games={inRange} />
        <ChartPanel
          title={t.time.title}
          answer={times[0] ? t.time.answer(times[0].deck, times[0].medianSeconds) : undefined}
          empty={times.length === 0}
          emptyText={t.time.empty}
          csvRows={times.map((x) => ({ mazo: x.deck, mediana_segundos: x.medianSeconds, respuestas: x.answers }))}
        >
          <HBarChart unit=" s" data={times.slice(0, 10).map((x) => ({ label: x.deck, value: x.medianSeconds, display: `${x.medianSeconds} s`, tone: "blue" }))} />
        </ChartPanel>
        <PerPlayerPanel games={inRange} />
        <ChartPanel
          title={t.sources.title}
          answer={sources[0] ? t.sources.answer(t.sources.labels[sources[0].kind], Math.round((sources[0].value / sourceTotal) * 100)) : undefined}
          empty={sourceTotal === 0}
          emptyText={t.sources.empty}
          csvRows={sources.map((x) => ({ origen: t.sources.labels[x.kind], envios: x.value }))}
        >
          <HBarChart data={sources.map((x) => ({ label: t.sources.labels[x.kind], value: x.value, display: String(x.value), tone: x.kind === "unknown" ? "gray" : "blue" }))} />
        </ChartPanel>
        <ChartPanel title={t.signups.title} answer={t.signups.answer(createdTotal, loginTotal)} empty={createdTotal + loginTotal === 0} emptyText={t.signups.empty}>
          <div className="grid gap-4 sm:grid-cols-2">
            <MiniTrend label={t.signups.created} points={created} />
            <MiniTrend label={t.signups.logins} points={logins} color={CHART.gray} />
          </div>
        </ChartPanel>
      </ChartGrid>
    </section>
  );
}

export function AdminCharts({
  games,
  syncs,
  devices,
  institutions,
}: BaseProps & { syncs: Syncish[]; devices: Deviceish[]; institutions: Array<{ id: string; name: string }> }) {
  const { language } = useChartText();
  const t = T[language];
  const { range, setRange, days } = useRange();
  const inRange = useMemo(() => filterGamesByDays(games, days), [games, days]);
  const syncTimes = useMemo(() => syncs.map((s) => parseTime(s.syncedAt || s.receivedAt || s.startedAt)).filter((x): x is number => x != null), [syncs]);
  const syncSeries = useMemo(() => dailyCounts(syncTimes, days), [syncTimes, days]);
  const gameSeries = useMemo(() => dailyCounts(games.map((g) => gameDate(g)).filter((x): x is number => x != null), days), [games, days]);
  const turnSeries = useMemo(() => {
    const times: number[] = [];
    for (const game of games) {
      const time = gameDate(game);
      if (time == null) continue;
      for (let i = 0; i < (game.turns?.length ?? 0); i += 1) times.push(time);
    }
    return dailyCounts(times, days);
  }, [games, days]);
  const syncTotal = syncSeries.reduce((s, p) => s + p.value, 0);
  const funnel = useMemo(() => usageFunnel(devices, syncs, games, t.usage.steps), [devices, syncs, games, t]);
  const regularPct = funnel[0].value ? Math.round((funnel[3].value / funnel[0].value) * 100) : 0;
  const byInstitution = useMemo(() => {
    const names = new Map(institutions.map((i) => [i.id, i.name]));
    const map = new Map<string, { games: number; answers: number; correct: number }>();
    for (const game of inRange) {
      if (!game.educationalCenterId) continue;
      const entry = map.get(game.educationalCenterId) ?? { games: 0, answers: 0, correct: 0 };
      entry.games += 1;
      for (const turn of game.turns || []) {
        entry.answers += 1;
        if (turn.success) entry.correct += 1;
      }
      map.set(game.educationalCenterId, entry);
    }
    return [...map.entries()]
      .map(([id, v]) => ({ name: names.get(id) || id, games: v.games, percent: v.answers ? Math.round((v.correct / v.answers) * 100) : 0 }))
      .sort((a, b) => b.games - a.games)
      .slice(0, 8);
  }, [inRange, institutions]);
  return (
    <section className="space-y-5" aria-label={t.section.admin}>
      <ChartsHeader title={t.section.admin} range={range} onRange={setRange} />
      <ChartGrid>
        <ChartPanel className="xl:col-span-2" title={t.trends.title} answer={t.trends.answer(syncTotal, inRange.length)} csvRows={syncSeries.map((p, i) => ({ dia: new Date(p.time).toISOString().slice(0, 10), envios: p.value, partidas: gameSeries[i]?.value ?? 0, turnos: turnSeries[i]?.value ?? 0 }))}>
          <div className="grid gap-5 md:grid-cols-3">
            <MiniTrend label={t.trends.syncs} points={syncSeries} color={CHART.gray} />
            <MiniTrend label={t.trends.games} points={gameSeries} />
            <MiniTrend label={t.trends.turns} points={turnSeries} color={CHART.green} />
          </div>
        </ChartPanel>
        <ChartPanel title={t.usage.title} answer={t.usage.answer(regularPct)} empty={funnel[0].value === 0} emptyText={t.usage.empty} csvRows={funnel.map((s) => ({ paso: s.label, cajas: s.value }))}>
          <FunnelChart steps={funnel} />
        </ChartPanel>
        <ChartPanel
          title={t.institutions.title}
          answer={byInstitution[0] ? t.institutions.answer(byInstitution[0].name, byInstitution[0].games) : undefined}
          empty={byInstitution.length === 0}
          emptyText={t.institutions.empty}
          csvRows={byInstitution.map((x) => ({ institucion: x.name, partidas: x.games, acierto: x.percent }))}
        >
          <HBarChart data={byInstitution.map((x) => ({ label: x.name, value: x.games, display: t.institutions.display(x.games, x.percent), tone: "blue" }))} />
        </ChartPanel>
      </ChartGrid>
    </section>
  );
}

// ------------------------------------------------------------ administración con resumen del servidor

export function PlatformTrendsPanel({
  points,
  range,
  onRange,
}: {
  points: Array<{ time: number; syncs: number; games: number; turns: number }>;
  range: DashboardTimeRange;
  onRange: (range: DashboardTimeRange) => void;
}) {
  const { language } = useChartText();
  const t = T[language];
  const sorted = [...points].filter((p) => Number.isFinite(p.time)).sort((a, b) => a.time - b.time);
  const syncTotal = sorted.reduce((s, p) => s + p.syncs, 0);
  const gameTotal = sorted.reduce((s, p) => s + p.games, 0);
  return (
    <section className="space-y-5" aria-label={t.section.admin}>
      <ChartsHeader title={t.section.admin} range={range} onRange={onRange} />
      <ChartPanel
        title={t.trends.title}
        answer={t.trends.answer(syncTotal, gameTotal)}
        empty={sorted.length === 0}
        emptyText={t.noGames}
        csvRows={sorted.map((p) => ({ dia: new Date(p.time).toISOString().slice(0, 10), envios: p.syncs, partidas: p.games, turnos: p.turns }))}
      >
        <div className="grid gap-5 md:grid-cols-3">
          <MiniTrend label={t.trends.syncs} points={sorted.map((p) => ({ time: p.time, value: p.syncs }))} color={CHART.gray} />
          <MiniTrend label={t.trends.games} points={sorted.map((p) => ({ time: p.time, value: p.games }))} />
          <MiniTrend label={t.trends.turns} points={sorted.map((p) => ({ time: p.time, value: p.turns }))} color={CHART.green} />
        </div>
      </ChartPanel>
    </section>
  );
}

export function InstitutionLoadPanel({ items, games, syncs, devices }: { items: Array<{ label: string; value: number; secondaryValue?: number }>; games: GameRecord[]; syncs: Syncish[]; devices: Deviceish[] }) {
  const { language } = useChartText();
  const t = T[language];
  const top = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);
  const funnel = useMemo(() => usageFunnel(devices, syncs, games, t.usage.steps), [devices, syncs, games, t]);
  const regularPct = funnel[0].value ? Math.round((funnel[3].value / funnel[0].value) * 100) : 0;
  const showFunnel = games.length > 0 && devices.length > 0;
  return (
    <ChartGrid>
      {showFunnel ? (
        <ChartPanel title={t.usage.title} answer={t.usage.answer(regularPct)} csvRows={funnel.map((s) => ({ paso: s.label, cajas: s.value }))}>
          <FunnelChart steps={funnel} />
        </ChartPanel>
      ) : null}
      <ChartPanel
        className={showFunnel ? undefined : "xl:col-span-2"}
        title={t.institutions.title}
        answer={top[0] ? t.institutions.answer(top[0].label, top[0].value) : undefined}
        empty={top.length === 0}
        emptyText={t.institutions.empty}
        csvRows={top.map((x) => ({ institucion: x.label, partidas: x.value, turnos: x.secondaryValue ?? "" }))}
      >
        <HBarChart data={top.map((x) => ({ label: x.label, value: x.value, display: String(x.value), tone: "blue" }))} />
      </ChartPanel>
    </ChartGrid>
  );
}
