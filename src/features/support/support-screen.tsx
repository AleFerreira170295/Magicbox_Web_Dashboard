"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LifeBuoy, Plus, Send } from "lucide-react";
import { SectionHeader } from "@/components/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNotifications } from "@/components/ui/notifications";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import {
  createSupportTicket,
  getSupportConfig,
  getSupportTicket,
  listSupportTickets,
  replySupportTicket,
  type SupportKind,
  type SupportStatus,
  type SupportTicket,
} from "@/features/support/api";
import { cn, formatDateTime, getErrorMessage } from "@/lib/utils";

const copy: Record<AppLanguage, {
  eyebrow: string; title: string; description: string; newRequest: string; myRequests: string; empty: string;
  disabled: string; subject: string; subjectPlaceholder: string; kind: string; kindAny: string; details: string;
  detailsPlaceholder: string; serial: string; serialPlaceholder: string; send: string; sending: string; cancel: string;
  created: string; reply: string; replyPlaceholder: string; replyClosed: string; you: string; team: string;
  back: string; openedOn: string; noMessages: string; selectHint: string; kinds: Record<SupportKind, string>;
  status: Record<SupportStatus, string>;
}> = {
  es: {
    eyebrow: "Ayuda", title: "Ayuda y soporte",
    description: "Contanos qué pasa y el equipo de MagicBox te responde acá. También te llega un aviso por correo.",
    newRequest: "Nuevo pedido", myRequests: "Mis pedidos", empty: "Todavía no hiciste pedidos de soporte.",
    disabled: "El soporte en línea todavía no está habilitado. Mientras tanto, escribinos a soporte por correo.",
    subject: "¿Qué pasa?", subjectPlaceholder: "Ej.: la caja no enciende", kind: "Tipo de consulta", kindAny: "No sé / otro",
    details: "Contanos con detalle", detailsPlaceholder: "Qué estabas haciendo, qué esperabas que pasara y qué pasó. Si hay un mensaje de error, copialo.",
    serial: "Número de serie del dispositivo (opcional)", serialPlaceholder: "Está en la etiqueta de la caja",
    send: "Enviar pedido", sending: "Enviando…", cancel: "Cancelar", created: "Recibimos tu pedido. Te vamos a responder acá.",
    reply: "Responder", replyPlaceholder: "Escribí tu respuesta…", replyClosed: "Este pedido está cerrado. Si escribís, lo volvemos a abrir.",
    you: "Vos", team: "Soporte MagicBox", back: "Volver", openedOn: "Abierto el", noMessages: "Todavía no hay respuestas. Te avisamos cuando el equipo conteste.",
    selectHint: "Elegí un pedido para ver la conversación o creá uno nuevo.",
    kinds: { dispositivo: "Dispositivo / garantía", app: "App o panel", firmware: "Actualización de firmware", capacitacion: "Capacitación" },
    status: { new: "Recibido", in_progress: "En curso", waiting: "En espera", solved: "Resuelto", closed: "Cerrado" },
  },
  en: {
    eyebrow: "Help", title: "Help & support",
    description: "Tell us what's going on and the MagicBox team will answer here. You'll also get an email notice.",
    newRequest: "New request", myRequests: "My requests", empty: "You haven't opened any support requests yet.",
    disabled: "Online support isn't enabled yet. In the meantime, contact support by email.",
    subject: "What's going on?", subjectPlaceholder: "E.g.: the box won't turn on", kind: "Type of request", kindAny: "Not sure / other",
    details: "Tell us more", detailsPlaceholder: "What you were doing, what you expected and what happened. Copy any error message.",
    serial: "Device serial number (optional)", serialPlaceholder: "It's on the box label",
    send: "Send request", sending: "Sending…", cancel: "Cancel", created: "We got your request. We'll answer here.",
    reply: "Reply", replyPlaceholder: "Write your reply…", replyClosed: "This request is closed. Writing will reopen it.",
    you: "You", team: "MagicBox Support", back: "Back", openedOn: "Opened on", noMessages: "No replies yet. We'll let you know when the team answers.",
    selectHint: "Pick a request to see the conversation or open a new one.",
    kinds: { dispositivo: "Device / warranty", app: "App or dashboard", firmware: "Firmware update", capacitacion: "Training" },
    status: { new: "Received", in_progress: "In progress", waiting: "On hold", solved: "Solved", closed: "Closed" },
  },
  pt: {
    eyebrow: "Ajuda", title: "Ajuda e suporte",
    description: "Conte o que está acontecendo e a equipe MagicBox responde aqui. Você também recebe um aviso por e-mail.",
    newRequest: "Nova solicitação", myRequests: "Minhas solicitações", empty: "Você ainda não abriu solicitações de suporte.",
    disabled: "O suporte on-line ainda não está habilitado. Enquanto isso, fale com o suporte por e-mail.",
    subject: "O que está acontecendo?", subjectPlaceholder: "Ex.: a caixa não liga", kind: "Tipo de solicitação", kindAny: "Não sei / outro",
    details: "Conte com detalhes", detailsPlaceholder: "O que você estava fazendo, o que esperava e o que aconteceu. Copie a mensagem de erro, se houver.",
    serial: "Número de série do dispositivo (opcional)", serialPlaceholder: "Está na etiqueta da caixa",
    send: "Enviar solicitação", sending: "Enviando…", cancel: "Cancelar", created: "Recebemos sua solicitação. Vamos responder aqui.",
    reply: "Responder", replyPlaceholder: "Escreva sua resposta…", replyClosed: "Esta solicitação está fechada. Se você escrever, ela será reaberta.",
    you: "Você", team: "Suporte MagicBox", back: "Voltar", openedOn: "Aberta em", noMessages: "Ainda não há respostas. Avisaremos quando a equipe responder.",
    selectHint: "Escolha uma solicitação para ver a conversa ou abra uma nova.",
    kinds: { dispositivo: "Dispositivo / garantia", app: "App ou painel", firmware: "Atualização de firmware", capacitacion: "Capacitação" },
    status: { new: "Recebida", in_progress: "Em andamento", waiting: "Em espera", solved: "Resolvida", closed: "Fechada" },
  },
};

const statusVariant: Record<SupportStatus, "default" | "secondary" | "success" | "outline" | "warning"> = {
  new: "default", in_progress: "default", waiting: "warning", solved: "success", closed: "secondary",
};

const textareaClass =
  "w-full rounded-2xl border border-input bg-white/92 px-4 py-3 text-sm text-foreground shadow-[0_10px_24px_rgba(66,128,164,0.08)] outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

type View = { mode: "list" } | { mode: "new" } | { mode: "ticket"; id: number };

export function SupportScreen() {
  const { tokens } = useAuth();
  const { language } = useLanguage();
  const { notify } = useNotifications();
  const queryClient = useQueryClient();
  const t = copy[language] ?? copy.es;
  const token = tokens?.accessToken;
  const [view, setView] = useState<View>({ mode: "list" });

  const configQuery = useQuery({
    queryKey: ["support-config", token],
    queryFn: () => getSupportConfig(token as string),
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
  });
  const enabled = configQuery.data?.enabled === true;

  const ticketsQuery = useQuery({
    queryKey: ["support-tickets", token],
    queryFn: () => listSupportTickets(token as string),
    enabled: Boolean(token) && enabled,
    refetchInterval: 60_000,
  });

  const selectedId = view.mode === "ticket" ? view.id : null;
  const ticketQuery = useQuery({
    queryKey: ["support-ticket", token, selectedId],
    queryFn: () => getSupportTicket(token as string, selectedId as number),
    enabled: Boolean(token) && enabled && selectedId != null,
    refetchInterval: 30_000,
  });

  const [form, setForm] = useState({ subject: "", description: "", kind: "" as SupportKind | "", deviceSerial: "" });
  const createMutation = useMutation({
    mutationFn: () => createSupportTicket(token as string, form),
    onSuccess: (ticket) => {
      setForm({ subject: "", description: "", kind: "", deviceSerial: "" });
      queryClient.setQueryData(["support-ticket", token, ticket.id], ticket);
      void queryClient.invalidateQueries({ queryKey: ["support-tickets", token] });
      notify({ tone: "success", message: t.created });
      setView({ mode: "ticket", id: ticket.id });
    },
    onError: (error) => notify({ tone: "error", message: getErrorMessage(error) }),
  });

  const [reply, setReply] = useState("");
  const replyMutation = useMutation({
    mutationFn: () => replySupportTicket(token as string, selectedId as number, reply),
    onSuccess: (ticket) => {
      setReply("");
      queryClient.setQueryData(["support-ticket", token, ticket.id], ticket);
      void queryClient.invalidateQueries({ queryKey: ["support-tickets", token] });
    },
    onError: (error) => notify({ tone: "error", message: getErrorMessage(error) }),
  });

  const kinds = useMemo(() => (configQuery.data?.kinds ?? []).map((k) => k.code), [configQuery.data]);
  const canCreate = form.subject.trim().length >= 4 && form.description.trim().length >= 10 && !createMutation.isPending;

  const header = (
    <SectionHeader
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
      actions={enabled && view.mode !== "new" ? (
        <Button onClick={() => setView({ mode: "new" })}><Plus className="size-4" />{t.newRequest}</Button>
      ) : null}
    />
  );

  if (configQuery.isLoading) {
    return <div className="grid gap-8">{header}<Skeleton className="h-64 rounded-[24px]" /></div>;
  }
  if (configQuery.error || !enabled) {
    return (
      <div className="grid gap-8">
        {header}
        <Card><CardContent className="flex items-center gap-3 pt-6 text-sm text-muted-foreground">
          <LifeBuoy className="size-5 shrink-0 text-primary" />
          {configQuery.error ? getErrorMessage(configQuery.error) : t.disabled}
        </CardContent></Card>
      </div>
    );
  }

  const tickets = ticketsQuery.data ?? [];

  return (
    <div className="grid gap-8">
      {header}
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className={cn(view.mode !== "list" && "hidden xl:block")}>
          <CardHeader>
            <CardTitle>{t.myRequests}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {ticketsQuery.isLoading ? (
              <Skeleton className="h-24 rounded-2xl" />
            ) : ticketsQuery.error ? (
              <p className="text-sm text-destructive">{getErrorMessage(ticketsQuery.error)}</p>
            ) : tickets.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.empty}</p>
            ) : (
              tickets.map((ticket) => (
                <TicketRow key={ticket.id} ticket={ticket} t={t} active={ticket.id === selectedId}
                  onOpen={() => setView({ mode: "ticket", id: ticket.id })} />
              ))
            )}
          </CardContent>
        </Card>

        {view.mode === "new" ? (
          <Card>
            <CardHeader>
              <CardTitle>{t.newRequest}</CardTitle>
              <CardDescription>{t.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canCreate) createMutation.mutate();
                }}
              >
                <div className="grid gap-2">
                  <Label htmlFor="support-subject">{t.subject}</Label>
                  <Input id="support-subject" maxLength={150} value={form.subject} placeholder={t.subjectPlaceholder}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="support-kind">{t.kind}</Label>
                  <select id="support-kind" className={cn(textareaClass, "h-11 py-2")} value={form.kind}
                    onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as SupportKind | "" }))}>
                    <option value="">{t.kindAny}</option>
                    {kinds.map((k) => <option key={k} value={k}>{t.kinds[k]}</option>)}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="support-details">{t.details}</Label>
                  <textarea id="support-details" rows={6} maxLength={5000} className={textareaClass} value={form.description}
                    placeholder={t.detailsPlaceholder} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
                </div>
                {form.kind === "dispositivo" || form.kind === "firmware" ? (
                  <div className="grid gap-2">
                    <Label htmlFor="support-serial">{t.serial}</Label>
                    <Input id="support-serial" maxLength={80} value={form.deviceSerial} placeholder={t.serialPlaceholder}
                      onChange={(e) => setForm((f) => ({ ...f, deviceSerial: e.target.value }))} />
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={!canCreate}><Send className="size-4" />{createMutation.isPending ? t.sending : t.send}</Button>
                  <Button type="button" variant="outline" onClick={() => setView({ mode: "list" })}>{t.cancel}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : view.mode === "ticket" ? (
          <Conversation
            ticket={ticketQuery.data}
            loading={ticketQuery.isLoading}
            error={ticketQuery.error}
            t={t}
            reply={reply}
            setReply={setReply}
            sending={replyMutation.isPending}
            onSend={() => reply.trim() && replyMutation.mutate()}
            onBack={() => setView({ mode: "list" })}
          />
        ) : (
          <Card className="hidden xl:block">
            <CardContent className="flex h-full min-h-48 items-center justify-center pt-6 text-sm text-muted-foreground">
              {t.selectHint}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function TicketRow({ ticket, t, active, onOpen }: {
  ticket: SupportTicket; t: (typeof copy)["es"]; active: boolean; onOpen: () => void;
}) {
  return (
    <button type="button" onClick={onOpen}
      className={cn("grid w-full gap-1 rounded-2xl border border-border/70 bg-background/60 p-4 text-left transition hover:border-primary/30",
        active && "border-primary/40 bg-primary/5", !ticket.isOpen && "opacity-75")}>
      <div className="flex items-center justify-between gap-3">
        <span className="truncate font-semibold text-foreground">{ticket.subject}</span>
        <Badge variant={statusVariant[ticket.status]}>{t.status[ticket.status]}</Badge>
      </div>
      <span className="text-xs text-muted-foreground">
        #{ticket.reference}{ticket.kind ? ` · ${t.kinds[ticket.kind]}` : ""} · {formatDateTime(ticket.updatedAt || ticket.createdAt)}
      </span>
    </button>
  );
}

function Conversation({ ticket, loading, error, t, reply, setReply, sending, onSend, onBack }: {
  ticket?: SupportTicket; loading: boolean; error: unknown; t: (typeof copy)["es"]; reply: string;
  setReply: (v: string) => void; sending: boolean; onSend: () => void; onBack: () => void;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const count = ticket?.messages?.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [count]);

  if (loading && !ticket) return <Skeleton className="h-96 rounded-[24px]" />;
  if (error && !ticket) {
    return <Card><CardContent className="pt-6 text-sm text-destructive">{getErrorMessage(error)}</CardContent></Card>;
  }
  if (!ticket) return null;

  return (
    <Card>
      <CardHeader>
        <button type="button" onClick={onBack} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground xl:hidden">
          <ArrowLeft className="size-4" />{t.back}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="mr-auto">{ticket.subject}</CardTitle>
          <Badge variant={statusVariant[ticket.status]}>{t.status[ticket.status]}</Badge>
        </div>
        <CardDescription>
          #{ticket.reference}{ticket.kind ? ` · ${t.kinds[ticket.kind]}` : ""} · {t.openedOn} {formatDateTime(ticket.createdAt)}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid max-h-[28rem] gap-3 overflow-y-auto pr-1">
          {ticket.description ? <Bubble mine author={t.you} body={ticket.description} when={ticket.createdAt} /> : null}
          {(ticket.messages ?? []).map((m) => (
            <Bubble key={m.id} mine={m.fromMe} author={m.fromMe ? t.you : t.team} body={m.body} when={m.createdAt} />
          ))}
          {count === 0 ? <p className="text-sm text-muted-foreground">{t.noMessages}</p> : null}
          <div ref={endRef} />
        </div>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSend(); }}>
          {!ticket.isOpen ? <p className="text-xs text-muted-foreground">{t.replyClosed}</p> : null}
          <textarea rows={3} maxLength={5000} className={textareaClass} value={reply} placeholder={t.replyPlaceholder}
            aria-label={t.reply} onChange={(e) => setReply(e.target.value)} />
          <div><Button type="submit" disabled={!reply.trim() || sending}><Send className="size-4" />{sending ? t.sending : t.reply}</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}

function Bubble({ mine, author, body, when }: { mine: boolean; author: string; body: string; when: string | null }) {
  return (
    <div className={cn("grid max-w-[85%] gap-1 rounded-2xl px-4 py-3 text-sm", mine ? "ml-auto bg-primary/10" : "mr-auto border border-border/70 bg-white")}>
      <span className="text-xs font-semibold text-muted-foreground">{author} · {formatDateTime(when)}</span>
      <p className="whitespace-pre-wrap break-words text-foreground">{body}</p>
    </div>
  );
}
