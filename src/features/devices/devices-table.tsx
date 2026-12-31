"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PaginationPageSize } from "@/components/ui/list-pagination-controls";
import { Cable, Home, ShieldCheck, Smartphone, UserRound, Wifi } from "lucide-react";
import { SectionHeader } from "@/components/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListPaginationControls, useListPagination } from "@/components/ui/list-pagination-controls";
import { useNotifications } from "@/components/ui/notifications";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-context";
import { updateDevice, useDevices } from "@/features/devices/api";
import { buildDeviceDetailHref, type DeviceFocusFilter } from "@/features/devices/device-route";
import type { DeviceRecord, UpdateDevicePayload } from "@/features/devices/types";
import { useGames } from "@/features/games/api";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { useInstitutions } from "@/features/institutions/api";
import { useSyncSessions } from "@/features/syncs/api";
import { cn, formatDateTime, getErrorMessage } from "@/lib/utils";
import { useRevealOnChange } from "@/lib/use-reveal-on-change";
import { ListEmptyState } from "@/components/list-empty-state";
import { ListCard, ListToolbar, Muted, NameCell, StatGrid, StatTile, StatusPill, ToolbarSelect, accessView, deviceStatusView, formatListDate, resultsText } from "@/components/list-kit";

export const devicesMessages: Record<AppLanguage, {
  eyebrow: { default: string; teacher: string; director: string; institutionAdmin: string };
  title: string;
  description: { default: string; teacher: string; director: (name: string) => string; institutionAdmin: (name: string) => string };
  actions: { focus: string; active: string; filter: string; viewAll: string };
  filters: {
    searchPlaceholder: string;
    scopeAll: string;
    scopeHome: string;
    scopeInstitution: string;
    allInstitutions: string;
    accessAll: string;
    accessOwned: string;
    accessInstitution: string;
    accessShared: string;
    accessUnresolved: string;
    clearFilters: string;
    clearUserFilter: string;
  };
  chips: { activeInstitution: (name: string) => string; filteredUser: (name: string) => string; overview: string; clear: string };
  accessPanel: { title: string; hint: string; results: (count: number) => string };
  summaries: {
    devices: string;
    home: string;
    institution: string;
    online: string;
    withActivity: string;
    withoutSync: string;
    withoutOwner: string;
    review: string;
    withOwner: string;
    withMetadata: string;
  };
  results: { title: string; summary: (filtered: number, total: number) => string };
  focus: { title: string; hint: string; clear: string };
  list: { title: string; descriptionDefault: string; descriptionTeacher: string; descriptionDirector: string };
  table: {
    name: string; scope: string; location: string; owner: string; access: string; state: string; empty: string;
    home: string; institution: string; noOwner: string; syncsGames: (syncs: number, games: number) => string;
  };
  detail: {
    titleDefault: string; titleTeacher: string; titleDirector: string;
    descriptionDefault: string; descriptionTeacher: string; descriptionDirector: string;
    selectDevice: string;
    visibleActivity: string; noVisibleActivity: string; hasVisibleSync: string; noVisibleSync: string; readyForClassroom: string; reviewRecommended: string; stable: string; needsFollowUp: string;
    visibleSyncs: (count: number) => string; visibleGames: (count: number) => string; lastVisibleSync: (value: string) => string;
    contextOwner: string; contextInstitution: string; contextMissing: string; contextShared: string; context: (value: string) => string;
    noOwner: string; noFirmware: string; deleteDevice: string; deleteError: (message: string) => string;
    removeSelection: string; quickLinks: string; quickLinksHint: (name: string) => string; gamesLink: string; syncsLink: string;
    whatToCheckFirst: string; coordinationSignals: string; teacherOk: string; directorOk: string;
  };
  editor: {
    noSelectedDevice: string; updated: string; noSelectedDeviceError: string; noPermission: string; nameRequired: string; institutionRequired: string;
    currentLocation: (value: string) => string; updatedAt: (value: string) => string; currentOwner: (value: string) => string; currentFirmware: (value: string) => string;
    contextVisible: string; name: string; scope: string; institution: string; owner: string; status: string; firmware: string;
    selectInstitution: string; noOwner: string; statusPlaceholder: string; institutionLockHint: string; readOnlyHint: string;
    homeHint: string; institutionHint: string; saving: string; saveChanges: string; editingBlocked: string; visibleMetadata: string;
    noStatus: string; homeLocation: string; homeLocationLong: string; noFirmware: string;
  };
}> = {
  es: {
    eyebrow: { default: "Operación", teacher: "Docente", director: "Dirección", institutionAdmin: "Admin. institucional" },
    title: "Dispositivos",
    description: {
      default: "Todas las MagicBox a las que tenés acceso: dónde está cada una, quién es responsable y si está enviando partidas.",
      teacher: "Las MagicBox que usás en tus clases: cuáles están listas y cuáles conviene revisar antes de la jornada.",
      director: (name) => `Las MagicBox de ${name}: cuáles están funcionando, quién es responsable de cada una y cuáles necesitan seguimiento.`,
      institutionAdmin: (name) => `Las MagicBox de ${name}. Desde acá podés cambiar su responsable, su ubicación y su estado.`,
    },
    actions: { focus: "Ver foco", active: "Foco activo", filter: "Filtrar", viewAll: "Ver todos" },
    filters: {
      searchPlaceholder: "Filtrar por deviceId, nombre, Home, institución o responsable",
      scopeAll: "Todos los alcances",
      scopeHome: "Solo Home",
      scopeInstitution: "Solo institución",
      allInstitutions: "Todas las instituciones",
      accessAll: "Todos los accesos",
      accessOwned: "Mis dispositivos",
      accessInstitution: "Institución visible",
      accessShared: "Compartidos",
      accessUnresolved: "Sin asociación resuelta",
      clearFilters: "Limpiar filtros",
      clearUserFilter: "Quitar filtro de usuario",
    },
    chips: { activeInstitution: (name) => `Institución activa: ${name}`, filteredUser: (name) => `Usuario filtrado: ${name}`, overview: "Vista general", clear: "Limpiar" },
    accessPanel: { title: "Acceso disponible", hint: "Filtrá por relación de acceso para entender por qué aparece cada dispositivo.", results: (count) => `${count} resultados` },
    summaries: { devices: "Dispositivos", home: "Home", institution: "Institución", online: "En línea", withActivity: "Con actividad", withoutSync: "Sin sincronizar", withoutOwner: "Sin responsable", review: "Conviene revisar", withOwner: "Con responsable", withMetadata: "Con metadata" },
    results: { title: "Resultados", summary: (filtered, total) => `${filtered} de ${total} dispositivos con el recorte actual.` },
    focus: { title: "Enfocar revisión", hint: "Recortá el parque por señales blandas antes de abrir el detalle.", clear: "Limpiar foco" },
    list: {
      title: "Parque de dispositivos",
      descriptionDefault: "Elegí una MagicBox para ver su detalle y editar su ubicación, responsable y estado.",
      descriptionTeacher: "Seleccioná un dispositivo para entender por qué lo ves, si tuvo actividad reciente y qué conviene revisar antes de usarlo en aula.",
      descriptionDirector: "Seleccioná un dispositivo para revisar ownership, actividad y señales de seguimiento antes de coordinar con soporte o con el equipo docente.",
    },
    table: {
      name: "Nombre", scope: "Alcance", location: "Ubicación", owner: "Responsable", access: "Acceso", state: "Estado", empty: "No hay dispositivos para mostrar.",
      home: "Home", institution: "Institución", noOwner: "sin responsable", syncsGames: (syncs, games) => `${syncs} syncs, ${games} partidas`,
    },
    detail: {
      titleDefault: "Detalle y edición", titleTeacher: "Detalle operativo para aula", titleDirector: "Detalle de coordinación",
      descriptionDefault: "Revisá el contexto visible del dispositivo y editá los datos operativos básicos desde el mismo panel.",
      descriptionTeacher: "Para docente, este panel resume ownership, actividad visible y señales de revisión para decidir rápido qué dispositivo conviene usar o escalar.",
      descriptionDirector: "Para dirección, este panel resume señales de seguimiento y si el dispositivo parece estable o necesita coordinación.",
      selectDevice: "Elegí un dispositivo para revisar y editar su contexto operativo.",
      visibleActivity: "actividad visible", noVisibleActivity: "sin actividad visible", hasVisibleSync: "envió partidas", noVisibleSync: "todavía no envió partidas", readyForClassroom: "listo para aula", reviewRecommended: "conviene revisar", stable: "estable para coordinar", needsFollowUp: "requiere seguimiento",
      visibleSyncs: (count) => `Envíos de partidas: ${count}`, visibleGames: (count) => `Partidas visibles: ${count}`, lastVisibleSync: (value) => `Último envío: ${value}`,
      contextOwner: "responsable directo", contextInstitution: "institución visible", contextMissing: "falta asociación", contextShared: "acceso compartido", context: (value) => `Contexto: ${value}`,
      noOwner: "Sin responsable", noFirmware: "Sin firmware", deleteDevice: "Eliminar dispositivo", deleteError: (message) => `No pude eliminar el dispositivo. ${message}`,
      removeSelection: "Quitar selección", quickLinks: "Cruces rápidos", quickLinksHint: (name) => `Abrí las partidas y los envíos de ${name} ya filtrados.`, gamesLink: "Ver partidas del dispositivo", syncsLink: "Ver envíos de esta caja",
      whatToCheckFirst: "Qué mirar primero", coordinationSignals: "Señales de coordinación", teacherOk: "No vemos nada que revisar. Si además envió partidas hace poco, está lista para la jornada.", directorOk: "No vemos nada que revisar: esta caja está funcionando con normalidad.",
    },
    editor: {
      noSelectedDevice: "No hay dispositivo seleccionado.", updated: "Dispositivo actualizado correctamente.", noSelectedDeviceError: "Seleccioná un dispositivo primero.", noPermission: "Tu acceso actual no permite editar dispositivos.", nameRequired: "El nombre es obligatorio.", institutionRequired: "Elegí una institución para el dispositivo.",
      currentLocation: (value) => `Ubicación actual: ${value}`, updatedAt: (value) => `Actualizado: ${value}`, currentOwner: (value) => `Owner actual: ${value}`, currentFirmware: (value) => `Firmware actual: ${value}`,
      contextVisible: "Contexto visible", name: "Nombre", scope: "Alcance", institution: "Institución", owner: "Responsable", status: "Status", firmware: "Firmware",
      selectInstitution: "Seleccionar institución", noOwner: "Sin owner", statusPlaceholder: "online, offline, active...", institutionLockHint: "Tu vista está anclada a una única institución, así que no podés mover este dispositivo a Home desde aquí.", readOnlyHint: "Tu acceso actual es de solo lectura para dispositivos.",
      homeHint: "Home es válido. El dispositivo queda sin centro educativo asociado.", institutionHint: "En modo institución, el dispositivo debe quedar asociado a un centro concreto.", saving: "Guardando...", saveChanges: "Guardar cambios", editingBlocked: "Edición bloqueada", visibleMetadata: "Metadata visible",
      noStatus: "Sin status", homeLocation: "Home", homeLocationLong: "Home, sin centro educativo asociado", noFirmware: "sin firmware",
    },
  },
  en: {
    eyebrow: { default: "Operations", teacher: "Teacher", director: "Director", institutionAdmin: "Institution admin" },
    title: "Devices",
    description: {
      default: "Every MagicBox you can access: where each one is, who is responsible for it, and whether it is sending games.",
      teacher: "The MagicBox you use in your classes: which ones are ready and which ones to check before the school day.",
      director: (name) => `The MagicBox at ${name}: which ones are working, who is responsible for each, and which need follow-up.`,
      institutionAdmin: (name) => `The MagicBox at ${name}. From here you can change their responsible person, location, and status.`,
    },
    actions: { focus: "View focus", active: "Active focus", filter: "Filter", viewAll: "View all" },
    filters: {
      searchPlaceholder: "Filter by deviceId, name, Home, institution, or owner",
      scopeAll: "All scopes", scopeHome: "Home only", scopeInstitution: "Institution only", allInstitutions: "All institutions",
      accessAll: "All access", accessOwned: "My devices", accessInstitution: "Institution-visible", accessShared: "Shared", accessUnresolved: "Unresolved association",
      clearFilters: "Clear filters", clearUserFilter: "Clear user filter",
    },
    chips: { activeInstitution: (name) => `Active institution: ${name}`, filteredUser: (name) => `Filtered user: ${name}`, overview: "Overview", clear: "Clear" },
    accessPanel: { title: "Available access", hint: "Filter by access relation to understand why each device appears.", results: (count) => `${count} results` },
    summaries: { devices: "Devices", home: "Home", institution: "Institution", online: "Online", withActivity: "With activity", withoutSync: "Never synced", withoutOwner: "Without owner", review: "Needs review", withOwner: "With owner", withMetadata: "With metadata" },
    results: { title: "Results", summary: (filtered, total) => `${filtered} of ${total} devices match the current view.` },
    focus: { title: "Focus review", hint: "Trim the fleet by soft signals before opening details.", clear: "Clear focus" },
    list: {
      title: "Device fleet",
      descriptionDefault: "Pick a MagicBox to see its details and edit its location, responsible person, and status.",
      descriptionTeacher: "Select a device to understand why you can see it, whether it had recent activity, and what should be reviewed before using it in class.",
      descriptionDirector: "Select a device to review ownership, activity, and follow-up signals before coordinating with support or the teaching team.",
    },
    table: { name: "Name", scope: "Scope", location: "Location", owner: "Owner", access: "Access", state: "State", empty: "No devices to show.", home: "Home", institution: "Institution", noOwner: "no owner", syncsGames: (syncs, games) => `${syncs} syncs, ${games} games` },
    detail: {
      titleDefault: "Detail and editing", titleTeacher: "Operational classroom detail", titleDirector: "Coordination detail",
      descriptionDefault: "Review the device's visible context and edit its basic operational data from the same panel.", descriptionTeacher: "For teachers, this panel summarizes ownership, visible activity, and review signals to decide quickly which device to use or escalate.", descriptionDirector: "For directors, this panel summarizes follow-up signals and whether the device looks stable or needs coordination.", selectDevice: "Choose a device to review and edit its operational context.", visibleActivity: "visible activity", noVisibleActivity: "no visible activity", hasVisibleSync: "with visible sync", noVisibleSync: "without visible sync", readyForClassroom: "ready for classroom", reviewRecommended: "worth reviewing", stable: "stable for coordination", needsFollowUp: "needs follow-up", visibleSyncs: (count) => `Visible syncs: ${count}`, visibleGames: (count) => `Visible games: ${count}`, lastVisibleSync: (value) => `Last visible sync: ${value}`, contextOwner: "direct owner", contextInstitution: "institution-visible", contextMissing: "missing association", contextShared: "shared access", context: (value) => `Context: ${value}`, noOwner: "No owner", noFirmware: "No firmware", deleteDevice: "Delete device", deleteError: (message) => `Couldn't delete the device. ${message}`, removeSelection: "Clear selection", quickLinks: "Quick links", quickLinksHint: (name) => `Open games and syncs already filtered by ${name} to follow activity without rebuilding the search.`, gamesLink: "View device games", syncsLink: "View device syncs", whatToCheckFirst: "What to check first", coordinationSignals: "Coordination signals", teacherOk: "No strong soft signal appears. If it also responded in the latest visible sync, it should be ready for the day.", directorOk: "No strong soft signals appear. From the director view, this device looks stable for normal follow-up without immediate escalation.",
    },
    editor: {
      noSelectedDevice: "No device selected.", updated: "Device updated successfully.", noSelectedDeviceError: "Select a device first.", noPermission: "Your current access does not allow editing devices.", nameRequired: "Name is required.", institutionRequired: "Choose an institution for the device.",
      currentLocation: (value) => `Current location: ${value}`, updatedAt: (value) => `Updated: ${value}`, currentOwner: (value) => `Current owner: ${value}`, currentFirmware: (value) => `Current firmware: ${value}`,
      contextVisible: "Visible context", name: "Name", scope: "Scope", institution: "Institution", owner: "Owner", status: "Status", firmware: "Firmware",
      selectInstitution: "Select institution", noOwner: "No owner", statusPlaceholder: "online, offline, active...", institutionLockHint: "Your view is locked to a single institution, so you can't move this device to Home from here.", readOnlyHint: "Your current access is read-only for devices.",
      homeHint: "Home is valid. The device remains without an associated educational center.", institutionHint: "In institution mode, the device must remain linked to a specific center.", saving: "Saving...", saveChanges: "Save changes", editingBlocked: "Editing blocked", visibleMetadata: "Visible metadata",
      noStatus: "No status", homeLocation: "Home", homeLocationLong: "Home, no associated educational center", noFirmware: "no firmware",
    },
  },
  pt: {
    eyebrow: { default: "Operação", teacher: "Docente", director: "Direção", institutionAdmin: "Admin. institucional" },
    title: "Dispositivos",
    description: {
      default: "Todas as MagicBox às quais você tem acesso: onde está cada uma, quem é responsável e se está enviando partidas.",
      teacher: "As MagicBox que você usa nas suas aulas: quais estão prontas e quais convém revisar antes da jornada.",
      director: (name) => `As MagicBox de ${name}: quais estão funcionando, quem é responsável por cada uma e quais precisam de acompanhamento.`,
      institutionAdmin: (name) => `As MagicBox de ${name}. Daqui você pode mudar o responsável, a localização e o estado.`,
    },
    actions: { focus: "Ver foco", active: "Foco ativo", filter: "Filtrar", viewAll: "Ver todos" },
    filters: {
      searchPlaceholder: "Filtrar por deviceId, nome, Home, instituição ou responsável",
      scopeAll: "Todos os escopos", scopeHome: "Só Home", scopeInstitution: "Só instituição", allInstitutions: "Todas as instituições",
      accessAll: "Todos os acessos", accessOwned: "Meus dispositivos", accessInstitution: "Instituição visível", accessShared: "Compartilhados", accessUnresolved: "Sem associação resolvida",
      clearFilters: "Limpar filtros", clearUserFilter: "Remover filtro de usuário",
    },
    chips: { activeInstitution: (name) => `Instituição ativa: ${name}`, filteredUser: (name) => `Usuário filtrado: ${name}`, overview: "Visão geral", clear: "Limpar" },
    accessPanel: { title: "Acesso disponível", hint: "Filtre por relação de acesso para entender por que cada dispositivo aparece.", results: (count) => `${count} resultados` },
    summaries: { devices: "Dispositivos", home: "Home", institution: "Instituição", online: "On-line", withActivity: "Com atividade", withoutSync: "Sem sincronizar", withoutOwner: "Sem responsável", review: "Convém revisar", withOwner: "Com responsável", withMetadata: "Com metadata" },
    results: { title: "Resultados", summary: (filtered, total) => `${filtered} de ${total} dispositivos com o recorte atual.` },
    focus: { title: "Focar revisão", hint: "Recorte o parque por sinais suaves antes de abrir o detalhe.", clear: "Limpar foco" },
    list: {
      title: "Parque de dispositivos",
      descriptionDefault: "Escolha uma MagicBox para ver o detalhe e editar localização, responsável e estado.",
      descriptionTeacher: "Selecione um dispositivo para entender por que você o vê, se teve atividade recente e o que convém revisar antes de usá-lo em sala.",
      descriptionDirector: "Selecione um dispositivo para revisar ownership, atividade e sinais de acompanhamento antes de coordenar com suporte ou com a equipe docente.",
    },
    table: { name: "Nome", scope: "Escopo", location: "Localização", owner: "Responsável", access: "Acesso", state: "Estado", empty: "Não há dispositivos para mostrar.", home: "Home", institution: "Instituição", noOwner: "sem responsável", syncsGames: (syncs, games) => `${syncs} syncs, ${games} partidas` },
    detail: {
      titleDefault: "Detalhe e edição", titleTeacher: "Detalhe operacional para sala", titleDirector: "Detalhe de coordenação",
      descriptionDefault: "Revise o contexto visível do dispositivo e edite os dados operacionais básicos no mesmo painel.", descriptionTeacher: "Para docentes, este painel resume ownership, atividade visível e sinais de revisão para decidir rapidamente qual dispositivo usar ou escalar.", descriptionDirector: "Para direção, este painel resume sinais de acompanhamento e se o dispositivo parece estável ou precisa de coordenação.", selectDevice: "Escolha um dispositivo para revisar e editar seu contexto operacional.", visibleActivity: "atividade visível", noVisibleActivity: "sem atividade visível", hasVisibleSync: "com sync visível", noVisibleSync: "sem sync visível", readyForClassroom: "pronto para sala", reviewRecommended: "convém revisar", stable: "estável para coordenar", needsFollowUp: "requer acompanhamento", visibleSyncs: (count) => `Syncs visíveis: ${count}`, visibleGames: (count) => `Partidas visíveis: ${count}`, lastVisibleSync: (value) => `Última sync visível: ${value}`, contextOwner: "owner direto", contextInstitution: "instituição visível", contextMissing: "falta associação", contextShared: "acesso compartilhado", context: (value) => `Contexto: ${value}`, noOwner: "Sem responsável", noFirmware: "Sem firmware", deleteDevice: "Excluir dispositivo", deleteError: (message) => `Não consegui excluir o dispositivo. ${message}`, removeSelection: "Remover seleção", quickLinks: "Links rápidos", quickLinksHint: (name) => `Abra partidas e syncs já filtradas por ${name} para acompanhar a atividade sem refazer a busca.`, gamesLink: "Ver partidas do dispositivo", syncsLink: "Ver syncs do dispositivo", whatToCheckFirst: "O que olhar primeiro", coordinationSignals: "Sinais de coordenação", teacherOk: "Não vemos nada para revisar. Se também enviou partidas há pouco, está pronta para a jornada.", directorOk: "Não aparecem sinais suaves fortes. Da visão de direção, este dispositivo parece estável para acompanhamento normal sem escalonamento imediato.",
    },
    editor: {
      noSelectedDevice: "Nenhum dispositivo selecionado.", updated: "Dispositivo atualizado com sucesso.", noSelectedDeviceError: "Selecione um dispositivo primeiro.", noPermission: "Seu acesso atual não permite editar dispositivos.", nameRequired: "O nome é obrigatório.", institutionRequired: "Escolha uma instituição para o dispositivo.",
      currentLocation: (value) => `Localização atual: ${value}`, updatedAt: (value) => `Atualizado: ${value}`, currentOwner: (value) => `Owner atual: ${value}`, currentFirmware: (value) => `Firmware atual: ${value}`,
      contextVisible: "Contexto visível", name: "Nome", scope: "Escopo", institution: "Instituição", owner: "Responsável", status: "Status", firmware: "Firmware",
      selectInstitution: "Selecionar instituição", noOwner: "Sem owner", statusPlaceholder: "online, offline, active...", institutionLockHint: "Sua visão está presa a uma única instituição, então você não pode mover este dispositivo para Home daqui.", readOnlyHint: "Seu acesso atual é somente leitura para dispositivos.",
      homeHint: "Home é válido. O dispositivo fica sem centro educacional associado.", institutionHint: "No modo instituição, o dispositivo deve ficar associado a um centro específico.", saving: "Salvando...", saveChanges: "Salvar alterações", editingBlocked: "Edição bloqueada", visibleMetadata: "Metadata visível",
      noStatus: "Sem status", homeLocation: "Home", homeLocationLong: "Home, sem centro educacional associado", noFirmware: "sem firmware",
    },
  },
};

type DeviceFormState = {
  name: string;
  assignmentScope: "home" | "institution";
  educationalCenterId: string;
  ownerUserId: string;
  firmwareVersion: string;
  status: string;
};

const devicesListText: Record<AppLanguage, {
  boxes: string; split: (inst: number, home: number) => string; noSync: string; noSyncHint: string; search: string;
  type: string; typeAll: string; typeInstitution: string; typeHome: string; homeHint: string; noInstitution: string;
  focus: string; focusAll: string; focusReview: string; noun: string;
  games: (n: number) => string; syncs: (n: number) => string;
  cols: { box: string; where: string; activity: string };
  access: { owned: string; institution: string; shared: string; unresolved: string };
}> = {
  es: {
    boxes: "Cajas", split: (i, h) => `${i} en instituciones · ${h} en hogares`, noSync: "Sin sincronizar", noSyncHint: "Nunca enviaron partidas",
    search: "Buscar por nombre, código, institución o responsable",
    type: "Tipo", typeAll: "Todas", typeInstitution: "Institución", typeHome: "Hogar", homeHint: "Uso familiar", noInstitution: "Sin institución",
    focus: "Ver", focusAll: "Todas las cajas", focusReview: "Para revisar", noun: "cajas",
    games: (n) => (n === 1 ? "1 partida" : `${n} partidas`), syncs: (n) => (n === 1 ? "1 envío" : `${n} envíos`),
    cols: { box: "Caja", where: "Dónde está", activity: "Actividad" },
    access: { owned: "Mis cajas", institution: "Mi institución", shared: "Compartidas", unresolved: "Sin asignar" },
  },
  en: {
    boxes: "Boxes", split: (i, h) => `${i} in institutions · ${h} at home`, noSync: "Never synced", noSyncHint: "No games sent yet",
    search: "Search by name, code, institution, or owner",
    type: "Type", typeAll: "All", typeInstitution: "Institution", typeHome: "Home", homeHint: "Family use", noInstitution: "No institution",
    focus: "Show", focusAll: "All boxes", focusReview: "To review", noun: "boxes",
    games: (n) => (n === 1 ? "1 game" : `${n} games`), syncs: (n) => (n === 1 ? "1 sync" : `${n} syncs`),
    cols: { box: "Box", where: "Where it is", activity: "Activity" },
    access: { owned: "My boxes", institution: "My institution", shared: "Shared", unresolved: "Unassigned" },
  },
  pt: {
    boxes: "Caixas", split: (i, h) => `${i} em instituições · ${h} em casas`, noSync: "Sem sincronizar", noSyncHint: "Nunca enviaram partidas",
    search: "Buscar por nome, código, instituição ou responsável",
    type: "Tipo", typeAll: "Todas", typeInstitution: "Instituição", typeHome: "Casa", homeHint: "Uso familiar", noInstitution: "Sem instituição",
    focus: "Ver", focusAll: "Todas as caixas", focusReview: "Para revisar", noun: "caixas",
    games: (n) => (n === 1 ? "1 partida" : `${n} partidas`), syncs: (n) => (n === 1 ? "1 envio" : `${n} envios`),
    cols: { box: "Caixa", where: "Onde está", activity: "Atividade" },
    access: { owned: "Minhas caixas", institution: "Minha instituição", shared: "Compartilhadas", unresolved: "Sem atribuição" },
  },
};

/** Una caja tiene responsable si figura su usuario, nombre o correo. */
export function hasDeviceOwner(device: { ownerUserId?: string | null; ownerUserName?: string | null; ownerUserEmail?: string | null }) {
  return Boolean(device.ownerUserId || device.ownerUserName || device.ownerUserEmail);
}

export function statusLabel(status?: string | null, fallback = "sin estado") {
  if (!status) return fallback;
  return status.replaceAll("_", " ");
}

export function scopeBadge(device: { assignmentScope: "home" | "institution"; educationalCenterName?: string | null }) {
  if (device.assignmentScope === "home") return <Badge variant="secondary">Home</Badge>;
  return <Badge variant="outline">{device.educationalCenterName || "Institución"}</Badge>;
}

export function locationLabel(device: {
  assignmentScope: "home" | "institution";
  educationalCenterName?: string | null;
  educationalCenterId?: string | null;
}) {
  if (device.assignmentScope === "home") return "Home";
  return device.educationalCenterName || device.educationalCenterId || "Institución";
}

export function buildDeviceRelationHref(pathname: string, device: Pick<DeviceRecord, "id" | "deviceId" | "name">) {
  const params = new URLSearchParams();
  params.set("bleDeviceId", device.id);
  params.set("deviceId", device.deviceId);
  params.set("deviceName", device.name);
  return `${pathname}?${params.toString()}`;
}

function buildFormState(device: DeviceRecord | null, scopedInstitutionId?: string | null): DeviceFormState {
  if (!device) {
    return {
      name: "",
      assignmentScope: scopedInstitutionId ? "institution" : "home",
      educationalCenterId: scopedInstitutionId || "",
      ownerUserId: "",
      firmwareVersion: "",
      status: "",
    };
  }

  return {
    name: device.name,
    assignmentScope: device.assignmentScope,
    educationalCenterId: device.educationalCenterId || scopedInstitutionId || "",
    ownerUserId: device.ownerUserId || "",
    firmwareVersion: device.firmwareVersion || "",
    status: device.status || "",
  };
}

function getDeviceInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("") || "DV";
}

export function DeviceAvatar({
  device,
  className,
}: {
  device: Pick<DeviceRecord, "name" | "assignmentScope">;
  className?: string;
}) {
  const Icon = device.assignmentScope === "home" ? Home : Smartphone;

  return (
    <div className={cn("flex shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-white text-primary", className)}>
      <div className="flex flex-col items-center justify-center leading-none">
        <Icon className="size-4" />
        <span className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-primary/80">{getDeviceInitials(device.name)}</span>
      </div>
    </div>
  );
}

export function DeviceEditorPanel({
  selectedDevice,
  scopedInstitutionId,
  institutions,
  users,
  token,
  canUpdateDevices,
  onUpdated,
}: {
  selectedDevice: DeviceRecord & { relatedSyncCount: number };
  scopedInstitutionId?: string | null;
  institutions: Array<{ id: string; name: string }>;
  users: Array<{ id: string; fullName: string; email: string; educationalCenterId?: string | null }>;
  token?: string;
  canUpdateDevices: boolean;
  onUpdated: (deviceId: string) => void;
}) {
  const { language } = useLanguage();
  const t = devicesMessages[language];
  const { notify } = useNotifications();
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState<DeviceFormState>(() => buildFormState(selectedDevice, scopedInstitutionId));
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  function showFeedback(nextFeedback: { tone: "error" | "success"; text: string }) {
    setFeedback(nextFeedback);
    notify({
      tone: nextFeedback.tone,
      message: nextFeedback.text,
    });
  }

  const assignmentLockedToInstitution = Boolean(scopedInstitutionId);
  const deviceContextBadges = [
    selectedDevice.assignmentScope === "home" ? t.editor.homeLocation : locationLabel(selectedDevice),
    selectedDevice.ownerUserName || selectedDevice.ownerUserEmail || t.detail.noOwner,
    selectedDevice.firmwareVersion || t.detail.noFirmware,
    statusLabel(selectedDevice.status, t.editor.noStatus),
  ];

  const availableOwners = useMemo(() => {
    if (formState.assignmentScope === "home") return users;
    if (!formState.educationalCenterId) return users;
    return users.filter((user) => !user.educationalCenterId || user.educationalCenterId === formState.educationalCenterId);
  }, [formState.assignmentScope, formState.educationalCenterId, users]);

  const updateDeviceMutation = useMutation({
    mutationFn: async (payload: UpdateDevicePayload) => {
      if (!token || !selectedDevice) throw new Error(t.editor.noSelectedDevice);
      return updateDevice(token, selectedDevice.id, payload);
    },
    onSuccess: async (updatedDevice) => {
      showFeedback({ tone: "success", text: t.editor.updated });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["devices"] }),
        queryClient.invalidateQueries({ queryKey: ["institutions"] }),
      ]);
      onUpdated(updatedDevice.id);
    },
    onError: (error) => {
      showFeedback({ tone: "error", text: getErrorMessage(error) });
    },
  });

  const handleFieldChange = <K extends keyof DeviceFormState>(key: K, value: DeviceFormState[K]) => {
    setFormState((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async () => {
    if (!selectedDevice) {
      showFeedback({ tone: "error", text: t.editor.noSelectedDeviceError });
      return;
    }

    if (!canUpdateDevices) {
      showFeedback({ tone: "error", text: t.editor.noPermission });
      return;
    }

    if (!formState.name.trim()) {
      showFeedback({ tone: "error", text: t.editor.nameRequired });
      return;
    }

    if (formState.assignmentScope === "institution" && !formState.educationalCenterId) {
      showFeedback({ tone: "error", text: t.editor.institutionRequired });
      return;
    }

    await updateDeviceMutation.mutateAsync({
      name: formState.name.trim(),
      educationalCenterId: formState.assignmentScope === "home" ? null : formState.educationalCenterId,
      ownerUserId: formState.ownerUserId || null,
      firmwareVersion: formState.firmwareVersion || null,
      status: formState.status || null,
    });
  };

  return (
    <>
      <div className="rounded-2xl bg-background/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <DeviceAvatar device={selectedDevice} className="size-14" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{selectedDevice.name}</p>
              <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{selectedDevice.deviceId}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {scopeBadge(selectedDevice)}
            <Badge variant={selectedDevice.status ? "secondary" : "outline"}>{statusLabel(selectedDevice.status, t.editor.noStatus)}</Badge>
            <Badge variant={selectedDevice.relatedSyncCount > 0 ? "secondary" : "outline"}>
              {selectedDevice.relatedSyncCount > 0 ? t.detail.hasVisibleSync : t.detail.noVisibleSync}
            </Badge>
          </div>
        </div>
        <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
          <p>{t.editor.currentLocation(selectedDevice.assignmentScope === "home" ? t.editor.homeLocationLong : locationLabel(selectedDevice))}</p>
          <p>{t.editor.updatedAt(formatDateTime(selectedDevice.updatedAt))}</p>
          <p>{t.editor.currentOwner(selectedDevice.ownerUserName || selectedDevice.ownerUserEmail || t.editor.noOwner)}</p>
          <p>{t.editor.currentFirmware(selectedDevice.firmwareVersion || t.editor.noFirmware)}</p>
        </div>
      </div>

      {feedback ? (
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm",
            feedback.tone === "error" ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-700",
          )}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="rounded-2xl border border-border/70 bg-white/80 p-4">
        <p className="text-sm font-medium text-foreground">{t.editor.contextVisible}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {deviceContextBadges.map((badge) => (
            <Badge key={badge} variant="outline">{badge}</Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground">{t.editor.name}</label>
          <Input value={formState.name} onChange={(event) => handleFieldChange("name", event.target.value)} disabled={!canUpdateDevices} />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">{t.editor.scope}</label>
          <select
            value={formState.assignmentScope}
            onChange={(event) => handleFieldChange("assignmentScope", event.target.value as "home" | "institution")}
            disabled={assignmentLockedToInstitution || !canUpdateDevices}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="home">{t.editor.homeLocation}</option>
            <option value="institution">{t.editor.institution}</option>
          </select>
          {assignmentLockedToInstitution ? (
            <p className="text-xs text-muted-foreground">{t.editor.institutionLockHint}</p>
          ) : !canUpdateDevices ? (
            <p className="text-xs text-muted-foreground">{t.editor.readOnlyHint}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">{t.editor.institution}</label>
          <select
            value={formState.educationalCenterId}
            onChange={(event) => handleFieldChange("educationalCenterId", event.target.value)}
            disabled={formState.assignmentScope === "home" || !canUpdateDevices}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t.editor.selectInstitution}</option>
            {institutions.map((institution) => (
              <option key={institution.id} value={institution.id}>
                {institution.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">{t.editor.owner}</label>
          <select
            value={formState.ownerUserId}
            onChange={(event) => handleFieldChange("ownerUserId", event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            disabled={!canUpdateDevices}
          >
            <option value="">{t.editor.noOwner}</option>
            {availableOwners.map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName} · {user.email}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">{t.editor.status}</label>
          <Input value={formState.status} onChange={(event) => handleFieldChange("status", event.target.value)} placeholder={t.editor.statusPlaceholder} disabled={!canUpdateDevices} />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground">{t.editor.firmware}</label>
          <Input value={formState.firmwareVersion} onChange={(event) => handleFieldChange("firmwareVersion", event.target.value)} placeholder="V2.2" disabled={!canUpdateDevices} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
        <div>
          {formState.assignmentScope === "home" ? t.editor.homeHint : t.editor.institutionHint}
        </div>
        <Button onClick={handleSubmit} disabled={updateDeviceMutation.isPending || !canUpdateDevices}>
          {updateDeviceMutation.isPending ? t.editor.saving : canUpdateDevices ? t.editor.saveChanges : t.editor.editingBlocked}
        </Button>
      </div>

      <div>
        <p className="text-sm font-medium text-foreground">{t.editor.visibleMetadata}</p>
        <div className="mt-3 max-h-[280px] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100">
          <pre className="overflow-x-auto whitespace-pre-wrap">{JSON.stringify(selectedDevice.deviceMetadata || {}, null, 2)}</pre>
        </div>
      </div>
    </>
  );
}

export function DevicesTable() {
  const { language } = useLanguage();
  const t = devicesMessages[language];
  const { tokens, user: currentUser } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q")?.trim() || "");
  const [institutionFilter, setInstitutionFilter] = useState(() => searchParams.get("institutionId") || "all");
  const [scopeFilter, setScopeFilter] = useState<"all" | "home" | "institution">(() => {
    const value = searchParams.get("scope");
    return value === "home" || value === "institution" ? value : "all";
  });
  const [focusFilter, setFocusFilter] = useState<DeviceFocusFilter>(() => {
    const value = searchParams.get("focus");
    const allowedValues: DeviceFocusFilter[] = ["all", "review", "no_owner", "with_owner", "no_status", "no_metadata", "with_metadata", "online", "with_activity", "without_sync"];
    return allowedValues.includes((value || "all") as DeviceFocusFilter) ? ((value || "all") as DeviceFocusFilter) : "all";
  });
  const [accessFilter, setAccessFilter] = useState<"all" | "owned" | "institution" | "shared" | "unresolved">(() => {
    const value = searchParams.get("access");
    return value === "owned" || value === "institution" || value === "shared" || value === "unresolved" ? value : "all";
  });
  const DL = devicesListText[language];
  // Al cambiar un filtro, la pantalla baja a los resultados.
  const resultsRef = useRevealOnChange<HTMLDivElement>([institutionFilter, scopeFilter, focusFilter, accessFilter]);
  const linkedOwnerUserId = searchParams.get("ownerUserId")?.trim() || "";
  const linkedOwnerUserName = searchParams.get("ownerUserName")?.trim() || "";

  const devicesQuery = useDevices(tokens?.accessToken);
  const institutionsQuery = useInstitutions(tokens?.accessToken);
  const gamesQuery = useGames(tokens?.accessToken);
  const syncsQuery = useSyncSessions(tokens?.accessToken);

  const devices = useMemo(() => devicesQuery.data?.data || [], [devicesQuery.data]);
  const institutions = useMemo(() => institutionsQuery.data?.data || [], [institutionsQuery.data]);
  const games = useMemo(() => gamesQuery.data?.data || [], [gamesQuery.data]);
  const syncs = useMemo(() => syncsQuery.data?.data || [], [syncsQuery.data]);

  const scopedInstitutionId = institutions.length === 1 ? institutions[0]?.id || null : null;
  const scopedInstitutionName = scopedInstitutionId ? institutions[0]?.name || scopedInstitutionId : null;
  const isInstitutionScopedView = Boolean(scopedInstitutionId && currentUser?.educationalCenterId === scopedInstitutionId);

  const currentUserEmail = (currentUser?.email || "").trim().toLowerCase();
  const isTeacherView = currentUser?.roles.includes("teacher") || false;
  const isDirectorView = currentUser?.roles.includes("director") || false;

  const deviceRows = useMemo(() => {
    return devices.map((device) => {
      const relatedSyncs = syncs.filter(
        (sync) => sync.bleDeviceId === device.id || (sync.deviceId && sync.deviceId === device.deviceId),
      );
      const relatedGames = games.filter((game) => game.bleDeviceId === device.id);
      const isOwnedByCurrentUser = Boolean(
        (currentUser?.id && device.ownerUserId === currentUser.id)
        || (currentUserEmail && (device.ownerUserEmail || "").trim().toLowerCase() === currentUserEmail),
      );
      const isInstitutionVisible = Boolean(
        device.educationalCenterId
        && currentUser?.educationalCenterId
        && device.educationalCenterId === currentUser.educationalCenterId,
      );

      const accessRelation = isOwnedByCurrentUser
        ? t.filters.accessOwned.toLowerCase()
        : isInstitutionVisible
          ? t.filters.accessInstitution.toLowerCase()
          : device.ownerUserId || device.ownerUserEmail
            ? t.filters.accessShared.toLowerCase()
            : t.filters.accessUnresolved.toLowerCase();

      const lastSyncedAt = relatedSyncs
        .map((sync) => sync.syncedAt || sync.receivedAt || sync.startedAt || null)
        .filter(Boolean)
        .sort((a, b) => new Date(b as string).getTime() - new Date(a as string).getTime())[0] || null;

      const hasUnresolvedAssociation = !device.ownerUserId && !device.ownerUserEmail && device.assignmentScope === "institution";
      const hasOperationalActivity = relatedSyncs.length > 0 || relatedGames.length > 0;
      const reviewReasons = [
        !device.ownerUserId && !device.ownerUserEmail ? (language === "en" ? "no clear owner" : language === "pt" ? "sem responsável claro" : "sin responsable claro") : null,
        !device.status ? (language === "en" ? "no operational status" : language === "pt" ? "sem status operacional" : "sin status operativo") : null,
        Object.keys(device.deviceMetadata || {}).length === 0 ? (language === "en" ? "no visible metadata" : language === "pt" ? "sem metadata visível" : "sin metadata visible") : null,
        relatedSyncs.length === 0 ? t.detail.noVisibleSync : null,
      ].filter((value): value is string => Boolean(value));

      return {
        ...device,
        accessRelation,
        isOwnedByCurrentUser,
        isInstitutionVisible,
        hasUnresolvedAssociation,
        relatedSyncCount: relatedSyncs.length,
        relatedGameCount: relatedGames.length,
        lastSyncedAt,
        hasOperationalActivity,
        reviewReasons,
        isReadyForClassroom: Boolean(
          device.status &&
          !hasUnresolvedAssociation &&
          hasOperationalActivity,
        ),
      };
    });
  }, [currentUser, currentUserEmail, devices, games, language, syncs, t.detail.noVisibleSync, t.filters.accessInstitution, t.filters.accessOwned, t.filters.accessShared, t.filters.accessUnresolved]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const effectiveInstitutionFilter = institutionFilter === "all" && scopedInstitutionId ? scopedInstitutionId : institutionFilter;

    return deviceRows.filter((device) => {
      if (linkedOwnerUserId && device.ownerUserId !== linkedOwnerUserId) return false;
      if (scopeFilter !== "all" && device.assignmentScope !== scopeFilter) return false;
      if (
        effectiveInstitutionFilter !== "all" &&
        (device.assignmentScope !== "institution" || device.educationalCenterId !== effectiveInstitutionFilter)
      ) {
        return false;
      }
      if (accessFilter === "owned" && !device.isOwnedByCurrentUser) return false;
      if (accessFilter === "institution" && !device.isInstitutionVisible) return false;
      if (accessFilter === "shared" && device.accessRelation !== t.filters.accessShared.toLowerCase()) return false;
      if (accessFilter === "unresolved" && !device.hasUnresolvedAssociation) return false;
      const matchesFocus = (() => {
        switch (focusFilter) {
          case "review":
            return !hasDeviceOwner(device) || !device.status || Object.keys(device.deviceMetadata || {}).length === 0;
          case "no_owner":
            return !hasDeviceOwner(device);
          case "with_owner":
            return hasDeviceOwner(device);
          case "no_status":
            return !device.status;
          case "no_metadata":
            return Object.keys(device.deviceMetadata || {}).length === 0;
          case "with_metadata":
            return Object.keys(device.deviceMetadata || {}).length > 0;
          case "online":
            return (device.status || "").toLowerCase().includes("online") || (device.status || "").toLowerCase().includes("active");
          case "with_activity":
            return device.hasOperationalActivity;
          case "without_sync":
            return device.relatedSyncCount === 0;
          default:
            return true;
        }
      })();
      if (!matchesFocus) return false;
      if (!normalized) return true;

      return [
        device.deviceId,
        device.name,
        device.assignmentScope === "home" ? "home" : device.educationalCenterName,
        device.ownerUserName,
        device.ownerUserEmail,
        device.firmwareVersion,
        device.status,
        device.accessRelation,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized));
    });
  }, [accessFilter, deviceRows, focusFilter, institutionFilter, linkedOwnerUserId, query, scopeFilter, scopedInstitutionId, t.filters.accessShared]);

  function resetFilters() {
    setQuery("");
    setScopeFilter("all");
    setInstitutionFilter(scopedInstitutionId || "all");
    setFocusFilter("all");
    setAccessFilter("all");
  }

  const initialPageSize = (() => {
    const parsed = Number(searchParams.get("pageSize") || 10);
    return parsed === 20 || parsed === 50 ? parsed : 10;
  })() as PaginationPageSize;
  const initialPage = Math.max(1, Number(searchParams.get("page") || 1) || 1);

  const pagination = useListPagination(filtered, initialPageSize, initialPage);
  const currentOverviewState = useMemo(
    () => ({
      q: query.trim() || null,
      institutionId: institutionFilter !== "all" ? institutionFilter : scopedInstitutionId || null,
      scope: scopeFilter,
      access: accessFilter,
      focus: focusFilter,
      ownerUserId: linkedOwnerUserId || null,
      ownerUserName: linkedOwnerUserName || null,
      page: pagination.currentPage,
      pageSize: pagination.pageSize,
    }),
    [accessFilter, focusFilter, institutionFilter, linkedOwnerUserId, linkedOwnerUserName, pagination.currentPage, pagination.pageSize, query, scopeFilter, scopedInstitutionId],
  );

  const metrics = useMemo(() => {
    const onlineDevices = deviceRows.filter((device) => (device.status || "").toLowerCase().includes("online") || (device.status || "").toLowerCase().includes("active")).length;
    const homeDevices = deviceRows.filter((device) => device.assignmentScope === "home").length;
    const institutionDevices = deviceRows.filter((device) => device.assignmentScope === "institution").length;
    const devicesWithOwner = deviceRows.filter((device) => hasDeviceOwner(device)).length;
    const devicesWithMetadata = deviceRows.filter((device) => Object.keys(device.deviceMetadata || {}).length > 0).length;
    const devicesWithoutOwner = deviceRows.filter((device) => !hasDeviceOwner(device)).length;
    const devicesWithoutStatus = deviceRows.filter((device) => !device.status).length;
    const devicesWithoutMetadata = deviceRows.filter((device) => Object.keys(device.deviceMetadata || {}).length === 0).length;
    const reviewDevices = deviceRows.filter((device) => !hasDeviceOwner(device) || !device.status || Object.keys(device.deviceMetadata || {}).length === 0).length;

    return {
      total: deviceRows.length,
      onlineDevices,
      homeDevices,
      institutionDevices,
      devicesWithOwner,
      devicesWithMetadata,
      devicesWithoutOwner,
      devicesWithoutStatus,
      devicesWithoutMetadata,
      reviewDevices,
      ownedDevices: deviceRows.filter((device) => device.isOwnedByCurrentUser).length,
      institutionVisibleDevices: deviceRows.filter((device) => device.isInstitutionVisible).length,
      sharedDevices: deviceRows.filter((device) => device.accessRelation === t.filters.accessShared.toLowerCase()).length,
      unresolvedDevices: deviceRows.filter((device) => device.hasUnresolvedAssociation).length,
      devicesWithActivity: deviceRows.filter((device) => device.hasOperationalActivity).length,
      devicesWithoutSync: deviceRows.filter((device) => device.relatedSyncCount === 0).length,
    };
  }, [deviceRows, t.filters.accessShared]);

  const focusSegments = useMemo(
    () => [
      { key: "all" as const, label: language === "en" ? "All" : language === "pt" ? "Todos" : "Todos", count: metrics.total },
      { key: "review" as const, label: t.summaries.review, count: metrics.reviewDevices },
      { key: "no_owner" as const, label: t.summaries.withoutOwner, count: metrics.devicesWithoutOwner },
      { key: "with_owner" as const, label: t.summaries.withOwner, count: metrics.devicesWithOwner },
      { key: "no_status" as const, label: language === "en" ? "No status" : language === "pt" ? "Sem status" : "Sin status", count: metrics.devicesWithoutStatus },
      { key: "no_metadata" as const, label: language === "en" ? "No metadata" : language === "pt" ? "Sem metadata" : "Sin metadata", count: metrics.devicesWithoutMetadata },
      { key: "with_metadata" as const, label: t.summaries.withMetadata, count: metrics.devicesWithMetadata },
      { key: "online" as const, label: t.summaries.online, count: metrics.onlineDevices },
      { key: "with_activity" as const, label: t.summaries.withActivity, count: metrics.devicesWithActivity },
      { key: "without_sync" as const, label: t.summaries.withoutSync, count: metrics.devicesWithoutSync },
    ],
    [language, metrics.devicesWithActivity, metrics.devicesWithMetadata, metrics.devicesWithOwner, metrics.devicesWithoutMetadata, metrics.devicesWithoutOwner, metrics.devicesWithoutStatus, metrics.devicesWithoutSync, metrics.onlineDevices, metrics.reviewDevices, metrics.total, t.summaries.online, t.summaries.review, t.summaries.withActivity, t.summaries.withMetadata, t.summaries.withOwner, t.summaries.withoutOwner, t.summaries.withoutSync],
  );

  const accessSegments = useMemo(
    () => [
      { key: "all" as const, label: language === "en" ? "All" : language === "pt" ? "Todos" : "Todos", count: metrics.total },
      { key: "owned" as const, label: t.filters.accessOwned, count: metrics.ownedDevices },
      { key: "institution" as const, label: t.filters.accessInstitution, count: metrics.institutionVisibleDevices },
      { key: "shared" as const, label: t.filters.accessShared, count: metrics.sharedDevices },
      { key: "unresolved" as const, label: t.filters.accessUnresolved, count: metrics.unresolvedDevices },
    ],
    [language, metrics.institutionVisibleDevices, metrics.ownedDevices, metrics.sharedDevices, metrics.total, metrics.unresolvedDevices, t.filters.accessInstitution, t.filters.accessOwned, t.filters.accessShared, t.filters.accessUnresolved],
  );

  const activeFilterChips = useMemo(
    () => [
      query.trim() ? `${language === "en" ? "Search" : language === "pt" ? "Busca" : "Búsqueda"} · ${query.trim()}` : null,
      scopeFilter !== "all" ? `${t.editor.scope} · ${scopeFilter === "home" ? t.editor.homeLocation : t.editor.institution}` : null,
      institutionFilter !== "all" ? `${t.editor.institution} · ${institutions.find((institution) => institution.id === institutionFilter)?.name || institutionFilter}` : null,
      accessFilter !== "all" ? `${t.table.access} · ${accessSegments.find((segment) => segment.key === accessFilter)?.label || accessFilter}` : null,
      focusFilter !== "all" ? `${language === "en" ? "Focus" : language === "pt" ? "Foco" : "Enfoque"} · ${focusSegments.find((segment) => segment.key === focusFilter)?.label || focusFilter}` : null,
      linkedOwnerUserId ? `${language === "en" ? "User" : language === "pt" ? "Usuário" : "Usuario"} · ${linkedOwnerUserName || linkedOwnerUserId}` : null,
    ].filter((value): value is string => Boolean(value)),
    [accessFilter, accessSegments, focusFilter, focusSegments, institutionFilter, institutions, language, linkedOwnerUserId, linkedOwnerUserName, query, scopeFilter, t.editor.homeLocation, t.editor.institution, t.editor.scope, t.table.access],
  );

  const institutionFilterDisabled = Boolean(scopedInstitutionId) || scopeFilter === "home";

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={isTeacherView ? t.eyebrow.teacher : isDirectorView ? t.eyebrow.director : isInstitutionScopedView ? t.eyebrow.institutionAdmin : t.eyebrow.default}
        title={t.title}
        description={
          isTeacherView
            ? t.description.teacher
            : isDirectorView
            ? t.description.director(scopedInstitutionName || (language === "en" ? "the institution" : language === "pt" ? "a instituição" : "la institución"))
            : isInstitutionScopedView
            ? t.description.institutionAdmin(scopedInstitutionName || (language === "en" ? "the institution" : language === "pt" ? "a instituição" : "la institución"))
            : t.description.default
        }
        actions={
          <Link
            href="/syncs/cable"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_2px_8px_rgba(8,107,193,0.22)] hover:bg-primary/90"
          >
            <Cable className="size-4" />
            {language === "en" ? "Sync games by cable" : language === "pt" ? "Sincronizar partidas por cabo" : "Sincronizar partidas por cable"}
          </Link>
        }
      />

      {devicesQuery.isLoading ? (
        <StatGrid>{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[74px] rounded-2xl" />)}</StatGrid>
      ) : (
        <StatGrid>
          <StatTile label={DL.boxes} value={metrics.total} icon={Smartphone} hint={DL.split(metrics.institutionDevices, metrics.homeDevices)} onSelect={resetFilters} isActive={activeFilterChips.length === 0} />
          <StatTile label={t.summaries.online} value={metrics.onlineDevices} icon={Wifi} onSelect={() => setFocusFilter(focusFilter === "online" ? "all" : "online")} isActive={focusFilter === "online"} />
          <StatTile label={DL.noSync} value={metrics.devicesWithoutSync} icon={ShieldCheck} hint={DL.noSyncHint} onSelect={() => setFocusFilter(focusFilter === "without_sync" ? "all" : "without_sync")} isActive={focusFilter === "without_sync"} />
          <StatTile label={t.summaries.withoutOwner} value={metrics.devicesWithoutOwner} icon={UserRound} onSelect={() => setFocusFilter(focusFilter === "no_owner" ? "all" : "no_owner")} isActive={focusFilter === "no_owner"} />
        </StatGrid>
      )}

      <ListToolbar
        query={query}
        onQuery={setQuery}
        placeholder={DL.search}
        activeCount={activeFilterChips.length}
        onClear={() => {
          resetFilters();
          if (linkedOwnerUserId) router.push(pathname);
        }}
        extra={(scopedInstitutionName || linkedOwnerUserId) ? (
          <div className="flex flex-wrap gap-2">
            {scopedInstitutionName ? <Badge variant="outline">{t.chips.activeInstitution(scopedInstitutionName)}</Badge> : null}
            {linkedOwnerUserId ? <Badge variant="outline">{t.chips.filteredUser(linkedOwnerUserName || linkedOwnerUserId)}</Badge> : null}
          </div>
        ) : undefined}
      >
        <ToolbarSelect<"all" | "home" | "institution">
          label={DL.type}
          value={scopeFilter}
          onChange={setScopeFilter}
          options={[{ value: "all", label: DL.typeAll }, { value: "institution", label: DL.typeInstitution }, { value: "home", label: DL.typeHome }]}
        />
        <ToolbarSelect
          label={t.editor.institution}
          value={institutionFilter}
          onChange={setInstitutionFilter}
          disabled={institutionFilterDisabled}
          options={[{ value: "all", label: t.filters.allInstitutions }, ...institutions.map((institution) => ({ value: institution.id, label: institution.name }))]}
        />
        <ToolbarSelect<"all" | "owned" | "institution" | "shared" | "unresolved">
          label={t.table.access}
          value={accessFilter}
          onChange={setAccessFilter}
          options={[
            { value: "all", label: t.filters.accessAll },
            { value: "owned", label: DL.access.owned },
            { value: "institution", label: DL.access.institution },
            { value: "shared", label: DL.access.shared },
            { value: "unresolved", label: DL.access.unresolved },
          ]}
        />
        <ToolbarSelect<DeviceFocusFilter>
          label={DL.focus}
          value={focusFilter}
          onChange={setFocusFilter}
          options={[
            { value: "all", label: DL.focusAll },
            { value: "review", label: DL.focusReview },
            { value: "online", label: t.summaries.online },
            { value: "with_activity", label: t.summaries.withActivity },
            { value: "without_sync", label: DL.noSync },
            { value: "no_owner", label: t.summaries.withoutOwner },
            { value: "with_owner", label: t.summaries.withOwner },
          ]}
        />
      </ListToolbar>

      <div ref={resultsRef} className="scroll-mt-6">
        <ListCard
          title={t.list.title}
          count={resultsText(language, filtered.length, metrics.total, DL.noun)}
          footer={filtered.length > 0 ? (
            <ListPaginationControls
              pageSize={pagination.pageSize}
              setPageSize={pagination.setPageSize}
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              paginationStart={pagination.paginationStart}
              paginationEnd={pagination.paginationEnd}
              goToPreviousPage={pagination.goToPreviousPage}
              goToNextPage={pagination.goToNextPage}
            />
          ) : undefined}
        >
          {devicesQuery.isLoading ? (
            <div className="p-6">
              <Skeleton className="h-72 w-full rounded-xl" />
            </div>
          ) : devicesQuery.error ? (
            <div className="p-6 text-sm text-destructive">{getErrorMessage(devicesQuery.error)}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{DL.cols.box}</TableHead>
                  <TableHead>{DL.cols.where}</TableHead>
                  <TableHead>{t.table.owner}</TableHead>
                  <TableHead>{DL.cols.activity}</TableHead>
                  <TableHead>{t.table.state}</TableHead>
                  <TableHead>{t.table.access}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="p-0">
                      <ListEmptyState screen="devices" filtered={deviceRows.length > 0} onClearFilters={resetFilters} />
                    </TableCell>
                  </TableRow>
                ) : (
                  pagination.paginatedItems.map((device) => {
                    const status = deviceStatusView(device.status, language);
                    const access = accessView(device.accessRelation, language);
                    return (
                      <TableRow
                        key={device.id}
                        className="cursor-pointer"
                        onClick={() => router.push(buildDeviceDetailHref({ deviceRecordId: device.id, ...currentOverviewState }))}
                      >
                        <TableCell>
                          <NameCell
                            leading={<DeviceAvatar device={device} className="size-9" />}
                            title={device.name}
                            subtitle={<span className="font-mono text-[11px]">{device.deviceId}</span>}
                          />
                        </TableCell>
                        <TableCell className="max-w-[240px]">
                          {device.assignmentScope === "home" ? (
                            <NameCell title={DL.typeHome} subtitle={DL.homeHint} />
                          ) : (
                            <NameCell title={device.educationalCenterName || <Muted>{DL.noInstitution}</Muted>} subtitle={DL.typeInstitution} />
                          )}
                        </TableCell>
                        <TableCell className="max-w-[200px]">
                          {device.ownerUserName || device.ownerUserEmail ? (
                            <span className="block truncate">{device.ownerUserName || device.ownerUserEmail}</span>
                          ) : (
                            <Muted>{t.table.noOwner}</Muted>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="whitespace-nowrap font-medium tabular-nums">{DL.games(device.relatedGameCount)}</p>
                          <p className="whitespace-nowrap text-xs text-muted-foreground">{DL.syncs(device.relatedSyncCount)}</p>
                        </TableCell>
                        <TableCell>
                          <StatusPill tone={status.tone}>{status.label}</StatusPill>
                          {device.updatedAt ? <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">{formatListDate(device.updatedAt, language)}</p> : null}
                        </TableCell>
                        <TableCell>
                          <StatusPill tone={access.tone}>{access.label}</StatusPill>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </ListCard>
      </div>
    </div>
  );
}
