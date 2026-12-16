import { apiEndpoints } from "@/lib/api/endpoints";
import { apiRequest } from "@/lib/api/fetcher";
import type { JsonObject } from "@/lib/api/types";

export type SupportKind = "dispositivo" | "app" | "firmware" | "capacitacion";
export type SupportStatus = "new" | "in_progress" | "waiting" | "solved" | "closed";

export type SupportConfig = {
  enabled: boolean;
  kinds: { code: SupportKind; label: string }[];
};

export type SupportMessage = {
  id: number;
  body: string;
  fromMe: boolean;
  author: string;
  createdAt: string | null;
};

export type SupportTicket = {
  id: number;
  reference: string;
  subject: string;
  kind: SupportKind | null;
  kindLabel: string | null;
  status: SupportStatus;
  statusLabel: string;
  isOpen: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  description?: string;
  messages?: SupportMessage[];
};

export type NewSupportTicket = {
  subject: string;
  description: string;
  kind?: SupportKind | "";
  deviceSerial?: string;
};

const STATUSES: SupportStatus[] = ["new", "in_progress", "waiting", "solved", "closed"];
const KINDS: SupportKind[] = ["dispositivo", "app", "firmware", "capacitacion"];

function asRecord(value: unknown): JsonObject {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as JsonObject;
  return {};
}

function str(record: JsonObject, key: string) {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

function normalizeMessage(input: unknown): SupportMessage {
  const r = asRecord(input);
  return {
    id: typeof r.id === "number" ? r.id : 0,
    body: str(r, "body"),
    fromMe: r.from_me === true,
    author: str(r, "author"),
    createdAt: str(r, "created_at") || null,
  };
}

export function normalizeTicket(input: unknown): SupportTicket {
  const r = asRecord(input);
  const status = STATUSES.includes(str(r, "status") as SupportStatus) ? (str(r, "status") as SupportStatus) : "in_progress";
  const kind = KINDS.includes(str(r, "kind") as SupportKind) ? (str(r, "kind") as SupportKind) : null;
  const ticket: SupportTicket = {
    id: typeof r.id === "number" ? r.id : Number(r.id) || 0,
    reference: str(r, "reference") || String(r.id ?? ""),
    subject: str(r, "subject"),
    kind,
    kindLabel: str(r, "kind_label") || null,
    status,
    statusLabel: str(r, "status_label"),
    isOpen: r.is_open !== false,
    createdAt: str(r, "created_at") || null,
    updatedAt: str(r, "updated_at") || null,
  };
  if ("description" in r) ticket.description = str(r, "description");
  if (Array.isArray(r.messages)) ticket.messages = r.messages.map(normalizeMessage);
  return ticket;
}

export async function getSupportConfig(token: string): Promise<SupportConfig> {
  const r = asRecord(await apiRequest<unknown>(apiEndpoints.support.config, { token }));
  const kinds = Array.isArray(r.kinds)
    ? r.kinds
        .map((k) => asRecord(k))
        .filter((k) => KINDS.includes(str(k, "code") as SupportKind))
        .map((k) => ({ code: str(k, "code") as SupportKind, label: str(k, "label") }))
    : [];
  return { enabled: r.enabled === true, kinds };
}

export async function listSupportTickets(token: string): Promise<SupportTicket[]> {
  const r = asRecord(await apiRequest<unknown>(apiEndpoints.support.tickets, { token }));
  return Array.isArray(r.tickets) ? r.tickets.map(normalizeTicket) : [];
}

export async function getSupportTicket(token: string, id: number): Promise<SupportTicket> {
  return normalizeTicket(await apiRequest<unknown>(apiEndpoints.support.ticketById(id), { token }));
}

export async function createSupportTicket(token: string, payload: NewSupportTicket): Promise<SupportTicket> {
  const body: Record<string, string> = {
    subject: payload.subject.trim(),
    description: payload.description.trim(),
    platform: "web",
  };
  if (payload.kind) body.kind = payload.kind;
  if (payload.deviceSerial?.trim()) body.device_serial = payload.deviceSerial.trim();
  return normalizeTicket(await apiRequest<unknown>(apiEndpoints.support.tickets, { method: "POST", token, body }));
}

export async function replySupportTicket(token: string, id: number, message: string): Promise<SupportTicket> {
  return normalizeTicket(
    await apiRequest<unknown>(apiEndpoints.support.messages(id), { method: "POST", token, body: { body: message.trim() } }),
  );
}
