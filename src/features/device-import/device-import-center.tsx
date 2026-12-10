"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, Cable, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Cpu, Download, HardDriveDownload, List, LoaderCircle, Power, Trash2, UploadCloud, Users } from "lucide-react";
import { SectionHeader } from "@/components/section-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/features/auth/auth-context";
import { inferDeckNameFromTurns } from "@/features/device-import/deck-inference";
import { buildGamesBatchPayload, buildRawSyncEnvelopes } from "@/features/device-import/payload";
import { flashMagicBoxFirmware, recoverMagicBoxFirmware, resolveCableFirmwareReleaseForTarget, resolveCableRecoveryRelease, type CableHardwareTarget } from "@/features/device-import/firmware-updater";
import { FirmwareSafetyError } from "@/features/device-import/firmware-image";
import { ImportedGameCharts } from "@/features/device-import/imported-game-charts";
import { SyncNavigation } from "@/features/syncs/sync-navigation";
import type { ImportedGame, MagicBoxDeviceInfo, ParticipantTarget } from "@/features/device-import/types";
import { MagicBoxSerialClient, supportsWebSerial } from "@/features/device-import/web-serial";
import { useDeviceByDeviceId, useDevices } from "@/features/devices/api";
import { getGame, uploadGamesBatch, uploadRawGameSync } from "@/features/games/api";
import { buildGameDetailHref, buildGamesOverviewHref } from "@/features/games/game-route";
import type { GameRecord } from "@/features/games/types";
import { useInstitutions } from "@/features/institutions/api";
import { createHomeProfile, useProfilesOverview } from "@/features/profiles/api";
import { useOtaRelease } from "@/features/settings/api";
import { useAllStudents } from "@/features/students/api";

import { ApiError } from "@/lib/api/fetcher";
import { enqueueUpload, loadUploadQueue, removeUploadRecord, updateUploadRecord, type UploadQueueRecord } from "@/features/device-import/upload-queue";
import { getErrorMessage } from "@/lib/utils";
import { clearVisitLog, firmwareGate, loadVisitLog, recordDeleted, recordFlashed, recordLocalBackup, recordRead, recordUploadConfirmed, visitLogToCsv, visitStageLabel, type VisitBoxRecord } from "@/features/device-import/visit-log";

type Phase = "idle" | "connected" | "reading" | "ready" | "uploading";
type GameView = "players" | "analytics";
type Feedback = { kind: "success" | "error" | "info"; title: string; message: string; showGameLinks?: boolean };
const COLOR_LABELS: Record<string, string> = { AM: "Amarillo", NA: "Naranja", VE: "Verde", VI: "Violeta", CI: "Celeste", MA: "Rojo" };

function cleanDeviceId(value: string) {
  return value.replace(/[^a-fA-F0-9]/g, "").toUpperCase();
}

function formatGameDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no informada";
  return new Intl.DateTimeFormat("es-UY", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function inferCableTargetFromHardware(hardware?: string | null): CableHardwareTarget | null {
  const normalized = hardware?.toUpperCase();
  if (!normalized) return null;
  if (normalized.includes('V2')) return 'v2';
  if (normalized.includes('V3')) return 'v3';
  return null;
}

function downloadFlashBackup(data: Uint8Array, filename: string) {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const url = URL.createObjectURL(new Blob([copy.buffer], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function downloadTextFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function fileStamp(date = new Date()) {
  return date.toISOString().replace(/[:]/g, "-").replace(/\..+$/, "");
}

export function DeviceImportCenter() {
  const { tokens, user } = useAuth();
  const queryClient = useQueryClient();
  const institutionScopedAccessToken = user?.educationalCenterId ? tokens?.accessToken : undefined;
  const students = useAllStudents(institutionScopedAccessToken, { institutionId: user?.educationalCenterId || undefined });
  const profiles = useProfilesOverview(tokens?.accessToken);
  const devicesQuery = useDevices(institutionScopedAccessToken);
  const institutionsQuery = useInstitutions(institutionScopedAccessToken);
  const clientRef = useRef<MagicBoxSerialClient | null>(null);
  const sessionGenerationRef = useRef(0);
  const mountedRef = useRef(true);
  const [phase, setPhase] = useState<Phase>("idle");
  const [deviceId, setDeviceId] = useState("");
  const [deviceInfo, setDeviceInfo] = useState<MagicBoxDeviceInfo | null>(null);
  const [deviceStatus, setDeviceStatus] = useState("");
  const [games, setGames] = useState<ImportedGame[]>([]);
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [gameView, setGameView] = useState<GameView>("players");
  const [uploadedGames, setUploadedGames] = useState<GameRecord[]>([]);
  const [deletedGameIds, setDeletedGameIds] = useState<number[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [newProfileName, setNewProfileName] = useState("");
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [isUpdatingFirmware, setIsUpdatingFirmware] = useState(false);
  const [firmwareProgress, setFirmwareProgress] = useState(0);
  const [firmwareStatus, setFirmwareStatus] = useState("");
  const [firmwareResult, setFirmwareResult] = useState<Feedback | null>(null);
  const [recoveryRequired, setRecoveryRequired] = useState(false);
  const [selectedCableTarget, setSelectedCableTarget] = useState<CableHardwareTarget>("v3");
  const [confirmedCableTarget, setConfirmedCableTarget] = useState(false);
  const [visitLog, setVisitLog] = useState<VisitBoxRecord[]>([]);
  const [sessionReadDone, setSessionReadDone] = useState(false);
  const [allowUnreadableFlash, setAllowUnreadableFlash] = useState(false);
  const [confirmClearVisitOpen, setConfirmClearVisitOpen] = useState(false);
  const supported = supportsWebSerial();
  const otaRelease = useOtaRelease(institutionScopedAccessToken, selectedCableTarget === "v2" ? "V2" : "V3");

  useEffect(() => {
    setVisitLog(loadVisitLog());
  }, []);

  function refreshVisitLog() {
    setVisitLog(loadVisitLog());
  }

  const recoveryRelease = resolveCableRecoveryRelease(selectedCableTarget);
  const cableRelease = resolveCableFirmwareReleaseForTarget(
    otaRelease.data ? {
      downloadUrl: otaRelease.data.downloadUrl || "",
      sha256: otaRelease.data.sha256,
      sizeBytes: otaRelease.data.sizeBytes,
      version: otaRelease.data.latestVersion,
    } : null,
    selectedCableTarget,
  );

  const [pendingUploads, setPendingUploads] = useState<UploadQueueRecord[]>([]);

  useEffect(() => {
    setPendingUploads(loadUploadQueue());
  }, [tokens?.accessToken]);

  const ownerIds = useMemo(() => new Set([user?.id, user?.identityId].filter(Boolean)), [user?.id, user?.identityId]);
  const assignedProfiles = useMemo(
    () => (profiles.data || []).filter((profile) => profile.isActive && ownerIds.has(profile.userId)),
    [ownerIds, profiles.data],
  );
  const selectedIndex = games.findIndex((game) => game.summary.gameId === selectedGameId);
  const selectedGame = selectedIndex >= 0 ? games[selectedIndex] : games[0] ?? null;
  const normalizedDeviceId = cleanDeviceId(deviceId);
  const validDeviceId = normalizedDeviceId.length === 12;
  const exactDeviceQuery = useDeviceByDeviceId(institutionScopedAccessToken, validDeviceId ? normalizedDeviceId : undefined);
  const matchedDevice = useMemo(
    () => exactDeviceQuery.data
      ?? devicesQuery.data?.data.find((device) => cleanDeviceId(device.deviceId) === normalizedDeviceId)
      ?? null,
    [devicesQuery.data?.data, exactDeviceQuery.data, normalizedDeviceId],
  );
  const deviceRecordUnavailable = validDeviceId && exactDeviceQuery.isError && !matchedDevice;
  const deviceRecordLoading = validDeviceId && exactDeviceQuery.isLoading && !matchedDevice;
  const institutionName = matchedDevice
    ? matchedDevice.assignmentScope === "home"
      ? "Home"
      : matchedDevice.educationalCenterName
        || institutionsQuery.data?.data.find((institution) => institution.id === matchedDevice.educationalCenterId)?.name
        || "Sin institución registrada"
    : deviceRecordLoading
      ? "Consultando registro…"
      : deviceRecordUnavailable
        ? "No disponible para esta cuenta"
        : "Sin institución registrada";
  const ownerName = matchedDevice?.ownerUserName
    || matchedDevice?.ownerUserEmail
    || (deviceRecordLoading ? "Consultando registro…" : deviceRecordUnavailable ? "No disponible para esta cuenta" : "Sin owner registrado");
  const deviceDisplayName = matchedDevice?.name
    || deviceInfo?.hardware
    || (normalizedDeviceId ? `MagicBox ${normalizedDeviceId.slice(-6)}` : "MagicBox sin identificar");
  const deviceDetectedLabel = deviceInfo
    ? `${deviceInfo.hardware} · ${deviceInfo.firmwareVersion} · ${deviceInfo.deviceId}`
    : normalizedDeviceId || "Sin identificación automática";
  const detectedDeviceId = deviceInfo?.deviceId || normalizedDeviceId || null;
  const uploadedGameIds = useMemo(() => new Set(uploadedGames.map((game) => game.gameId)), [uploadedGames]);
  const currentVisit = useMemo(
    () => visitLog.find((record) => record.deviceId === normalizedDeviceId) ?? null,
    [visitLog, normalizedDeviceId],
  );
  const gate = firmwareGate(sessionReadDone ? currentVisit : null);
  const firmwareAllowed = gate.allowed || allowUnreadableFlash;
  const firmwareGateMessage = gate.allowed
    ? gate.reason === "no_games"
      ? "La caja no tiene partidas guardadas: se puede actualizar."
      : "Todas las partidas de esta caja están confirmadas por el servidor: se puede actualizar."
    : gate.reason === "not_read"
      ? "Antes de actualizar: conectá la caja y presioná «Leer partidas» para registrar qué tiene guardado."
      : gate.reason === "unreadable_games"
        ? `No se pudieron leer las partidas ${gate.pending.join(", ")}. Volvé a leer antes de actualizar.`
        : `Faltan subir ${gate.pending.length} partida(s) de esta caja. Subilas y esperá la confirmación antes de actualizar.`;

  const [selectedGameIds, setSelectedGameIds] = useState<number[]>([]);

  const selectedGames = useMemo(
    () => games.filter((game) => selectedGameIds.includes(game.summary.gameId)),
    [games, selectedGameIds],
  );
  const selectedGameIdSet = useMemo(() => new Set(selectedGameIds), [selectedGameIds]);

  const allSelectedGamesUploaded = selectedGames.length > 0 && selectedGames.every((game) => uploadedGameIds.has(game.summary.gameId));
  const allSelectedGamesDeleted = selectedGames.length > 0 && selectedGames.every((game) => deletedGameIds.includes(game.summary.gameId));

  function showError(cause: unknown, title = "No se pudo completar la acción") {
    setFeedback({ kind: "error", title, message: getErrorMessage(cause) });
  }

  function showUploadError(cause: unknown) {
    const baseMessage = getErrorMessage(cause);
    const detectedIdLabel = detectedDeviceId ? `ID detectado: ${detectedDeviceId}` : null;

    if (cause instanceof ApiError && detectedIdLabel) {
      setFeedback({
        kind: "error",
        title: "No se pudieron subir las partidas",
        message: `${baseMessage}. ${detectedIdLabel}`,
      });
      return;
    }

    showError(cause, "No se pudieron subir las partidas");
  }

  function isCurrentSession(generation: number, client?: MagicBoxSerialClient) {
    return mountedRef.current
      && sessionGenerationRef.current === generation
      && (!client || clientRef.current === client);
  }

  function clearDeviceSession(status = "") {
    setPhase("idle");
    setDeviceId("");
    setDeviceInfo(null);
    setDeviceStatus(status);
    setGames([]);
    setSelectedGameId(null);
    setSelectedGameIds([]);
    setGameView("players");
    setUploadedGames([]);
    setDeletedGameIds([]);
    setIsDeleting(false);
    setConfirmDeleteOpen(false);
    setFeedback(null);
    setFirmwareProgress(0);
    setFirmwareStatus("");
    setFirmwareResult(null);
    setSelectedCableTarget("v3");
    setConfirmedCableTarget(false);
    setSessionReadDone(false);
    setAllowUnreadableFlash(false);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionGenerationRef.current += 1;
      const client = clientRef.current;
      clientRef.current = null;
      void client?.disconnect();
    };
  }, []);

  async function connect() {
    const generation = sessionGenerationRef.current + 1;
    sessionGenerationRef.current = generation;
    const previousClient = clientRef.current;
    clientRef.current = null;
    clearDeviceSession();
    setDeviceStatus("Conectando…");
    if (previousClient) await previousClient.disconnect().catch(() => undefined);

    const client = new MagicBoxSerialClient(() => {
      if (!isCurrentSession(generation, client ?? undefined)) return;
      sessionGenerationRef.current += 1;
      clientRef.current = null;
      clearDeviceSession("Desconectada");
    });
    clientRef.current = client;
    try {
      await client.connect();
      if (!isCurrentSession(generation, client ?? undefined)) {
        await client.disconnect();
        return;
      }
      setPhase("connected");
      try {
        const info = await client.getDeviceInfo();
        if (!isCurrentSession(generation, client ?? undefined)) return;
        setDeviceInfo(info);
        setDeviceId(info.deviceId);
        const inferredTarget = inferCableTargetFromHardware(info.hardware);
        if (inferredTarget) {
          setSelectedCableTarget(inferredTarget);
          setConfirmedCableTarget(false);
        }
        setDeviceStatus(`${info.hardware} · ${info.firmwareVersion} · ID detectado automáticamente`);
      } catch {
        if (!isCurrentSession(generation, client ?? undefined)) return;
        setDeviceStatus("Conectada. Este firmware no informa el ID automáticamente; ingresalo manualmente o actualizá a V2.3.22.");
      }
    } catch (cause) {
      if (!isCurrentSession(generation, client ?? undefined)) return;
      clientRef.current = null;
      await client.disconnect().catch(() => undefined);
      clearDeviceSession();
      setDeviceStatus("");
      showError(cause, "No se pudo conectar la MagicBox");
    }
  }

  async function importGames() {
    const client = clientRef.current;
    if (!client) return;
    const generation = sessionGenerationRef.current;
    setFeedback(null);
    setGames([]);
    setSelectedGameId(null);
    setUploadedGames([]);
    setDeletedGameIds([]);
    setPhase("reading");
    try {
      const summaries = await client.listGames();
      if (!isCurrentSession(generation, client ?? undefined)) return;
      const sortedSummaries = [...summaries].sort((a, b) => {
        const aTime = Date.parse(a.startedAt);
        const bTime = Date.parse(b.startedAt);
        return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
      });
      const readDeviceId = cleanDeviceId(deviceInfo?.deviceId || deviceId);
      const registerRead = (unreadable: number[]) => {
        if (readDeviceId.length !== 12) return;
        recordRead({
          deviceId: readDeviceId,
          hardware: deviceInfo?.hardware ?? null,
          firmwareVersion: deviceInfo?.firmwareVersion ?? null,
          gameIds: sortedSummaries.map((summary) => summary.gameId),
          unreadableGameIds: unreadable,
        });
        refreshVisitLog();
      };
      if (sortedSummaries.length === 0) {
        registerRead([]);
        setSessionReadDone(true);
        setFeedback({ kind: "info", title: "No hay partidas para sincronizar", message: "La MagicBox está conectada correctamente, pero no tiene partidas guardadas internamente." });
        setPhase("connected");
        return;
      }
      const downloaded: ImportedGame[] = [];
      const failedGameIds: number[] = [];
      for (const summary of sortedSummaries) {
        try {
          const game = await client.downloadGame(summary.gameId);
          if (!isCurrentSession(generation, client ?? undefined)) return;
          const importedGame: ImportedGame = {
            ...game,
            summary: {
              ...game.summary,
              deckName: inferDeckNameFromTurns(game.turns, game.summary.deckName),
            },
            assignments: {},
          };
          downloaded.push(importedGame);
          setGames([...downloaded]);
          setSelectedGameId((current) => current ?? importedGame.summary.gameId);
        } catch {
          failedGameIds.push(summary.gameId);
        }
      }
      if (!isCurrentSession(generation, client ?? undefined)) return;
      registerRead(failedGameIds);
      setSessionReadDone(true);
      if (failedGameIds.length > 0) {
        setFeedback({ kind: "error", title: "Lectura incompleta", message: `Se extrajeron ${downloaded.length} partidas. No se pudieron leer: ${failedGameIds.join(", ")}. Permanecen guardadas en la MagicBox.` });
      }
      setSelectedGameIds(downloaded.map((game) => game.summary.gameId));
      setPhase(downloaded.length > 0 ? "ready" : "connected");
    } catch (cause) {
      if (!isCurrentSession(generation, client ?? undefined)) return;
      showError(cause, "No se pudieron leer las partidas");
      setPhase("connected");
    }
  }

  async function disconnect() {
    const generation = sessionGenerationRef.current + 1;
    sessionGenerationRef.current = generation;
    const client = clientRef.current;
    clientRef.current = null;
    clearDeviceSession("Desconectada");
    try {
      await client?.disconnect();
    } catch (cause) {
      if (mountedRef.current && sessionGenerationRef.current === generation) {
        showError(cause, "No se pudo desconectar la MagicBox");
      }
    }
  }

  async function updateFirmware() {
    const release = cableRelease;
    const target = selectedCableTarget;
    if (!confirmedCableTarget || !release || !firmwareAllowed) return;
    const flashedDeviceId = normalizedDeviceId;
    const generation = sessionGenerationRef.current + 1;
    sessionGenerationRef.current = generation;
    const client = clientRef.current;
    clientRef.current = null;
    clearDeviceSession();
    setSelectedCableTarget(target);
    setConfirmedCableTarget(true);
    setIsUpdatingFirmware(true);
    setFirmwareProgress(0);
    setFirmwareStatus("Preparando actualización…");
    setRecoveryRequired(false);
    try {
      await client?.disconnect();
      if (!isCurrentSession(generation)) return;
      const result = await flashMagicBoxFirmware({
        release,
        onProgress: (progress, message) => {
          if (!isCurrentSession(generation)) return;
          setFirmwareProgress(Math.min(99, progress));
          setFirmwareStatus(message);
        },
      });
      if (flashedDeviceId.length === 12) {
        recordFlashed(flashedDeviceId, release.version || "", target.toUpperCase());
        refreshVisitLog();
      }
      if (!isCurrentSession(generation)) return;
      const completed: Feedback = {
        kind: result?.requiresReconnect ? "info" : "success",
        title: result?.requiresReconnect ? "Firmware cargado: reconectá el cable" : "Firmware cargado correctamente",
        message: `La carga de ${release.version || "firmware"} en MagicBox ${target.toUpperCase()} terminó. ${result?.requiresReconnect ? "No se pudo confirmar el reinicio automático o la liberación del puerto USB. " : ""}Ya podés desconectar y volver a conectar el cable USB. Luego presioná «Conectar» y «Leer partidas»: así se verifica que la MagicBox conserva todas sus partidas.`,
      };
      setFirmwareProgress(100);
      setFirmwareStatus("Carga completada · 100%");
      setFirmwareResult(completed);
      setFeedback(completed);
    } catch (cause) {
      if (!isCurrentSession(generation)) return;
      const safetyError = cause instanceof FirmwareSafetyError;
      setRecoveryRequired(Boolean(safetyError && cause.recoveryRequired && recoveryRelease));
      const failed: Feedback = {
        kind: "error",
        title: safetyError && cause.recoveryRequired ? "La MagicBox requiere recuperación" : "No se pudo actualizar el firmware",
        message: safetyError
          ? getErrorMessage(cause)
          : getErrorMessage(cause) + " No se confirmó una carga completa. Revisá el cable USB y el puerto seleccionado; luego confirmá el modelo y volvé a intentar.",
      };
      setFirmwareStatus("Actualización no completada");
      setFirmwareResult(failed);
      setFeedback(failed);
    } finally {
      if (isCurrentSession(generation)) setIsUpdatingFirmware(false);
    }
  }

  function updateAssignment(gameId: number, playerUid: string, target: ParticipantTarget) {
    setGames((current) => current.map((game) => game.summary.gameId === gameId
      ? { ...game, assignments: { ...game.assignments, [playerUid]: target } }
      : game));
  }

  function setManualName(gameId: number, playerUid: string, name: string) {
    updateAssignment(gameId, playerUid, { kind: "manual", id: playerUid, name });
  }


  async function recoverFirmware() {
    const release = recoveryRelease;
    const target = selectedCableTarget;
    if (!confirmedCableTarget || !release) return;
    const accepted = window.confirm(
      "RECUPERACIÓN COMPLETA: se borrarán partidas, configuración, NVS, filesystem, firmware y tabla de particiones. Se intentará descargar un respaldo de 4 MB antes del borrado. ¿Querés continuar?",
    );
    if (!accepted) return;
    const attemptBackup = window.confirm(
      "RESPALDO RECOMENDADO: Aceptar intenta leer y descargar los 4 MB antes de borrar. Cancelar omite el respaldo y continúa con la recuperación de una placa vacía o irrecuperable.",
    );

    const generation = sessionGenerationRef.current + 1;
    sessionGenerationRef.current = generation;
    const client = clientRef.current;
    clientRef.current = null;
    clearDeviceSession();
    setSelectedCableTarget(target);
    setConfirmedCableTarget(true);
    setIsUpdatingFirmware(true);
    setFirmwareProgress(0);
    setFirmwareStatus("Preparando recuperación completa…");
    let eraseStarted = false;
    try {
      await client?.disconnect();
      if (!isCurrentSession(generation)) return;
      const result = await recoverMagicBoxFirmware({
        release,
        onProgress: (progress, message) => {
          if (progress >= 27) eraseStarted = true;
          if (!isCurrentSession(generation)) return;
          setFirmwareProgress(Math.min(99, progress));
          setFirmwareStatus(message);
        },
        onBackupReady: downloadFlashBackup,
        skipBackup: !attemptBackup,
        confirmEraseWithoutBackup: () => window.confirm(
          "No se pudo leer un respaldo completo de la placa. Si continuás, toda la información existente se perderá sin posibilidad de recuperación. ¿Borrar y recuperar de todos modos?",
        ),
      });
      if (!isCurrentSession(generation)) return;
      setRecoveryRequired(false);
      const completed: Feedback = {
        kind: result.requiresReconnect ? "info" : "success",
        title: result.requiresReconnect ? "Recuperación terminada: reconectá el cable" : "MagicBox recuperada correctamente",
        message: "Se borró la flash completa y se grabaron bootloader, tabla de particiones, selector OTA, firmware " + release.version + " y LittleFS inicial. " + (result.backupCreated ? "El respaldo previo se descargó en este equipo. " : "La recuperación continuó sin respaldo por confirmación explícita. ") + "Desconectá y volvé a conectar la MagicBox para comprobar el arranque.",
      };
      setFirmwareProgress(100);
      setFirmwareStatus(completed.title);
      setFirmwareResult(completed);
      setFeedback(completed);
    } catch (cause) {
      if (!isCurrentSession(generation)) return;
      const failed: Feedback = {
        kind: "error",
        title: "No se pudo completar la recuperación",
        message: (/already open/i.test(getErrorMessage(cause))
          ? "El puerto USB ya está abierto. Cerrá otras pestañas o aplicaciones que usen la MagicBox, desconectá el cable, recargá esta página y reconectalo antes de reintentar."
          : getErrorMessage(cause)) + (eraseStarted
          ? " Si el borrado ya había comenzado, mantené la placa conectada y repetí la recuperación completa."
          : " No se inició el borrado de la placa."),
      };
      setFirmwareStatus("Recuperación no completada");
      setFirmwareResult(failed);
      setFeedback(failed);
    } finally {
      if (isCurrentSession(generation)) setIsUpdatingFirmware(false);
    }
  }

  function updateDeckName(gameId: number, deckName: string) {
    setGames((current) => current.map((game) => game.summary.gameId === gameId
      ? { ...game, summary: { ...game.summary, deckName } }
      : game));
  }

  function assign(gameId: number, playerUid: string, encoded: string) {
    const game = games.find((entry) => entry.summary.gameId === gameId);
    const player = game?.players.find((entry) => entry.uid === playerUid);
    if (!player) return;
    if (!encoded) {
      const current = game?.assignments[playerUid];
      updateAssignment(gameId, playerUid, {
        kind: "manual",
        id: playerUid,
        name: current?.kind === "manual" ? current.name : player.name || `Jugador ${player.position}`,
      });
      return;
    }
    const separator = encoded.indexOf(":");
    const kind = encoded.slice(0, separator) as ParticipantTarget["kind"];
    const id = encoded.slice(separator + 1);
    if (kind === "student") {
      const student = students.data?.data.find((entry) => entry.id === id);
      if (student) updateAssignment(gameId, playerUid, { kind, id, name: student.fullName });
    } else if (kind === "profile") {
      const profile = assignedProfiles.find((entry) => entry.id === id);
      if (profile) updateAssignment(gameId, playerUid, { kind, id, name: profile.displayName });
    }
  }

  async function createProfile() {
    if (!tokens?.accessToken || !newProfileName.trim()) return;
    setFeedback(null);
    setIsCreatingProfile(true);
    try {
      await createHomeProfile(tokens.accessToken, { displayName: newProfileName.trim() });
      setNewProfileName("");
      await profiles.refetch();
    } catch (cause) {
      showError(cause, "No se pudo crear el perfil");
    } finally {
      setIsCreatingProfile(false);
    }
  }

  function isRawIngestionSkippableStatus(status: number | undefined) {
    return status === 401 || status === 403 || status === 405 || status === 409;
  }

  async function processUploadRecord(record: UploadQueueRecord, options: { selectedGamesForUi?: ImportedGame[]; shouldUpdateUploadedGames: boolean; accessToken: string }) {
    const { selectedGamesForUi, shouldUpdateUploadedGames, accessToken } = options;

    updateUploadRecord(record.id, (r) => ({
      ...r,
      state: "uploading_raw",
      lastError: undefined,
      attemptsRaw: r.attemptsRaw + 1,
    }));

    let rawAuthSkipped = false;
    let rawAuthStatus: number | undefined = undefined;

    for (const envelope of record.rawEnvelopes) {
      try {
        await uploadRawGameSync(accessToken, envelope);
      } catch (cause) {
        const errorCode = cause instanceof ApiError ? cause.payload?.error?.code : undefined;
        const isAssignmentError = typeof errorCode === "string" && errorCode.startsWith("INSTITUTION_");
        if (cause instanceof ApiError && !isAssignmentError && isRawIngestionSkippableStatus(cause.status)) {
          rawAuthSkipped = true;
          rawAuthStatus = cause.status;
          break;
        }
        updateUploadRecord(record.id, (r) => ({
          ...r,
          state: "failed",
          lastError: {
            title: "No se pudo subir los originales",
            message: cause instanceof ApiError && cause.payload?.error?.message
              ? cause.payload.error.message
              : "Fallo durante /ingestion/raw-syncs",
            status: cause instanceof ApiError ? cause.status : undefined,
            endpoint: "/ingestion/raw-syncs",
            method: "POST",
          },
        }));
        throw cause;
      }
    }

    updateUploadRecord(record.id, (r) => ({
      ...r,
      state: "uploading_batch",
      lastError: rawAuthSkipped ? {
        title: "Continuando sin originales",
        message: "El servidor no aceptó los originales (raw-syncs). Continuamos con batch-only.",
        status: rawAuthStatus,
        endpoint: "/ingestion/raw-syncs",
        method: "POST",
      } : undefined,
      attemptsBatch: r.attemptsBatch + 1,
    }));

    let uploaded: Awaited<ReturnType<typeof uploadGamesBatch>> | null = null;
    try {
      uploaded = await uploadGamesBatch(accessToken, record.batchPayload);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        const fetched = await Promise.all(
          record.selectedGameIds.map(async (gameId) => {
            try {
              return await getGame(accessToken, String(gameId));
            } catch {
              return null;
            }
          }),
        );
        const resolved = fetched.filter((g): g is GameRecord => g != null);
        const missing = record.selectedGameIds.filter(
          (gameId) => !resolved.some((game) => game.gameId === gameId),
        );
        if (missing.length > 0) throw cause;
        uploaded = resolved;
      } else {
        throw cause;
      }
    }

    if (!uploaded) throw new Error("No se pudo obtener el resultado del batch.");


    const uploadedByGameId = new Map(uploaded.map((game) => [game.gameId, game] as const));
    const missing = record.selectedGameIds.filter((gameId) => !uploadedByGameId.has(gameId));
    if (missing.length > 0) {
      throw new Error("El servidor no confirmó las partidas " + missing.join(", ") + ". Las partidas permanecen guardadas en la MagicBox.");
    }

    if (shouldUpdateUploadedGames && selectedGamesForUi) {
      setUploadedGames((current) => {
        const byId = new Map(current.map((game) => [game.gameId, game] as const));
        for (const game of selectedGamesForUi) {
          const uploadedGame = uploadedByGameId.get(game.summary.gameId);
          if (uploadedGame) byId.set(uploadedGame.gameId, uploadedGame);
        }
        return [...byId.values()];
      });
    }

    await queryClient.invalidateQueries({ queryKey: ["games"] });
    await queryClient.invalidateQueries({ queryKey: ["devices"] });
    await queryClient.invalidateQueries({ queryKey: ["syncs"] });

    updateUploadRecord(record.id, (r) => ({ ...r, state: "confirmed" }));
    removeUploadRecord(record.id);
    setPendingUploads(loadUploadQueue());

    return uploaded;
  }

  async function retryPendingUploads() {
    if (!tokens?.accessToken) return;
    const client = clientRef.current;
    const generation = sessionGenerationRef.current;
    const pending = loadUploadQueue().filter((r) => r.state === "queued" || r.state === "failed");
    if (pending.length === 0) return;

    setFeedback(null);
    setPhase("uploading");
    try {
      for (const record of pending) {
        await processUploadRecord(record, {
          shouldUpdateUploadedGames: false,
          accessToken: tokens.accessToken as string,
        });
        recordUploadConfirmed(cleanDeviceId(record.deviceId), record.selectedGameIds);
      }
      refreshVisitLog();
      if (isCurrentSession(generation, client ?? undefined)) {
        setFeedback({
          kind: "success",
          title: "Subida completada",
          message: pending.length + " subida(s) pendiente(s) fueron procesadas.",
        });
      }
    } catch (cause) {
      if (isCurrentSession(generation, client ?? undefined)) {
        showError(cause, "No se pudieron procesar las subidas pendientes");
        setPhase("ready");
      }
      return;
    }

    if (isCurrentSession(generation, client ?? undefined)) {
      setPhase("ready");
    }
  }

  async function uploadGames() {
    const client = clientRef.current;
    if (!tokens?.accessToken || !client || selectedGames.length === 0) return;

    const generation = sessionGenerationRef.current;
    setFeedback(null);
    setPhase("uploading");

    try {
      const educationalCenterId = matchedDevice?.educationalCenterId ?? user?.educationalCenterId ?? null;
      const rawEnvelopes = buildRawSyncEnvelopes(deviceId, selectedGames, educationalCenterId);
      const payload = buildGamesBatchPayload(deviceId, selectedGames, educationalCenterId);

      const record = enqueueUpload({
        deviceId,
        educationalCenterId,
        selectedGameIds: selectedGames.map((game) => game.summary.gameId),
        rawEnvelopes,
        batchPayload: payload,
        uploaderUserId: user?.id,
        uploaderIdentityId: user?.identityId,
      });
      setPendingUploads(loadUploadQueue());

      await processUploadRecord(record, {
        selectedGamesForUi: selectedGames,
        shouldUpdateUploadedGames: true,
        accessToken: tokens.accessToken as string,
      });

      recordUploadConfirmed(cleanDeviceId(deviceId), selectedGames.map((game) => game.summary.gameId));
      refreshVisitLog();
      if (!isCurrentSession(generation, client ?? undefined)) return;
      setPhase("ready");
      setFeedback({
        kind: "success",
        title: "Subida completada",
        message: "Las " + selectedGames.length + " partidas seleccionadas quedaron cargadas en la cuenta. Los originales siguen guardados en la MagicBox hasta que elijas borrarlos.",
        showGameLinks: true,
      });
    } catch (cause) {
      if (!isCurrentSession(generation, client ?? undefined)) return;
      showUploadError(cause);
      setPhase("ready");
    }
  }

  async function deleteUploadedGames() {
    const client = clientRef.current;
    if (!client || !allSelectedGamesUploaded || selectedGames.length === 0) return;
    const generation = sessionGenerationRef.current;
    setConfirmDeleteOpen(false);
    setFeedback(null);
    setIsDeleting(true);
    try {
      const gameIds = selectedGames.map((game) => game.summary.gameId);
      await client.deleteGames(gameIds);
      if (!isCurrentSession(generation, client ?? undefined)) return;
      setDeletedGameIds((current) => Array.from(new Set([...current, ...gameIds])));
      recordDeleted(normalizedDeviceId, gameIds);
      refreshVisitLog();
      setFeedback({ kind: "success", title: "Borrado completado", message: `Se confirmó el borrado de ${gameIds.length} partidas originales en la MagicBox. Las copias cargadas en la cuenta permanecen disponibles.` });
    } catch (cause) {
      if (!isCurrentSession(generation, client ?? undefined)) return;
      showError(cause, "No se pudieron borrar las partidas");
    } finally {
      if (isCurrentSession(generation, client ?? undefined)) setIsDeleting(false);
    }
  }

  function saveLocalBackup() {
    if (games.length === 0) return;
    const id = normalizedDeviceId || "sin-id";
    const backup = {
      format: "magicbox-cable-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      device: { deviceId: normalizedDeviceId || null, hardware: deviceInfo?.hardware ?? null, firmwareVersion: deviceInfo?.firmwareVersion ?? null },
      games: games.map(({ summary, players, turns }) => ({ summary, players, turns })),
    };
    downloadTextFile(JSON.stringify(backup, null, 2), `magicbox-${id}-partidas-${fileStamp()}.json`, "application/json");
    if (normalizedDeviceId.length === 12) {
      recordLocalBackup(normalizedDeviceId);
      refreshVisitLog();
    }
  }

  function downloadVisitReport() {
    downloadTextFile(visitLogToCsv(visitLog), `magicbox-visita-${fileStamp()}.csv`, "text/csv;charset=utf-8");
  }

  function clearVisit() {
    clearVisitLog();
    setConfirmClearVisitOpen(false);
    refreshVisitLog();
  }

  function toggleSelectedGame(gameId: number) {
    setSelectedGameIds((current) => current.includes(gameId) ? current.filter((id) => id !== gameId) : [...current, gameId]);
  }

  function selectRelativeGame(offset: number) {
    if (games.length === 0) return;
    const currentIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIndex = Math.min(games.length - 1, Math.max(0, currentIndex + offset));
    setSelectedGameId(games[nextIndex].summary.gameId);
  }

  return (
    <div className="space-y-6">
      <Modal open={Boolean(feedback)} onClose={() => setFeedback(null)} title={feedback?.title || "Resultado"} className="max-w-xl">
        <div className="space-y-5">
          <div className={`flex items-start gap-3 rounded-2xl border p-4 ${feedback?.kind === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : feedback?.kind === "info" ? "border-sky-300 bg-sky-50 text-sky-900" : "border-destructive/40 bg-destructive/5 text-destructive"}`}>
            {feedback?.kind === "success" ? <CheckCircle2 className="mt-0.5 size-5 shrink-0" /> : feedback?.kind === "info" ? <List className="mt-0.5 size-5 shrink-0" /> : <AlertTriangle className="mt-0.5 size-5 shrink-0" />}
            <p className="text-sm leading-6">{feedback?.message}</p>
          </div>
          {feedback?.showGameLinks ? <div className="flex flex-wrap gap-2">{uploadedGames[0] ? <Link className={buttonVariants()} href={buildGameDetailHref({ gameRecordId: uploadedGames[0].id, deviceId: normalizedDeviceId })}>Ver primera partida cargada</Link> : null}<Link className={buttonVariants({ variant: "outline" })} href={buildGamesOverviewHref({ deviceId: normalizedDeviceId })}>Ver todas las partidas</Link></div> : null}
          <div className="flex justify-end"><Button onClick={() => setFeedback(null)}>Cerrar</Button></div>
        </div>
      </Modal>
      <Modal open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)} title="Confirmar borrado" description="Esta acción elimina los originales del almacenamiento de la MagicBox." className="max-w-xl">
        <div className="space-y-5">
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Las {selectedGames.length} partidas seleccionadas ya fueron confirmadas por el servidor. ¿Querés borrar ahora sus originales de {deviceDisplayName}?</div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Cancelar</Button><Button variant="destructive" onClick={deleteUploadedGames}><Trash2 className="size-4" />Borrar originales</Button></div>
        </div>
      </Modal>
      <Modal open={confirmClearVisitOpen} onClose={() => setConfirmClearVisitOpen(false)} title="Empezar visita nueva" description="Borra el registro de visita de este navegador. No toca las cajas ni las partidas en la cuenta." className="max-w-xl">
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">Descargá antes el CSV si lo querés conservar.</p>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirmClearVisitOpen(false)}>Cancelar</Button><Button variant="destructive" onClick={clearVisit}>Borrar registro</Button></div>
        </div>
      </Modal>
      <SectionHeader eyebrow="Sync por cable" title="Sincronizar partidas de una MagicBox" description="Conectá la MagicBox por USB, revisá quién usó cada color y recién después subí las partidas. El dispositivo se borra únicamente cuando el servidor confirma cada carga." />
      <SyncNavigation />
      <nav aria-label="Pasos de la sincronización por cable" className="flex gap-2 overflow-x-auto rounded-2xl border bg-muted/30 p-2 text-sm">
        <a className="shrink-0 rounded-full px-4 py-2 font-medium hover:bg-background" href="#cable-connect">1. Conectar</a>
        <a className="shrink-0 rounded-full px-4 py-2 font-medium hover:bg-background" href="#cable-games">2. Revisar partidas</a>
        <a className="shrink-0 rounded-full px-4 py-2 font-medium hover:bg-background" href="#cable-players">3. Asociar jugadores</a>
        <a className="shrink-0 rounded-full px-4 py-2 font-medium hover:bg-background" href="#cable-upload">4. Subir</a>
      </nav>
      {!supported ? <Card className="border-amber-300 bg-amber-50"><CardHeader><CardTitle>Navegador no compatible</CardTitle><CardDescription>Usá Chrome o Edge de escritorio y abrí el dashboard por HTTPS.</CardDescription></CardHeader></Card> : null}
      <Card id="cable-connect" className="scroll-mt-28">
        <CardHeader><CardTitle className="flex items-center gap-2"><Cable className="size-5" />1. Conectar y leer</CardTitle><CardDescription>El ID se detecta automáticamente desde firmware V2.3.22. Las versiones anteriores conservan el ingreso manual.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1"><label className="text-sm font-medium" htmlFor="magicbox-device-id">ID de la MagicBox</label><Input id="magicbox-device-id" className="mt-2 font-mono" value={deviceId} onChange={(event) => setDeviceId(cleanDeviceId(event.target.value))} placeholder="AABBCCDDEEFF" maxLength={12} /></div>
            <Button onClick={connect} disabled={!supported || phase !== "idle" || isUpdatingFirmware}><Cable className="size-4" />Conectar</Button>
            <Button onClick={importGames} disabled={phase !== "connected"}><Download className="size-4" />Leer partidas</Button>
            <Button variant="outline" onClick={disconnect} disabled={phase === "idle" || phase === "reading" || phase === "uploading"}><Power className="size-4" />Desconectar</Button>
            {phase === "reading" ? <Badge><LoaderCircle className="mr-1 size-3 animate-spin" />Leyendo</Badge> : null}
          </div>
          {deviceStatus ? <p className="text-sm text-muted-foreground">{deviceStatus}</p> : null}
          {normalizedDeviceId ? <div className="rounded-2xl border bg-muted/20 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Dispositivo conectado</p><p className="mt-1 text-xl font-semibold">{deviceDisplayName}</p></div>{matchedDevice?.status ? <Badge>{matchedDevice.status}</Badge> : null}</div><div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4"><div><p className="text-xs text-muted-foreground">ID</p><p className="font-mono font-medium">{normalizedDeviceId}</p></div><div><p className="text-xs text-muted-foreground">Institución</p><p className="font-medium">{institutionName}</p></div><div><p className="text-xs text-muted-foreground">Owner</p><p className="font-medium">{ownerName}</p></div><div><p className="text-xs text-muted-foreground">Hardware / firmware</p><p className="font-medium">{deviceInfo?.hardware || "MagicBox"} · {deviceInfo?.firmwareVersion || matchedDevice?.firmwareVersion || "Sin versión"}</p></div></div></div> : null}
        </CardContent>
      </Card>

      <Card id="cable-visit" className="scroll-mt-28">
        <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="size-5" />Registro de visita</CardTitle><CardDescription>Orden seguro por caja: leer → guardar copia → subir y confirmar → actualizar firmware → reconectar y volver a leer para verificar. Se guarda en este navegador.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {currentVisit ? <div className="rounded-xl border bg-muted/20 p-3 text-sm"><p className="font-medium">Caja {currentVisit.deviceId}: {visitStageLabel(currentVisit.stage)}</p><p className="mt-1 text-muted-foreground">{currentVisit.gameIdsBefore.length} partidas al llegar · {currentVisit.uploadedGameIds.length} confirmadas en el servidor{currentVisit.localBackupAt ? " · copia local guardada" : ""}{currentVisit.flashedVersion ? ` · firmware ${currentVisit.flashedVersion} grabado` : ""}</p>{currentVisit.stage === "flashed" ? <p className="mt-1 text-amber-800">Falta verificar: reconectá y presioná «Leer partidas».</p> : null}{currentVisit.stage === "verification_failed" ? <p className="mt-1 text-destructive">Después de grabar no aparecen las partidas {currentVisit.missingAfterFlash.join(", ")}. No borres nada de esta caja y revisá que estén en la cuenta.</p> : null}</div> : <p className="text-sm text-muted-foreground">Todavía no hay registro para la caja conectada. Se crea al presionar «Leer partidas».</p>}
          {visitLog.length > 0 ? <div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-3 py-2">Caja</th><th className="px-3 py-2">Placa</th><th className="px-3 py-2">Firmware</th><th className="px-3 py-2">Partidas</th><th className="px-3 py-2">En servidor</th><th className="px-3 py-2">Estado</th></tr></thead><tbody>{visitLog.map((record) => <tr key={record.deviceId} className="border-t"><td className="px-3 py-2 font-mono">{record.deviceId}</td><td className="px-3 py-2">{record.hardware || "-"}</td><td className="px-3 py-2">{record.firmwareBefore || "-"}{record.firmwareAfter ? ` → ${record.firmwareAfter}` : record.flashedVersion ? ` → ${record.flashedVersion}?` : ""}</td><td className="px-3 py-2">{record.gameIdsBefore.length}</td><td className="px-3 py-2">{record.uploadedGameIds.length}</td><td className="px-3 py-2">{visitStageLabel(record.stage)}</td></tr>)}</tbody></table></div> : null}
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={downloadVisitReport} disabled={visitLog.length === 0}><Download className="size-4" />Descargar registro (CSV)</Button><Button variant="ghost" onClick={() => setConfirmClearVisitOpen(true)} disabled={visitLog.length === 0}><Trash2 className="size-4" />Empezar visita nueva</Button></div>
        </CardContent>
      </Card>

      <Card id="cable-firmware" className="scroll-mt-28">
        <CardHeader><CardTitle className="flex items-center gap-2"><Cpu className="size-5" />Actualizar firmware por cable</CardTitle><CardDescription>La actualización normal valida tamaño y SHA-256 y conserva NVS y LittleFS. Para placas vacías, muy antiguas o con un layout incompatible, también podés lanzar una recuperación completa con borrado total, advertencia explícita y respaldo previo.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 rounded-xl border p-4 md:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">Hardware habilitado</p><p className="font-medium">MagicBox {selectedCableTarget === "v2" ? "V2" : "V3"}</p><select className="mt-2 h-9 w-full rounded-md border bg-background px-3 text-sm" value={selectedCableTarget} disabled={isUpdatingFirmware} onChange={(event) => { setSelectedCableTarget(event.target.value as CableHardwareTarget); setConfirmedCableTarget(false); setRecoveryRequired(false); }}><option value="v2">MagicBox V2</option><option value="v3">MagicBox V3</option></select></div>
            <div><p className="text-xs text-muted-foreground">Firmware seleccionado</p><p className="font-medium">{cableRelease ? `${cableRelease.version} · ${cableRelease.source === "published" ? "release activa" : "release integrada"}` : "No hay release publicada para V2"}</p></div>
            <div><p className="text-xs text-muted-foreground">Integridad</p><p className="font-medium">{cableRelease ? "SHA-256 verificado" : "Pendiente"}</p></div>
          </div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={confirmedCableTarget} onChange={(event) => setConfirmedCableTarget(event.target.checked)} disabled={isUpdatingFirmware || !cableRelease} /><span>Confirmo que es una MagicBox {selectedCableTarget === "v2" ? "V2" : "V3"} y mantendré el cable conectado durante toda la actualización.</span></label>
          {(isUpdatingFirmware || firmwareStatus) ? <div className="space-y-2"><div role="progressbar" aria-label="Progreso de actualización" aria-valuemin={0} aria-valuemax={100} aria-valuenow={firmwareProgress} className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full transition-all ${firmwareResult?.kind === "error" ? "bg-destructive" : "bg-primary"}`} style={{ width: `${firmwareProgress}%` }} /></div><p aria-live="polite" className="text-sm text-muted-foreground">{firmwareStatus}{isUpdatingFirmware ? ` (${firmwareProgress}%) · Mantené el cable conectado.` : ""}</p></div> : null}
          {firmwareResult ? <div role={firmwareResult.kind === "error" ? "alert" : "status"} className={`rounded-xl border p-4 ${firmwareResult.kind === "error" ? "border-destructive/40 bg-destructive/5" : firmwareResult.kind === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}><p className="flex items-center gap-2 font-semibold">{firmwareResult.kind === "success" ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}{firmwareResult.title}</p><p className="mt-2 text-sm">{firmwareResult.message}</p><Button className="mt-3" variant="outline" onClick={() => setFeedback(firmwareResult)}>Ver resultado</Button></div> : null}
          <div aria-live="polite" data-testid="firmware-gate" className={`rounded-xl border p-3 text-sm ${gate.allowed ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}><p className="flex items-center gap-2 font-medium">{gate.allowed ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}{firmwareGateMessage}</p>{!gate.allowed && gate.reason !== "pending_upload" ? <label className="mt-2 flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={allowUnreadableFlash} onChange={(event) => setAllowUnreadableFlash(event.target.checked)} disabled={isUpdatingFirmware} /><span>La caja no permite leer sus partidas. Actualizar igual: la actualización normal conserva la memoria de partidas, pero no queda copia en el servidor.</span></label> : null}</div>
          <Button onClick={updateFirmware} disabled={!supported || !confirmedCableTarget || isUpdatingFirmware || !cableRelease || !firmwareAllowed}>{isUpdatingFirmware ? <LoaderCircle className="size-4 animate-spin" /> : <Cpu className="size-4" />}{isUpdatingFirmware ? "Actualizando…" : `Actualizar a ${cableRelease?.version}`}</Button>
          {recoveryRelease ? (
            <div className={`space-y-3 rounded-xl border p-4 ${recoveryRequired ? "border-destructive/40 bg-destructive/5" : "border-amber-300 bg-amber-50/80"}`}>
              <div className="flex gap-3">
                <AlertTriangle className={`mt-0.5 size-5 shrink-0 ${recoveryRequired ? "text-destructive" : "text-amber-700"}`} />
                <div>
                  <p className={`font-semibold ${recoveryRequired ? "text-destructive" : "text-amber-900"}`}>{recoveryRequired ? "La placa no tiene un esquema compatible" : "Placa nueva, vacía o con firmware demasiado antiguo"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">La recuperación completa borra los 4 MB y vuelve a grabar bootloader, tabla de particiones, selector OTA, aplicación y LittleFS. Primero intenta descargar un respaldo binario. Usala si la actualización normal falla o si querés inicializar una placa desde cero.</p>
                </div>
              </div>
              <Button variant={recoveryRequired ? "destructive" : "outline"} onClick={recoverFirmware} disabled={!confirmedCableTarget || isUpdatingFirmware}>
                {isUpdatingFirmware ? <LoaderCircle className="size-4 animate-spin" /> : <AlertTriangle className="size-4" />}
                {recoveryRequired ? "Borrar todo y recuperar con " : "Borrar todo y grabar desde cero con "}{recoveryRelease.version}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {games.length > 0 ? <Card id="cable-upload" className="scroll-mt-28 border-primary/30 bg-primary/5"><CardHeader><CardTitle className="flex items-center gap-2"><UploadCloud className="size-5" />Subir y administrar originales</CardTitle><CardDescription>La subida y el borrado son acciones separadas. Primero se confirma la copia en el servidor; después podés decidir cuándo borrar los originales de la MagicBox.</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex flex-wrap items-center gap-3">{pendingUploads.length > 0 ? <Button variant="outline" onClick={retryPendingUploads} disabled={phase === "uploading" || isDeleting}><UploadCloud className="size-4" />Reintentar {pendingUploads.length} pendientes</Button> : null}<Button variant="outline" onClick={saveLocalBackup} disabled={phase === "uploading" || games.length === 0}><HardDriveDownload className="size-4" />Guardar copia en esta computadora</Button><Button onClick={uploadGames} disabled={phase !== "ready" || !validDeviceId || isDeleting || selectedGames.length === 0}><UploadCloud className="size-4" />Subir {selectedGames.length} partidas</Button><Button variant="destructive" onClick={() => setConfirmDeleteOpen(true)} disabled={!allSelectedGamesUploaded || allSelectedGamesDeleted || phase === "uploading" || isDeleting}><Trash2 className="size-4" />{isDeleting ? "Borrando…" : allSelectedGamesDeleted ? "Originales borrados" : `Borrar ${selectedGames.length} originales`}</Button>{phase === "uploading" ? <span className="text-sm text-muted-foreground"><LoaderCircle className="mr-1 inline size-4 animate-spin" />Subiendo…</span> : null}</div>{!validDeviceId ? <p className="text-sm text-amber-700">Falta un ID válido de 12 caracteres para vincular las partidas.</p> : null}{!allSelectedGamesUploaded ? <p className="text-sm text-muted-foreground">El borrado se habilita cuando el servidor confirma todas las partidas seleccionadas.</p> : <p className="text-sm text-emerald-700">Carga confirmada para la selección. Los originales siguen en la MagicBox hasta que pulses borrar.</p>}</CardContent></Card> : null}

      {selectedGame ? (
        <>
        <div id="cable-games" className="grid scroll-mt-28 gap-4 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
          <Card className="h-fit lg:sticky lg:top-24">
            <CardHeader><CardTitle className="flex items-center gap-2"><List className="size-5" />Partidas extraídas</CardTitle><CardDescription>{games.length} disponibles para revisar · {selectedGames.length} seleccionadas</CardDescription></CardHeader>
            <CardContent className="max-h-[calc(100vh-14rem)] space-y-2 overflow-y-auto pr-3">
              {games.map((game, index) => (
                <div
                  key={game.summary.gameId}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedGameId(game.summary.gameId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") setSelectedGameId(game.summary.gameId);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${game.summary.gameId === selectedGame.summary.gameId ? "border-primary bg-primary/5" : "hover:bg-muted/60"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="mt-0.5 flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedGameIdSet.has(game.summary.gameId)}
                        onClick={(event) => event.stopPropagation()}
                        onChange={() => toggleSelectedGame(game.summary.gameId)}
                        aria-label={`Seleccionar partida ${game.summary.gameId}`}
                      />
                      <span className="sr-only">Seleccionar</span>
                    </label>
                    <Badge variant="outline">{index + 1}</Badge>
                  </div>

                  <p className="mt-2 font-medium">Partida #{game.summary.gameId}</p>
                  <p className="mt-1 text-xs font-medium">{formatGameDate(game.summary.startedAt)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{game.summary.deckName} · {game.players.length} jugadores · {game.turns.length} turnos</p>
                  <p className="mt-2 text-xs text-muted-foreground">{deviceDisplayName} · {institutionName} · {ownerName}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card id="cable-players" className="scroll-mt-28">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle>Partida #{selectedGame.summary.gameId}</CardTitle><CardDescription>{selectedGame.summary.deckName} · {selectedGame.players.length} jugadores · {selectedGame.turns.length} turnos{selectedGame.turns.length === 0 ? " · finalizada sin jugadas" : ""}</CardDescription></div><div className="flex items-center gap-2"><Button size="sm" className="size-9 p-0" variant="outline" aria-label="Partida anterior" onClick={() => selectRelativeGame(-1)} disabled={selectedIndex <= 0}><ChevronLeft className="size-4" /></Button><span className="text-sm text-muted-foreground">{selectedIndex + 1} de {games.length}</span><Button size="sm" className="size-9 p-0" variant="outline" aria-label="Partida siguiente" onClick={() => selectRelativeGame(1)} disabled={selectedIndex >= games.length - 1}><ChevronRight className="size-4" /></Button></div></div>
              <div className="mt-4 grid gap-3 rounded-xl border bg-muted/20 p-3 text-sm sm:grid-cols-2 lg:grid-cols-4"><div><p className="text-xs text-muted-foreground">Fecha</p><p className="font-medium">{formatGameDate(selectedGame.summary.startedAt)}</p></div><div><p className="text-xs text-muted-foreground">Dispositivo</p><p className="font-medium">{deviceDisplayName}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{normalizedDeviceId}</p><p className="mt-1 text-xs text-muted-foreground">{deviceDetectedLabel}</p></div><div><p className="text-xs text-muted-foreground">Institución</p><p className="font-medium">{institutionName}</p></div><div><p className="text-xs text-muted-foreground">Owner</p><p className="font-medium">{ownerName}</p></div></div>
              <div className="mt-4"><label className="text-sm font-medium" htmlFor={`deck-name-${selectedGame.summary.gameId}`}>Nombre del mazo utilizado</label><Input id={`deck-name-${selectedGame.summary.gameId}`} className="mt-2" value={selectedGame.summary.deckName} onChange={(event) => updateDeckName(selectedGame.summary.gameId, event.target.value)} placeholder="Nombre del mazo" maxLength={100} disabled={phase === "uploading" || uploadedGameIds.has(selectedGame.summary.gameId)} /><p className="mt-1 text-xs text-muted-foreground">Se precarga según los números de las cartas utilizadas y podés corregirlo antes de subir.</p></div>
              <div className="mt-4 flex gap-2 overflow-x-auto rounded-xl bg-muted/50 p-1">
                <Button type="button" size="sm" variant={gameView === "players" ? "default" : "ghost"} onClick={() => setGameView("players")}><Users className="size-4" />Jugadores</Button>
                <Button type="button" size="sm" variant={gameView === "analytics" ? "default" : "ghost"} onClick={() => setGameView("analytics")}><BarChart3 className="size-4" />Rondas y aciertos</Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {gameView === "players" ? <>
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="font-medium">Crear una persona para asignar</p>
                <p className="mt-1 text-sm text-muted-foreground">Si todavía no existe, creá un perfil rápido y aparecerá en la lista.</p>
                <div className="mt-3 flex flex-wrap gap-3"><Input className="min-w-64 flex-1" value={newProfileName} onChange={(event) => setNewProfileName(event.target.value)} placeholder="Nombre de la persona" /><Button variant="outline" onClick={createProfile} disabled={!newProfileName.trim() || isCreatingProfile}>{isCreatingProfile ? <LoaderCircle className="size-4 animate-spin" /> : null}Crear perfil</Button></div>
              </div>
              {selectedGame.players.map((player) => {
                const assignment = selectedGame.assignments[player.uid];
                const manualName = assignment?.kind === "manual" ? assignment.name : player.name || `Jugador ${player.position}`;
                return <div key={player.uid} className="grid gap-3 rounded-xl border p-4 md:grid-cols-[180px_1fr] md:items-start"><div><Badge variant="outline">{COLOR_LABELS[player.colorCode] || player.colorCode}</Badge><p className="mt-2 text-sm text-muted-foreground">Jugador {player.position}</p></div><div className="space-y-2"><Input aria-label={`Nombre manual ${player.colorCode}`} value={manualName} onChange={(event) => setManualName(selectedGame.summary.gameId, player.uid, event.target.value)} placeholder="Nombre del jugador asignado en el momento" /><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" aria-label={`Asignar ${player.colorCode}`} value={assignment && assignment.kind !== "manual" ? `${assignment.kind}:${assignment.id}` : ""} onChange={(event) => assign(selectedGame.summary.gameId, player.uid, event.target.value)}><option value="">Usar el nombre manual escrito arriba</option>{(students.data?.data || []).map((student) => <option key={`student:${student.id}`} value={`student:${student.id}`}>Alumno · {student.fullName}</option>)}{assignedProfiles.map((profile) => <option key={`profile:${profile.id}`} value={`profile:${profile.id}`}>Mi perfil · {profile.displayName}</option>)}</select></div></div>;
              })}</> : <ImportedGameCharts game={selectedGame} embedded />}
            </CardContent>
          </Card>
        </div>
        </>
      ) : null}


    </div>
  );
}
