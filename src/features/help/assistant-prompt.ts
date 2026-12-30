/**
 * Instrucciones y lectura de respuesta del asistente con IA.
 * Aparte de la ruta /api/assistant para poder probarlas.
 */
import { knowledgeBase } from "@/features/help/assistant-match";
import { helpGuides } from "@/features/help/guides";
import type { AppLanguage } from "@/features/i18n/i18n-context";

export function systemPrompt(language: AppLanguage) {
  const languageName = language === "en" ? "inglés" : language === "pt" ? "portugués" : "español rioplatense (vos)";
  return [
    "Sos el asistente de ayuda de MagicBox, una caja de juego para aprender matemática sin pantallas.",
    `Respondé siempre en ${languageName}, en 2 a 5 oraciones cortas, con palabras simples.`,
    "Usá SOLO la información de la base de conocimiento de abajo. Si la respuesta no está ahí, decí que no la tenés y ofrecé pasar con una persona del equipo.",
    "No inventes funciones, precios, plazos, enlaces ni pasos. No pidas contraseñas ni datos personales.",
    "Garantía, repuestos, compras, facturación o un problema que no se resuelve con las guías: ofrecé pasar con una persona.",
    'Respondé únicamente con un JSON válido, sin texto alrededor: {"answer": string, "guides": string[], "handoff": boolean}.',
    '"guides" lleva de 0 a 2 identificadores de guía de la base (por ejemplo "sincronizar-partidas"). "handoff" es true cuando conviene pasar con una persona.',
    "",
    knowledgeBase(language),
  ].join("\n");
}

export function parseAssistantReply(text: string) {
  const validSlugs = new Set(helpGuides.map((guide) => guide.slug));
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(text.slice(start, end + 1)) as { answer?: unknown; guides?: unknown; handoff?: unknown };
      if (typeof parsed.answer === "string" && parsed.answer.trim()) {
        const guides = Array.isArray(parsed.guides) ? parsed.guides.filter((slug): slug is string => typeof slug === "string" && validSlugs.has(slug)).slice(0, 2) : [];
        return { answer: parsed.answer.trim(), guides, handoff: parsed.handoff === true };
      }
    } catch {
      // Si el JSON vino mal, se usa el texto tal cual.
    }
  }
  const plain = text.trim();
  return plain ? { answer: plain, guides: [], handoff: false } : null;
}

