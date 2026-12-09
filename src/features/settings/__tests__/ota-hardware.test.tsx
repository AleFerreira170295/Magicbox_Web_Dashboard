import { describe, expect, it, vi, beforeEach } from "vitest";
import { assertFirmwareMatchesHardware } from "@/features/settings/system-settings-center";
import { createOtaRelease, getOtaRelease } from "@/features/settings/api";

const apiRequest = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/fetcher", () => ({
  apiRequest,
  ApiError: class ApiError extends Error { status = 0; },
}));

const messages = { mismatchV2: "not v2", mismatchV3: "not v3" };
const encoder = new TextEncoder();
const v2Image = new Blob([new Uint8Array([0xe9, 0, 1]), encoder.encode("xxMAGICBOX_HW_V2_PWM32yy")]);
const v3Image = new Blob([new Uint8Array([0xe9, 0, 1]), encoder.encode("plain v3 image")]);

describe("OTA release per board", () => {
  beforeEach(() => apiRequest.mockReset());

  it("accepts a V2 image only for V2 and a V3 image only for V3", async () => {
    await expect(assertFirmwareMatchesHardware(v2Image, "V2", messages)).resolves.toBeUndefined();
    await expect(assertFirmwareMatchesHardware(v3Image, "V3", messages)).resolves.toBeUndefined();
    await expect(assertFirmwareMatchesHardware(v3Image, "V2", messages)).rejects.toThrow("not v2");
    await expect(assertFirmwareMatchesHardware(v2Image, "V3", messages)).rejects.toThrow("not v3");
  });

  it("sends the board when publishing and when reading the manifest", async () => {
    apiRequest.mockResolvedValue({ hardware: "V2", configured: true, blocked_reason: null });
    await createOtaRelease("token", { file: new File([v2Image], "fw.bin"), version: "V2.3.25", hardware: "V2" });
    const body = apiRequest.mock.calls[0][1].body as FormData;
    expect(body.get("hardware")).toBe("V2");

    const release = await getOtaRelease("token", "V3");
    expect(apiRequest.mock.calls[1][0]).toBe("/system/ota/release?hardware=V3");
    expect(release.hardware).toBe("V2");
  });
});
