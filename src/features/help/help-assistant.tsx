"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, CirclePlay, Mail, MessageCircle, SendHorizontal, Sparkles, ThumbsDown, ThumbsUp, UserRound, X } from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { faqEntries } from "@/features/help/faq";
import { HELP_CENTER_PATH, SUPPORT_EMAIL, findGuide } from "@/features/help/guides";
import { matchAssistant } from "@/features/help/assistant-match";
import { cn } from "@/lib/utils";

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  guides?: string[];
  handoff?: boolean;
  askFeedback?: boolean;
  feedback?: "yes" | "no";
};

const copy: Record<AppLanguage, {
  open: string; title: string; subtitle: string; welcome: string; placeholder: string; send: string; close: string;
  helped: string; yes: string; no: string; thanks: string; noMatch: string; handoffIntro: string; talkToPerson: string;
  formTitle: string; formHint: (email: string) => string; yourEmail: string; yourMessage: string; prepare: string; cancel: string;
  prepared: string; guidesLabel: string; allGuides: string; error: string; aiLabel: string; subject: string;
}> = {
  es: {
    open: "¿Necesitás ayuda?", title: "Asistente MagicBox", subtitle: "Respuestas al instante. Si no alcanza, te pasamos con una persona.",
    welcome: "¡Hola! Contame qué necesitás o elegí una de estas preguntas.", placeholder: "Escribí tu pregunta…", send: "Enviar", close: "Cerrar",
    helped: "¿Te sirvió?", yes: "Sí", no: "No", thanks: "¡Genial! Si necesitás algo más, preguntame.",
    noMatch: "No encontré una respuesta exacta para eso. Estas guías pueden ayudarte, o te paso con una persona del equipo.",
    handoffIntro: "Te paso con una persona del equipo. Revisá el mensaje y lo preparamos para enviar.", talkToPerson: "Hablar con una persona",
    formTitle: "Escribirle al equipo", formHint: (email) => `Se abre tu correo con la conversación lista para enviar a ${email}. Te respondemos por correo.`,
    yourEmail: "Tu correo", yourMessage: "Tu consulta", prepare: "Preparar correo", cancel: "Volver",
    prepared: "Listo: se abrió tu programa de correo. Si no se abrió, escribinos a", guidesLabel: "Guías", allGuides: "Ver todas las guías",
    error: "No pude responder ahora. Probá de nuevo o hablá con una persona.", aiLabel: "Respuesta automática", subject: "Consulta desde el asistente",
  },
  en: {
    open: "Need help?", title: "MagicBox assistant", subtitle: "Instant answers. If that's not enough, we'll connect you with a person.",
    welcome: "Hi! Tell me what you need or pick one of these questions.", placeholder: "Type your question…", send: "Send", close: "Close",
    helped: "Did this help?", yes: "Yes", no: "No", thanks: "Great! Ask me if you need anything else.",
    noMatch: "I couldn't find an exact answer for that. These guides may help, or I can connect you with our team.",
    handoffIntro: "I'll connect you with our team. Check the message and we'll get it ready to send.", talkToPerson: "Talk to a person",
    formTitle: "Write to the team", formHint: (email) => `Your email app opens with the conversation ready to send to ${email}. We'll reply by email.`,
    yourEmail: "Your email", yourMessage: "Your question", prepare: "Prepare email", cancel: "Back",
    prepared: "Done: your email app opened. If it didn't, write to", guidesLabel: "Guides", allGuides: "See all guides",
    error: "I couldn't answer right now. Try again or talk to a person.", aiLabel: "Automatic answer", subject: "Question from the assistant",
  },
  pt: {
    open: "Precisa de ajuda?", title: "Assistente MagicBox", subtitle: "Respostas na hora. Se não bastar, passamos você para uma pessoa.",
    welcome: "Olá! Conte o que você precisa ou escolha uma destas perguntas.", placeholder: "Escreva sua pergunta…", send: "Enviar", close: "Fechar",
    helped: "Ajudou?", yes: "Sim", no: "Não", thanks: "Ótimo! Se precisar de algo mais, pergunte.",
    noMatch: "Não encontrei uma resposta exata para isso. Estes guias podem ajudar, ou passo você para uma pessoa da equipe.",
    handoffIntro: "Vou passar você para uma pessoa da equipe. Revise a mensagem e deixamos pronta para enviar.", talkToPerson: "Falar com uma pessoa",
    formTitle: "Escrever para a equipe", formHint: (email) => `Seu e-mail abre com a conversa pronta para enviar a ${email}. Respondemos por e-mail.`,
    yourEmail: "Seu e-mail", yourMessage: "Sua dúvida", prepare: "Preparar e-mail", cancel: "Voltar",
    prepared: "Pronto: seu programa de e-mail abriu. Se não abriu, escreva para", guidesLabel: "Guias", allGuides: "Ver todos os guias",
    error: "Não consegui responder agora. Tente de novo ou fale com uma pessoa.", aiLabel: "Resposta automática", subject: "Dúvida pelo assistente",
  },
};

/** Respuesta local desde las preguntas frecuentes y las guías. */
export function localAnswer(question: string, language: AppLanguage): Omit<Message, "id" | "role"> {
  const t = copy[language];
  const match = matchAssistant(question, language);
  if (match.faq) {
    return { text: match.faq.answer[language], guides: match.guides.map((guide) => guide.slug), handoff: Boolean(match.faq.handoff), askFeedback: !match.faq.handoff };
  }
  return { text: t.noMatch, guides: match.guides.map((guide) => guide.slug), handoff: true };
}

/** Arma el enlace de correo con la consulta y la conversación. */
export function buildMailto(params: { to: string; subject: string; email: string; message: string; page: string; transcript: Message[] }) {
  const lines = params.transcript
    .filter((item) => item.text)
    .slice(-10)
    .map((item) => `${item.role === "user" ? "Usuario" : "Asistente"}: ${item.text}`);
  let body = [`Consulta: ${params.message}`, `Correo: ${params.email || "-"}`, `Pantalla: ${params.page}`, "", "Conversación con el asistente:", ...lines].join("\n");
  if (body.length > 1800) body = `${body.slice(0, 1790)}…`;
  return `mailto:${params.to}?subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(body)}`;
}

export function HelpAssistant() {
  const { language } = useLanguage();
  const t = copy[language];
  const { user } = useAuth();
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [form, setForm] = useState<{ email: string; message: string } | null>(null);
  const [prepared, setPrepared] = useState(false);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, form]);

  function push(message: Omit<Message, "id">) {
    setMessages((current) => [...current, { ...message, id: nextId.current++ }]);
  }

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setInput("");
    setForm(null);
    setPrepared(false);
    const history = messages.map((item) => ({ role: item.role, text: item.text }));
    push({ role: "user", text });
    setBusy(true);
    try {
      if (aiEnabled !== false) {
        const response = await fetch("/api/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: text, history, language }),
        });
        const data = (await response.json().catch(() => ({}))) as { enabled?: boolean; answer?: string; guides?: string[]; handoff?: boolean; error?: string };
        if (data.enabled === false) {
          setAiEnabled(false);
        } else if (response.ok && data.answer) {
          setAiEnabled(true);
          push({ role: "assistant", text: data.answer, guides: data.guides || [], handoff: Boolean(data.handoff), askFeedback: !data.handoff });
          return;
        }
      }
      push({ role: "assistant", ...localAnswer(text, language) });
    } catch {
      push({ role: "assistant", ...localAnswer(text, language) });
    } finally {
      setBusy(false);
    }
  }

  function giveFeedback(id: number, value: "yes" | "no") {
    setMessages((current) => current.map((item) => (item.id === id ? { ...item, feedback: value } : item)));
    if (value === "yes") push({ role: "assistant", text: t.thanks });
    else push({ role: "assistant", text: t.handoffIntro, handoff: true });
  }

  function openForm() {
    const lastQuestion = [...messages].reverse().find((item) => item.role === "user")?.text || "";
    setForm({ email: user?.email || "", message: lastQuestion });
    setPrepared(false);
  }

  function sendForm() {
    if (!form) return;
    const href = buildMailto({
      to: SUPPORT_EMAIL,
      subject: `${t.subject} · MagicBox`,
      email: form.email,
      message: form.message,
      page: pathname,
      transcript: messages,
    });
    window.location.href = href;
    setPrepared(true);
  }

  const suggestions = faqEntries.filter((entry) => entry.suggested);
  const lastAssistant = [...messages].reverse().find((item) => item.role === "assistant");

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_rgba(8,107,193,0.32)] transition-transform hover:-translate-y-0.5"
          aria-haspopup="dialog"
        >
          <MessageCircle className="size-5" />
          <span className="hidden sm:inline">{t.open}</span>
        </button>
      ) : null}

      {open ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="mb-assistant-title"
          className="fixed inset-x-3 bottom-3 z-50 flex max-h-[min(640px,calc(100vh-24px))] flex-col overflow-hidden rounded-[24px] border border-border bg-white shadow-[0_24px_60px_rgba(20,35,60,0.22)] sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[400px]"
          data-help-assistant
        >
          <div className="flex items-start gap-3 bg-[linear-gradient(135deg,#eaf6fd,#ffffff)] px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Sparkles className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 id="mb-assistant-title" className="text-base font-bold text-foreground">{t.title}</h2>
              <p className="text-xs leading-5 text-muted-foreground">{t.subtitle}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white">
              <X className="size-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <Bubble role="assistant">{t.welcome}</Bubble>
            {messages.length === 0 ? (
              <div className="flex flex-col items-start gap-2">
                {suggestions.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => ask(entry.question[language])}
                    className="rounded-2xl border border-[#bcdcf3] bg-[var(--mb-blue-bg)] px-3 py-2 text-left text-sm font-medium text-primary hover:bg-[#d9eefb]"
                  >
                    {entry.question[language]}
                  </button>
                ))}
              </div>
            ) : null}

            {messages.map((message) => (
              <div key={message.id} className="space-y-2">
                <Bubble role={message.role}>{message.text}</Bubble>
                {message.role === "assistant" && message.guides?.length ? (
                  <div className="ml-1 flex flex-col gap-1.5">
                    {message.guides.map((slug) => {
                      const guide = findGuide(slug);
                      return guide ? (
                        <Link key={slug} href={`${HELP_CENTER_PATH}/${slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                          <CirclePlay className="size-4" /> {guide.title[language]}
                        </Link>
                      ) : null;
                    })}
                  </div>
                ) : null}
                {message.role === "assistant" && message.askFeedback && !message.feedback ? (
                  <div className="ml-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    {t.helped}
                    <button type="button" onClick={() => giveFeedback(message.id, "yes")} className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 hover:bg-[var(--mb-green-bg)] hover:text-[var(--mb-green-ink)]">
                      <ThumbsUp className="size-3.5" /> {t.yes}
                    </button>
                    <button type="button" onClick={() => giveFeedback(message.id, "no")} className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 hover:bg-[var(--mb-coral-bg)] hover:text-[var(--mb-coral-ink)]">
                      <ThumbsDown className="size-3.5" /> {t.no}
                    </button>
                  </div>
                ) : null}
                {message.role === "assistant" && message.handoff && message.id === lastAssistant?.id && !form ? (
                  <button type="button" onClick={openForm} className="ml-1 inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-semibold text-foreground hover:bg-secondary hover:text-primary">
                    <UserRound className="size-4 text-primary" /> {t.talkToPerson}
                  </button>
                ) : null}
              </div>
            ))}

            {busy ? <Bubble role="assistant"><span className="inline-flex gap-1" aria-label="…"><Dot /><Dot delay={150} /><Dot delay={300} /></span></Bubble> : null}

            {form ? (
              <div className="space-y-3 rounded-2xl border border-border bg-[#fbfdff] p-4">
                <p className="text-sm font-bold text-foreground">{t.formTitle}</p>
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t.yourEmail}
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-foreground outline-none focus:border-[var(--mb-blue)]"
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t.yourMessage}
                  <textarea
                    rows={3}
                    value={form.message}
                    onChange={(event) => setForm({ ...form, message: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-input bg-white px-3 py-2 text-sm text-foreground outline-none focus:border-[var(--mb-blue)]"
                  />
                </label>
                <p className="text-xs leading-5 text-muted-foreground">{t.formHint(SUPPORT_EMAIL)}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={sendForm} disabled={!form.message.trim()} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
                    <Mail className="size-4" /> {t.prepare}
                  </button>
                  <button type="button" onClick={() => setForm(null)} className="inline-flex h-10 items-center rounded-xl border border-border px-3 text-sm font-semibold text-foreground">
                    {t.cancel}
                  </button>
                </div>
                {prepared ? (
                  <p className="text-xs text-[var(--mb-green-ink)]">
                    {t.prepared} <a className="font-semibold underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(event) => { event.preventDefault(); void ask(input); }}
            className="flex items-center gap-2 border-t border-border px-3 py-3"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t.placeholder}
              maxLength={800}
              aria-label={t.placeholder}
              className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-white px-3 text-sm text-foreground outline-none focus:border-[var(--mb-blue)] focus:ring-4 focus:ring-[rgba(8,117,209,0.12)]"
            />
            <button type="submit" disabled={!input.trim() || busy} aria-label={t.send} className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-40">
              <SendHorizontal className="size-4" />
            </button>
          </form>
          <div className="flex items-center justify-between px-4 pb-3 text-[11px] text-muted-foreground">
            <span>{t.aiLabel}</span>
            <Link href={HELP_CENTER_PATH} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
              {t.allGuides} <ArrowRight className="size-3" />
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={cn("flex", role === "user" ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-6",
          role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted text-foreground",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function Dot({ delay = 0 }: { delay?: number }) {
  return <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${delay}ms` }} />;
}
