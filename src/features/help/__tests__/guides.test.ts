import { describe, expect, it } from "vitest";
import { audienceForRoles, findGuide, guidesForScreen, helpGuides } from "@/features/help/guides";

describe("guías del Centro de ayuda", () => {
  it("cada guía tiene título, resumen y pasos en los tres idiomas", () => {
    for (const guide of helpGuides) {
      for (const language of ["es", "en", "pt"] as const) {
        expect(guide.title[language], `${guide.slug} ${language}`).toBeTruthy();
        expect(guide.summary[language], `${guide.slug} ${language}`).toBeTruthy();
        expect(guide.steps[language].length, `${guide.slug} ${language}`).toBe(guide.steps.es.length);
      }
    }
  });

  it("no repite direcciones", () => {
    const slugs = helpGuides.map((guide) => guide.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("traduce los roles del sistema al público de las guías", () => {
    expect(audienceForRoles(["director"])).toEqual(["institution"]);
    expect(audienceForRoles(["family", "teacher"])).toEqual(["family", "teacher"]);
  });

  it("muestra en cada pantalla solo las guías del rol", () => {
    const family = guidesForScreen("/users", ["family"]);
    expect(family).toEqual([]);
    const admin = guidesForScreen("/users", ["admin"]).map((guide) => guide.slug);
    expect(admin).toContain("alta-docentes-roles");
    const cable = guidesForScreen("/syncs/cable", ["teacher"]).map((guide) => guide.slug);
    expect(cable).toContain("sincronizar-partidas");
  });

  it("los estados vacíos enlazan guías que existen", async () => {
    const { emptyStateCopy } = await import("@/components/list-empty-state");
    for (const config of Object.values(emptyStateCopy)) {
      for (const slug of config.guides) expect(findGuide(slug), slug).not.toBeNull();
    }
  });
});
