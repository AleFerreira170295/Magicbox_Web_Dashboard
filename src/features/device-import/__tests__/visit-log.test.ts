import { describe, expect, it } from "vitest";
import { firmwareGate, loadVisitLog, recordDeleted, recordFlashed, recordRead, recordUploadConfirmed, visitLogToCsv } from "@/features/device-import/visit-log";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const ID = "AABBCCDDEEFF";

describe("visit log", () => {
  it("requires a read before allowing a firmware update", () => {
    expect(firmwareGate(null)).toEqual({ allowed: false, reason: "not_read", pending: [] });
  });

  it("allows updating an empty box", () => {
    const storage = memoryStorage();
    const record = recordRead({ deviceId: ID, gameIds: [] }, storage);
    expect(firmwareGate(record)).toEqual({ allowed: true, reason: "no_games" });
  });

  it("blocks while games are unreadable or not confirmed by the server", () => {
    const storage = memoryStorage();
    expect(firmwareGate(recordRead({ deviceId: ID, gameIds: [1, 2], unreadableGameIds: [2] }, storage)).reason).toBe("unreadable_games");
    const read = recordRead({ deviceId: ID, gameIds: [1, 2] }, storage);
    expect(firmwareGate(read)).toMatchObject({ allowed: false, reason: "pending_upload", pending: [1, 2] });
    expect(firmwareGate(recordUploadConfirmed(ID, [1], storage))).toMatchObject({ pending: [2] });
    expect(firmwareGate(recordUploadConfirmed(ID, [2], storage))).toEqual({ allowed: true, reason: "all_uploaded" });
  });

  it("verifies after flashing that every game is still on the box", () => {
    const storage = memoryStorage();
    recordRead({ deviceId: ID, firmwareVersion: "V2.3.20", hardware: "V2", gameIds: [1, 2, 3] }, storage);
    recordUploadConfirmed(ID, [1, 2, 3], storage);
    recordFlashed(ID, "V2.3.24", "V2", storage);
    const bad = recordRead({ deviceId: ID, firmwareVersion: "V2.3.24", gameIds: [1, 3] }, storage);
    expect(bad.stage).toBe("verification_failed");
    expect(bad.missingAfterFlash).toEqual([2]);

    recordFlashed(ID, "V2.3.24", "V2", storage);
    const good = recordRead({ deviceId: ID, firmwareVersion: "V2.3.24", gameIds: [1, 2, 3] }, storage);
    expect(good.stage).toBe("verified");
    expect(good.firmwareBefore).toBe("V2.3.20");
    expect(good.firmwareAfter).toBe("V2.3.24");
  });

  it("does not count games deleted on purpose as missing", () => {
    const storage = memoryStorage();
    recordRead({ deviceId: ID, gameIds: [1, 2] }, storage);
    recordUploadConfirmed(ID, [1, 2], storage);
    recordDeleted(ID, [1], storage);
    recordFlashed(ID, "V2.3.24", "V3", storage);
    expect(recordRead({ deviceId: ID, gameIds: [2] }, storage).stage).toBe("verified");
  });

  it("exports one CSV row per box", () => {
    const storage = memoryStorage();
    recordRead({ deviceId: ID, hardware: "V3", gameIds: [1] }, storage);
    recordRead({ deviceId: "112233445566", hardware: "V2", gameIds: [] }, storage);
    const csv = visitLogToCsv(loadVisitLog(storage));
    expect(csv.trim().split("\n")).toHaveLength(3);
    expect(csv).toContain("AABBCCDDEEFF,V3");
  });
});
