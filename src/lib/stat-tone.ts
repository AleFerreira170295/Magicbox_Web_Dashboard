import type { ComponentType } from "react";

/**
 * Tono de una tarjeta de cifras (DS 2.0): el color viene del dominio del dato,
 * igual que en el portal de gestión. Se deduce del ícono para que todas las
 * pantallas usen el mismo color para lo mismo sin repetir la regla en cada una.
 */
export type StatTone = "blue" | "sky" | "mint" | "violet" | "amber" | "coral";

const TONE_BY_ICON: Record<string, StatTone> = {
  Building2: "violet",
  School: "violet",
  Landmark: "violet",
  Smartphone: "sky",
  Cpu: "sky",
  Wifi: "sky",
  Radio: "sky",
  Users: "mint",
  UserRound: "mint",
  User: "mint",
  UserCheck: "mint",
  GraduationCap: "mint",
  Database: "amber",
  Gamepad2: "amber",
  Layers: "amber",
  BookOpen: "amber",
  Puzzle: "amber",
  ShieldAlert: "coral",
  AlertTriangle: "coral",
  TriangleAlert: "coral",
  CircleAlert: "coral",
  XCircle: "coral",
};

export function statTone(icon?: ComponentType<{ className?: string }> | null, fallback: StatTone = "blue"): StatTone {
  const name = (icon as { displayName?: string } | null | undefined)?.displayName || "";
  return TONE_BY_ICON[name] || fallback;
}
