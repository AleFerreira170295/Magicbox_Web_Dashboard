/**
 * Guías del Centro de ayuda.
 *
 * Una sola fuente para tres lugares: la página pública /ayuda, el panel "Ayuda"
 * de cada pantalla y los estados vacíos que enlazan al paso que falta.
 * Cada guía acompaña a uno de los videos del plan de tutoriales (videoNumber);
 * cuando el video esté publicado se completa videoUrl y aparece solo.
 */
import type { AppLanguage } from "@/features/i18n/i18n-context";

export type Localized = Record<AppLanguage, string>;
export type HelpCategory = "start" | "play" | "manage" | "problems";
/** Público de una guía. Es más simple que los roles del sistema. */
export type HelpAudience = "family" | "teacher" | "institution" | "admin";

export type HelpGuide = {
  slug: string;
  category: HelpCategory;
  audience: HelpAudience[];
  /** Pantallas del admin donde la guía aparece en el panel "Ayuda" (prefijos de ruta). */
  screens: string[];
  title: Localized;
  summary: Localized;
  steps: Record<AppLanguage, string[]>;
  /** Número del video en el plan de tutoriales. */
  videoNumber?: number;
  /** Enlace del video incrustable (YouTube o Vimeo sin listar). Vacío = en preparación. */
  videoUrl?: string;
  minutes: number;
};

export const helpCategories: Array<{ key: HelpCategory; label: Localized; description: Localized }> = [
  {
    key: "start",
    label: { es: "Empezar", en: "Get started", pt: "Começar" },
    description: {
      es: "Lo necesario para jugar la primera partida.",
      en: "Everything you need for the first game.",
      pt: "O necessário para jogar a primeira partida.",
    },
  },
  {
    key: "play",
    label: { es: "Jugar", en: "Play", pt: "Jogar" },
    description: {
      es: "Modos de juego y cómo leer los resultados.",
      en: "Game modes and how to read results.",
      pt: "Modos de jogo e como ler os resultados.",
    },
  },
  {
    key: "manage",
    label: { es: "Gestionar", en: "Manage", pt: "Gerenciar" },
    description: {
      es: "Usuarios, cajas e instituciones.",
      en: "Users, boxes, and institutions.",
      pt: "Usuários, caixas e instituições.",
    },
  },
  {
    key: "problems",
    label: { es: "Resolver problemas", en: "Troubleshooting", pt: "Resolver problemas" },
    description: {
      es: "Qué hacer cuando algo no funciona.",
      en: "What to do when something doesn't work.",
      pt: "O que fazer quando algo não funciona.",
    },
  },
];

export const audienceLabels: Record<HelpAudience, Localized> = {
  family: { es: "Familias", en: "Families", pt: "Famílias" },
  teacher: { es: "Docentes", en: "Teachers", pt: "Docentes" },
  institution: { es: "Instituciones", en: "Institutions", pt: "Instituições" },
  admin: { es: "Equipo MagicBox", en: "MagicBox team", pt: "Equipe MagicBox" },
};

export const helpGuides: HelpGuide[] = [
  {
    slug: "conoce-tu-magicbox",
    category: "start",
    audience: ["family", "teacher", "institution"],
    screens: ["/dashboard", "/devices"],
    videoNumber: 1,
    minutes: 1,
    title: { es: "Conocé tu MagicBox", en: "Meet your MagicBox", pt: "Conheça sua MagicBox" },
    summary: {
      es: "Qué trae la caja: lectores, aro de luces, tarjetas de jugador, mazos y cartas especiales.",
      en: "What's in the box: readers, light ring, player cards, decks, and special cards.",
      pt: "O que vem na caixa: leitores, anel de luzes, cartões de jogador, baralhos e cartas especiais.",
    },
    steps: {
      es: [
        "La caja tiene dos lectores donde se apoyan las cartas y un aro de luces que muestra qué pasa en el juego.",
        "Las tarjetas de colores son de los jugadores: cada uno pasa la suya para entrar al juego. Hay hasta seis colores.",
        "Las cartas de matemática vienen en mazos ordenados por tema y dificultad.",
        "Las cartas especiales sirven para pausar, terminar la partida y elegir el modo de juego.",
        "Para encender la caja, mantené apretado el botón hasta que el aro gire.",
      ],
      en: [
        "The box has two readers where cards are placed and a light ring that shows what's happening in the game.",
        "Colored cards belong to players: each one taps theirs to join. There are up to six colors.",
        "Math cards come in decks ordered by topic and difficulty.",
        "Special cards pause or end the game and choose the game mode.",
        "To turn the box on, hold the button until the ring spins.",
      ],
      pt: [
        "A caixa tem dois leitores onde as cartas são apoiadas e um anel de luzes que mostra o que acontece no jogo.",
        "Os cartões coloridos são dos jogadores: cada um passa o seu para entrar no jogo. São até seis cores.",
        "As cartas de matemática vêm em baralhos organizados por tema e dificuldade.",
        "As cartas especiais servem para pausar, encerrar a partida e escolher o modo de jogo.",
        "Para ligar a caixa, mantenha o botão pressionado até o anel girar.",
      ],
    },
  },
  {
    slug: "conectar-caja-app",
    category: "start",
    audience: ["family", "teacher"],
    screens: ["/dashboard", "/devices"],
    videoNumber: 2,
    minutes: 1,
    title: { es: "Conectar la caja a la app", en: "Connect the box to the app", pt: "Conectar a caixa ao app" },
    summary: {
      es: "Vinculá tu MagicBox con el teléfono para configurar partidas y guardar resultados.",
      en: "Pair your MagicBox with your phone to set up games and save results.",
      pt: "Vincule sua MagicBox ao celular para configurar partidas e salvar resultados.",
    },
    steps: {
      es: [
        "Encendé la caja y activá el Bluetooth del teléfono.",
        "Abrí la app de MagicBox e ingresá con la misma cuenta que usás en esta plataforma.",
        "Entrá a Cajas, tocá Buscar y elegí tu caja de la lista.",
        "Cuando se conecta, el aro lo confirma y la app la muestra como conectada.",
        "Si no aparece, acercá la caja al teléfono y volvé a buscar.",
      ],
      en: [
        "Turn the box on and enable Bluetooth on your phone.",
        "Open the MagicBox app and sign in with the same account you use here.",
        "Go to Boxes, tap Search, and pick your box from the list.",
        "Once connected, the ring confirms it and the app shows it as connected.",
        "If it doesn't show up, bring the box closer and search again.",
      ],
      pt: [
        "Ligue a caixa e ative o Bluetooth do celular.",
        "Abra o app MagicBox e entre com a mesma conta que usa nesta plataforma.",
        "Entre em Caixas, toque em Buscar e escolha sua caixa na lista.",
        "Quando conecta, o anel confirma e o app mostra a caixa como conectada.",
        "Se não aparecer, aproxime a caixa do celular e busque de novo.",
      ],
    },
  },
  {
    slug: "crear-grupo-alumnos",
    category: "start",
    audience: ["teacher", "institution"],
    screens: ["/dashboard", "/profiles", "/institutions"],
    videoNumber: 3,
    minutes: 1,
    title: { es: "Crear un grupo y cargar alumnos", en: "Create a group and add students", pt: "Criar uma turma e cadastrar alunos" },
    summary: {
      es: "Cargá tu clase para que cada partida quede guardada a nombre de cada alumno.",
      en: "Add your class so each game is saved under each student's name.",
      pt: "Cadastre sua turma para que cada partida fique salva no nome de cada aluno.",
    },
    steps: {
      es: [
        "Entrá a Instituciones, elegí tu institución y abrí Grupos y perfiles de jugadores.",
        "Creá el grupo con un nombre fácil de reconocer, como el de tu clase.",
        "Sumá a los alumnos uno por uno o todos juntos desde una planilla.",
        "Si usás la planilla, completá una fila por alumno y revisá la vista previa antes de confirmar.",
        "El grupo aparece en la app cuando configurás una partida.",
      ],
      en: [
        "Go to Institutions, pick your institution, and open Groups and player profiles.",
        "Create the group with an easy name, like your class name.",
        "Add students one by one or all at once from a spreadsheet.",
        "If you use the spreadsheet, fill one row per student and check the preview before confirming.",
        "The group shows up in the app when you set up a game.",
      ],
      pt: [
        "Entre em Instituições, escolha sua instituição e abra Grupos e perfis de jogadores.",
        "Crie a turma com um nome fácil de reconhecer, como o da sua classe.",
        "Adicione os alunos um por um ou todos juntos por uma planilha.",
        "Se usar a planilha, preencha uma linha por aluno e confira a prévia antes de confirmar.",
        "A turma aparece no app quando você configura uma partida.",
      ],
    },
  },
  {
    slug: "primera-partida",
    category: "start",
    audience: ["family", "teacher"],
    screens: ["/dashboard", "/games"],
    videoNumber: 4,
    minutes: 2,
    title: { es: "Jugar la primera partida", en: "Play your first game", pt: "Jogar a primeira partida" },
    summary: {
      es: "Configurá una partida en modo Clásico, registrá a los jugadores y mirá el resultado en la caja.",
      en: "Set up a Classic game, register players, and see the result on the box.",
      pt: "Configure uma partida no modo Clássico, registre os jogadores e veja o resultado na caixa.",
    },
    steps: {
      es: [
        "Con la caja conectada, en la app tocá Nueva partida y elegí el mazo y el modo Clásico.",
        "Elegí a los jugadores en la app o pedí que cada uno pase su tarjeta de color por la caja. El orden en que entran es el orden de los turnos.",
        "En cada turno, el jugador apoya la carta que responde la consigna.",
        "Cuando todos respondieron, la caja evalúa la ronda. Si no salió, pueden reintentar con las mismas cartas hasta tres veces.",
        "Los puntos son del equipo: dos si sale al primer intento y uno si sale en el segundo o el tercero.",
        "Al terminar el mazo, el aro muestra el puntaje y la partida queda guardada en la caja.",
      ],
      en: [
        "With the box connected, tap New game in the app and choose the deck and Classic mode.",
        "Pick players in the app or have each one tap their colored card on the box. The joining order is the turn order.",
        "On each turn, the player places the card that answers the prompt.",
        "When everyone has answered, the box checks the round. If it's wrong, they can retry with the same cards up to three times.",
        "Points are for the team: two on the first try and one on the second or third.",
        "When the deck ends, the ring shows the score and the game is saved on the box.",
      ],
      pt: [
        "Com a caixa conectada, no app toque em Nova partida e escolha o baralho e o modo Clássico.",
        "Escolha os jogadores no app ou peça que cada um passe seu cartão colorido na caixa. A ordem de entrada é a ordem dos turnos.",
        "Em cada turno, o jogador apoia a carta que responde ao desafio.",
        "Quando todos responderam, a caixa avalia a rodada. Se não deu certo, podem tentar de novo com as mesmas cartas até três vezes.",
        "Os pontos são da equipe: dois se acertar na primeira tentativa e um na segunda ou terceira.",
        "Ao terminar o baralho, o anel mostra a pontuação e a partida fica salva na caixa.",
      ],
    },
  },
  {
    slug: "sincronizar-partidas",
    category: "start",
    audience: ["family", "teacher", "institution"],
    screens: ["/dashboard", "/syncs", "/games"],
    videoNumber: 5,
    minutes: 1,
    title: { es: "Sincronizar partidas", en: "Sync games", pt: "Sincronizar partidas" },
    summary: {
      es: "Pasá las partidas de la caja a la plataforma por Bluetooth desde la app o por cable desde la computadora.",
      en: "Move games from the box to the platform via Bluetooth in the app or by cable from a computer.",
      pt: "Envie as partidas da caixa para a plataforma por Bluetooth no app ou por cabo no computador.",
    },
    steps: {
      es: [
        "Por Bluetooth: con la caja conectada a la app, entrá a la caja y tocá Sincronizar. La app sube las partidas cuando hay internet.",
        "Por cable: conectá la caja por USB, entrá a Sincronizaciones y abrí Sincronizar por cable.",
        "Tocá Conectar y después Leer partidas.",
        "Revisá la lista, indicá quién jugó con cada color y tocá Subir.",
        "La caja borra cada partida recién cuando la plataforma confirma que la recibió: no se pierde nada.",
      ],
      en: [
        "Via Bluetooth: with the box connected to the app, open the box and tap Sync. The app uploads games when there's internet.",
        "By cable: connect the box via USB, go to Syncs, and open Sync by cable.",
        "Tap Connect and then Read games.",
        "Review the list, set who played with each color, and tap Upload.",
        "The box deletes each game only after the platform confirms it arrived: nothing is lost.",
      ],
      pt: [
        "Por Bluetooth: com a caixa conectada ao app, entre na caixa e toque em Sincronizar. O app envia as partidas quando houver internet.",
        "Por cabo: conecte a caixa por USB, entre em Sincronizações e abra Sincronizar por cabo.",
        "Toque em Conectar e depois em Ler partidas.",
        "Revise a lista, indique quem jogou com cada cor e toque em Enviar.",
        "A caixa apaga cada partida só depois que a plataforma confirma o recebimento: nada se perde.",
      ],
    },
  },
  {
    slug: "leer-resultados",
    category: "play",
    audience: ["family", "teacher", "institution"],
    screens: ["/dashboard", "/games", "/profiles"],
    videoNumber: 6,
    minutes: 1,
    title: { es: "Leer los resultados y qué reforzar", en: "Read results and what to reinforce", pt: "Ler os resultados e o que reforçar" },
    summary: {
      es: "Cómo va cada jugador, en qué mazos le va mejor y qué cartas conviene practicar.",
      en: "How each player is doing, which decks go best, and which cards to practice.",
      pt: "Como vai cada jogador, em quais baralhos vai melhor e quais cartas convém praticar.",
    },
    steps: {
      es: [
        "En el inicio ves cuántas partidas jugaron y cuántas respuestas salieron bien.",
        "La evolución se mira por semana. Cada modo de juego se mira por separado, porque no se comparan entre sí.",
        "«Para practicar» muestra las cartas con tres errores o más: es la señal de qué reforzar.",
        "Abrí un jugador para ver su historial y en qué mazos le va mejor y peor.",
      ],
      en: [
        "The home page shows how many games were played and how many answers were right.",
        "Progress is shown by week. Each game mode is shown separately, because they aren't comparable.",
        "“To practice” lists cards with three or more mistakes: that's what to reinforce.",
        "Open a player to see their history and which decks go best and worst.",
      ],
      pt: [
        "No início você vê quantas partidas jogaram e quantas respostas deram certo.",
        "A evolução é vista por semana. Cada modo de jogo é visto separadamente, porque não se comparam.",
        "«Para praticar» mostra as cartas com três erros ou mais: é o sinal do que reforçar.",
        "Abra um jogador para ver seu histórico e em quais baralhos vai melhor e pior.",
      ],
    },
  },
  {
    slug: "modos-de-juego",
    category: "play",
    audience: ["family", "teacher"],
    screens: ["/dashboard", "/games"],
    videoNumber: 7,
    minutes: 2,
    title: { es: "Modos de juego: Clásico, Home y Rush", en: "Game modes: Classic, Home, and Rush", pt: "Modos de jogo: Clássico, Home e Rush" },
    summary: {
      es: "Para qué sirve cada modo y en qué se diferencian.",
      en: "What each mode is for and how they differ.",
      pt: "Para que serve cada modo e como se diferenciam.",
    },
    steps: {
      es: [
        "Clásico: para aprender en grupo, sin límite de tiempo. Hasta tres intentos por ronda; dos puntos al primer intento y uno al segundo o tercero.",
        "Home: las mismas reglas que Clásico, pensado para jugar en casa, más ágil entre rondas y sin sonidos de apuro.",
        "Rush: desafío de velocidad. Cada jugador responde una carta por turno, con un solo intento y tiempo por carta, que se elige en la app.",
        "En Rush la caja no muestra si acertaste durante la partida: el resultado de cada jugador aparece al final.",
        "El modo se elige en la app o pasando la carta del modo antes de que entre el primer jugador.",
      ],
      en: [
        "Classic: for learning as a group, with no time limit. Up to three tries per round; two points on the first try and one on the second or third.",
        "Home: the same rules as Classic, made for playing at home, quicker between rounds and without hurry sounds.",
        "Rush: a speed challenge. Each player answers one card per turn, with one try and a time per card set in the app.",
        "In Rush the box doesn't show right or wrong during the game: each player's result appears at the end.",
        "Choose the mode in the app or by tapping the mode card before the first player joins.",
      ],
      pt: [
        "Clássico: para aprender em grupo, sem limite de tempo. Até três tentativas por rodada; dois pontos na primeira e um na segunda ou terceira.",
        "Home: as mesmas regras do Clássico, pensado para jogar em casa, mais ágil entre rodadas e sem sons de pressa.",
        "Rush: desafio de velocidade. Cada jogador responde uma carta por turno, com uma só tentativa e tempo por carta, escolhido no app.",
        "No Rush a caixa não mostra se acertou durante a partida: o resultado de cada jogador aparece no final.",
        "O modo é escolhido no app ou passando a carta do modo antes de entrar o primeiro jogador.",
      ],
    },
  },
  {
    slug: "actualizar-firmware",
    category: "manage",
    audience: ["teacher", "institution", "family"],
    screens: ["/devices"],
    videoNumber: 13,
    minutes: 1,
    title: { es: "Actualizar la caja", en: "Update the box", pt: "Atualizar a caixa" },
    summary: {
      es: "Instalá la última versión del software de la caja desde la app.",
      en: "Install the latest box software from the app.",
      pt: "Instale a versão mais recente do software da caixa pelo app.",
    },
    steps: {
      es: [
        "Conectá la caja a la app y dejala enchufada o con batería cargada.",
        "Si hay una versión nueva, la app la ofrece en la tarjeta de la caja.",
        "Tocá Actualizar y no apagues la caja ni cierres la app hasta que termine.",
        "Al terminar, la caja se reinicia sola y queda lista para jugar.",
      ],
      en: [
        "Connect the box to the app and keep it plugged in or charged.",
        "If there's a new version, the app offers it on the box card.",
        "Tap Update and don't turn off the box or close the app until it finishes.",
        "When done, the box restarts on its own and is ready to play.",
      ],
      pt: [
        "Conecte a caixa ao app e deixe-a na tomada ou com bateria carregada.",
        "Se houver uma versão nova, o app a oferece no cartão da caixa.",
        "Toque em Atualizar e não desligue a caixa nem feche o app até terminar.",
        "Ao terminar, a caixa reinicia sozinha e fica pronta para jogar.",
      ],
    },
  },
  {
    slug: "alta-docentes-roles",
    category: "manage",
    audience: ["institution", "admin"],
    screens: ["/users"],
    videoNumber: 15,
    minutes: 1,
    title: { es: "Dar de alta docentes y asignar roles", en: "Add teachers and assign roles", pt: "Cadastrar docentes e atribuir papéis" },
    summary: {
      es: "Creá cuentas para tu equipo y definí qué puede ver y hacer cada persona.",
      en: "Create accounts for your team and set what each person can see and do.",
      pt: "Crie contas para sua equipe e defina o que cada pessoa pode ver e fazer.",
    },
    steps: {
      es: [
        "Entrá a Usuarios y tocá Nuevo usuario.",
        "Completá nombre y correo, y elegí la institución.",
        "Elegí el rol: el rol define qué puede ver y hacer la persona.",
        "Guardá. La persona recibe el acceso con ese correo.",
      ],
      en: [
        "Go to Users and tap New user.",
        "Fill in name and email, and choose the institution.",
        "Choose the role: the role sets what the person can see and do.",
        "Save. The person gets access with that email.",
      ],
      pt: [
        "Entre em Usuários e toque em Novo usuário.",
        "Preencha nome e e-mail e escolha a instituição.",
        "Escolha o papel: ele define o que a pessoa pode ver e fazer.",
        "Salve. A pessoa recebe o acesso com esse e-mail.",
      ],
    },
  },
  {
    slug: "asignar-cajas",
    category: "manage",
    audience: ["institution", "admin"],
    screens: ["/devices"],
    videoNumber: 16,
    minutes: 1,
    title: { es: "Asignar cajas a docentes", en: "Assign boxes to teachers", pt: "Atribuir caixas a docentes" },
    summary: {
      es: "Definí quién es responsable de cada caja y dónde está.",
      en: "Set who is responsible for each box and where it is.",
      pt: "Defina quem é responsável por cada caixa e onde ela está.",
    },
    steps: {
      es: [
        "Entrá a Dispositivos y elegí la caja.",
        "En el panel de edición, elegí la institución y la persona responsable.",
        "Guardá. La caja aparece en la cuenta de esa persona.",
      ],
      en: [
        "Go to Devices and pick the box.",
        "In the edit panel, choose the institution and the responsible person.",
        "Save. The box shows up in that person's account.",
      ],
      pt: [
        "Entre em Dispositivos e escolha a caixa.",
        "No painel de edição, escolha a instituição e a pessoa responsável.",
        "Salve. A caixa aparece na conta dessa pessoa.",
      ],
    },
  },
  {
    slug: "uso-institucion",
    category: "manage",
    audience: ["institution", "admin"],
    screens: ["/dashboard", "/institutions"],
    videoNumber: 18,
    minutes: 1,
    title: { es: "Revisar el uso de la institución", en: "Review institution usage", pt: "Revisar o uso da instituição" },
    summary: {
      es: "Qué grupos juegan, con qué resultado y qué cajas necesitan atención.",
      en: "Which groups play, with what results, and which boxes need attention.",
      pt: "Quais turmas jogam, com qual resultado e quais caixas precisam de atenção.",
    },
    steps: {
      es: [
        "En el inicio mirá el bloque «Para revisar»: cada aviso lleva a la pantalla donde se resuelve.",
        "Abrí Partidas y filtrá por grupo o por fecha para ver la actividad.",
        "En Dispositivos, el filtro de revisión muestra las cajas sin responsable o sin envíos.",
      ],
      en: [
        "On the home page, check the “To review” block: each alert links to where it's solved.",
        "Open Games and filter by group or date to see activity.",
        "In Devices, the review filter shows boxes with no responsible person or no uploads.",
      ],
      pt: [
        "No início, veja o bloco «Para revisar»: cada aviso leva à tela onde se resolve.",
        "Abra Partidas e filtre por turma ou data para ver a atividade.",
        "Em Dispositivos, o filtro de revisão mostra as caixas sem responsável ou sem envios.",
      ],
    },
  },
  {
    slug: "caja-no-conecta",
    category: "problems",
    audience: ["family", "teacher", "institution"],
    screens: ["/devices", "/syncs", "/dashboard"],
    videoNumber: 20,
    minutes: 2,
    title: { es: "La caja no conecta o no sincroniza", en: "The box won't connect or sync", pt: "A caixa não conecta ou não sincroniza" },
    summary: {
      es: "Pasos para resolver los problemas más comunes de conexión.",
      en: "Steps to fix the most common connection problems.",
      pt: "Passos para resolver os problemas de conexão mais comuns.",
    },
    steps: {
      es: [
        "Verificá que la caja esté encendida y con batería, y que el Bluetooth del teléfono esté activo.",
        "Cerrá la app y volvé a abrirla. Acercá la caja al teléfono.",
        "Si la caja está conectada a otro teléfono, desconectala de ese primero.",
        "Si sigue sin conectar, apagá y encendé la caja con el botón.",
        "Si las partidas no suben, probá la sincronización por cable desde esta plataforma.",
        "Si nada funciona, hablá con el asistente de ayuda o escribinos a hello@magicbox.education con el nombre de la caja.",
      ],
      en: [
        "Check the box is on and charged, and that your phone's Bluetooth is on.",
        "Close and reopen the app. Bring the box closer to the phone.",
        "If the box is connected to another phone, disconnect it there first.",
        "If it still won't connect, turn the box off and on with the button.",
        "If games won't upload, try syncing by cable from this platform.",
        "If nothing works, ask the help assistant or email hello@magicbox.education with the box name.",
      ],
      pt: [
        "Verifique se a caixa está ligada e com bateria e se o Bluetooth do celular está ativo.",
        "Feche o app e abra de novo. Aproxime a caixa do celular.",
        "Se a caixa estiver conectada a outro celular, desconecte-a dele primeiro.",
        "Se continuar sem conectar, desligue e ligue a caixa pelo botão.",
        "Se as partidas não sobem, tente a sincronização por cabo nesta plataforma.",
        "Se nada funcionar, fale com o assistente de ajuda ou escreva para hello@magicbox.education com o nome da caixa.",
      ],
    },
  },
];

export function findGuide(slug: string) {
  return helpGuides.find((guide) => guide.slug === slug) ?? null;
}

/** Traduce los roles del sistema al público de las guías. */
export function audienceForRoles(roles: readonly string[] | undefined | null): HelpAudience[] {
  const result = new Set<HelpAudience>();
  for (const role of roles ?? []) {
    if (role === "family") result.add("family");
    else if (role === "teacher") result.add("teacher");
    else if (role === "director" || role === "institution-admin") result.add("institution");
    else if (role === "admin" || role === "government-viewer" || role === "researcher") result.add("admin");
  }
  return [...result];
}

/** Guías para una pantalla del admin, primero las del público del usuario. */
export function guidesForScreen(pathname: string, roles: readonly string[] | undefined | null) {
  const audience = audienceForRoles(roles);
  const seesAll = audience.includes("admin");
  return helpGuides
    .filter((guide) => guide.screens.some((screen) => pathname === screen || pathname.startsWith(`${screen}/`)))
    .filter((guide) => seesAll || guide.audience.some((item) => audience.includes(item)))
    .sort((left, right) => left.category.localeCompare(right.category) || (left.videoNumber ?? 99) - (right.videoNumber ?? 99));
}

/** Texto plano para buscar en una guía, en el idioma elegido. */
export function guideSearchText(guide: HelpGuide, language: AppLanguage) {
  return [guide.title[language], guide.summary[language], ...guide.steps[language]].join(" ").toLowerCase();
}

export const HELP_CENTER_PATH = "/ayuda";

/** Correo de soporte. Se puede cambiar con NEXT_PUBLIC_SUPPORT_EMAIL. */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "hello@magicbox.education";
