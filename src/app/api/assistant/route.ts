import { NextRequest, NextResponse } from "next/server";
import { parseAssistantReply, systemPrompt } from "@/features/help/assistant-prompt";
import type { AppLanguage } from "@/features/i18n/i18n-context";

/**
 * Respuestas con IA del asistente de ayuda.
 *
 * Se activa solo si el servidor tiene ANTHROPIC_API_KEY. Sin la clave responde
 * { enabled: false } y el asistente sigue con las preguntas frecuentes locales.
 * La IA solo puede responder con el contenido de las preguntas frecuentes y las
 * guías; si no alcanza, ofrece pasar con una persona.
 * No se guardan las conversaciones.
 */

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ASSISTANT_MODEL || "claude-haiku-5-5";
const MAX_MESSAGE = 800;
const MAX_HISTORY = 8;
const RATE_LIMIT = 20; // mensajes por IP cada 10 minutos
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

type HistoryItem = { role: "user" | "assistant"; text: string };

function languageOf(value: unknown): AppLanguage {
  return value === "en" || value === "pt" ? value : "es";
}

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_LIMIT;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ enabled: false });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ enabled: true, error: "rate_limited" }, { status: 429 });

  let body: { message?: unknown; history?: unknown; language?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ enabled: true, error: "bad_request" }, { status: 400 }); }

  const message = typeof body.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE) : "";
  if (!message) return NextResponse.json({ enabled: true, error: "empty" }, { status: 400 });
  const language = languageOf(body.language);
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((item): item is HistoryItem => Boolean(item) && (item.role === "user" || item.role === "assistant") && typeof item.text === "string")
    .slice(-MAX_HISTORY)
    .map((item) => ({ role: item.role, content: item.text.slice(0, MAX_MESSAGE) }));

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 500,
        system: systemPrompt(language),
        messages: [...history, { role: "user", content: message }],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return NextResponse.json({ enabled: true, error: "upstream" }, { status: 502 });
    const data = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
    const text = (data.content || []).filter((part) => part.type === "text").map((part) => part.text || "").join("\n");
    const reply = parseAssistantReply(text);
    if (!reply) return NextResponse.json({ enabled: true, error: "empty_reply" }, { status: 502 });
    return NextResponse.json({ enabled: true, ...reply });
  } catch {
    return NextResponse.json({ enabled: true, error: "upstream" }, { status: 502 });
  }
}
