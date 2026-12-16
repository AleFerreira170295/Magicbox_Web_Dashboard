import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSupportTicket,
  getSupportConfig,
  getSupportTicket,
  listSupportTickets,
  replySupportTicket,
} from "@/features/support/api";

const apiRequestMock = vi.fn();

vi.mock("@/lib/api/fetcher", () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
}));

const rawTicket = {
  id: 7,
  reference: "7",
  subject: "La caja no enciende",
  kind: "dispositivo",
  kind_label: "Dispositivo / garantía",
  status: "in_progress",
  status_label: "En curso",
  is_open: true,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-02T10:00:00Z",
};

describe("support api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the support config and ignores unknown kinds", async () => {
    apiRequestMock.mockResolvedValue({ enabled: true, kinds: [{ code: "app", label: "App o panel" }, { code: "otro", label: "x" }] });
    const config = await getSupportConfig("tok");
    expect(apiRequestMock).toHaveBeenCalledWith("/support/config", { token: "tok" });
    expect(config).toEqual({ enabled: true, kinds: [{ code: "app", label: "App o panel" }] });
  });

  it("lists my tickets normalized to camelCase", async () => {
    apiRequestMock.mockResolvedValue({ tickets: [rawTicket] });
    const tickets = await listSupportTickets("tok");
    expect(apiRequestMock).toHaveBeenCalledWith("/support/tickets", { token: "tok" });
    expect(tickets[0]).toMatchObject({ id: 7, status: "in_progress", kind: "dispositivo", isOpen: true, updatedAt: "2026-12-02T10:00:00Z" });
  });

  it("creates a ticket from the web with trimmed fields and optional serial", async () => {
    apiRequestMock.mockResolvedValue(rawTicket);
    await createSupportTicket("tok", { subject: "  No prende ", description: " La caja no enciende ", kind: "dispositivo", deviceSerial: " MB-1 " });
    expect(apiRequestMock).toHaveBeenCalledWith("/support/tickets", {
      method: "POST",
      token: "tok",
      body: { subject: "No prende", description: "La caja no enciende", platform: "web", kind: "dispositivo", device_serial: "MB-1" },
    });
    await createSupportTicket("tok", { subject: "Duda", description: "Cómo exporto partidas", kind: "" });
    expect(apiRequestMock.mock.calls[1][1].body).toEqual({ subject: "Duda", description: "Cómo exporto partidas", platform: "web" });
  });

  it("loads a conversation and replies", async () => {
    apiRequestMock.mockResolvedValue({
      ...rawTicket,
      description: "No enciende",
      messages: [{ id: 1, body: "¿Probaste cargarla?", from_me: false, author: "Soporte MagicBox", created_at: "2026-12-02T11:00:00Z" }],
    });
    const ticket = await getSupportTicket("tok", 7);
    expect(apiRequestMock).toHaveBeenCalledWith("/support/tickets/7", { token: "tok" });
    expect(ticket.messages?.[0]).toEqual({ id: 1, body: "¿Probaste cargarla?", fromMe: false, author: "Soporte MagicBox", createdAt: "2026-12-02T11:00:00Z" });
    await replySupportTicket("tok", 7, "  Sí, sigue igual ");
    expect(apiRequestMock).toHaveBeenLastCalledWith("/support/tickets/7/messages", { method: "POST", token: "tok", body: { body: "Sí, sigue igual" } });
  });
});
