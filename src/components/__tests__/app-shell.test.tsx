import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/app-shell";

const useAuthMock = vi.fn();
const usePathnameMock = vi.fn();
const useRouterMock = vi.fn();

vi.mock("@/components/auth-guard", () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => useRouterMock(),
}));

vi.mock("@/features/auth/auth-context", () => ({
  useAuth: () => useAuthMock(),
}));

function renderShell() {
  return render(
    <AppShell>
      <div>contenido</div>
    </AppShell>,
  );
}

function expectVisibleLabels(labels: string[]) {
  labels.forEach((label) => {
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  });
}

function expectHiddenLabels(labels: string[]) {
  labels.forEach((label) => {
    expect(screen.queryByText(label)).not.toBeInTheDocument();
  });
}

describe("AppShell navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePathnameMock.mockReturnValue("/dashboard");
    useRouterMock.mockReturnValue({ replace: vi.fn() });
  });

  afterEach(() => {
    cleanup();
  });

  it("shows institution-admin navigation aligned with the enabled modules and strong permissions contract", () => {
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Ana Admin",
        email: "ana@example.com",
        roles: ["institution-admin"],
        permissions: ["ble_device:read", "game_data:read", "educational_center:read", "student:read", "evaluation:read", "user:read"],
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Usuarios").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Instituciones").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Perfiles").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Dispositivos").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Permisos").length).toBeGreaterThan(0);

    expect(screen.queryByText("Configuración")).not.toBeInTheDocument();
    expect(screen.queryByText("Salud")).not.toBeInTheDocument();
  });

  it("shows teacher-specific shell copy and friendly role labels", () => {
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Teo Teacher",
        email: "teacher@example.com",
        roles: ["teacher"],
        permissions: ["game_data:read"],
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getByText("Vista docente")).toBeInTheDocument();
    expect(screen.getAllByText("docente").length).toBeGreaterThan(0);
  });

  it("keeps the parent module active on nested routes", () => {
    usePathnameMock.mockReturnValue("/syncs/cable");
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Ada Admin",
        email: "admin@example.com",
        roles: ["admin"],
        permissions: ["feature:read", "ble_device:read"],
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getByRole("heading", { name: "Sincronizaciones" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mi perfil" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Sincronizaciones" })[0]).toHaveAttribute("aria-current", "page");
  });

  it("keeps permissions navigation visible for institution-admin sessions with ACL read access", () => {
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Ana Admin",
        email: "ana@example.com",
        roles: ["institution-admin"],
        permissions: ["access_control:read", "feature:read"],
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getAllByText("Permisos").length).toBeGreaterThan(0);
  });

  it("keeps government-viewer focused on the executive dashboard only", () => {
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Gobierno Territorial",
        email: "gobierno@example.com",
        roles: ["government-viewer"],
        permissions: ["feature:read"],
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Alertas territoriales").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Territorios e instituciones").length).toBeGreaterThan(0);
    expect(screen.getByText("Vista gobierno")).toBeInTheDocument();

    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();
    expect(screen.queryByText("Permisos")).not.toBeInTheDocument();
    expect(screen.queryByText("Instituciones")).not.toBeInTheDocument();
    expect(screen.queryByText("Dispositivos")).not.toBeInTheDocument();
    expect(screen.queryByText("Configuración")).not.toBeInTheDocument();
  });

  it("keeps researcher focused on permitted research data", () => {
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Rita Researcher",
        email: "research@example.com",
        roles: ["researcher"],
        permissions: ["game_data:read", "student:read", "evaluation:read"],
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Partidas").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sincronizaciones")).not.toBeInTheDocument();
    expect(screen.getByText("Vista investigación")).toBeInTheDocument();

    expect(screen.queryByText("Dispositivos")).not.toBeInTheDocument();
    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();
    expect(screen.queryByText("Permisos")).not.toBeInTheDocument();
    expect(screen.queryByText("Instituciones")).not.toBeInTheDocument();
  });

  it("keeps family focused on dashboard and simplified activity views", () => {
    useAuthMock.mockReturnValue({
      user: {
        fullName: "Familia Demo",
        email: "family@example.com",
        roles: ["family"],
        permissions: [],
        userType: "mobile",
      },
      logout: vi.fn(),
    });

    renderShell();

    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Partidas").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sincronizaciones").length).toBeGreaterThan(0);
    expect(screen.getByText("Vista familia")).toBeInTheDocument();

    expect(screen.getAllByText("Dispositivos").length).toBeGreaterThan(0);
    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();
  });

  it("keeps the navigation matrix aligned across the supported profiles", () => {
    const cases = [
      {
        name: "admin",
        user: {
          fullName: "Ada Admin",
          email: "admin@example.com",
          roles: ["admin"],
          permissions: ["feature:read", "ble_device:read", "game_data:read", "educational_center:read", "student:read", "evaluation:read", "user:read"],
        },
        visible: ["Dashboard", "Sincronizaciones", "Partidas", "Usuarios", "Permisos", "Instituciones", "Salud", "Perfiles", "Configuración", "Dispositivos"],
        hidden: ["Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "director",
        user: {
          fullName: "Diana Director",
          email: "director@example.com",
          roles: ["director"],
          permissions: ["ble_device:read", "game_data:read", "educational_center:read", "student:read", "evaluation:read", "user:read"],
        },
        visible: ["Dashboard", "Sincronizaciones", "Partidas", "Usuarios", "Instituciones", "Perfiles", "Dispositivos"],
        hidden: ["Permisos", "Salud", "Configuración", "Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "institution-admin with acl read",
        user: {
          fullName: "Irene Institution",
          email: "ia@example.com",
          roles: ["institution-admin"],
          permissions: ["access_control:read", "feature:read", "ble_device:read", "game_data:read", "educational_center:read", "student:read", "evaluation:read", "user:read"],
        },
        visible: ["Dashboard", "Sincronizaciones", "Partidas", "Usuarios", "Permisos", "Instituciones", "Perfiles", "Dispositivos"],
        hidden: ["Salud", "Configuración", "Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "institution-admin without acl read still sees permissions",
        user: {
          fullName: "Irene Institution",
          email: "ia@example.com",
          roles: ["institution-admin"],
          permissions: ["ble_device:read", "game_data:read", "educational_center:read", "student:read", "evaluation:read", "user:read"],
        },
        visible: ["Dashboard", "Sincronizaciones", "Partidas", "Usuarios", "Permisos", "Instituciones", "Perfiles", "Dispositivos"],
        hidden: ["Salud", "Configuración", "Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "teacher",
        user: {
          fullName: "Teo Teacher",
          email: "teacher@example.com",
          roles: ["teacher"],
          permissions: ["ble_device:read", "game_data:read", "student:read", "evaluation:read"],
        },
        visible: ["Dashboard", "Sincronizaciones", "Partidas", "Dispositivos"],
        hidden: ["Usuarios", "Permisos", "Instituciones", "Salud", "Perfiles", "Configuración", "Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "researcher",
        user: {
          fullName: "Rita Researcher",
          email: "research@example.com",
          roles: ["researcher"],
          permissions: ["game_data:read", "student:read", "evaluation:read"],
        },
        visible: ["Dashboard", "Partidas"],
        hidden: ["Sincronizaciones", "Dispositivos", "Usuarios", "Permisos", "Instituciones", "Salud", "Perfiles", "Configuración", "Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "family",
        user: {
          fullName: "Familia Demo",
          email: "family@example.com",
          roles: ["family"],
          permissions: [],
          userType: "mobile",
        },
        visible: ["Dashboard", "Sincronizaciones", "Partidas", "Dispositivos"],
        hidden: ["Usuarios", "Permisos", "Instituciones", "Salud", "Perfiles", "Configuración", "Alertas territoriales", "Territorios e instituciones"],
      },
      {
        name: "government-viewer",
        user: {
          fullName: "Gobierno Territorial",
          email: "gov@example.com",
          roles: ["government-viewer"],
          permissions: ["feature:read"],
        },
        visible: ["Dashboard", "Alertas territoriales", "Territorios e instituciones"],
        hidden: ["Sincronizaciones", "Partidas", "Dispositivos", "Usuarios", "Permisos", "Instituciones", "Salud", "Perfiles", "Configuración"],
      },
    ];

    cases.forEach(({ user, visible, hidden }) => {
      cleanup();
      useAuthMock.mockReturnValue({ user, logout: vi.fn() });
      renderShell();
      try {
        expectVisibleLabels(visible);
        expectHiddenLabels(hidden);
      } catch (error) {
        throw new Error(`${user.roles.join(",")}: ${String(error)}`, { cause: error });
      }
    });
  });
});
