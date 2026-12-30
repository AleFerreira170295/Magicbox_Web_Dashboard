import type { Metadata } from "next";
import { HelpCenter } from "@/features/help/help-components";

export const metadata: Metadata = {
  title: "Centro de ayuda · MagicBox",
  description: "Guías y videos cortos para empezar, jugar y gestionar tus cajas MagicBox.",
};

/** Centro de ayuda público: se puede abrir sin ingresar. */
export default function HelpCenterPage() {
  return <HelpCenter />;
}
