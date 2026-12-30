"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Cable,
  CirclePlay,
  Gamepad2,
  HeartPulse,
  LifeBuoy,
  Map,
  MessageCircle,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { AppRole, AuthUser } from "@/features/auth/types";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { HELP_CENTER_PATH, findGuide } from "@/features/help/guides";

/**
 * Recorrido guiado del admin: 4 pasos por rol, en lenguaje simple.
 * Cada paso lleva a la pantalla donde se hace y enlaza su guía y su video.
 */
export type TutorialStep = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  bullets: string[];
  href?: string;
  ctaLabel?: string;
  badge?: string;
  /** Guía del Centro de ayuda que acompaña al paso. */
  guide?: string;
};

const chromeCopy: Record<AppLanguage, {
  badge: string; close: string; stepOf: (current: number, total: number) => string; goToStep: (value: number) => string;
  skip: string; back: string; start: string; next: string; open: string; guide: string; videoSoon: string;
  alwaysTitle: string; always: string[];
}> = {
  es: {
    badge: "Recorrido guiado", close: "Cerrar tutorial", stepOf: (c, t) => `Paso ${c} de ${t}`, goToStep: (v) => `Ir al paso ${v}`,
    skip: "Omitir", back: "Atrás", start: "Empezar a usar MagicBox", next: "Siguiente", open: "Ir ahora", guide: "Ver la guía", videoSoon: "Video en preparación",
    alwaysTitle: "Siempre a mano",
    always: ["El botón Ayuda, arriba en cada pantalla, muestra las guías de esa pantalla.", "El asistente, abajo a la derecha, responde preguntas y te pasa con una persona.", "Este recorrido se vuelve a abrir desde el menú, en «Ver tutorial»."],
  },
  en: {
    badge: "Guided tour", close: "Close tutorial", stepOf: (c, t) => `Step ${c} of ${t}`, goToStep: (v) => `Go to step ${v}`,
    skip: "Skip", back: "Back", start: "Start using MagicBox", next: "Next", open: "Go now", guide: "See the guide", videoSoon: "Video coming soon",
    alwaysTitle: "Always at hand",
    always: ["The Help button, at the top of each screen, shows that screen's guides.", "The assistant, bottom right, answers questions and connects you with a person.", "Reopen this tour from the menu, under “View tutorial”."],
  },
  pt: {
    badge: "Tour guiado", close: "Fechar tutorial", stepOf: (c, t) => `Passo ${c} de ${t}`, goToStep: (v) => `Ir para o passo ${v}`,
    skip: "Pular", back: "Voltar", start: "Começar a usar a MagicBox", next: "Próximo", open: "Ir agora", guide: "Ver o guia", videoSoon: "Vídeo em preparação",
    alwaysTitle: "Sempre à mão",
    always: ["O botão Ajuda, no topo de cada tela, mostra os guias daquela tela.", "O assistente, no canto inferior direito, responde dúvidas e passa você para uma pessoa.", "Este tour pode ser reaberto pelo menu, em «Ver tutorial»."],
  },
};

function firstName(user: AuthUser | null) {
  if (!user) return "";
  return user.firstName?.trim() || user.fullName?.trim().split(/\s+/)[0] || "";
}

function getPrimaryRole(user: AuthUser | null): AppRole | null {
  if (!user) return null;
  const order: AppRole[] = ["admin", "government-viewer", "institution-admin", "director", "researcher", "family", "teacher"];
  return order.find((role) => user.roles.includes(role)) ?? ((user.roles[0] as AppRole | undefined) || null);
}

export function getWebTutorialSteps(user: AuthUser | null, language: AppLanguage = "es"): TutorialStep[] {
  const tr = (es: string, en: string, pt: string) => (language === "en" ? en : language === "pt" ? pt : es);
  const name = firstName(user);
  const hello = name ? tr(`Hola, ${name}`, `Hi, ${name}`, `Olá, ${name}`) : tr("Hola", "Hi", "Olá");
  const role = getPrimaryRole(user);
  const helpStep = (id: string): TutorialStep => ({
    id,
    title: tr("Ayuda cuando la necesites", "Help when you need it", "Ajuda quando precisar"),
    description: tr(
      "Guías cortas y un asistente para resolver dudas sin esperar.",
      "Short guides and an assistant to solve questions without waiting.",
      "Guias curtos e um assistente para tirar dúvidas sem esperar.",
    ),
    icon: LifeBuoy,
    bullets: [
      tr("El Centro de ayuda tiene guías y videos para empezar, jugar y gestionar.", "The Help center has guides and videos to get started, play, and manage.", "A Central de ajuda tem guias e vídeos para começar, jogar e gerenciar."),
      tr("Podés compartir el enlace con tu equipo: se abre sin ingresar.", "You can share the link with your team: it opens without signing in.", "Você pode compartilhar o link com sua equipe: abre sem entrar."),
    ],
    href: HELP_CENTER_PATH,
    ctaLabel: tr("Abrir el Centro de ayuda", "Open the Help center", "Abrir a Central de ajuda"),
  });

  switch (role) {
    case "family":
      return [
        {
          id: "welcome", icon: Sparkles, guide: "conoce-tu-magicbox", href: "/dashboard",
          title: hello,
          description: tr("En cuatro pasos te mostramos cómo seguir el juego en casa.", "In four steps we'll show you how to follow play at home.", "Em quatro passos mostramos como acompanhar o jogo em casa."),
          bullets: [
            tr("El inicio muestra cuánto juegan, qué conviene practicar y cuándo llegó el último envío de la caja.", "The home page shows how much they play, what to practice, and the box's last upload.", "O início mostra quanto jogam, o que convém praticar e quando chegou o último envio da caixa."),
            tr("La lista de primeros pasos te acompaña hasta la primera partida.", "The first-steps list guides you to the first game.", "A lista de primeiros passos acompanha você até a primeira partida."),
          ],
        },
        {
          id: "box", icon: Smartphone, guide: "conectar-caja-app", href: "/devices",
          title: tr("Conectá tu caja", "Connect your box", "Conecte sua caixa"),
          description: tr("La app es el control remoto de la MagicBox.", "The app is the MagicBox remote control.", "O app é o controle remoto da MagicBox."),
          bullets: [
            tr("Desde la app configurás partidas y elegís el modo: Clásico, Home o Rush.", "From the app you set up games and choose the mode: Classic, Home, or Rush.", "Pelo app você configura partidas e escolhe o modo: Clássico, Home ou Rush."),
            tr("Usá la misma cuenta que acá para que todo quede junto.", "Use the same account as here so everything stays together.", "Use a mesma conta daqui para que tudo fique junto."),
          ],
        },
        {
          id: "sync", icon: Cable, guide: "sincronizar-partidas", href: "/syncs",
          title: tr("Jugá y sincronizá", "Play and sync", "Jogue e sincronize"),
          description: tr("Las partidas quedan en la caja hasta que las sincronizás.", "Games stay on the box until you sync them.", "As partidas ficam na caixa até você sincronizar."),
          bullets: [
            tr("Sincronizá desde la app por Bluetooth o desde acá por cable.", "Sync from the app via Bluetooth or from here by cable.", "Sincronize pelo app via Bluetooth ou daqui por cabo."),
            tr("La caja no borra nada hasta que la plataforma confirma que lo recibió.", "The box deletes nothing until the platform confirms it arrived.", "A caixa não apaga nada até a plataforma confirmar o recebimento."),
          ],
        },
        {
          id: "results", icon: BarChart3, guide: "leer-resultados", href: "/dashboard",
          title: tr("Mirá cómo vienen", "See how they're doing", "Veja como estão indo"),
          description: tr("Después de jugar, el inicio te dice qué reforzar.", "After playing, the home page tells you what to reinforce.", "Depois de jogar, o início diz o que reforçar."),
          bullets: [
            tr("«Para practicar» muestra las cartas con tres errores o más.", "“To practice” lists cards with three or more mistakes.", "«Para praticar» mostra as cartas com três erros ou mais."),
            tr("«Cómo va cada mazo» compara el mazo que mejor les sale con el más difícil.", "“How each deck is going” compares their best deck with the hardest one.", "«Como vai cada baralho» compara o melhor baralho com o mais difícil."),
          ],
        },
      ];
    case "institution-admin":
    case "director": {
      const manager = role === "institution-admin";
      return [
        {
          id: "welcome", icon: Sparkles, guide: "uso-institucion", href: "/dashboard",
          title: hello,
          description: tr("Así seguís el uso de MagicBox en tu institución.", "This is how you follow MagicBox use in your institution.", "É assim que você acompanha o uso da MagicBox na sua instituição."),
          bullets: [
            tr("El inicio muestra el uso del mes y un bloque «Para revisar» con lo que necesita atención.", "The home page shows monthly use and a “To review” block with what needs attention.", "O início mostra o uso do mês e um bloco «Para revisar» com o que precisa de atenção."),
            tr("Cada aviso lleva a la pantalla donde se resuelve.", "Each alert links to where it's solved.", "Cada aviso leva à tela onde se resolve."),
          ],
        },
        manager
          ? {
              id: "team", icon: Users, guide: "alta-docentes-roles", href: "/users",
              title: tr("Tu equipo", "Your team", "Sua equipe"),
              description: tr("Dá de alta a los docentes y elegí qué puede hacer cada uno.", "Add teachers and choose what each one can do.", "Cadastre os docentes e escolha o que cada um pode fazer."),
              bullets: [
                tr("El rol define qué ve y qué hace cada persona.", "The role sets what each person sees and does.", "O papel define o que cada pessoa vê e faz."),
                tr("Los docentes cargan sus grupos de alumnos.", "Teachers add their own student groups.", "Os docentes cadastram suas turmas."),
              ],
            }
          : {
              id: "institution", icon: Building2, guide: "uso-institucion", href: "/institutions",
              title: tr("Tu institución", "Your institution", "Sua instituição"),
              description: tr("Grupos, docentes y cajas en un mismo lugar.", "Groups, teachers, and boxes in one place.", "Turmas, docentes e caixas em um só lugar."),
              bullets: [
                tr("Elegí la institución para ver sus grupos y perfiles.", "Pick the institution to see its groups and profiles.", "Escolha a instituição para ver suas turmas e perfis."),
                tr("Completá los datos de contacto que falten.", "Complete any missing contact details.", "Complete os dados de contato que faltarem."),
              ],
            },
        {
          id: "boxes", icon: Smartphone, guide: "asignar-cajas", href: "/devices",
          title: tr("Las cajas", "The boxes", "As caixas"),
          description: tr("Cada caja con su responsable y su último envío.", "Each box with its responsible person and last upload.", "Cada caixa com seu responsável e seu último envio."),
          bullets: [
            tr("Asigná cada caja a un docente para que vea sus partidas.", "Assign each box to a teacher so they see its games.", "Atribua cada caixa a um docente para ele ver as partidas."),
            tr("El filtro de revisión muestra las cajas sin responsable o sin envíos.", "The review filter shows boxes with no responsible person or no uploads.", "O filtro de revisão mostra as caixas sem responsável ou sem envios."),
          ],
        },
        helpStep("help"),
      ];
    }
    case "researcher":
      return [
        {
          id: "welcome", icon: Sparkles, href: "/dashboard",
          title: hello,
          description: tr("Tu acceso es a los datos de juego para análisis.", "Your access covers game data for analysis.", "Seu acesso é aos dados de jogo para análise."),
          bullets: [
            tr("El inicio resume la muestra disponible por modo, mazo y período.", "The home page summarizes the available sample by mode, deck, and period.", "O início resume a amostra disponível por modo, baralho e período."),
          ],
        },
        {
          id: "games", icon: Gamepad2, guide: "leer-resultados", href: "/games",
          title: tr("Partidas", "Games", "Partidas"),
          description: tr("Cada partida con jugadores, turnos y resultado.", "Each game with players, turns, and result.", "Cada partida com jogadores, turnos e resultado."),
          bullets: [
            tr("Filtrá por mazo, fecha o cantidad de jugadores y descargá en CSV.", "Filter by deck, date, or number of players and download as CSV.", "Filtre por baralho, data ou número de jogadores e baixe em CSV."),
          ],
        },
        {
          id: "syncs", icon: Cable, guide: "sincronizar-partidas", href: "/syncs",
          title: tr("Envíos", "Uploads", "Envios"),
          description: tr("Qué parte de la muestra llegó con datos completos.", "Which part of the sample arrived with complete data.", "Que parte da amostra chegou com dados completos."),
          bullets: [
            tr("Cada envío muestra de qué caja vino y con qué partida se relaciona.", "Each upload shows which box sent it and which game it relates to.", "Cada envio mostra de qual caixa veio e com qual partida se relaciona."),
          ],
        },
        helpStep("help"),
      ];
    case "government-viewer":
      return [
        {
          id: "welcome", icon: Sparkles, href: "/dashboard",
          title: hello,
          description: tr("Una vista del uso de MagicBox por territorio.", "A view of MagicBox use by territory.", "Uma visão do uso da MagicBox por território."),
          bullets: [
            tr("El inicio reúne tendencias, puntaje por territorio y filtros.", "The home page brings together trends, territory scores, and filters.", "O início reúne tendências, pontuação por território e filtros."),
          ],
        },
        {
          id: "alerts", icon: ShieldAlert, href: "/territorial-alerts",
          title: tr("Alertas", "Alerts", "Alertas"),
          description: tr("Dónde cayó la actividad o hay señales para revisar.", "Where activity dropped or there are signals to review.", "Onde a atividade caiu ou há sinais para revisar."),
          bullets: [
            tr("Empezá por acá para saber dónde mirar primero.", "Start here to know where to look first.", "Comece por aqui para saber onde olhar primeiro."),
          ],
        },
        {
          id: "territories", icon: Map, href: "/territorial-overview",
          title: tr("Territorios", "Territories", "Territórios"),
          description: tr("Del país a la ciudad, hasta cada institución.", "From country to city, down to each institution.", "Do país à cidade, até cada instituição."),
          bullets: [
            tr("Bajá de nivel para ver instituciones y actividad.", "Drill down to see institutions and activity.", "Desça de nível para ver instituições e atividade."),
          ],
        },
        helpStep("help"),
      ];
    case "admin":
      return [
        {
          id: "welcome", icon: Sparkles, href: "/dashboard",
          title: hello,
          description: tr("El centro de control de toda la plataforma.", "The control center for the whole platform.", "A central de controle de toda a plataforma."),
          bullets: [
            tr("Las cifras de arriba resumen usuarios, instituciones, cajas, envíos y partidas.", "The top figures summarize users, institutions, boxes, uploads, and games.", "Os números do topo resumem usuários, instituições, caixas, envios e partidas."),
            tr("«Para revisar» junta lo que necesita atención, con acceso directo.", "“To review” gathers what needs attention, with a direct link.", "«Para revisar» reúne o que precisa de atenção, com acesso direto."),
          ],
        },
        {
          id: "institutions", icon: Building2, guide: "alta-docentes-roles", href: "/institutions",
          title: tr("Instituciones y usuarios", "Institutions and users", "Instituições e usuários"),
          description: tr("Altas, roles y datos de cada institución.", "Sign-ups, roles, and each institution's details.", "Cadastros, papéis e dados de cada instituição."),
          bullets: [
            tr("En Usuarios das de alta y asignás roles; en Permisos ves qué puede hacer cada rol.", "In Users you add people and assign roles; in Permissions you see what each role can do.", "Em Usuários você cadastra e atribui papéis; em Permissões vê o que cada papel pode fazer."),
          ],
        },
        {
          id: "devices", icon: Smartphone, guide: "asignar-cajas", href: "/devices",
          title: tr("Cajas", "Boxes", "Caixas"),
          description: tr("Todas las MagicBox, con responsable, ubicación y envíos.", "Every MagicBox, with responsible person, location, and uploads.", "Todas as MagicBox, com responsável, localização e envios."),
          bullets: [
            tr("Desde acá también se sincronizan partidas por cable.", "Games can also be synced by cable from here.", "Daqui também se sincronizam partidas por cabo."),
          ],
        },
        {
          id: "health", icon: HeartPulse, href: "/health",
          title: tr("Salud y configuración", "Health and settings", "Saúde e configuração"),
          description: tr("Estado del servidor y publicación del firmware de las cajas.", "Server status and box firmware publishing.", "Estado do servidor e publicação do firmware das caixas."),
          bullets: [
            tr("Configuración publica versiones nuevas del firmware para que la app las ofrezca.", "Settings publishes new firmware versions for the app to offer.", "Configuração publica novas versões do firmware para o app oferecer."),
          ],
        },
      ];
    case "teacher":
    default:
      return [
        {
          id: "welcome", icon: Sparkles, guide: "conoce-tu-magicbox", href: "/dashboard",
          title: hello,
          description: tr("En cuatro pasos te mostramos cómo usar MagicBox con tu grupo.", "In four steps we'll show you how to use MagicBox with your group.", "Em quatro passos mostramos como usar a MagicBox com sua turma."),
          bullets: [
            tr("El inicio muestra cómo viene tu grupo, qué reforzar y qué alumnos no jugaron.", "The home page shows how your group is doing, what to reinforce, and who hasn't played.", "O início mostra como vai sua turma, o que reforçar e quais alunos não jogaram."),
            tr("La lista de primeros pasos te acompaña hasta la primera partida.", "The first-steps list guides you to the first game.", "A lista de primeiros passos acompanha você até a primeira partida."),
          ],
        },
        {
          id: "group", icon: Users, guide: "crear-grupo-alumnos", href: "/profiles",
          title: tr("Cargá tu grupo", "Add your group", "Cadastre sua turma"),
          description: tr("Así cada partida queda a nombre de cada alumno.", "That way each game is saved under each student's name.", "Assim cada partida fica no nome de cada aluno."),
          bullets: [
            tr("Sumá a los alumnos uno por uno o desde una planilla.", "Add students one by one or from a spreadsheet.", "Adicione os alunos um por um ou por planilha."),
          ],
        },
        {
          id: "play", icon: Gamepad2, guide: "primera-partida", href: "/games",
          title: tr("Jugá con el grupo", "Play with the group", "Jogue com a turma"),
          description: tr("Configurá la partida en la app y elegí el modo.", "Set up the game in the app and choose the mode.", "Configure a partida no app e escolha o modo."),
          bullets: [
            tr("Clásico para aprender en grupo; Rush para practicar velocidad.", "Classic to learn as a group; Rush to practice speed.", "Clássico para aprender em grupo; Rush para praticar velocidade."),
            tr("El orden en que entran los jugadores es el orden de los turnos.", "The order players join is the turn order.", "A ordem de entrada dos jogadores é a ordem dos turnos."),
          ],
        },
        {
          id: "sync", icon: Cable, guide: "sincronizar-partidas", href: "/syncs",
          title: tr("Sincronizá y mirá resultados", "Sync and see results", "Sincronize e veja os resultados"),
          description: tr("Pasá las partidas a la plataforma para ver qué reforzar.", "Send games to the platform to see what to reinforce.", "Envie as partidas para a plataforma para ver o que reforçar."),
          bullets: [
            tr("Desde la app por Bluetooth o desde acá por cable.", "From the app via Bluetooth or from here by cable.", "Pelo app via Bluetooth ou daqui por cabo."),
          ],
        },
      ];
  }
}

export function WebOnboardingTour({
  user,
  onSkip,
  onComplete,
}: {
  user: AuthUser | null;
  onSkip: () => void;
  onComplete: () => void;
}) {
  const { language } = useLanguage();
  const chrome = chromeCopy[language];
  const steps = useMemo(() => getWebTutorialSteps(user, language), [language, user]);
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onSkip(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSkip]);

  if (steps.length === 0) return null;
  const step = steps[index];
  const Icon = step.icon;
  const isLast = index === steps.length - 1;
  const guide = step.guide ? findGuide(step.guide) : null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[rgba(20,35,60,0.36)] p-3 backdrop-blur-[3px]">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mb-tour-title"
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] border border-border bg-white shadow-[0_30px_80px_rgba(20,35,60,0.24)] outline-none"
      >
        <div className="mb-hero rounded-none border-0 px-6 py-6 sm:px-8">
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_6px_16px_rgba(8,107,193,0.28)]">
                <Icon className="size-6" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{chrome.badge} · {chrome.stepOf(index + 1, steps.length)}</p>
                <h2 id="mb-tour-title" className="mt-1 text-[1.75rem] font-bold leading-tight tracking-[-0.02em] text-foreground">{step.title}</h2>
                <p className="mt-1 text-[15px] leading-6 text-muted-foreground">{step.description}</p>
              </div>
            </div>
            <button type="button" onClick={onSkip} aria-label={chrome.close} className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-muted-foreground hover:bg-white">
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-5 overflow-y-auto px-6 py-6 sm:px-8 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="space-y-3">
            <ul className="space-y-2.5">
              {step.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-3 rounded-2xl border border-border bg-[#fbfdff] p-4 text-[15px] leading-6 text-foreground">
                  <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            {step.href ? (
              <Link href={step.href} onClick={onSkip} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                {step.ctaLabel || chrome.open} <ArrowRight className="size-4" />
              </Link>
            ) : null}
          </div>

          <div className="space-y-3">
            {guide ? (
              <Link href={`${HELP_CENTER_PATH}/${guide.slug}`} className="block rounded-2xl border border-border bg-white p-3 hover:border-primary/40">
                <div className="flex aspect-video items-center justify-center rounded-xl bg-[linear-gradient(135deg,#eaf6fd,#ffffff)]">
                  <div className="text-center">
                    <CirclePlay className="mx-auto size-8 text-primary/70" />
                    <p className="mt-1 text-xs font-semibold text-muted-foreground">{guide.videoUrl ? "Video" : chrome.videoSoon}</p>
                  </div>
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">{guide.title[language]}</p>
                <p className="text-xs font-semibold text-primary">{chrome.guide} →</p>
              </Link>
            ) : null}
            <div className="rounded-2xl bg-[var(--mb-blue-bg)] p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-foreground"><MessageCircle className="size-4 text-primary" /> {chrome.alwaysTitle}</p>
              <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-muted-foreground">
                {chrome.always.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2">
            {steps.map((item, dot) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(dot)}
                aria-label={chrome.goToStep(dot + 1)}
                aria-current={dot === index ? "step" : undefined}
                className={`h-2.5 rounded-full transition-all ${dot === index ? "w-8 bg-primary" : "w-2.5 bg-border hover:bg-primary/40"}`}
              />
            ))}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={onSkip} className="h-10 rounded-xl px-4 text-sm font-semibold text-muted-foreground hover:bg-muted">{chrome.skip}</button>
            {index > 0 ? (
              <button type="button" onClick={() => setIndex((value) => value - 1)} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-secondary">
                <ArrowLeft className="size-4" /> {chrome.back}
              </button>
            ) : null}
            {isLast ? (
              <button type="button" onClick={onComplete} className="h-10 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">{chrome.start}</button>
            ) : (
              <button type="button" onClick={() => setIndex((value) => Math.min(value + 1, steps.length - 1))} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                {chrome.next} <ArrowRight className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
