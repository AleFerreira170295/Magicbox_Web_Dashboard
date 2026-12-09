/**
 * Registro de visita: guarda en este navegador, por MagicBox, qué se leyó,
 * qué confirmó el servidor, qué firmware se grabó y si después de grabar
 * siguen estando las mismas partidas. Sirve para trabajar caja por caja en
 * un cliente sin perder el hilo y para entregar un comprobante al final.
 */

export const VISIT_LOG_STORAGE_KEY = "magicbox:visitLog:v1";

export type VisitStage =
  | "read"
  | "uploaded"
  | "flashed"
  | "verified"
  | "verification_failed";

export interface VisitBoxRecord {
  deviceId: string;
  hardware: string | null;
  firmwareBefore: string | null;
  firmwareAfter: string | null;
  firstReadAt: string;
  lastReadAt: string;
  /** Partidas que había en la caja en la primera lectura de la visita. */
  gameIdsBefore: number[];
  /** Partidas encontradas en la última lectura. */
  gameIdsLastRead: number[];
  /** Lecturas con errores: partidas que figuraban pero no se pudieron descargar. */
  unreadableGameIds: number[];
  uploadedGameIds: number[];
  uploadConfirmedAt: string | null;
  localBackupAt: string | null;
  flashedVersion: string | null;
  flashedTarget: string | null;
  flashedAt: string | null;
  verifiedAt: string | null;
  missingAfterFlash: number[];
  deletedGameIds: number[];
  deletedAt: string | null;
  stage: VisitStage;
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function unique(values: number[]) {
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

export function loadVisitLog(storage: Storage | null = defaultStorage()): VisitBoxRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(VISIT_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VisitBoxRecord[]) : [];
  } catch {
    return [];
  }
}

function saveVisitLog(records: VisitBoxRecord[], storage: Storage | null) {
  if (!storage) return;
  try {
    storage.setItem(VISIT_LOG_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Sin espacio o almacenamiento bloqueado: el flujo sigue, solo se pierde el comprobante.
  }
}

function upsert(
  deviceId: string,
  update: (current: VisitBoxRecord | null) => VisitBoxRecord,
  storage: Storage | null,
): VisitBoxRecord {
  const records = loadVisitLog(storage);
  const index = records.findIndex((record) => record.deviceId === deviceId);
  const next = update(index >= 0 ? records[index] : null);
  if (index >= 0) records[index] = next;
  else records.push(next);
  saveVisitLog(records, storage);
  return next;
}

export function getVisitRecord(deviceId: string, storage: Storage | null = defaultStorage()) {
  return loadVisitLog(storage).find((record) => record.deviceId === deviceId) ?? null;
}

interface ReadInput {
  deviceId: string;
  hardware?: string | null;
  firmwareVersion?: string | null;
  gameIds: number[];
  unreadableGameIds?: number[];
  now?: Date;
}

/**
 * Registra una lectura. Si la caja ya fue grabada en esta visita y todavía no
 * se verificó, esta lectura es la verificación: todas las partidas que había
 * antes (salvo las borradas a propósito) tienen que seguir estando.
 */
export function recordRead(input: ReadInput, storage: Storage | null = defaultStorage()): VisitBoxRecord {
  const at = (input.now ?? new Date()).toISOString();
  const gameIds = unique(input.gameIds);
  return upsert(input.deviceId, (current) => {
    if (!current) {
      return {
        deviceId: input.deviceId,
        hardware: input.hardware ?? null,
        firmwareBefore: input.firmwareVersion ?? null,
        firmwareAfter: null,
        firstReadAt: at,
        lastReadAt: at,
        gameIdsBefore: gameIds,
        gameIdsLastRead: gameIds,
        unreadableGameIds: unique(input.unreadableGameIds ?? []),
        uploadedGameIds: [],
        uploadConfirmedAt: null,
        localBackupAt: null,
        flashedVersion: null,
        flashedTarget: null,
        flashedAt: null,
        verifiedAt: null,
        missingAfterFlash: [],
        deletedGameIds: [],
        deletedAt: null,
        stage: "read",
      };
    }

    const next: VisitBoxRecord = {
      ...current,
      hardware: input.hardware ?? current.hardware,
      lastReadAt: at,
      gameIdsLastRead: gameIds,
      unreadableGameIds: unique(input.unreadableGameIds ?? []),
    };

    if (current.flashedAt && !current.verifiedAt) {
      const present = new Set(gameIds);
      const deleted = new Set(current.deletedGameIds);
      const missing = current.gameIdsBefore.filter((id) => !deleted.has(id) && !present.has(id));
      next.firmwareAfter = input.firmwareVersion ?? null;
      next.missingAfterFlash = missing;
      if (missing.length === 0) {
        next.verifiedAt = at;
        next.stage = "verified";
      } else {
        next.stage = "verification_failed";
      }
      return next;
    }

    if (!current.flashedAt) {
      // Antes de grabar, una relectura puede traer partidas nuevas (se jugó entre medio).
      next.gameIdsBefore = unique([...current.gameIdsBefore, ...gameIds]);
      if (input.firmwareVersion) next.firmwareBefore = input.firmwareVersion;
    } else if (input.firmwareVersion) {
      next.firmwareAfter = input.firmwareVersion;
    }
    return next;
  }, storage);
}

export function recordUploadConfirmed(
  deviceId: string,
  gameIds: number[],
  storage: Storage | null = defaultStorage(),
  now: Date = new Date(),
): VisitBoxRecord | null {
  if (!getVisitRecord(deviceId, storage)) return null;
  return upsert(deviceId, (current) => {
    const record = current as VisitBoxRecord;
    const uploadedGameIds = unique([...record.uploadedGameIds, ...gameIds]);
    return {
      ...record,
      uploadedGameIds,
      uploadConfirmedAt: now.toISOString(),
      stage: record.flashedAt ? record.stage : "uploaded",
    };
  }, storage);
}

export function recordLocalBackup(deviceId: string, storage: Storage | null = defaultStorage(), now: Date = new Date()) {
  if (!getVisitRecord(deviceId, storage)) return null;
  return upsert(deviceId, (current) => ({ ...(current as VisitBoxRecord), localBackupAt: now.toISOString() }), storage);
}

export function recordFlashed(
  deviceId: string,
  version: string,
  target: string,
  storage: Storage | null = defaultStorage(),
  now: Date = new Date(),
): VisitBoxRecord | null {
  if (!getVisitRecord(deviceId, storage)) return null;
  return upsert(deviceId, (current) => ({
    ...(current as VisitBoxRecord),
    flashedVersion: version,
    flashedTarget: target,
    flashedAt: now.toISOString(),
    verifiedAt: null,
    missingAfterFlash: [],
    stage: "flashed",
  }), storage);
}

export function recordDeleted(
  deviceId: string,
  gameIds: number[],
  storage: Storage | null = defaultStorage(),
  now: Date = new Date(),
): VisitBoxRecord | null {
  if (!getVisitRecord(deviceId, storage)) return null;
  return upsert(deviceId, (current) => {
    const record = current as VisitBoxRecord;
    return {
      ...record,
      deletedGameIds: unique([...record.deletedGameIds, ...gameIds]),
      deletedAt: now.toISOString(),
    };
  }, storage);
}

export function clearVisitLog(storage: Storage | null = defaultStorage()) {
  storage?.removeItem(VISIT_LOG_STORAGE_KEY);
}

/** Partidas de la caja que todavía no tienen confirmación del servidor. */
export function pendingUploadIds(record: VisitBoxRecord | null): number[] {
  if (!record) return [];
  const uploaded = new Set(record.uploadedGameIds);
  return record.gameIdsLastRead.filter((id) => !uploaded.has(id));
}

export type FirmwareGate =
  | { allowed: true; reason: "no_games" | "all_uploaded" }
  | { allowed: false; reason: "not_read" | "unreadable_games" | "pending_upload"; pending: number[] };

/**
 * Regla de la visita segura: no se graba firmware en una caja hasta que
 * todas sus partidas estén confirmadas por el servidor (o no tenga partidas).
 */
export function firmwareGate(record: VisitBoxRecord | null): FirmwareGate {
  if (!record) return { allowed: false, reason: "not_read", pending: [] };
  if (record.unreadableGameIds.length > 0) {
    return { allowed: false, reason: "unreadable_games", pending: record.unreadableGameIds };
  }
  if (record.gameIdsLastRead.length === 0) return { allowed: true, reason: "no_games" };
  const pending = pendingUploadIds(record);
  if (pending.length > 0) return { allowed: false, reason: "pending_upload", pending };
  return { allowed: true, reason: "all_uploaded" };
}

const STAGE_LABELS: Record<VisitStage, string> = {
  read: "Leída",
  uploaded: "Subida confirmada",
  flashed: "Firmware grabado, falta verificar",
  verified: "Verificada",
  verification_failed: "Faltan partidas tras grabar",
};

export function visitStageLabel(stage: VisitStage) {
  return STAGE_LABELS[stage];
}

function csvCell(value: string | number | null) {
  const text = value == null ? "" : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function visitLogToCsv(records: VisitBoxRecord[]): string {
  const header = [
    "device_id",
    "placa",
    "firmware_antes",
    "firmware_despues",
    "partidas_antes",
    "partidas_ultima_lectura",
    "partidas_subidas",
    "subida_confirmada",
    "copia_local",
    "firmware_grabado",
    "grabado",
    "verificado",
    "faltantes_tras_grabar",
    "partidas_borradas",
    "estado",
  ];
  const rows = records.map((record) => [
    record.deviceId,
    record.hardware,
    record.firmwareBefore,
    record.firmwareAfter,
    record.gameIdsBefore.length,
    record.gameIdsLastRead.length,
    record.uploadedGameIds.length,
    record.uploadConfirmedAt,
    record.localBackupAt,
    record.flashedVersion,
    record.flashedAt,
    record.verifiedAt,
    record.missingAfterFlash.join(" "),
    record.deletedGameIds.length,
    visitStageLabel(record.stage),
  ].map(csvCell).join(","));
  return [header.join(","), ...rows].join("\n") + "\n";
}
