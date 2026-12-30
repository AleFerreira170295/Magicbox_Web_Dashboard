import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/features/games/types";
import { idleBoxes } from "@/features/dashboard/home-insights";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const game = (device: string, daysAgo: number): GameRecord => ({ id: `${device}-${daysAgo}`, bleDeviceId: device, startDate: new Date(NOW - daysAgo * 86_400_000).toISOString(), players: [], turns: [], raw: {} });

describe("cajas sin partidas", () => {
  it("separa las cajas activas de las que no jugaron en dos semanas", () => {
    const devices = [{ id: "a", name: "Aula 1" }, { id: "b", name: "Aula 2", ownerUserName: "Lucía" }, { id: "c", name: "Aula 3" }];
    const result = idleBoxes([game("a", 2), game("b", 30)], devices, 14, NOW);
    expect(result.active).toBe(1);
    expect(result.idle.map((box) => box.name)).toEqual(["Aula 3", "Aula 2"]);
    expect(result.idle[1]?.owner).toBe("Lucía");
  });
});
