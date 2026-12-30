import { describe, expect, it } from "vitest";
import { matchAssistant, normalize } from "@/features/help/assistant-match";
import { parseAssistantReply, systemPrompt } from "@/features/help/assistant-prompt";
import { faqEntries } from "@/features/help/faq";
import { findGuide } from "@/features/help/guides";
import { buildMailto, localAnswer } from "@/features/help/help-assistant";

describe("asistente de ayuda", () => {
  it("normaliza tildes y signos", () => {
    expect(normalize("¿Cómo SINCRONIZO las partidas?")).toBe("como sincronizo las partidas");
  });

  it.each([
    ["¿Cómo conecto la caja al celular?", "es", "conectar-caja"],
    ["no puedo sincronizar las partidas por cable", "es", "sincronizar"],
    ["por qué en rush no muestra si acerté", "es", "rush-sin-feedback"],
    ["olvidé la contraseña", "es", "contrasena"],
    ["a caixa não liga", "pt", "garantia"],
    ["how do I add my students", "en", "grupo-alumnos"],
    ["quero comprar baralhos novos", "pt", "repuestos"],
  ] as const)("«%s» encuentra %s", (question, language, id) => {
    expect(matchAssistant(question, language).faq?.id).toBe(id);
  });

  it("sin coincidencia ofrece pasar con una persona", () => {
    const answer = localAnswer("factura electrónica del mes de marzo para la cooperativa", "es");
    expect(answer.handoff).toBe(true);
  });

  it("las preguntas frecuentes están completas y enlazan guías que existen", () => {
    for (const entry of faqEntries) {
      for (const language of ["es", "en", "pt"] as const) {
        expect(entry.question[language], entry.id).toBeTruthy();
        expect(entry.answer[language], entry.id).toBeTruthy();
      }
      if (entry.guide) expect(findGuide(entry.guide), entry.id).not.toBeNull();
    }
  });

  it("lee la respuesta de la IA y descarta guías inventadas", () => {
    const reply = parseAssistantReply('Claro. {"answer":"Conectá la caja por USB.","guides":["sincronizar-partidas","no-existe"],"handoff":false}');
    expect(reply).toEqual({ answer: "Conectá la caja por USB.", guides: ["sincronizar-partidas"], handoff: false });
    expect(parseAssistantReply("Texto sin JSON")).toEqual({ answer: "Texto sin JSON", guides: [], handoff: false });
  });

  it("las instrucciones limitan la IA a la base de conocimiento", () => {
    const prompt = systemPrompt("pt");
    expect(prompt).toContain("SOLO la información");
    expect(prompt).toContain("Como conecto a caixa ao app?");
  });

  it("arma el correo a la dirección de soporte con la conversación", () => {
    const href = buildMailto({ to: "hello@magicbox.education", subject: "Consulta", email: "a@b.com", message: "No sincroniza", page: "/syncs", transcript: [{ id: 1, role: "user", text: "No sincroniza" }] });
    expect(href.startsWith("mailto:hello@magicbox.education?subject=Consulta&body=")).toBe(true);
    expect(decodeURIComponent(href)).toContain("Pantalla: /syncs");
  });
});
