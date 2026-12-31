import type { GameRecord, GameTurnRecord } from "@/features/games/types";
import { gameDate } from "@/features/dashboard/home-insights";

/*
 * Cálculos de aprendizaje para los gráficos de los paneles. Todas las
 * funciones son puras y reciben las partidas ya recortadas al período.
 */

const DAY = 24 * 60 * 60 * 1000;

export type RangeDays = 7 | 30 | 90 | null;

export function rangeToDays(range: "7d" | "30d" | "90d" | "all"): RangeDays {
  return range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : null;
}

function dayKey(time: number) {
  const date = new Date(time);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfDay(time: number) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function startOfWeek(time: number) {
  const date = new Date(startOfDay(time));
  const offset = (date.getDay() + 6) % 7; // semana de lunes a domingo
  date.setDate(date.getDate() - offset);
  return date.getTime();
}

function pct(correct: number, total: number) {
  return total > 0 ? Math.round((correct / total) * 100) : 0;
}

export function filterGamesByDays(games: GameRecord[], days: RangeDays, now = Date.now()) {
  if (days == null) return games;
  const cutoff = now - days * DAY;
  return games.filter((game) => {
    const time = gameDate(game);
    return time != null && time >= cutoff;
  });
}

// ------------------------------------------------------------ actividad

export type ActivityPoint = { key: string; time: number; games: number; answers: number; correct: number; percent: number | null };

/**
 * Partidas y acierto por día (o por semana si el período es largo). Incluye
 * los días sin partidas para que el gráfico no salte fechas.
 */
export function activitySeries(games: GameRecord[], days: RangeDays, now = Date.now()): { unit: "day" | "week"; points: ActivityPoint[] } {
  const times = games.map((game) => gameDate(game)).filter((time): time is number => time != null);
  if (times.length === 0) return { unit: "day", points: [] };
  const span = days ?? Math.max(1, Math.ceil((now - Math.min(...times)) / DAY));
  const unit: "day" | "week" = span > 45 ? "week" : "day";
  const bucket = unit === "day" ? startOfDay : startOfWeek;
  const step = unit === "day" ? DAY : 7 * DAY;
  const end = bucket(now);
  const start = bucket(days != null ? now - (days - 1) * DAY : Math.min(...times));
  const map = new Map<number, ActivityPoint>();
  for (let t = start; t <= end; t += step) {
    const b = bucket(t);
    map.set(b, { key: dayKey(b), time: b, games: 0, answers: 0, correct: 0, percent: null });
  }
  for (const game of games) {
    const time = gameDate(game);
    if (time == null) continue;
    const point = map.get(bucket(time));
    if (!point) continue;
    point.games += 1;
    for (const turn of game.turns || []) {
      point.answers += 1;
      if (turn.success) point.correct += 1;
    }
  }
  const points = [...map.values()].sort((a, b) => a.time - b.time);
  for (const point of points) point.percent = point.answers > 0 ? pct(point.correct, point.answers) : null;
  return { unit, points };
}

// ------------------------------------------------------------ mazos

export type DeckAccuracy = { deck: string; answers: number; correct: number; percent: number; games: number };

export function deckAccuracy(games: GameRecord[], minAnswers = 5): DeckAccuracy[] {
  const map = new Map<string, DeckAccuracy>();
  for (const game of games) {
    const deck = (game.deckName || "").trim();
    if (!deck) continue;
    const entry = map.get(deck) ?? { deck, answers: 0, correct: 0, percent: 0, games: 0 };
    entry.games += 1;
    for (const turn of game.turns || []) {
      entry.answers += 1;
      if (turn.success) entry.correct += 1;
    }
    map.set(deck, entry);
  }
  return [...map.values()]
    .filter((entry) => entry.answers >= minAnswers)
    .map((entry) => ({ ...entry, percent: pct(entry.correct, entry.answers) }))
    .sort((a, b) => b.percent - a.percent || b.answers - a.answers);
}

export type DeckTime = { deck: string; medianSeconds: number; answers: number };

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function responseTimeByDeck(games: GameRecord[], minAnswers = 5): DeckTime[] {
  const map = new Map<string, number[]>();
  for (const game of games) {
    const deck = (game.deckName || "").trim();
    if (!deck) continue;
    for (const turn of game.turns || []) {
      const seconds = turn.playTimeSeconds;
      if (seconds == null || !Number.isFinite(seconds) || seconds <= 0 || seconds > 600) continue;
      const list = map.get(deck) ?? [];
      list.push(seconds);
      map.set(deck, list);
    }
  }
  return [...map.entries()]
    .filter(([, values]) => values.length >= minAnswers)
    .map(([deck, values]) => ({ deck, medianSeconds: Math.round(median(values) * 10) / 10, answers: values.length }))
    .sort((a, b) => b.medianSeconds - a.medianSeconds);
}

// ------------------------------------------------------------ evolución

export type WeeklyAccuracyPoint = { key: string; time: number; percent: number | null; answers: number; groupPercent: number | null };

/**
 * Acierto semanal. Si se pasa `isFocus`, la serie principal son los turnos de
 * ese jugador y `groupPercent` el promedio de todos.
 */
export function weeklyAccuracy(games: GameRecord[], weeks = 8, now = Date.now(), isFocus?: (turn: GameTurnRecord) => boolean): WeeklyAccuracyPoint[] {
  const end = startOfWeek(now);
  const points = new Map<number, { focus: [number, number]; all: [number, number] }>();
  for (let i = weeks - 1; i >= 0; i -= 1) points.set(end - i * 7 * DAY, { focus: [0, 0], all: [0, 0] });
  for (const game of games) {
    for (const turn of game.turns || []) {
      const time = turn.turnStartDate ? new Date(turn.turnStartDate).getTime() : gameDate(game);
      if (time == null || Number.isNaN(time)) continue;
      const entry = points.get(startOfWeek(time));
      if (!entry) continue;
      entry.all[1] += 1;
      if (turn.success) entry.all[0] += 1;
      if (!isFocus || isFocus(turn)) {
        entry.focus[1] += 1;
        if (turn.success) entry.focus[0] += 1;
      }
    }
  }
  return [...points.entries()].map(([time, value]) => ({
    key: dayKey(time),
    time,
    answers: value.focus[1],
    percent: value.focus[1] >= 3 ? pct(value.focus[0], value.focus[1]) : null,
    groupPercent: isFocus && value.all[1] >= 3 ? pct(value.all[0], value.all[1]) : null,
  }));
}

// ------------------------------------------------------------ cartas difíciles

export type HeatCell = { bucket: number; answers: number; errors: number; percent: number | null };
export type HeatRow = { deck: string; cells: HeatCell[]; answers: number };

/** Número de carta dentro del mazo (1–36) a partir del código de la carta. */
export function cardNumber(cardId: string | null | undefined): number | null {
  if (!cardId) return null;
  const text = String(cardId).trim();
  const dotted = text.match(/(?:^|\D)\d+[.\-_]\d+[.\-_](\d{1,2})$/);
  if (dotted) return Number(dotted[1]);
  const digits = text.replace(/\D/g, "");
  if (digits.length >= 2) {
    const n = Number(digits.slice(-2));
    return n >= 1 && n <= 36 ? n : null;
  }
  return null;
}

/** Mapa mazo × grupo de 3 cartas con el % de error. */
export function cardHeatmap(games: GameRecord[], { bucketSize = 3, cards = 36, minAnswers = 2 } = {}): HeatRow[] {
  const buckets = Math.ceil(cards / bucketSize);
  const map = new Map<string, HeatRow>();
  for (const game of games) {
    const deck = (game.deckName || "").trim();
    if (!deck) continue;
    for (const turn of game.turns || []) {
      const n = cardNumber(turn.cardId);
      if (n == null || n < 1 || n > cards) continue;
      const row = map.get(deck) ?? { deck, answers: 0, cells: Array.from({ length: buckets }, (_, b) => ({ bucket: b, answers: 0, errors: 0, percent: null })) };
      const cell = row.cells[Math.floor((n - 1) / bucketSize)];
      cell.answers += 1;
      row.answers += 1;
      if (!turn.success) cell.errors += 1;
      map.set(deck, row);
    }
  }
  const rows = [...map.values()];
  for (const row of rows) for (const cell of row.cells) cell.percent = cell.answers >= minAnswers ? pct(cell.errors, cell.answers) : null;
  return rows.sort((a, b) => a.deck.localeCompare(b.deck, "es", { numeric: true }));
}

// ------------------------------------------------------------ días de juego

export type PlayDay = { key: string; time: number; games: number };

export function playDays(games: GameRecord[], weeks = 12, now = Date.now()): PlayDay[] {
  const end = startOfDay(now);
  const start = startOfWeek(end - (weeks - 1) * 7 * DAY);
  const map = new Map<number, PlayDay>();
  for (let t = start; t <= end; t += DAY) {
    const b = startOfDay(t + 2 * 60 * 60 * 1000); // evita saltos por cambio de hora
    map.set(b, { key: dayKey(b), time: b, games: 0 });
  }
  for (const game of games) {
    const time = gameDate(game);
    if (time == null) continue;
    const day = map.get(startOfDay(time));
    if (day) day.games += 1;
  }
  return [...map.values()].sort((a, b) => a.time - b.time);
}

// ------------------------------------------------------------ jugadores

export type PlayerAccuracy = { key: string; name: string; answers: number; percent: number; games: number };

function playerKeyOf(turn: GameTurnRecord) {
  return turn.studentId || turn.externalPlayerUid || turn.gamePlayerId || null;
}

export function playerAccuracy(games: GameRecord[], minAnswers = 5): { players: PlayerAccuracy[]; average: number | null } {
  const map = new Map<string, { name: string; answers: number; correct: number; games: Set<string> }>();
  let total = 0;
  let correct = 0;
  for (const game of games) {
    const names = new Map<string, string>();
    for (const player of game.players || []) {
      const key = player.studentId || player.externalPlayerUid || player.id;
      names.set(player.id, player.playerName || "");
      if (key) names.set(key, player.playerName || "");
    }
    for (const turn of game.turns || []) {
      total += 1;
      if (turn.success) correct += 1;
      const key = playerKeyOf(turn);
      if (!key) continue;
      const entry = map.get(key) ?? { name: names.get(key) || (turn.gamePlayerId ? names.get(turn.gamePlayerId) : "") || "", answers: 0, correct: 0, games: new Set<string>() };
      entry.answers += 1;
      if (turn.success) entry.correct += 1;
      entry.games.add(game.id);
      if (!entry.name) entry.name = names.get(key) || "";
      map.set(key, entry);
    }
  }
  const players = [...map.entries()]
    .filter(([, value]) => value.answers >= minAnswers)
    .map(([key, value]) => ({ key, name: value.name || "Jugador", answers: value.answers, percent: pct(value.correct, value.answers), games: value.games.size }))
    .sort((a, b) => a.percent - b.percent);
  return { players, average: total > 0 ? pct(correct, total) : null };
}

/** Cuántas partidas jugó cada jugador, agrupado en tramos. */
export function gamesPerPlayer(games: GameRecord[]): Array<{ label: string; value: number }> {
  const counts = new Map<string, Set<string>>();
  for (const game of games) {
    for (const player of game.players || []) {
      const key = player.studentId || player.externalPlayerUid || (player.playerName ? `n:${player.playerName}` : null);
      if (!key) continue;
      const set = counts.get(key) ?? new Set<string>();
      set.add(game.id);
      counts.set(key, set);
    }
  }
  const bins = [
    { label: "1", min: 1, max: 1 },
    { label: "2–3", min: 2, max: 3 },
    { label: "4–6", min: 4, max: 6 },
    { label: "7–10", min: 7, max: 10 },
    { label: "11+", min: 11, max: Infinity },
  ];
  const values = [...counts.values()].map((set) => set.size);
  return bins.map((bin) => ({ label: bin.label, value: values.filter((v) => v >= bin.min && v <= bin.max).length }));
}

// ------------------------------------------------------------ grupos

export type GroupStat = { id: string; name: string; games: number; answers: number; percent: number };

export function groupComparison(
  games: GameRecord[],
  students: Array<{ id: string; classGroupId: string }>,
  groups: Array<{ id: string; name: string }>,
): GroupStat[] {
  const groupOf = new Map(students.map((student) => [student.id, student.classGroupId]));
  const names = new Map(groups.map((group) => [group.id, group.name]));
  const map = new Map<string, { games: Set<string>; answers: number; correct: number }>();
  for (const game of games) {
    for (const turn of game.turns || []) {
      const groupId = turn.studentId ? groupOf.get(turn.studentId) : undefined;
      if (!groupId) continue;
      const entry = map.get(groupId) ?? { games: new Set<string>(), answers: 0, correct: 0 };
      entry.games.add(game.id);
      entry.answers += 1;
      if (turn.success) entry.correct += 1;
      map.set(groupId, entry);
    }
  }
  return [...map.entries()]
    .map(([id, value]) => ({ id, name: names.get(id) || "Grupo", games: value.games.size, answers: value.answers, percent: pct(value.correct, value.answers) }))
    .sort((a, b) => b.games - a.games);
}

// ------------------------------------------------------------ embudos

export type FunnelStep = { label: string; value: number };

export function usageFunnel(
  devices: Array<{ id: string; deviceId?: string | null }>,
  syncs: Array<{ deviceId?: string | null; bleDeviceId?: string | null; device?: { id?: string | null; deviceId?: string | null } | null }>,
  games: GameRecord[],
  labels: [string, string, string, string],
  now = Date.now(),
): FunnelStep[] {
  const idsOf = (d: { id: string; deviceId?: string | null }) => [d.id, d.deviceId].filter(Boolean) as string[];
  const synced = new Set<string>();
  for (const sync of syncs) for (const id of [sync.deviceId, sync.bleDeviceId, sync.device?.id, sync.device?.deviceId]) if (id) synced.add(id);
  const recent = filterGamesByDays(games, 30, now);
  const daysByDevice = new Map<string, Set<string>>();
  for (const game of recent) {
    if (!game.bleDeviceId) continue;
    const time = gameDate(game);
    if (time == null) continue;
    const set = daysByDevice.get(game.bleDeviceId) ?? new Set<string>();
    set.add(dayKey(time));
    daysByDevice.set(game.bleDeviceId, set);
  }
  const withSync = devices.filter((d) => idsOf(d).some((id) => synced.has(id)));
  const withGames = devices.filter((d) => idsOf(d).some((id) => daysByDevice.has(id)));
  const regular = devices.filter((d) => idsOf(d).some((id) => (daysByDevice.get(id)?.size ?? 0) > 4));
  return [
    { label: labels[0], value: devices.length },
    { label: labels[1], value: withSync.length },
    { label: labels[2], value: withGames.length },
    { label: labels[3], value: regular.length },
  ];
}

export function profileFunnel(
  profiles: Array<{ sessionCount: number; lastSessionAt?: string | null }>,
  labels: [string, string, string],
  now = Date.now(),
): FunnelStep[] {
  const played = profiles.filter((p) => p.sessionCount > 0);
  const recent = played.filter((p) => {
    const t = p.lastSessionAt ? Date.parse(p.lastSessionAt) : NaN;
    return Number.isFinite(t) && now - t <= 30 * DAY;
  });
  return [
    { label: labels[0], value: profiles.length },
    { label: labels[1], value: played.length },
    { label: labels[2], value: recent.length },
  ];
}
