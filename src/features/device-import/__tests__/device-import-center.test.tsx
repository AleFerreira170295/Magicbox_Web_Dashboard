import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/fetcher";
import { FirmwareSafetyError } from "@/features/device-import/firmware-image";
import { DeviceImportCenter } from "@/features/device-import/device-import-center";

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  getDeviceInfo: vi.fn(),
  listGames: vi.fn(),
  downloadGame: vi.fn(),
  deleteGames: vi.fn(),
  disconnect: vi.fn(),
  flashMagicBoxFirmware: vi.fn(),
  recoverMagicBoxFirmware: vi.fn(),
  unexpectedDisconnects: [] as Array<() => void>,
  uploadRawGameSync: vi.fn(),
  uploadGamesBatch: vi.fn(),
  invalidateQueries: vi.fn(),
  useDeviceByDeviceId: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

vi.mock("@/components/ui/modal", () => ({
  Modal: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) => open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));

vi.mock("@/features/auth/auth-context", () => ({
  useAuth: () => ({
    tokens: { accessToken: "token", refreshToken: "refresh" },
    user: { id: "user-1", identityId: "identity-1", email: "ana@example.com", firstName: "Ana", lastName: "Admin", fullName: "Ana Admin", educationalCenterId: "institution-1", roles: ["admin"], permissions: [], raw: {} },
  }),
}));

vi.mock("@/features/device-import/web-serial", () => ({
  supportsWebSerial: () => true,
  MagicBoxSerialClient: class {
    constructor(onUnexpectedDisconnect?: () => void) {
      if (onUnexpectedDisconnect) mocks.unexpectedDisconnects.push(onUnexpectedDisconnect);
    }
    connect = mocks.connect;
    getDeviceInfo = mocks.getDeviceInfo;
    listGames = mocks.listGames;
    downloadGame = mocks.downloadGame;
    deleteGames = mocks.deleteGames;
    disconnect = mocks.disconnect;
  },
}));

vi.mock("@/features/device-import/firmware-updater", () => ({
  resolveCableFirmwareReleaseForTarget: (...args: [unknown, "v2" | "v3"]) => ({
    downloadUrl: "/firmware.bin",
    sha256: "a".repeat(64),
    sizeBytes: 123,
    version: "V2.3.23",
    source: "bundled",
    hardwareTarget: args[1],
  }),
  flashMagicBoxFirmware: mocks.flashMagicBoxFirmware,
  recoverMagicBoxFirmware: mocks.recoverMagicBoxFirmware,
  resolveCableRecoveryRelease: (target: "v2" | "v3") => target === "v2" ? { hardwareTarget: "v2", version: "V2.3.24", flashSizeBytes: 4 * 1024 * 1024, sourceCommit: "test", regions: [] } : null,
}));

vi.mock("@/features/devices/api", () => ({
  useDevices: () => ({ data: { data: [{ id: "device-record-1", deviceId: "AABBCCDDEEFF", name: "MagicBox Aula Norte", educationalCenterId: "institution-1", educationalCenterName: "Colegio Demo", assignmentScope: "institution", ownerUserId: "user-1", ownerUserName: "Ana Admin", ownerUserEmail: "ana@example.com", firmwareVersion: "V2.3.22", status: "online", deviceMetadata: {}, raw: {} }] } }),
  useDeviceByDeviceId: mocks.useDeviceByDeviceId,
}));

vi.mock("@/features/institutions/api", () => ({
  useInstitutions: () => ({ data: { data: [{ id: "institution-1", name: "Colegio Demo" }] } }),
}));

vi.mock("@/features/profiles/api", () => ({
  useProfilesOverview: () => ({ data: [], refetch: vi.fn() }),
  createHomeProfile: vi.fn(),
}));

vi.mock("@/features/students/api", () => ({
  useAllStudents: () => ({ data: { data: [] } }),
}));

vi.mock("@/features/settings/api", () => ({
  useOtaRelease: () => ({ data: undefined }),
}));

vi.mock("@/features/games/api", () => ({
  uploadRawGameSync: mocks.uploadRawGameSync,
  uploadGamesBatch: mocks.uploadGamesBatch,
}));

vi.mock("@/features/device-import/imported-game-charts", () => ({
  ImportedGameCharts: () => <div>charts</div>,
}));

vi.mock("@/features/syncs/sync-navigation", () => ({
  SyncNavigation: () => <div>sync navigation</div>,
}));

const downloadedGame = {
  summary: { gameId: 7, startedAt: "2026-09-10T12:00:00.000Z", durationSeconds: 40, totalPlayers: 1, deckName: "Demo" },
  players: [{ position: 1, uid: "p1", colorCode: "AM", name: "Jugador 1" }],
  turns: [{ turnNumber: 1, playerUid: "p1", cardId: "1DACCAD8A00000", correct: true, difficulty: "3102", timestamp: 1, playTimeSeconds: 2 }],
};

const uploadedGame = {
  id: "cloud-game-7",
  educationalCenterId: "institution-1",
  bleDeviceId: "device-record-1",
  gameId: 7,
  deckName: "Demo",
  totalPlayers: 1,
  startDate: "2026-09-10T12:00:00.000Z",
  players: [],
  turns: [],
  raw: {},
};

describe("DeviceImportCenter cable actions", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  beforeEach(() => {
    vi.resetAllMocks();
    globalThis.localStorage?.clear?.();
    mocks.unexpectedDisconnects.length = 0;
    mocks.connect.mockResolvedValue(undefined);
    mocks.getDeviceInfo.mockResolvedValue({ deviceId: "AABBCCDDEEFF", firmwareVersion: "V2.3.22", hardware: "MagicBox V3" });
    mocks.listGames.mockResolvedValue([downloadedGame.summary]);
    mocks.downloadGame.mockResolvedValue(downloadedGame);
    mocks.uploadRawGameSync.mockResolvedValue({});
    mocks.uploadGamesBatch.mockResolvedValue([uploadedGame]);
    mocks.deleteGames.mockResolvedValue(undefined);
    mocks.disconnect.mockResolvedValue(undefined);
    mocks.flashMagicBoxFirmware.mockResolvedValue(undefined);
    mocks.invalidateQueries.mockResolvedValue(undefined);
    mocks.useDeviceByDeviceId.mockImplementation((_token: string | undefined, deviceId: string | undefined) => ({
      data: deviceId === "AABBCCDDEEFF" ? {
        id: "device-record-1",
        deviceId: "AABBCCDDEEFF",
        name: "MagicBox Aula Norte",
        educationalCenterId: "institution-1",
        educationalCenterName: "Colegio Demo",
        assignmentScope: "institution",
        ownerUserId: "user-1",
        ownerUserName: "Ana Admin",
        ownerUserEmail: "ana@example.com",
        firmwareVersion: "V2.3.22",
        status: "online",
        deviceMetadata: {},
        raw: {},
      } : undefined,
      isLoading: false,
      isError: false,
    }));
  });

  it("shows device/game metadata and keeps upload and deletion as separate popup-confirmed actions", async () => {
    render(<DeviceImportCenter />);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    expect(await screen.findByText("MagicBox Aula Norte")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect(await screen.findByRole("button", { name: /Subir 1 partidas/ })).toBeInTheDocument();
    expect(screen.getAllByText("Colegio Demo").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ana Admin").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/10 .*2026/i).length).toBeGreaterThan(0);

    const deckNameInput = screen.getByLabelText("Nombre del mazo utilizado");
    expect(deckNameInput).toHaveValue("3.1 Geometría | Fácil");
    fireEvent.change(deckNameInput, { target: { value: "Mazo personalizado" } });

    const deleteButton = screen.getByRole("button", { name: /Borrar 1 originales/ });
    expect(deleteButton).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Subir 1 partidas/ }));
    expect(await screen.findByRole("dialog", { name: "Subida completada" })).toBeInTheDocument();
    expect(mocks.uploadGamesBatch).toHaveBeenCalledWith("token", expect.objectContaining({ games: [expect.objectContaining({ deck_name: "Mazo personalizado" })] }));
    expect(mocks.deleteGames).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(deleteButton).toBeEnabled());
    fireEvent.click(deleteButton);
    expect(await screen.findByRole("dialog", { name: "Confirmar borrado" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Borrar originales" }));
    expect(await screen.findByRole("dialog", { name: "Borrado completado" })).toBeInTheDocument();
    expect(mocks.deleteGames).toHaveBeenCalledWith([7]);
  });

  it("includes the detected device id when the upload fails because the device is not registered", async () => {
    mocks.uploadRawGameSync.mockRejectedValueOnce(new ApiError("BLE device not found", 404, {
      error: { code: "DEVICE_NOT_FOUND", message: "BLE device not found" },
      status: "error",
      code: 404,
      timestamp: "2026-10-12T20:00:00Z",
    }));

    render(<DeviceImportCenter />);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");

    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect(await screen.findByRole("button", { name: /Subir 1 partidas/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Subir 1 partidas/ }));

    expect(await screen.findByRole("dialog", { name: "No se pudieron subir las partidas" })).toBeInTheDocument();
    expect(screen.getByText(/BLE device not found/i)).toBeInTheDocument();
    expect(screen.getByText(/ID detectado: AABBCCDDEEFF/i)).toBeInTheDocument();
  });
  it("continues with batch-only when raw-syncs returns 409 (idempotency conflict)", async () => {
    mocks.uploadRawGameSync.mockRejectedValueOnce(new ApiError("idempotency conflict", 409, { error: { message: "conflict" } }));

    render(<DeviceImportCenter />);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    expect(await screen.findByText("MagicBox Aula Norte")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect(await screen.findByRole("button", { name: /Subir 1 partidas/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Subir 1 partidas/ }));

    expect(await screen.findByRole("dialog", { name: "Subida completada" })).toBeInTheDocument();
    expect(mocks.uploadGamesBatch).toHaveBeenCalledTimes(1);
  });


  it("loads the authoritative device record by the fresh USB ID even when it is outside the first list page", async () => {
    mocks.getDeviceInfo.mockResolvedValue({ deviceId: "CC88311D16F0", firmwareVersion: "V2.3.22", hardware: "V3" });
    mocks.useDeviceByDeviceId.mockImplementation((_token: string | undefined, deviceId: string | undefined) => ({
      data: deviceId === "CC88311D16F0" ? {
        id: "caracal-record",
        deviceId: "CC88311D16F0",
        name: "Caracal205",
        educationalCenterId: null,
        educationalCenterName: null,
        assignmentScope: "home",
        ownerUserId: "owner-205",
        ownerUserName: "Owner Caracal",
        ownerUserEmail: "owner@example.com",
        firmwareVersion: "V2.3.14",
        status: "offline",
        deviceMetadata: {},
        raw: {},
      } : undefined,
      isLoading: false,
      isError: false,
    }));

    render(<DeviceImportCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));

    expect(await screen.findByText("Caracal205")).toBeInTheDocument();
    expect(screen.getByText("Owner Caracal")).toBeInTheDocument();
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByLabelText("ID de la MagicBox")).toHaveValue("CC88311D16F0");
    expect(mocks.useDeviceByDeviceId).toHaveBeenLastCalledWith("token", "CC88311D16F0");
    expect(screen.queryByText("Sin owner registrado")).not.toBeInTheDocument();
  });

  it("shows an immediate modal when the connected device has no saved games", async () => {
    mocks.listGames.mockResolvedValue([]);
    render(<DeviceImportCenter />);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));

    expect(await screen.findByRole("dialog", { name: "No hay partidas para sincronizar" })).toBeInTheDocument();
    expect(screen.getByText(/no tiene partidas guardadas internamente/i)).toBeInTheDocument();
  });

  it("keeps session guards active after Strict Mode replays mount effects", async () => {
    render(<StrictMode><DeviceImportCenter /></StrictMode>);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));

    await waitFor(() => expect(screen.getByLabelText("ID de la MagicBox")).toHaveValue("AABBCCDDEEFF"));
    expect(screen.getByText("MagicBox Aula Norte")).toBeInTheDocument();
  });

  it("clears device A state before updating and connecting device B", async () => {
    const deviceBGame = {
      ...downloadedGame,
      summary: { ...downloadedGame.summary, gameId: 8 },
    };
    mocks.getDeviceInfo
      .mockResolvedValueOnce({ deviceId: "AABBCCDDEEFF", firmwareVersion: "V2.3.22", hardware: "MagicBox V3" })
      .mockResolvedValueOnce({ deviceId: "112233445566", firmwareVersion: "V2.3.19", hardware: "MagicBox V2" });
    mocks.listGames
      .mockResolvedValueOnce([downloadedGame.summary])
      .mockResolvedValueOnce([deviceBGame.summary]);
    mocks.downloadGame
      .mockResolvedValueOnce(downloadedGame)
      .mockResolvedValueOnce(deviceBGame);

    render(<DeviceImportCenter />);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect((await screen.findAllByText("Partida #7")).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V3/i }));
    expect(screen.getByRole("button", { name: "Actualizar a V2.3.23" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Subir 1 partidas/ }));
    expect(await screen.findByRole("dialog", { name: "Subida completada" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Actualizar a V2.3.23" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));

    await waitFor(() => expect(mocks.flashMagicBoxFirmware).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Conectar" })).toBeEnabled());
    expect(screen.queryAllByText("Partida #7")).toHaveLength(0);
    expect(screen.queryByText("MagicBox Aula Norte")).not.toBeInTheDocument();
    expect(screen.getByLabelText("ID de la MagicBox")).toHaveValue("");

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await waitFor(() => expect(screen.getByLabelText("ID de la MagicBox")).toHaveValue("112233445566"));
    expect(mocks.getDeviceInfo).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText("MagicBox V2 · V2.3.19").length).toBeGreaterThan(0);
    expect(screen.queryByText("MagicBox V3 · V2.3.22")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect((await screen.findAllByText("Partida #8")).length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Partida #7")).toHaveLength(0);

    mocks.uploadGamesBatch.mockResolvedValueOnce([{ ...uploadedGame, id: "cloud-game-8", gameId: 8 }]);
    fireEvent.click(screen.getByRole("button", { name: /Subir 1 partidas/ }));
    expect(await screen.findByRole("dialog", { name: "Subida completada" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V2/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Actualizar a V2.3.23" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));
    await waitFor(() => expect(mocks.flashMagicBoxFirmware).toHaveBeenCalledTimes(2));
    expect(mocks.disconnect).toHaveBeenCalledTimes(2);
  });

  it("confirms completion, preserves V2 and keeps the result after closing the dialog", async () => {
    mocks.flashMagicBoxFirmware.mockResolvedValueOnce({ requiresReconnect: false });
    render(<DeviceImportCenter />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "v2" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V2/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /La caja no permite leer sus partidas/i }));
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));
    expect(await screen.findByRole("dialog", { name: "Firmware cargado correctamente" })).toHaveTextContent("MagicBox V2");
    expect(screen.getByRole("combobox")).toHaveValue("v2");
    expect(mocks.flashMagicBoxFirmware.mock.calls[0][0].release.hardwareTarget).toBe("v2");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Firmware cargado correctamente");
    fireEvent.click(screen.getByRole("button", { name: "Ver resultado" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("does not show 100 percent before cleanup finishes and warns when reconnection is required", async () => {
    let finish!: (result: { requiresReconnect: boolean }) => void;
    mocks.flashMagicBoxFirmware.mockImplementationOnce(({ onProgress }) => {
      onProgress(100, "Finalizando…");
      return new Promise((resolve) => { finish = resolve; });
    });
    render(<DeviceImportCenter />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V3/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /La caja no permite leer sus partidas/i }));
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));
    await waitFor(() => expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "99"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await act(async () => finish({ requiresReconnect: true }));
    expect(await screen.findByRole("dialog", { name: "Firmware cargado: reconectá el cable" })).toHaveTextContent("No se pudo confirmar el reinicio automático");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });


  it("offers explicit full recovery after an incompatible partition layout", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.flashMagicBoxFirmware.mockRejectedValueOnce(
      new FirmwareSafetyError("PARTITION_TABLE_INCOMPATIBLE", "La tabla no es compatible.", true),
    );
    mocks.recoverMagicBoxFirmware.mockResolvedValueOnce({ requiresReconnect: false, backupCreated: true });

    render(<DeviceImportCenter />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "v2" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V2/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /La caja no permite leer sus partidas/i }));
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));

    const recoveryButton = await screen.findByRole("button", { name: "Borrar todo y recuperar con V2.3.24" });
    expect(screen.getByText("La placa no tiene un esquema compatible")).toBeVisible();
    fireEvent.click(recoveryButton);

    await waitFor(() => expect(mocks.recoverMagicBoxFirmware).toHaveBeenCalledOnce());
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("se borrarán partidas"));
    expect((await screen.findAllByText("MagicBox recuperada correctamente")).length).toBeGreaterThan(0);
  });

  it("allows proactive full recovery for an empty or legacy V2 board before trying a normal update", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.recoverMagicBoxFirmware.mockResolvedValueOnce({ requiresReconnect: false, backupCreated: false });

    render(<DeviceImportCenter />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "v2" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V2/i }));

    expect(screen.getByText("Placa nueva, vacía o con firmware demasiado antiguo")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Borrar todo y grabar desde cero con V2.3.24" }));

    await waitFor(() => expect(mocks.recoverMagicBoxFirmware).toHaveBeenCalledOnce());
    expect(mocks.flashMagicBoxFirmware).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("RECUPERACIÓN COMPLETA"));
    expect((await screen.findAllByText("MagicBox recuperada correctamente")).length).toBeGreaterThan(0);
  });

  it("explains an already-open recovery port without claiming the erase started", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.recoverMagicBoxFirmware.mockRejectedValueOnce(new Error("Failed to execute 'open' on 'SerialPort': The port is already open."));
    render(<DeviceImportCenter />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "v2" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V2/i }));
    fireEvent.click(screen.getByRole("button", { name: "Borrar todo y grabar desde cero con V2.3.24" }));
    const dialog = await screen.findByRole("dialog", { name: "No se pudo completar la recuperación" });
    expect(dialog).toHaveTextContent("El puerto USB ya está abierto");
    expect(dialog).toHaveTextContent("No se inició el borrado de la placa");
    expect(dialog).not.toHaveTextContent("Si el borrado ya había comenzado");
  });

  it("recovers from a cable loss during update and ignores late progress from device A", async () => {
    mocks.getDeviceInfo
      .mockResolvedValueOnce({ deviceId: "AABBCCDDEEFF", firmwareVersion: "V2.3.22", hardware: "MagicBox V3" })
      .mockResolvedValueOnce({ deviceId: "112233445566", firmwareVersion: "V2.3.22", hardware: "MagicBox V3" });
    mocks.flashMagicBoxFirmware.mockImplementationOnce(async ({ onProgress }) => {
      onProgress?.(52, "Escribiendo A…");
      throw new Error("device has been lost");
    });

    render(<DeviceImportCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V3/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /La caja no permite leer sus partidas/i }));
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));

    expect(await screen.findByRole("dialog", { name: "No se pudo actualizar el firmware" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("device has been lost");
    expect(screen.queryByText("MagicBox Aula Norte")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Conectar" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await waitFor(() => expect(screen.getByLabelText("ID de la MagicBox")).toHaveValue("112233445566"));
    const firstFlashOptions = mocks.flashMagicBoxFirmware.mock.calls[0][0];
    firstFlashOptions.onProgress?.(99, "Progreso tardío de A");

    expect(screen.queryByText("Progreso tardío de A")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "No se pudo actualizar el firmware" })).not.toBeInTheDocument();
  });

  it("blocks the firmware update until every game on the box is confirmed by the server, then verifies after flashing", async () => {
    mocks.flashMagicBoxFirmware.mockResolvedValueOnce({ requiresReconnect: false });
    render(<DeviceImportCenter />);

    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V3/i }));
    expect(screen.getByRole("button", { name: "Actualizar a V2.3.23" })).toBeDisabled();
    expect(screen.getByTestId("firmware-gate")).toHaveTextContent("Leer partidas");

    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    await screen.findByRole("button", { name: /Subir 1 partidas/ });
    expect(screen.getByTestId("firmware-gate")).toHaveTextContent("Faltan subir 1 partida");
    expect(screen.getByRole("button", { name: "Actualizar a V2.3.23" })).toBeDisabled();
    expect(screen.queryByRole("checkbox", { name: /La caja no permite leer sus partidas/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Subir 1 partidas/ }));
    await screen.findByRole("dialog", { name: "Subida completada" });
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.getByTestId("firmware-gate")).toHaveTextContent("confirmadas por el servidor");
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));
    await screen.findByRole("dialog", { name: "Firmware cargado correctamente" });
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.getByText(/Firmware grabado, falta verificar/)).toBeInTheDocument();

    mocks.getDeviceInfo.mockResolvedValueOnce({ deviceId: "AABBCCDDEEFF", firmwareVersion: "V2.3.24", hardware: "MagicBox V3" });
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect((await screen.findAllByText("Verificada")).length).toBeGreaterThan(0);
    expect(screen.getByText("V2.3.22 → V2.3.24")).toBeInTheDocument();
  });

  it("flags missing games when the box no longer has them after flashing", async () => {
    mocks.flashMagicBoxFirmware.mockResolvedValueOnce({ requiresReconnect: false });
    render(<DeviceImportCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    fireEvent.click(await screen.findByRole("button", { name: /Subir 1 partidas/ }));
    await screen.findByRole("dialog", { name: "Subida completada" });
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que es una MagicBox V3/i }));
    fireEvent.click(screen.getByRole("button", { name: "Actualizar a V2.3.23" }));
    await screen.findByRole("dialog", { name: "Firmware cargado correctamente" });
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    mocks.listGames.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect(await screen.findByText(/no aparecen las partidas 7/)).toBeInTheDocument();
  });

  it("saves a local JSON copy of the games read from the box", async () => {
    const createObjectURL = vi.fn(() => "blob:backup");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<DeviceImportCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    fireEvent.click(await screen.findByRole("button", { name: "Guardar copia en esta computadora" }));
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByText(/copia local guardada/)).toBeInTheDocument();
  });

  it("clears the active session on physical disconnect and ignores its late read", async () => {
    let resolveGames: ((value: (typeof downloadedGame.summary)[]) => void) | undefined;
    mocks.listGames.mockImplementationOnce(() => new Promise((resolve) => { resolveGames = resolve; }));

    render(<DeviceImportCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText("MagicBox Aula Norte");
    fireEvent.click(screen.getByRole("button", { name: "Leer partidas" }));
    expect(await screen.findByText("Leyendo")).toBeInTheDocument();

    mocks.unexpectedDisconnects[0]();
    await waitFor(() => expect(screen.getByRole("button", { name: "Conectar" })).toBeEnabled());
    expect(screen.getByText("Desconectada")).toBeInTheDocument();
    expect(screen.queryByText("MagicBox Aula Norte")).not.toBeInTheDocument();

    resolveGames?.([downloadedGame.summary]);
    await Promise.resolve();
    expect(screen.queryAllByText("Partida #7")).toHaveLength(0);
    expect(mocks.downloadGame).not.toHaveBeenCalled();
  });
});
