/**
 * Preguntas frecuentes del asistente de ayuda.
 *
 * El asistente responde primero desde acá (sin costo y al instante). Si está
 * activada la respuesta con IA, este mismo contenido y las guías son lo único
 * que puede usar para responder.
 * `keywords` va sin tildes y en minúscula, en los tres idiomas.
 * `handoff: true` = es un caso para una persona (garantía, repuestos, compras).
 */
import type { Localized } from "@/features/help/guides";

export type FaqEntry = {
  id: string;
  question: Localized;
  answer: Localized;
  keywords: string[];
  guide?: string;
  handoff?: boolean;
  /** Aparece como sugerencia al abrir el asistente. */
  suggested?: boolean;
};

export const faqEntries: FaqEntry[] = [
  {
    id: "conectar-caja",
    suggested: true,
    guide: "conectar-caja-app",
    keywords: ["conectar", "conecto", "vincular", "emparejar", "bluetooth", "app", "aplicativo", "connect", "pair", "conectar caixa"],
    question: { es: "¿Cómo conecto la caja a la app?", en: "How do I connect the box to the app?", pt: "Como conecto a caixa ao app?" },
    answer: {
      es: "Encendé la caja, activá el Bluetooth del teléfono y abrí la app de MagicBox con tu cuenta. En Cajas tocá Buscar y elegí tu caja. Cuando se conecta, el aro de luces lo confirma.",
      en: "Turn the box on, enable Bluetooth on your phone, and open the MagicBox app with your account. In Boxes, tap Search and pick your box. The light ring confirms when it connects.",
      pt: "Ligue a caixa, ative o Bluetooth do celular e abra o app MagicBox com sua conta. Em Caixas, toque em Buscar e escolha sua caixa. O anel de luzes confirma quando conecta.",
    },
  },
  {
    id: "no-conecta",
    suggested: true,
    guide: "caja-no-conecta",
    keywords: ["no conecta", "no aparece", "no encuentra", "no la encuentra", "falla", "error", "nao conecta", "nao aparece", "wont connect", "not showing", "cant find", "problema"],
    question: { es: "La caja no aparece o no conecta", en: "The box doesn't show up or won't connect", pt: "A caixa não aparece ou não conecta" },
    answer: {
      es: "Revisá que la caja esté encendida y con batería y que el Bluetooth esté activo. Cerrá y abrí la app, y acercá la caja al teléfono. Si está conectada a otro teléfono, desconectala de ese primero. Si sigue igual, apagá y encendé la caja con el botón.",
      en: "Check the box is on and charged and Bluetooth is on. Close and reopen the app, and bring the box closer. If it's connected to another phone, disconnect it there first. If it still fails, turn the box off and on with the button.",
      pt: "Confira se a caixa está ligada e com bateria e se o Bluetooth está ativo. Feche e abra o app e aproxime a caixa do celular. Se estiver conectada a outro celular, desconecte-a dele primeiro. Se continuar, desligue e ligue a caixa pelo botão.",
    },
  },
  {
    id: "sincronizar",
    suggested: true,
    guide: "sincronizar-partidas",
    keywords: ["sincronizar", "sincronizo", "subir", "pasar partidas", "envio", "enviar", "cable", "usb", "sync", "upload", "sincronizacao", "cabo"],
    question: { es: "¿Cómo paso las partidas a la plataforma?", en: "How do I send games to the platform?", pt: "Como envio as partidas para a plataforma?" },
    answer: {
      es: "Hay dos formas. Desde la app: con la caja conectada, entrá a la caja y tocá Sincronizar. Desde la computadora: conectá la caja por USB y en esta plataforma abrí Sincronizaciones, Sincronizar por cable. La caja borra cada partida recién cuando la plataforma confirma que la recibió.",
      en: "Two ways. From the app: with the box connected, open the box and tap Sync. From a computer: connect the box via USB and in this platform open Syncs, Sync by cable. The box deletes each game only after the platform confirms it arrived.",
      pt: "Há duas formas. Pelo app: com a caixa conectada, entre na caixa e toque em Sincronizar. Pelo computador: conecte a caixa por USB e nesta plataforma abra Sincronizações, Sincronizar por cabo. A caixa apaga cada partida só depois que a plataforma confirma o recebimento.",
    },
  },
  {
    id: "no-veo-partidas",
    guide: "sincronizar-partidas",
    keywords: ["no veo", "no aparecen", "faltan partidas", "partidas perdidas", "no estan", "nao vejo", "sumiram", "missing games", "cant see games", "donde estan"],
    question: { es: "No veo mis partidas en la plataforma", en: "I can't see my games on the platform", pt: "Não vejo minhas partidas na plataforma" },
    answer: {
      es: "Las partidas aparecen después de sincronizar la caja. Revisá que la app tenga internet y que hayas ingresado con la misma cuenta que usás acá. Si sincronizaste por la app, puede tardar unos minutos. Mientras no se confirme la subida, las partidas siguen guardadas en la caja.",
      en: "Games show up after syncing the box. Check the app has internet and that you signed in with the same account you use here. If you synced from the app, it can take a few minutes. Until the upload is confirmed, games stay saved on the box.",
      pt: "As partidas aparecem depois de sincronizar a caixa. Confira se o app tem internet e se você entrou com a mesma conta que usa aqui. Se sincronizou pelo app, pode levar alguns minutos. Enquanto o envio não for confirmado, as partidas ficam salvas na caixa.",
    },
  },
  {
    id: "se-pierden",
    keywords: ["se pierden", "perder", "borrar", "apaga", "bateria", "corte", "se apago", "perdi", "lost", "lose", "perder partidas", "apagou"],
    question: { es: "¿Se pierden las partidas si la caja se apaga?", en: "Are games lost if the box turns off?", pt: "As partidas se perdem se a caixa desligar?" },
    answer: {
      es: "Las partidas terminadas quedan guardadas en la caja hasta que la plataforma confirma que las recibió. Si la caja se apaga en medio de una partida, esa partida queda como incompleta y no suma puntaje.",
      en: "Finished games stay saved on the box until the platform confirms it received them. If the box turns off in the middle of a game, that game is marked incomplete and isn't scored.",
      pt: "As partidas terminadas ficam salvas na caixa até a plataforma confirmar o recebimento. Se a caixa desligar no meio de uma partida, ela fica como incompleta e não pontua.",
    },
  },
  {
    id: "grupo-alumnos",
    suggested: true,
    guide: "crear-grupo-alumnos",
    keywords: ["grupo", "alumnos", "estudiantes", "clase", "cargar", "importar", "planilla", "turma", "alunos", "students", "class", "group", "perfil", "perfiles", "jugadores"],
    question: { es: "¿Cómo cargo a mis alumnos?", en: "How do I add my students?", pt: "Como cadastro meus alunos?" },
    answer: {
      es: "En Instituciones elegí tu institución y abrí Grupos y perfiles de jugadores. Creá el grupo y sumá a los alumnos uno por uno o desde una planilla. El grupo aparece en la app al configurar una partida.",
      en: "In Institutions, pick your institution and open Groups and player profiles. Create the group and add students one by one or from a spreadsheet. The group shows up in the app when you set up a game.",
      pt: "Em Instituições, escolha sua instituição e abra Grupos e perfis de jogadores. Crie a turma e adicione os alunos um por um ou por planilha. A turma aparece no app ao configurar uma partida.",
    },
  },
  {
    id: "primera-partida",
    guide: "primera-partida",
    keywords: ["jugar", "empezar", "primera partida", "como se juega", "iniciar", "nueva partida", "jogar", "comecar", "play", "start a game", "how to play"],
    question: { es: "¿Cómo se juega una partida?", en: "How do you play a game?", pt: "Como se joga uma partida?" },
    answer: {
      es: "En la app tocá Nueva partida, elegí el mazo y el modo. Los jugadores entran eligiéndolos en la app o pasando su tarjeta de color por la caja; ese orden es el orden de turnos. En cada turno se apoya la carta que responde la consigna y la caja evalúa la ronda.",
      en: "In the app, tap New game and pick the deck and mode. Players join by choosing them in the app or tapping their colored card on the box; that order is the turn order. Each turn, place the card that answers the prompt and the box checks the round.",
      pt: "No app, toque em Nova partida e escolha o baralho e o modo. Os jogadores entram escolhidos no app ou passando seu cartão colorido na caixa; essa ordem é a ordem dos turnos. Em cada turno, apoie a carta que responde ao desafio e a caixa avalia a rodada.",
    },
  },
  {
    id: "modos",
    suggested: true,
    guide: "modos-de-juego",
    keywords: ["modo", "modos", "clasico", "home", "rush", "diferencia", "cual elegir", "modes", "classic", "difference", "modalidade"],
    question: { es: "¿Qué diferencia hay entre Clásico, Home y Rush?", en: "What's the difference between Classic, Home, and Rush?", pt: "Qual a diferença entre Clássico, Home e Rush?" },
    answer: {
      es: "Clásico es para aprender en grupo, sin límite de tiempo y con hasta tres intentos por ronda. Home tiene las mismas reglas, pensado para jugar en casa y más ágil entre rondas. Rush es un desafío de velocidad: una carta por turno, un solo intento y tiempo por carta.",
      en: "Classic is for learning as a group, with no time limit and up to three tries per round. Home has the same rules, made for playing at home and quicker between rounds. Rush is a speed challenge: one card per turn, one try, and a time per card.",
      pt: "Clássico é para aprender em grupo, sem limite de tempo e com até três tentativas por rodada. Home tem as mesmas regras, pensado para jogar em casa e mais ágil entre rodadas. Rush é um desafio de velocidade: uma carta por turno, uma só tentativa e tempo por carta.",
    },
  },
  {
    id: "rush-sin-feedback",
    guide: "modos-de-juego",
    keywords: ["rush", "no muestra", "acerte", "acerto", "verde", "rojo", "feedback", "no se si", "nao mostra", "doesnt show", "right or wrong"],
    question: { es: "¿Por qué en Rush no veo si acerté?", en: "Why can't I see if I got it right in Rush?", pt: "Por que no Rush não vejo se acertei?" },
    answer: {
      es: "Es a propósito: en Rush la caja no muestra acierto ni error durante la partida para no frenar el ritmo. Al terminar, la app muestra los aciertos, errores y tiempo de cada jugador.",
      en: "That's on purpose: in Rush the box doesn't show right or wrong during the game so it doesn't slow the pace. At the end, the app shows each player's correct answers, mistakes, and time.",
      pt: "É de propósito: no Rush a caixa não mostra acerto nem erro durante a partida para não quebrar o ritmo. No final, o app mostra acertos, erros e tempo de cada jogador.",
    },
  },
  {
    id: "elegir-modo",
    guide: "modos-de-juego",
    keywords: ["elegir modo", "cambiar modo", "carta de modo", "como pongo", "seleccionar", "escolher modo", "choose mode", "mode card"],
    question: { es: "¿Cómo elijo el modo de juego?", en: "How do I choose the game mode?", pt: "Como escolho o modo de jogo?" },
    answer: {
      es: "En la app, al crear la partida. También podés pasar la carta del modo por la caja antes de que entre el primer jugador. Si no elegís ninguno, la caja juega en Clásico.",
      en: "In the app, when you create the game. You can also tap the mode card on the box before the first player joins. If you don't choose one, the box plays Classic.",
      pt: "No app, ao criar a partida. Você também pode passar a carta do modo na caixa antes de entrar o primeiro jogador. Se não escolher nenhum, a caixa joga no Clássico.",
    },
  },
  {
    id: "jugadores",
    keywords: ["cuantos jugadores", "jugadores", "cuantos ninos", "maximo", "solo", "uno solo", "quantos jogadores", "how many players", "players"],
    question: { es: "¿Cuántos pueden jugar a la vez?", en: "How many can play at once?", pt: "Quantos podem jogar ao mesmo tempo?" },
    answer: {
      es: "De 1 a 6 jugadores, cada uno con su tarjeta de color. Con un solo jugador también se puede jugar en todos los modos.",
      en: "From 1 to 6 players, each with their colored card. You can also play alone in every mode.",
      pt: "De 1 a 6 jogadores, cada um com seu cartão colorido. Também dá para jogar sozinho em todos os modos.",
    },
  },
  {
    id: "practicar",
    guide: "leer-resultados",
    keywords: ["practicar", "reforzar", "resultados", "estadisticas", "que significa", "errores", "praticar", "reforcar", "results", "practice", "stats"],
    question: { es: "¿Qué significa «Para practicar»?", en: "What does “To practice” mean?", pt: "O que significa «Para praticar»?" },
    answer: {
      es: "Son las cartas con tres errores o más en los últimos dos meses. Es la señal de qué conviene reforzar en las próximas partidas.",
      en: "These are cards with three or more mistakes in the last two months. It signals what to reinforce in the next games.",
      pt: "São as cartas com três erros ou mais nos últimos dois meses. É o sinal do que convém reforçar nas próximas partidas.",
    },
  },
  {
    id: "actualizar",
    guide: "actualizar-firmware",
    keywords: ["actualizar", "actualizacion", "firmware", "version", "update", "atualizar", "nueva version"],
    question: { es: "¿Cómo actualizo la caja?", en: "How do I update the box?", pt: "Como atualizo a caixa?" },
    answer: {
      es: "Conectá la caja a la app. Si hay una versión nueva, la app la ofrece en la tarjeta de la caja. Tocá Actualizar y no apagues la caja ni cierres la app hasta que termine.",
      en: "Connect the box to the app. If there's a new version, the app offers it on the box card. Tap Update and don't turn off the box or close the app until it finishes.",
      pt: "Conecte a caixa ao app. Se houver uma versão nova, o app a oferece no cartão da caixa. Toque em Atualizar e não desligue a caixa nem feche o app até terminar.",
    },
  },
  {
    id: "contrasena",
    keywords: ["contrasena", "clave", "olvide", "password", "senha", "esqueci", "forgot", "ingresar", "login", "no puedo entrar"],
    question: { es: "Olvidé mi contraseña", en: "I forgot my password", pt: "Esqueci minha senha" },
    answer: {
      es: "En la pantalla de ingreso tocá «¿Olvidaste tu contraseña?». Te enviamos un código de seis dígitos al correo de tu cuenta para crear una nueva.",
      en: "On the sign-in screen, tap “Forgot your password?”. We'll email a six-digit code to your account address so you can create a new one.",
      pt: "Na tela de entrada, toque em «Esqueceu sua senha?». Enviamos um código de seis dígitos para o e-mail da sua conta para criar uma nova.",
    },
  },
  {
    id: "alta-docente",
    guide: "alta-docentes-roles",
    keywords: ["alta", "nuevo usuario", "docente", "profesor", "maestra", "rol", "permiso", "cuenta", "cadastrar", "professor", "new user", "teacher", "role"],
    question: { es: "¿Cómo doy de alta a un docente?", en: "How do I add a teacher?", pt: "Como cadastro um docente?" },
    answer: {
      es: "En Usuarios tocá Nuevo usuario, completá nombre y correo, elegí la institución y el rol, y guardá. El rol define qué puede ver y hacer la persona.",
      en: "In Users, tap New user, fill in name and email, choose the institution and role, and save. The role sets what the person can see and do.",
      pt: "Em Usuários, toque em Novo usuário, preencha nome e e-mail, escolha a instituição e o papel e salve. O papel define o que a pessoa pode ver e fazer.",
    },
  },
  {
    id: "asignar-caja",
    guide: "asignar-cajas",
    keywords: ["asignar", "responsable", "duenio", "dueno", "caja a docente", "atribuir", "assign", "owner"],
    question: { es: "¿Cómo asigno una caja a un docente?", en: "How do I assign a box to a teacher?", pt: "Como atribuo uma caixa a um docente?" },
    answer: {
      es: "En Dispositivos elegí la caja, y en el panel de edición elegí la institución y la persona responsable. Al guardar, la caja aparece en la cuenta de esa persona.",
      en: "In Devices, pick the box and in the edit panel choose the institution and responsible person. Once saved, the box shows up in that person's account.",
      pt: "Em Dispositivos, escolha a caixa e no painel de edição escolha a instituição e a pessoa responsável. Ao salvar, a caixa aparece na conta dessa pessoa.",
    },
  },
  {
    id: "internet",
    keywords: ["internet", "wifi", "sin conexion", "offline", "datos moviles", "sem internet", "without internet"],
    question: { es: "¿La caja necesita internet?", en: "Does the box need internet?", pt: "A caixa precisa de internet?" },
    answer: {
      es: "No para jugar: la caja funciona sola y guarda las partidas. Hace falta internet solo para pasar las partidas a la plataforma, desde la app o la computadora.",
      en: "Not to play: the box works on its own and saves games. Internet is only needed to send games to the platform, from the app or a computer.",
      pt: "Não para jogar: a caixa funciona sozinha e salva as partidas. Só precisa de internet para enviar as partidas à plataforma, pelo app ou pelo computador.",
    },
  },
  {
    id: "videos",
    keywords: ["video", "videos", "tutorial", "guia", "guias", "ayuda", "manual", "instrucciones", "ajuda", "help", "guide"],
    question: { es: "¿Dónde están las guías y los videos?", en: "Where are the guides and videos?", pt: "Onde estão os guias e os vídeos?" },
    answer: {
      es: "En el Centro de ayuda, en admin.magicbox.education/ayuda, ordenadas en Empezar, Jugar, Gestionar y Resolver problemas. En cada pantalla, el botón Ayuda muestra las guías de esa pantalla.",
      en: "In the Help center, at admin.magicbox.education/ayuda, sorted into Get started, Play, Manage, and Troubleshooting. On each screen, the Help button shows that screen's guides.",
      pt: "Na Central de ajuda, em admin.magicbox.education/ayuda, organizados em Começar, Jogar, Gerenciar e Resolver problemas. Em cada tela, o botão Ajuda mostra os guias daquela tela.",
    },
  },
  {
    id: "idioma",
    keywords: ["idioma", "ingles", "portugues", "espanol", "language", "lingua", "english", "spanish"],
    question: { es: "¿Cómo cambio el idioma?", en: "How do I change the language?", pt: "Como mudo o idioma?" },
    answer: {
      es: "Arriba a la derecha está el selector de idioma: español, inglés y portugués.",
      en: "The language selector is at the top right: Spanish, English, and Portuguese.",
      pt: "O seletor de idioma fica no canto superior direito: espanhol, inglês e português.",
    },
  },
  {
    id: "repuestos",
    handoff: true,
    keywords: ["perdi una tarjeta", "tarjeta perdida", "cartas nuevas", "repuesto", "comprar", "mazo nuevo", "precio", "pedido", "reposicao", "comprar cartas", "lost card", "buy", "price", "order"],
    question: { es: "Perdí cartas o quiero comprar mazos", en: "I lost cards or want to buy decks", pt: "Perdi cartas ou quero comprar baralhos" },
    answer: {
      es: "Eso lo resuelve nuestro equipo. Contanos qué cartas o mazos necesitás y te respondemos por correo.",
      en: "Our team handles that. Tell us which cards or decks you need and we'll reply by email.",
      pt: "Nossa equipe resolve isso. Conte quais cartas ou baralhos você precisa e respondemos por e-mail.",
    },
  },
  {
    id: "garantia",
    handoff: true,
    keywords: ["no enciende", "no prende", "rota", "roto", "garantia", "no carga", "danada", "nao liga", "quebrou", "broken", "warranty", "wont turn on", "no funciona"],
    question: { es: "La caja no enciende o está dañada", en: "The box won't turn on or is damaged", pt: "A caixa não liga ou está danificada" },
    answer: {
      es: "Probá dejarla cargando al menos una hora y mantené apretado el botón hasta que el aro gire. Si sigue sin encender o está dañada, contanos qué pasa y el nombre de la caja: lo revisa nuestro equipo.",
      en: "Try charging it for at least an hour and hold the button until the ring spins. If it still won't turn on or is damaged, tell us what happened and the box name: our team will check it.",
      pt: "Tente deixá-la carregando por pelo menos uma hora e mantenha o botão pressionado até o anel girar. Se continuar sem ligar ou estiver danificada, conte o que aconteceu e o nome da caixa: nossa equipe verifica.",
    },
  },
];
