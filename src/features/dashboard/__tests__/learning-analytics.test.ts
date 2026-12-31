import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/features/games/types";
import {
  activitySeries,
  cardHeatmap,
  cardNumber,
  deckAccuracy,
  filterGamesByDays,
  gamesPerPlayer,
  groupComparison,
  playDays,
  playerAccuracy,
  responseTimeByDeck,
  weeklyAccuracy,
} from "@/features/dashboard/learning-analytics";

const NOW = new Date("2026-12-31T15:00:00-03:00").getTime();
const DAY = 86400000;

function game(id: string, daysAgo: number, deck: string, results: Array<[string, boolean, string?, number?]>, players: Array<[string, string]> = []): GameRecord {
  const date = new Date(NOW - daysAgo * DAY).toISOString();
  return {
    id,
    educationalCenterId: "inst-1",
    bleDeviceId: "box-1",
    gameId: id,
    deckName: deck,
    totalPlayers: players.length,
    startDate: date,
    createdAt: date,
    updatedAt: date,
    players: players.map(([studentId, playerName], i) => ({ id: `${id}-p${i}`, studentId, externalPlayerUid: null, playerName, playerSource: "registered", cardColor: null })),
    turns: results.map(([studentId, success, cardId, seconds], i) => ({
      studentId,
      gamePlayerId: null,
      externalPlayerUid: null,
      turnNumber: i + 1,
      cardId: cardId ?? `1.1.${String((i % 36) + 1).padStart(2, "0")}`,
      success,
      difficulty: null,
      turnStartDate: date,
      playTimeSeconds: seconds ?? 4,
    })),
  } as unknown as GameRecord;
}

const ok = (s: string, n: number) => Array.from({ length: n }, () => [s, true] as [string, boolean]);
const bad = (s: string, n: number) => Array.from({ length: n }, () => [s, false] as [string, boolean]);

describe("learning analytics", () => {
  it("reads the card number from dotted and plain codes", () => {
    expect(cardNumber("1.2.14")).toBe(14);
    expect(cardNumber("A.1.07")).toBe(7);
    expect(cardNumber("120314")).toBe(14);
    expect(cardNumber("99")).toBeNull();
    expect(cardNumber(null)).toBeNull();
  });

  it("filters games by period and fills empty days in the activity series", () => {
    const games = [game("g1", 1, "1.1", ok("a", 3)), game("g2", 20, "1.1", ok("a", 2)), game("g3", 60, "1.1", ok("a", 1))];
    expect(filterGamesByDays(games, 30, NOW).map((g) => g.id)).toEqual(["g1", "g2"]);
    const series = activitySeries(filterGamesByDays(games, 7, NOW), 7, NOW);
    expect(series.unit).toBe("day");
    expect(series.points).toHaveLength(7);
    expect(series.points.reduce((s, p) => s + p.games, 0)).toBe(1);
    expect(activitySeries(games, 90, NOW).unit).toBe("week");
  });

  it("ranks decks by accuracy and skips decks with too few answers", () => {
    const games = [game("g1", 1, "1.1", [...ok("a", 8), ...bad("a", 2)]), game("g2", 1, "2.1", [...ok("a", 3), ...bad("a", 3)]), game("g3", 1, "3.1", ok("a", 2))];
    const decks = deckAccuracy(games);
    expect(decks.map((d) => [d.deck, d.percent])).toEqual([
      ["1.1", 80],
      ["2.1", 50],
    ]);
  });

  it("uses the median response time per deck", () => {
    const turns: Array<[string, boolean, string?, number?]> = [2, 3, 4, 10, 30].map((s) => ["a", true, undefined, s]);
    expect(responseTimeByDeck([game("g1", 1, "1.1", turns)])[0]).toMatchObject({ deck: "1.1", medianSeconds: 4 });
  });

  it("computes weekly accuracy for a focus player next to the group", () => {
    const games = [game("g1", 1, "1.1", [...ok("a", 4), ...bad("b", 4)]), game("g2", 9, "1.1", [...bad("a", 4), ...ok("b", 4)])];
    const points = weeklyAccuracy(games, 3, NOW, (turn) => turn.studentId === "a");
    const known = points.filter((p) => p.percent != null);
    expect(known.map((p) => p.percent)).toEqual([0, 100]);
    expect(known.map((p) => p.groupPercent)).toEqual([50, 50]);
  });

  it("builds the card heatmap with error rates per group of cards", () => {
    const turns: Array<[string, boolean, string?]> = [
      ["a", false, "1.1.01"],
      ["a", false, "1.1.02"],
      ["a", true, "1.1.03"],
      ["a", true, "1.1.04"],
      ["a", true, "1.1.05"],
    ];
    const [row] = cardHeatmap([game("g1", 1, "1.1", turns)]);
    expect(row.cells[0]).toMatchObject({ answers: 3, errors: 2, percent: 67 });
    expect(row.cells[1]).toMatchObject({ answers: 2, errors: 0, percent: 0 });
    expect(row.cells[2].percent).toBeNull();
  });

  it("counts play days in the calendar", () => {
    const days = playDays([game("g1", 0, "1.1", ok("a", 1)), game("g2", 0, "1.1", ok("a", 1)), game("g3", 3, "1.1", ok("a", 1))], 2, NOW);
    expect(days.filter((d) => d.games > 0).map((d) => d.games)).toEqual([1, 2]);
  });

  it("lists players with accuracy and the overall average", () => {
    const games = [game("g1", 1, "1.1", [...ok("a", 9), ...bad("a", 1), ...ok("b", 3), ...bad("b", 7)], [["a", "Ana"], ["b", "Beto"]])];
    const { players, average } = playerAccuracy(games);
    expect(average).toBe(60);
    expect(players.map((p) => [p.name, p.percent])).toEqual([
      ["Beto", 30],
      ["Ana", 90],
    ]);
  });

  it("groups players by number of games played", () => {
    const games = [1, 2, 3].map((i) => game(`g${i}`, i, "1.1", ok("a", 1), [["a", "Ana"], ...(i === 1 ? ([["b", "Beto"]] as Array<[string, string]>) : [])]));
    expect(gamesPerPlayer(games).slice(0, 2)).toEqual([
      { label: "1", value: 1 },
      { label: "2–3", value: 1 },
    ]);
  });

  it("compares class groups by games and accuracy", () => {
    const games = [game("g1", 1, "1.1", [...ok("a", 3), ...bad("a", 1)], [["a", "Ana"]]), game("g2", 1, "1.1", ok("b", 2), [["b", "Beto"]])];
    const stats = groupComparison(games, [{ id: "a", classGroupId: "x" }, { id: "b", classGroupId: "y" }], [{ id: "x", name: "1.º A" }, { id: "y", name: "1.º B" }]);
    expect(stats.map((g) => [g.name, g.games, g.percent])).toEqual(
      expect.arrayContaining([
        ["1.º A", 1, 75],
        ["1.º B", 1, 100],
      ]),
    );
  });
});
