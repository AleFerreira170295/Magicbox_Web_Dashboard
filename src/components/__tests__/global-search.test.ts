import { describe, expect, it } from "vitest";
import { searchEverything } from "@/components/global-search";

const screens = [
  { href: "/syncs", label: "Sincronizaciones", summary: "Envíos de partidas desde las cajas, por Bluetooth o cable." },
  { href: "/devices", label: "Dispositivos", summary: "Tus MagicBox: responsable, ubicación y envíos." },
];

describe("búsqueda global", () => {
  it("encuentra pantallas, guías y preguntas por la misma palabra", () => {
    const results = searchEverything("sincronizar", screens, "es");
    expect(results.some((item) => item.kind === "guide" && item.href === "/ayuda/sincronizar-partidas")).toBe(true);
    expect(results.some((item) => item.kind === "faq")).toBe(true);
  });

  it("ignora tildes y mayúsculas", () => {
    expect(searchEverything("ENVÍOS", screens, "es").some((item) => item.kind === "screen" && item.href === "/syncs")).toBe(true);
  });

  it("no devuelve nada con la búsqueda vacía", () => {
    expect(searchEverything("   ", screens, "es")).toEqual([]);
  });
});

describe("búsqueda global por raíz", () => {
  it("«sincronizar» encuentra la pantalla Sincronizaciones", () => {
    const results = searchEverything("sincronizar", [{ href: "/syncs", label: "Sincronizaciones" }], "es");
    expect(results[0]).toMatchObject({ kind: "screen", href: "/syncs" });
  });
});
