/**
 * Cálculos del inicio de familia y docente.
 * Funciones puras: reciben las partidas, envíos, cajas y perfiles que ya trae
 * el dashboard y devuelven respuestas a las preguntas de cada rol.
 */
import type { GameRecord } from "@/features/games/types";

const DAY = 24 * 60 * 60 * 1000;

export function gameDate(game: Pick<GameRecord, "startDate" | "createdAt" | "updatedAt">) {
  const value = game.startDate || game.createdAt || game.updatedAt;
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(time) ? time : null;
}

function withinDays(time: number | null, days: number, now: number) {
  return time !== null && time <= now && now - time < days * DAY;
}

/** Partidas jugadas en los últimos `days` días. */
export function gamesInLastDays(games: GameRecord[], days: number, now = Date.now()) {
  return games.filter((game) => withinDays(gameDate(game), days, now)).length;
}

/** Días distintos con al menos una partida en los últimos `days` días. */
export function playDaysInLastDays(games: GameRecord[], days: number, now = Date.now()) {
  const keys = new Set<string>();
  for (const game of games) {
    const time = gameDate(game);
    if (withinDays(time, days, now)) keys.add(new Date(time as number).toISOString().slice(0, 10));
  }
  return keys.size;
}

/** Respuestas correctas sobre el total, en los últimos `days` días. Null si no hay respuestas. */
export function answerAccuracy(games: GameRecord[], days: number, now = Date.now()) {
  let total = 0;
  let correct = 0;
  for (const game of games) {
    if (!withinDays(gameDate(game), days, now)) continue;
    for (const turn of game.turns || []) {
      total += 1;
      if (turn.success) correct += 1;
    }
  }
  return total ? { correct, total, percent: Math.round((correct / total) * 100) } : null;
}

/** Fecha del envío más reciente, o null. */
export function latestSyncTime(syncs: Array<{ syncedAt?: string | null; capturedAt?: string | null; endedAt?: string | null }>) {
  let latest: number | null = null;
  for (const sync of syncs) {
    const value = sync.syncedAt || sync.capturedAt || sync.endedAt;
    const time = value ? Date.parse(value) : Number.NaN;
    if (Number.isFinite(time) && (latest === null || time > latest)) latest = time;
  }
  return latest;
}

export type PracticeCard = { cardId: string; deckName: string | null; errors: number; attempts: number };

/**
 * Cartas para practicar: tres errores o más con la misma carta (regla decidida
 * para «Qué reforzar»). Ordenadas por errores.
 */
export function cardsToPractice(games: GameRecord[], { days = 60, minErrors = 3, limit = 5, now = Date.now() } = {}) {
  const byCard = new Map<string, PracticeCard>();
  for (const game of games) {
    if (!withinDays(gameDate(game), days, now)) continue;
    for (const turn of game.turns || []) {
      if (!turn.cardId) continue;
      const key = turn.cardId;
      const entry = byCard.get(key) ?? { cardId: key, deckName: game.deckName ?? null, errors: 0, attempts: 0 };
      entry.attempts += 1;
      if (!turn.success) entry.errors += 1;
      byCard.set(key, entry);
    }
  }
  return [...byCard.values()]
    .filter((entry) => entry.errors >= minErrors)
    .sort((left, right) => right.errors - left.errors || right.attempts - left.attempts)
    .slice(0, limit);
}

export type DeckPerformance = { deckName: string; correct: number; total: number; percent: number };

/** Acierto por mazo, solo mazos con al menos `minAnswers` respuestas. */
export function deckPerformance(games: GameRecord[], { days = 60, minAnswers = 6, now = Date.now() } = {}) {
  const byDeck = new Map<string, { correct: number; total: number }>();
  for (const game of games) {
    if (!withinDays(gameDate(game), days, now)) continue;
    const name = (game.deckName || "").trim();
    if (!name) continue;
    const entry = byDeck.get(name) ?? { correct: 0, total: 0 };
    for (const turn of game.turns || []) {
      entry.total += 1;
      if (turn.success) entry.correct += 1;
    }
    byDeck.set(name, entry);
  }
  return [...byDeck.entries()]
    .filter(([, value]) => value.total >= minAnswers)
    .map(([deckName, value]): DeckPerformance => ({ deckName, ...value, percent: Math.round((value.correct / value.total) * 100) }))
    .sort((left, right) => right.percent - left.percent);
}

/** Jugadores que jugaron en los últimos `windowDays` pero no en los últimos `quietDays`. */
export function quietPlayers(games: GameRecord[], { quietDays = 14, windowDays = 60, now = Date.now() } = {}) {
  const lastSeen = new Map<string, number>();
  for (const game of games) {
    const time = gameDate(game);
    if (!withinDays(time, windowDays, now)) continue;
    for (const player of game.players || []) {
      const name = (player.playerName || "").trim();
      if (!name) continue;
      lastSeen.set(name, Math.max(lastSeen.get(name) ?? 0, time as number));
    }
  }
  return [...lastSeen.entries()]
    .filter(([, time]) => now - time >= quietDays * DAY)
    .sort((left, right) => left[1] - right[1])
    .map(([name, time]) => ({ name, lastPlayed: time }));
}

/** "hoy", "ayer", "hace 3 días", en el idioma pedido. */
export function relativeDays(time: number | null, language: "es" | "en" | "pt", now = Date.now()) {
  if (time === null) return null;
  const days = Math.max(0, Math.floor((now - time) / DAY));
  if (language === "en") return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  if (language === "pt") return days === 0 ? "hoje" : days === 1 ? "ontem" : `há ${days} dias`;
  return days === 0 ? "hoy" : days === 1 ? "ayer" : `hace ${days} días`;
}

export type IdleBox = { id: string; name: string; owner: string | null; lastPlayed: number | null };

/** Cajas sin partidas en los últimos `days` días, y cuántas sí tuvieron. */
export function idleBoxes(
  games: GameRecord[],
  devices: Array<{ id: string; name: string; ownerUserName?: string | null }>,
  days = 14,
  now = Date.now(),
) {
  const lastByDevice = new Map<string, number>();
  for (const game of games) {
    const time = gameDate(game);
    if (!game.bleDeviceId || time === null) continue;
    lastByDevice.set(game.bleDeviceId, Math.max(lastByDevice.get(game.bleDeviceId) ?? 0, time));
  }
  let active = 0;
  const idle: IdleBox[] = [];
  for (const device of devices) {
    const last = lastByDevice.get(device.id) ?? null;
    if (last !== null && now - last < days * DAY) active += 1;
    else idle.push({ id: device.id, name: device.name, owner: device.ownerUserName ?? null, lastPlayed: last });
  }
  idle.sort((left, right) => (left.lastPlayed ?? 0) - (right.lastPlayed ?? 0));
  return { active, idle };
}
