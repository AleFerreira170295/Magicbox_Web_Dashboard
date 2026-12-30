import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/features/games/types";
import {
  answerAccuracy,
  cardsToPractice,
  deckPerformance,
  gamesInLastDays,
  latestSyncTime,
  playDaysInLastDays,
  quietPlayers,
  relativeDays,
} from "@/features/dashboard/home-insights";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const DAY = 86_400_000;

function game(id: string, daysAgo: number, turns: Array<[string, boolean]>, opts: Partial<GameRecord> = {}): GameRecord {
  return {
    id,
    deckName: "Mazo 5.1",
    startDate: new Date(NOW - daysAgo * DAY).toISOString(),
    players: [],
    turns: turns.map(([cardId, success], index) => ({ id: `${id}-${index}`, gameDataId: id, turnNumber: index + 1, position: 0, cardId, success, raw: {} })),
    raw: {},
    ...opts,
  };
}

describe("home insights", () => {
  it("cuenta partidas y días con juego dentro de la ventana", () => {
    const games = [game("a", 1, []), game("b", 1, []), game("c", 5, []), game("d", 20, [])];
    expect(gamesInLastDays(games, 7, NOW)).toBe(3);
    expect(playDaysInLastDays(games, 14, NOW)).toBe(2);
  });

  it("calcula el acierto y devuelve null sin respuestas", () => {
    expect(answerAccuracy([game("a", 1, [["5101", true], ["5102", false], ["5103", true], ["5104", true]])], 30, NOW))
      .toEqual({ correct: 3, total: 4, percent: 75 });
    expect(answerAccuracy([game("a", 1, [])], 30, NOW)).toBeNull();
  });

  it("marca para practicar solo las cartas con tres errores o más", () => {
    const games = [
      game("a", 1, [["5105", false], ["5105", false], ["5101", false]]),
      game("b", 2, [["5105", false], ["5105", true], ["5101", false]]),
    ];
    const practice = cardsToPractice(games, { now: NOW });
    expect(practice).toEqual([{ cardId: "5105", deckName: "Mazo 5.1", errors: 3, attempts: 4 }]);
  });

  it("ordena los mazos por acierto y descarta los que tienen pocas respuestas", () => {
    const games = [
      game("a", 1, Array.from({ length: 6 }, (_, i) => [`12${i}`, true] as [string, boolean]), { deckName: "Mazo 1.2" }),
      game("b", 1, Array.from({ length: 6 }, (_, i) => [`51${i}`, i < 3] as [string, boolean]), { deckName: "Mazo 5.1" }),
      game("c", 1, [["2301", false]], { deckName: "Mazo 2.3" }),
    ];
    expect(deckPerformance(games, { now: NOW }).map((deck) => [deck.deckName, deck.percent])).toEqual([["Mazo 1.2", 100], ["Mazo 5.1", 50]]);
  });

  it("encuentra a los jugadores que dejaron de jugar", () => {
    const player = (name: string) => ({ id: name, gameDataId: "x", playerName: name, position: 0, raw: {} });
    const games = [
      game("a", 2, [], { players: [player("Sofía")] }),
      game("b", 20, [], { players: [player("Mateo"), player("Sofía")] }),
    ];
    expect(quietPlayers(games, { now: NOW }).map((item) => item.name)).toEqual(["Mateo"]);
  });

  it("toma el envío más reciente y lo dice en palabras", () => {
    const latest = latestSyncTime([{ syncedAt: "2026-12-27T12:00:00Z" }, { capturedAt: "2026-12-29T12:00:00Z" }, { endedAt: null }]);
    expect(latest).toBe(Date.parse("2026-12-29T12:00:00Z"));
    expect(relativeDays(latest, "es", NOW)).toBe("ayer");
    expect(relativeDays(NOW - 3 * DAY, "pt", NOW)).toBe("há 3 dias");
    expect(relativeDays(null, "en", NOW)).toBeNull();
  });
});
