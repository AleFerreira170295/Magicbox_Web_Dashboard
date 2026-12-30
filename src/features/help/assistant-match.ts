/**
 * Búsqueda local del asistente: encuentra la pregunta frecuente y las guías que
 * mejor responden lo que escribió el usuario. Sin servidor y sin costo.
 */
import type { AppLanguage } from "@/features/i18n/i18n-context";
import { faqEntries, type FaqEntry } from "@/features/help/faq";
import { guideSearchText, helpGuides, type HelpGuide } from "@/features/help/guides";

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set([
  "como", "cual", "cuales", "donde", "que", "para", "por", "con", "una", "uno", "los", "las", "del", "mis", "mi", "tu", "sus",
  "esta", "este", "hay", "puedo", "quiero", "hacer", "the", "and", "how", "what", "can", "does", "with", "your", "you",
  "uma", "um", "dos", "das", "meu", "minha", "posso", "quero", "fazer", "nao", "sem", "mas", "pero", "and", "for",
]);

function tokens(text: string) {
  return normalize(text).split(" ").filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

export type AssistantMatch = { faq: FaqEntry | null; score: number; guides: HelpGuide[] };

export function scoreFaq(entry: FaqEntry, query: string, language: AppLanguage) {
  const text = ` ${normalize(query)} `;
  const words = new Set(tokens(query));
  let score = 0;
  for (const keyword of entry.keywords) {
    const key = normalize(keyword);
    if (!key) continue;
    if (key.includes(" ") ? text.includes(` ${key} `) || text.includes(key) : text.includes(` ${key} `)) {
      score += key.includes(" ") ? 4 : 3;
    } else if (!key.includes(" ") && key.length > 4 && [...words].some((word) => word.startsWith(key.slice(0, 5)))) {
      // Variantes de la misma palabra: «sincronizo», «sincronizar», «sincronización».
      score += 2;
    }
  }
  const questionWords = new Set(tokens(entry.question[language]));
  for (const word of words) if (questionWords.has(word)) score += 1;
  return score;
}

export function matchAssistant(query: string, language: AppLanguage, minScore = 3): AssistantMatch {
  const ranked = faqEntries
    .map((entry) => ({ entry, score: scoreFaq(entry, query, language) }))
    .sort((left, right) => right.score - left.score);
  const best = ranked[0] && ranked[0].score >= minScore ? ranked[0] : null;

  const words = tokens(query);
  const guideScores = helpGuides
    .map((guide) => {
      const text = guideSearchText(guide, language);
      const score = words.reduce((total, word) => total + (normalize(text).includes(word) ? 1 : 0), 0);
      return { guide, score };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score);

  const linked = best?.entry.guide ? helpGuides.find((guide) => guide.slug === best.entry.guide) : undefined;
  const guides = [linked, ...guideScores.map((item) => item.guide)]
    .filter((guide): guide is HelpGuide => Boolean(guide))
    .filter((guide, index, list) => list.findIndex((other) => other.slug === guide.slug) === index)
    .slice(0, 2);

  return { faq: best?.entry ?? null, score: best?.score ?? 0, guides };
}

/** Texto de conocimiento para la respuesta con IA: preguntas frecuentes y guías, en un idioma. */
export function knowledgeBase(language: AppLanguage) {
  const faq = faqEntries
    .map((entry) => `P: ${entry.question[language]}\nR: ${entry.answer[language]}${entry.guide ? `\nGuía: ${entry.guide}` : ""}${entry.handoff ? "\n(Caso para una persona del equipo)" : ""}`)
    .join("\n\n");
  const guides = helpGuides
    .map((guide) => `Guía ${guide.slug} — ${guide.title[language]}\n${guide.summary[language]}\n${guide.steps[language].map((step, index) => `${index + 1}. ${step}`).join("\n")}`)
    .join("\n\n");
  return `PREGUNTAS FRECUENTES\n\n${faq}\n\nGUÍAS\n\n${guides}`;
}
