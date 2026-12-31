"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Globe, GraduationCap, Mail, MapPin, Phone, Search, ShieldCheck, Smartphone, Trash2, UserPlus, Users } from "lucide-react";
import { SectionHeader } from "@/components/section-header";
import { DeleteRecordDialog } from "@/components/delete-record-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListPaginationControls, useListPagination } from "@/components/ui/list-pagination-controls";
import { ListCard, ListToolbar, Muted, NameCell, StatGrid, StatTile, StatusPill, ToolbarSelect, resultsText } from "@/components/list-kit";
import { useNotifications } from "@/components/ui/notifications";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-context";
import { deleteClassGroup, useClassGroups } from "@/features/class-groups/api";
import { StudentImportPanel } from "@/features/class-groups/student-import-panel";
import { useDevices } from "@/features/devices/api";
import { useGames } from "@/features/games/api";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import {
  createInstitution,
  deleteInstitution,
  uploadInstitutionImage,
  updateInstitution,
  useInstitutionById,
  useInstitutions,
} from "@/features/institutions/api";
import type {
  CreateInstitutionPayload,
  InstitutionMutationPayload,
  InstitutionRecord,
  UpdateInstitutionPayload,
} from "@/features/institutions/types";
import { buildInstitutionStudentDetailHref } from "@/features/institutions/student-route";
import { useAllStudents } from "@/features/students/api";
import { useUsers } from "@/features/users/api";
import { cn, formatDateTime, getErrorMessage } from "@/lib/utils";
import { useRevealOnChange } from "@/lib/use-reveal-on-change";

const institutionsOverviewMessages: Record<AppLanguage, {
  header: {
    eyebrow: { superadmin: string; institutionAdmin: string; director: string };
    title: string;
    descriptionDefault: string;
    descriptionScoped: (name: string) => string;
    descriptionDirector: (name: string) => string;
    newInstitution: string;
    creationUnavailable: string;
    activeInstitution: (name: string) => string;
  };
  summaries: {
    institutions: string;
    linkedUsers: string;
    linkedDevices: string;
    linkedGroups: string;
    linkedStudents: string;
    needReview: string;
    withLogo: string;
  };
  focus: {
    title: string;
    hint: string;
    results: (count: number) => string;
    clear: string;
  };
  map: {
    titleDefault: string;
    titleDirector: string;
    descriptionDefault: string;
    descriptionDirector: string;
    searchPlaceholder: string;
    editSelected: string;
    clearSelection: string;
    empty: string;
    contact: string;
    users: string;
    devices: string;
    state: string;
    updated: string;
    noLocation: string;
    active: string;
    deleted: string;
    logo: string;
    noLogo: string;
    review: string;
  };
  impact: {
    title: string;
    description: string;
    empty: string;
    noAddress: string;
    loadedLogo: string;
    pendingLogo: string;
    linkedUsers: string;
    linkedDevices: string;
    linkedGroups: string;
    noLinkedUsers: string;
    noLinkedDevices: string;
    noLinkedGroups: string;
    updatedPrefix: string;
    students: string;
    groups: string;
    backendCount: string;
    institutionWeight: string;
  };
  review: {
    title: string;
    description: string;
    count: (count: number) => string;
    showOnly: string;
    empty: string;
    noPhone: string;
    noUrl: string;
    noAddress: string;
    noLogo: string;
    users: (count: number) => string;
    devices: (count: number) => string;
  };
  groups: {
    title: string;
    description: string;
    empty: string;
    loadedGroups: string;
    loadedGroupsHint: string;
    deleteGroup: string;
    clearGroup: string;
  };
}> = {
  es: {
    header: {
      eyebrow: { superadmin: "Gobernanza", institutionAdmin: "Admin. institucional", director: "Dirección" },
      title: "Instituciones",
      descriptionDefault: "Las instituciones que usan MagicBox, con sus usuarios y sus cajas.",
      descriptionScoped: (name) => `${name}: sus datos de contacto, usuarios y cajas.`,
      descriptionDirector: (name) => `Vista institucional sobre ${name}, pensada para seguimiento general, contacto y cobertura actual.`,
      newInstitution: "Nueva institución",
      creationUnavailable: "Alta no disponible",
      activeInstitution: (name) => `Institución activa: ${name}`,
    },
    summaries: { institutions: "Instituciones", linkedUsers: "Usuarios vinculados", linkedDevices: "Dispositivos vinculados", linkedGroups: "Grupos vinculados", linkedStudents: "Estudiantes vinculados", needReview: "Necesitan revisión", withLogo: "Con logo cargado" },
    focus: { title: "Enfocar listado", hint: "Priorizá instituciones con datos pendientes o señales de seguimiento antes de editar datos base.", results: (count) => `${count} resultados`, clear: "Limpiar foco" },
    map: { titleDefault: "Mapa institucional", titleDirector: "Instituciones para seguimiento", descriptionDefault: "Seleccioná una institución para trabajar desde el cuerpo central: ver detalle, editar y operar sin saltar a barras laterales.", descriptionDirector: "Seleccioná una institución para revisar contacto, cobertura actual y señales generales de seguimiento.", searchPlaceholder: "Buscar institución por nombre", editSelected: "Editar seleccionada", clearSelection: "Deseleccionar institución", empty: "No hay instituciones para mostrar con los filtros actuales.", contact: "Contacto", users: "Usuarios", devices: "Dispositivos", state: "Estado", updated: "Actualizado", noLocation: "Sin ubicación", active: "activa", deleted: "eliminada", logo: "logo", noLogo: "sin logo", review: "revisar" },
    impact: { title: "Impacto operativo", description: "Cruce rápido entre la institución seleccionada, las personas vinculadas y el parque de dispositivos asociado.", empty: "Seleccioná una institución para revisar sus vínculos operativos.", noAddress: "Sin dirección cargada", loadedLogo: "logo institucional cargado", pendingLogo: "logo pendiente", linkedUsers: "Usuarios vinculados", linkedDevices: "Dispositivos vinculados", linkedGroups: "Grupos vinculados", noLinkedUsers: "sin usuarios vinculados", noLinkedDevices: "sin dispositivos vinculados", noLinkedGroups: "sin grupos vinculados", updatedPrefix: "act.", students: "estudiantes", groups: "grupos", backendCount: "Conteo expuesto por el backend compartido.", institutionWeight: "Sirve para entender el peso real de la institución." },
    review: { title: "Instituciones que conviene revisar", description: "Señales rápidas para completar contacto, dirección o presencia web antes de seguir escalando el despliegue.", count: (count) => `${count} resultados`, showOnly: "Ver solo observaciones", empty: "No hay instituciones con datos por completar.", noPhone: "sin teléfono", noUrl: "sin URL", noAddress: "sin dirección", noLogo: "sin logo", users: (count) => `${count} usuarios`, devices: (count) => `${count} dispositivos` },
    groups: { title: "Grupos y perfiles de jugadores", description: "Los grupos de la institución, con los estudiantes y perfiles de cada uno.", empty: "Seleccioná una institución para ver sus grupos y los perfiles/jugadores asociados.", loadedGroups: "Grupos cargados", loadedGroupsHint: "Podés seleccionar un grupo o dejar todo sin selección hasta decidir a qué detalle querés entrar.", deleteGroup: "Eliminar grupo", clearGroup: "Deseleccionar grupo" },
  },
  en: {
    header: { eyebrow: { superadmin: "Governance", institutionAdmin: "Institution admin", director: "Director" }, title: "Institutions", descriptionDefault: "The institutions that use MagicBox, with their users and their boxes.", descriptionScoped: (name) => `${name}: contact details, users, and boxes.`, descriptionDirector: (name) => `Institution view for ${name}, designed for general follow-up, contact, and current coverage.`, newInstitution: "New institution", creationUnavailable: "Creation unavailable", activeInstitution: (name) => `Active institution: ${name}` },
    summaries: { institutions: "Institutions", linkedUsers: "Linked users", linkedDevices: "Linked devices", linkedGroups: "Linked groups", linkedStudents: "Linked students", needReview: "Need review", withLogo: "With logo" },
    focus: { title: "Focus list", hint: "Prioritize institutions with pending data or follow-up signals before editing base data.", results: (count) => `${count} results`, clear: "Clear focus" },
    map: { titleDefault: "Institution map", titleDirector: "Institutions to follow up", descriptionDefault: "Select an institution to work from the central body: review details, edit, and operate without sidebars.", descriptionDirector: "Select an institution to review contact, current coverage, and general follow-up signals.", searchPlaceholder: "Search institution by name", editSelected: "Edit selected", clearSelection: "Clear institution", empty: "No institutions to show with the current filters.", contact: "Contact", users: "Users", devices: "Devices", state: "State", updated: "Updated", noLocation: "No location", active: "active", deleted: "deleted", logo: "logo", noLogo: "no logo", review: "review" },
    impact: { title: "Operational impact", description: "Quick cross-check between the selected institution, linked people, and its associated device fleet.", empty: "Select an institution to review its operational links.", noAddress: "No address loaded", loadedLogo: "institution logo loaded", pendingLogo: "logo pending", linkedUsers: "Linked users", linkedDevices: "Linked devices", linkedGroups: "Linked groups", noLinkedUsers: "no linked users", noLinkedDevices: "no linked devices", noLinkedGroups: "no linked groups", updatedPrefix: "upd.", students: "students", groups: "groups", backendCount: "Count exposed by the shared backend.", institutionWeight: "Useful to understand the institution's real weight." },
    review: { title: "Institutions worth reviewing", description: "Quick signals to complete contact, address, or web presence before scaling further.", count: (count) => `${count} results`, showOnly: "Show only observations", empty: "No institutions with basic issues appear in the current view. Good moment to move on to health or client syncs.", noPhone: "no phone", noUrl: "no URL", noAddress: "no address", noLogo: "no logo", users: (count) => `${count} users`, devices: (count) => `${count} devices` },
    groups: { title: "Groups and player profiles", description: "The institution's groups, with the students and profiles in each one.", empty: "Select an institution to see its groups and linked player profiles.", loadedGroups: "Loaded groups", loadedGroupsHint: "You can select a group or leave everything unselected until deciding which detail to open.", deleteGroup: "Delete group", clearGroup: "Clear group" },
  },
  pt: {
    header: { eyebrow: { superadmin: "Governança", institutionAdmin: "Admin. institucional", director: "Direção" }, title: "Instituições", descriptionDefault: "As instituições que usam MagicBox, com seus usuários e suas caixas.", descriptionScoped: (name) => `${name}: dados de contato, usuários e caixas.`, descriptionDirector: (name) => `Visão institucional sobre ${name}, pensada para acompanhamento geral, contato e cobertura atual.`, newInstitution: "Nova instituição", creationUnavailable: "Cadastro indisponível", activeInstitution: (name) => `Instituição ativa: ${name}` },
    summaries: { institutions: "Instituições", linkedUsers: "Usuários vinculados", linkedDevices: "Dispositivos vinculados", linkedGroups: "Grupos vinculados", linkedStudents: "Estudantes vinculados", needReview: "Precisam de revisão", withLogo: "Com logo carregado" },
    focus: { title: "Focar lista", hint: "Priorize instituições com dados pendentes ou sinais de acompanhamento antes de editar os dados base.", results: (count) => `${count} resultados`, clear: "Limpar foco" },
    map: { titleDefault: "Mapa institucional", titleDirector: "Instituições para acompanhamento", descriptionDefault: "Selecione uma instituição para trabalhar do corpo central: ver detalhe, editar e operar sem barras laterais.", descriptionDirector: "Selecione uma instituição para revisar contato, cobertura atual e sinais gerais de acompanhamento.", searchPlaceholder: "Buscar instituição por nome", editSelected: "Editar selecionada", clearSelection: "Deselecionar instituição", empty: "Não há instituições para mostrar com os filtros atuais.", contact: "Contato", users: "Usuários", devices: "Dispositivos", state: "Estado", updated: "Atualizado", noLocation: "Sem localização", active: "ativa", deleted: "excluída", logo: "logo", noLogo: "sem logo", review: "revisar" },
    impact: { title: "Impacto operacional", description: "Cruzamento rápido entre a instituição selecionada, as pessoas vinculadas e o parque de dispositivos associado.", empty: "Selecione uma instituição para revisar seus vínculos operacionais.", noAddress: "Sem endereço carregado", loadedLogo: "logo institucional carregado", pendingLogo: "logo pendente", linkedUsers: "Usuários vinculados", linkedDevices: "Dispositivos vinculados", linkedGroups: "Grupos vinculados", noLinkedUsers: "sem usuários vinculados", noLinkedDevices: "sem dispositivos vinculados", noLinkedGroups: "sem grupos vinculados", updatedPrefix: "att.", students: "estudantes", groups: "grupos", backendCount: "Contagem exposta pelo backend compartilhado.", institutionWeight: "Serve para entender o peso real da instituição." },
    review: { title: "Instituições que convém revisar", description: "Sinais rápidos para completar contato, endereço ou presença web antes de seguir escalando a operação.", count: (count) => `${count} resultados`, showOnly: "Ver só observações", empty: "Não aparecem instituições com observações básicas. Bom momento para avançar para saúde ou syncs por cliente.", noPhone: "sem telefone", noUrl: "sem URL", noAddress: "sem endereço", noLogo: "sem logo", users: (count) => `${count} usuários`, devices: (count) => `${count} dispositivos` },
    groups: { title: "Grupos e perfis de jogadores", description: "Os grupos da instituição, com os estudantes e perfis de cada um.", empty: "Selecione uma instituição para ver seus grupos e perfis/jogadores associados.", loadedGroups: "Grupos carregados", loadedGroupsHint: "Você pode selecionar um grupo ou deixar tudo sem seleção até decidir em qual detalhe quer entrar.", deleteGroup: "Excluir grupo", clearGroup: "Deselecionar grupo" },
  },
};

const institutionsListText: Record<AppLanguage, {
  title: string; boxes: string; incomplete: string; incompleteShort: string; incompleteHint: string; complete: string; show: string; noun: string;
  active: string; deleted: string; missingPrefix: string;
  focus: { all: string; active: string; noUsers: string; noDevices: string; noLogo: string };
  cols: { institution: string; place: string; data: string };
  missing: { phone: string; address: string; web: string; logo: string };
}> = {
  es: {
    title: "Todas las instituciones", boxes: "Cajas", incomplete: "Datos incompletos", incompleteShort: "Incompletos", incompleteHint: "Falta teléfono, dirección, web o logo", complete: "Completos", show: "Ver", noun: "instituciones",
    active: "Activa", deleted: "Eliminada", missingPrefix: "Falta:",
    focus: { all: "Todas", active: "Con partidas recientes", noUsers: "Sin usuarios", noDevices: "Sin cajas", noLogo: "Sin logo" },
    cols: { institution: "Institución", place: "Ubicación", data: "Datos" },
    missing: { phone: "teléfono", address: "dirección", web: "web", logo: "logo" },
  },
  en: {
    title: "All institutions", boxes: "Boxes", incomplete: "Incomplete details", incompleteShort: "Incomplete", incompleteHint: "Missing phone, address, website, or logo", complete: "Complete", show: "Show", noun: "institutions",
    active: "Active", deleted: "Deleted", missingPrefix: "Missing:",
    focus: { all: "All", active: "With recent games", noUsers: "No users", noDevices: "No boxes", noLogo: "No logo" },
    cols: { institution: "Institution", place: "Location", data: "Details" },
    missing: { phone: "phone", address: "address", web: "website", logo: "logo" },
  },
  pt: {
    title: "Todas as instituições", boxes: "Caixas", incomplete: "Dados incompletos", incompleteShort: "Incompletos", incompleteHint: "Falta telefone, endereço, site ou logo", complete: "Completos", show: "Ver", noun: "instituições",
    active: "Ativa", deleted: "Excluída", missingPrefix: "Falta:",
    focus: { all: "Todas", active: "Com partidas recentes", noUsers: "Sem usuários", noDevices: "Sem caixas", noLogo: "Sem logo" },
    cols: { institution: "Instituição", place: "Localização", data: "Dados" },
    missing: { phone: "telefone", address: "endereço", web: "site", logo: "logo" },
  },
};

type FormMode = "create" | "edit";
type InstitutionFocusFilter = "all" | "review" | "no_logo" | "no_users" | "no_devices" | "active_operation";
type StudentVisibilityFilter = "with_games" | "without_games";
type StudentSortOption = "activity" | "name" | "performance";
type FeedbackState = { type: "success" | "error"; message: string } | null;

type InstitutionFormState = {
  name: string;
  email: string;
  phoneNumber: string;
  imageUrl: string;
  url: string;
  addressFirstLine: string;
  addressSecondLine: string;
  countryCode: string;
  city: string;
  state: string;
  postalCode: string;
};

type InstitutionRow = InstitutionRecord & {
  userCount: number;
  deviceCount: number;
  classGroupCount: number;
  studentCount: number;
  linkedUserNames: string[];
  linkedDeviceNames: string[];
  needsReview: boolean;
};

function emptyFormState(): InstitutionFormState {
  return {
    name: "",
    email: "",
    phoneNumber: "",
    imageUrl: "",
    url: "",
    addressFirstLine: "",
    addressSecondLine: "",
    countryCode: "",
    city: "",
    state: "",
    postalCode: "",
  };
}

function formFromInstitution(institution: InstitutionRecord): InstitutionFormState {
  return {
    name: institution.name,
    email: institution.email,
    phoneNumber: institution.phoneNumber,
    imageUrl: institution.imageUrl || "",
    url: institution.url || "",
    addressFirstLine: institution.address?.addressFirstLine || "",
    addressSecondLine: institution.address?.addressSecondLine || "",
    countryCode: institution.address?.countryCode || "",
    city: institution.address?.city || "",
    state: institution.address?.state || "",
    postalCode: institution.address?.postalCode || "",
  };
}

function buildPayload(form: InstitutionFormState) {
  if (!form.name.trim() || !form.email.trim() || !form.phoneNumber.trim()) {
    return { error: "Completá nombre, email y teléfono." };
  }

  if (!form.addressFirstLine.trim() || !form.city.trim() || !form.countryCode.trim()) {
    return { error: "Completá al menos calle, ciudad y país." };
  }

  const payload: InstitutionMutationPayload = {
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    phoneNumber: form.phoneNumber.trim(),
    imageUrl: form.imageUrl.trim() || null,
    url: form.url.trim() || null,
    address: {
      addressFirstLine: form.addressFirstLine.trim(),
      addressSecondLine: form.addressSecondLine.trim() || null,
      countryCode: form.countryCode.trim().toUpperCase(),
      city: form.city.trim(),
      state: form.state.trim() || null,
      postalCode: form.postalCode.trim() || null,
    },
  };

  return { payload };
}

function getInstitutionInitials(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) return "IN";
  return parts.map((part) => part.slice(0, 1).toUpperCase()).join("");
}

function getPersonInitials(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) return "ST";
  return parts.map((part) => part.slice(0, 1).toUpperCase()).join("");
}

function InstitutionAvatar({
  name,
  imageUrl,
  className,
}: {
  name: string;
  imageUrl?: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white font-semibold text-primary",
        className,
      )}
    >
      {imageUrl ? (
        <img src={imageUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span>{getInstitutionInitials(name)}</span>
      )}
    </div>
  );
}

export function InstitutionsOverview() {
  const { language } = useLanguage();
  const t = institutionsOverviewMessages[language];
  const IL = institutionsListText[language];
  const { notify } = useNotifications();
  const { tokens, user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState("");
  const deferredInstitutionNameQuery = useDeferredValue(query.trim());
  const [focusFilter, setFocusFilter] = useState<InstitutionFocusFilter>("all");
  // Al cambiar un filtro, la pantalla baja a los resultados.
  const resultsRef = useRevealOnChange<HTMLDivElement>([focusFilter]);
  const [mode, setMode] = useState<FormMode>("edit");
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string | null>(null);
  // Al elegir un elemento, la pantalla baja a su detalle.
  const detailRef = useRevealOnChange<HTMLDivElement>([selectedInstitutionId], Boolean(selectedInstitutionId));
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [studentVisibilityFilter, setStudentVisibilityFilter] = useState<StudentVisibilityFilter | null>(null);
  const [studentSort, setStudentSort] = useState<StudentSortOption | null>(null);
  const [form, setForm] = useState<InstitutionFormState>(emptyFormState);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isDeleteInstitutionDialogOpen, setIsDeleteInstitutionDialogOpen] = useState(false);
  const [isDeleteGroupDialogOpen, setIsDeleteGroupDialogOpen] = useState(false);

  function showFeedback(nextFeedback: FeedbackState) {
    setFeedback(nextFeedback);
    if (!nextFeedback) return;
    notify({
      tone: nextFeedback.type,
      message: nextFeedback.message,
    });
  }

  const institutionsQuery = useInstitutions(tokens?.accessToken, { name: deferredInstitutionNameQuery });
  const usersQuery = useUsers(tokens?.accessToken);
  const devicesQuery = useDevices(tokens?.accessToken);

  const institutions = useMemo(() => institutionsQuery.data?.data ?? [], [institutionsQuery.data?.data]);
  const users = useMemo(() => usersQuery.data?.data ?? [], [usersQuery.data?.data]);
  const devices = useMemo(() => devicesQuery.data?.data ?? [], [devicesQuery.data?.data]);

  const scopedInstitutionId = institutions.length === 1 ? institutions[0]?.id || null : null;
  const activeInstitutionId = selectedInstitutionId;
  const gamesQuery = useGames(tokens?.accessToken, {
    institutionId: activeInstitutionId,
    page: 1,
    limit: 100,
    sortBy: "created_at",
    order: "desc",
  });
  const institutionGames = useMemo(() => gamesQuery.data?.data ?? [], [gamesQuery.data?.data]);
  const institutionDetailQuery = useInstitutionById(tokens?.accessToken, activeInstitutionId);
  const institutionClassGroupsQuery = useClassGroups(tokens?.accessToken, activeInstitutionId);
  const scopedInstitutionName = scopedInstitutionId ? institutions[0]?.name || scopedInstitutionId : null;
  const isInstitutionScopedView = Boolean(scopedInstitutionId && currentUser?.educationalCenterId === scopedInstitutionId);
  const isDirectorView = currentUser?.roles.includes("director") || false;

  const currentPermissionKeys = useMemo(() => new Set(currentUser?.permissions || []), [currentUser?.permissions]);
  const hasGlobalAdminRole = currentUser?.roles.includes("admin") || false;
  const hasResolvedCapabilities = hasGlobalAdminRole || currentPermissionKeys.size > 0;

  function hasAnyPermission(...keys: string[]) {
    if (hasGlobalAdminRole) return true;
    if (!hasResolvedCapabilities) return true;
    return keys.some((key) => currentPermissionKeys.has(key));
  }

  const canCreateInstitutions = hasAnyPermission("educational_center:create", "educational-center:create");
  const canUpdateInstitutions = hasAnyPermission("educational_center:update", "educational-center:update");
  const canDeleteInstitutions = hasAnyPermission("educational_center:delete", "educational-center:delete");
  const canDeleteClassGroups = hasAnyPermission("class_group:delete", "class-group:delete");
  const canSubmitForm = mode === "create" ? canCreateInstitutions : canUpdateInstitutions;

  const createInstitutionMutation = useMutation({
    mutationFn: async ({ payload, imageFile }: { payload: CreateInstitutionPayload; imageFile: File | null }) => {
      const createdInstitution = await createInstitution(tokens?.accessToken as string, payload);
      if (!imageFile) return createdInstitution;

      const uploadResult = await uploadInstitutionImage(tokens?.accessToken as string, createdInstitution.id, imageFile);
      return {
        ...createdInstitution,
        imageUrl: uploadResult.imageUrl,
      };
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["institutions"] });
      await queryClient.invalidateQueries({ queryKey: ["institutions", "detail"] });
      setMode("edit");
      setSelectedInstitutionId(created.id);
      setForm(formFromInstitution(created));
      setImageFile(null);
      showFeedback({ type: "success", message: `Institución ${created.name} creada.` });
    },
    onError: (error) => showFeedback({ type: "error", message: getErrorMessage(error) }),
  });

  const updateInstitutionMutation = useMutation({
    mutationFn: async ({ institutionId, payload, imageFile }: { institutionId: string; payload: UpdateInstitutionPayload; imageFile?: File | null }) => {
      const updatedInstitution = await updateInstitution(tokens?.accessToken as string, institutionId, payload);
      if (!imageFile) return updatedInstitution;

      const uploadResult = await uploadInstitutionImage(tokens?.accessToken as string, institutionId, imageFile);
      return {
        ...updatedInstitution,
        imageUrl: uploadResult.imageUrl,
      };
    },
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ["institutions"] });
      await queryClient.invalidateQueries({ queryKey: ["institutions", "detail"] });
      setSelectedInstitutionId(updated.id);
      setForm(formFromInstitution(updated));
      setImageFile(null);
      showFeedback({ type: "success", message: `Institución ${updated.name} actualizada.` });
    },
    onError: (error) => showFeedback({ type: "error", message: getErrorMessage(error) }),
  });

  const deleteInstitutionMutation = useMutation({
    mutationFn: (institutionId: string) => deleteInstitution(tokens?.accessToken as string, institutionId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["institutions"] });
      await queryClient.invalidateQueries({ queryKey: ["institutions", "detail"] });
      setMode("edit");
      setSelectedInstitutionId(null);
      setForm(emptyFormState());
      setImageFile(null);
      showFeedback({ type: "success", message: "Institución eliminada." });
    },
    onError: (error) => showFeedback({ type: "error", message: getErrorMessage(error) }),
  });

  const deleteClassGroupMutation = useMutation({
    mutationFn: (classGroupId: string) => deleteClassGroup(tokens?.accessToken as string, classGroupId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["class-groups"] });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
      setSelectedGroupId(null);
      setStudentSearchQuery("");
      setStudentVisibilityFilter(null);
      setStudentSort(null);
      showFeedback({ type: "success", message: "Grupo eliminado correctamente." });
    },
    onError: (error) => showFeedback({ type: "error", message: getErrorMessage(error) }),
  });

  const usersByInstitutionId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of users) {
      if (!item.educationalCenterId) continue;
      const current = map.get(item.educationalCenterId) || [];
      current.push(item.fullName);
      map.set(item.educationalCenterId, current);
    }
    return map;
  }, [users]);

  const devicesByInstitutionId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of devices) {
      if (!item.educationalCenterId) continue;
      const current = map.get(item.educationalCenterId) || [];
      current.push(item.name || item.deviceId);
      map.set(item.educationalCenterId, current);
    }
    return map;
  }, [devices]);

  const institutionRows = useMemo<InstitutionRow[]>(() => {
    return institutions.map((institution) => {
      const linkedUserNames = usersByInstitutionId.get(institution.id) || [];
      const linkedDeviceNames = devicesByInstitutionId.get(institution.id) || [];
      const userCount = institution.operationalSummary?.userCount ?? linkedUserNames.length;
      const deviceCount = institution.operationalSummary?.deviceCount ?? linkedDeviceNames.length;
      const classGroupCount = institution.operationalSummary?.classGroupCount ?? 0;
      const studentCount = institution.operationalSummary?.studentCount ?? 0;
      const needsReview = institution.operationalSummary?.needsReview ?? (!institution.url || !institution.phoneNumber || !institution.address?.addressFirstLine);

      return {
        ...institution,
        userCount,
        deviceCount,
        classGroupCount,
        studentCount,
        linkedUserNames,
        linkedDeviceNames,
        needsReview,
      };
    });
  }, [devicesByInstitutionId, institutions, usersByInstitutionId]);

  const selectedInstitution = useMemo(
    () => institutionRows.find((item) => item.id === selectedInstitutionId) || null,
    [selectedInstitutionId, institutionRows],
  );
  const selectedInstitutionDetail = institutionDetailQuery.data || null;
  const previewUsers = selectedInstitutionDetail?.operationalPreview?.users || [];
  const previewDevices = selectedInstitutionDetail?.operationalPreview?.devices || [];
  const previewClassGroups = selectedInstitutionDetail?.operationalPreview?.classGroups || [];
  const institutionClassGroups = useMemo(() => institutionClassGroupsQuery.data?.data ?? [], [institutionClassGroupsQuery.data?.data]);
  const institutionIdFromUrl = searchParams.get("institutionId");
  const groupIdFromUrl = searchParams.get("groupId");

  useEffect(() => {
    if (!institutionIdFromUrl) return;

    const matchingInstitution = institutionRows.find((item) => item.id === institutionIdFromUrl);
    if (!matchingInstitution) return;
    if (selectedInstitutionId === matchingInstitution.id) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode("edit");
    setSelectedInstitutionId(matchingInstitution.id);
    setForm(formFromInstitution(matchingInstitution));
    setImageFile(null);
    setFeedback(null);
  }, [institutionIdFromUrl, institutionRows, selectedInstitutionId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedGroupId(null);
  }, [activeInstitutionId]);

  useEffect(() => {
    if (institutionClassGroups.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedGroupId(null);
      return;
    }

    if (groupIdFromUrl && institutionClassGroups.some((group) => group.id === groupIdFromUrl)) {
      if (selectedGroupId !== groupIdFromUrl) {
        setSelectedGroupId(groupIdFromUrl);
      }
      return;
    }

    if (selectedGroupId && !institutionClassGroups.some((group) => group.id === selectedGroupId)) {
      setSelectedGroupId(null);
    }
  }, [groupIdFromUrl, institutionClassGroups, selectedGroupId]);

  const selectedGroup = useMemo(
    () => institutionClassGroups.find((group) => group.id === selectedGroupId) ?? null,
    [institutionClassGroups, selectedGroupId],
  );

  const studentsQuery = useAllStudents(tokens?.accessToken, {
    institutionId: activeInstitutionId,
    classGroupId: selectedGroup?.id ?? null,
    sortBy: "updated_at",
    order: "desc",
  });
  const selectedGroupStudents = useMemo(() => studentsQuery.data?.data ?? [], [studentsQuery.data?.data]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStudentSearchQuery("");
    setStudentVisibilityFilter(null);
    setStudentSort(null);
  }, [selectedGroup?.id]);

  const studentPerformanceRows = useMemo(() => {
    return selectedGroupStudents.map((student) => {
      const games = institutionGames.filter((game) => game.players.some((player) => player.studentId === student.id) || game.turns.some((turn) => turn.studentId === student.id));
      const turns = games.flatMap((game) => game.turns.filter((turn) => turn.studentId === student.id));
      const successfulTurns = turns.filter((turn) => turn.success).length;
      const totalTurnSeconds = turns.reduce((sum, turn) => sum + (turn.playTimeSeconds || 0), 0);
      const lastParticipation = games
        .map((game) => game.startDate || game.updatedAt || game.createdAt)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1) || null;

      return {
        student,
        gamesCount: games.length,
        turnsCount: turns.length,
        successfulTurns,
        successRate: turns.length > 0 ? Math.round((successfulTurns / turns.length) * 100) : 0,
        averageTurnSeconds: turns.length > 0 ? totalTurnSeconds / turns.length : 0,
        lastParticipation,
        games,
        turns,
      };
    });
  }, [institutionGames, selectedGroupStudents]);

  const filteredStudentPerformanceRows = useMemo(() => {
    const normalizedSearch = studentSearchQuery.trim().toLowerCase();

    const filteredRows = studentPerformanceRows.filter((entry) => {
      const matchesSearch = !normalizedSearch || [entry.student.fullName, entry.student.fileNumber, entry.student.firstName, entry.student.lastName]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(normalizedSearch));

      if (!matchesSearch) return false;

      switch (studentVisibilityFilter) {
        case "with_games":
          return entry.gamesCount > 0;
        case "without_games":
          return entry.gamesCount === 0;
        default:
          return true;
      }
    });

    if (!studentSort) {
      return filteredRows;
    }

    return [...filteredRows].sort((a, b) => {
      switch (studentSort) {
        case "name":
          return a.student.fullName.localeCompare(b.student.fullName, "es");
        case "performance":
          return b.successRate - a.successRate || b.gamesCount - a.gamesCount || a.student.fullName.localeCompare(b.student.fullName, "es");
        case "activity":
          return b.gamesCount - a.gamesCount || b.turnsCount - a.turnsCount || a.student.fullName.localeCompare(b.student.fullName, "es");
        default:
          return 0;
      }
    });
  }, [studentPerformanceRows, studentSearchQuery, studentSort, studentVisibilityFilter]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return institutionRows.filter((item) => {
      const matchesFocus = (() => {
        switch (focusFilter) {
          case "review":
            return item.needsReview;
          case "no_logo":
            return !item.imageUrl;
          case "no_users":
            return item.userCount === 0;
          case "no_devices":
            return item.deviceCount === 0;
          case "active_operation":
            return item.userCount > 0 && item.deviceCount > 0;
          default:
            return true;
        }
      })();

      if (!matchesFocus) return false;
      if (!normalized) return true;

      return item.name.toLowerCase().includes(normalized);
    });
  }, [focusFilter, institutionRows, query]);

  const pagination = useListPagination(filtered);

  const metrics = useMemo(() => {
    return {
      totalInstitutions: institutionRows.length,
      totalUsersLinked: institutionRows.reduce((acc, item) => acc + item.userCount, 0),
      totalDevicesLinked: institutionRows.reduce((acc, item) => acc + item.deviceCount, 0),
      totalClassesLinked: institutionRows.reduce((acc, item) => acc + item.classGroupCount, 0),
      totalStudentsLinked: institutionRows.reduce((acc, item) => acc + item.studentCount, 0),
      institutionsWithLogo: institutionRows.filter((item) => Boolean(item.imageUrl)).length,
      reviewInstitutions: institutionRows.filter((item) => item.needsReview).length,
      institutionsWithoutUsers: institutionRows.filter((item) => item.userCount === 0).length,
      institutionsWithoutDevices: institutionRows.filter((item) => item.deviceCount === 0).length,
      institutionsWithActiveOperation: institutionRows.filter((item) => item.userCount > 0 && item.deviceCount > 0).length,
    };
  }, [institutionRows]);


  const isSaving =
    createInstitutionMutation.isPending || updateInstitutionMutation.isPending || deleteInstitutionMutation.isPending;

  function updateFormField<K extends keyof InstitutionFormState>(key: K, value: InstitutionFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectInstitution(institution: InstitutionRow) {
    setMode("edit");
    setSelectedInstitutionId((current) => current === institution.id ? null : institution.id);
    setForm(formFromInstitution(institution));
    setImageFile(null);
    setFeedback(null);
  }

  function clearInstitutionSelection() {
    setSelectedInstitutionId(null);
    setSelectedGroupId(null);
    setStudentSearchQuery("");
    setStudentVisibilityFilter(null);
    setStudentSort(null);
    setFeedback(null);
  }

  function toggleGroupSelection(groupId: string) {
    setSelectedGroupId((current) => current === groupId ? null : groupId);
  }

  function clearGroupSelection() {
    setSelectedGroupId(null);
    setStudentSearchQuery("");
    setStudentVisibilityFilter(null);
    setStudentSort(null);
  }

  function openCreateInstitutionForm() {
    setMode("create");
    setSelectedInstitutionId(null);
    setForm(emptyFormState());
    setImageFile(null);
    setFeedback(null);
  }

  function openEditInstitutionForm() {
    if (!selectedInstitution) return;
    setMode("edit");
    setSelectedInstitutionId(selectedInstitution.id);
    setForm(formFromInstitution(selectedInstitution));
    setImageFile(null);
    setFeedback(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!canSubmitForm) {
      showFeedback({
        type: "error",
        message: mode === "create" ? "Tu acceso actual no permite crear instituciones." : "Tu acceso actual no permite editar instituciones.",
      });
      return;
    }

    const result = buildPayload(form);
    if (!result.payload) {
      showFeedback({ type: "error", message: result.error || "No se pudo preparar el payload." });
      return;
    }

    if (mode === "create") {
      await createInstitutionMutation.mutateAsync({
        payload: result.payload as CreateInstitutionPayload,
        imageFile,
      });
      return;
    }

    if (!selectedInstitutionId) {
      showFeedback({ type: "error", message: "Seleccioná una institución para editar." });
      return;
    }

    await updateInstitutionMutation.mutateAsync({
      institutionId: selectedInstitutionId,
      payload: result.payload as UpdateInstitutionPayload,
      imageFile,
    });
  }

  async function handleDelete() {
    if (!selectedInstitutionId || !selectedInstitution) return;
    if (!canDeleteInstitutions) {
      showFeedback({ type: "error", message: "Tu acceso actual no permite eliminar instituciones." });
      return;
    }
    setFeedback(null);
    await deleteInstitutionMutation.mutateAsync(selectedInstitutionId);
    setIsDeleteInstitutionDialogOpen(false);
  }

  async function handleDeleteSelectedGroup() {
    if (!selectedGroup) return;
    if (!canDeleteClassGroups) {
      showFeedback({ type: "error", message: "Tu acceso actual no permite eliminar grupos." });
      return;
    }
    setFeedback(null);
    await deleteClassGroupMutation.mutateAsync(selectedGroup.id);
    setIsDeleteGroupDialogOpen(false);
  }

  function renderInstitutionEditorPanel() {
    return (
      <Card className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)]">
        <CardHeader>
          <CardTitle>{mode === "create" ? "Alta de institución" : isDirectorView ? "Detalle de seguimiento" : "Editar institución"}</CardTitle>
          <CardDescription>
            {mode === "create"
              ? canCreateInstitutions
                ? "Completá los datos para crear la institución."
                : "Tu perfil actual no expone alta de instituciones."
              : isDirectorView
                ? "Resumen de contacto, cobertura actual y señales básicas para seguimiento institucional."
                : canUpdateInstitutions
                  ? "Datos base del cliente, contacto y localización operativa, sin sacar la edición del cuerpo principal."
                  : "Vista de solo lectura para los datos base de la institución."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {feedback ? (
            <div
              className={cn(
                "rounded-2xl border px-4 py-3 text-sm",
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-destructive/20 bg-destructive/5 text-destructive",
              )}
            >
              {feedback.message}
            </div>
          ) : null}

          {mode === "edit" && !selectedInstitution ? (
            <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
              {isDirectorView ? "Elegí una institución de la tabla para revisar su detalle de seguimiento." : "Elegí una institución de la tabla para editarla o crear una nueva."}
            </div>
          ) : (
            <>
              {mode === "edit" && selectedInstitution ? (
                <div className="rounded-2xl bg-background/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <InstitutionAvatar name={selectedInstitution.name} imageUrl={selectedInstitution.imageUrl} className="size-14 text-sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{selectedInstitution.name}</p>
                        <p className="mt-1 truncate text-sm text-muted-foreground">{selectedInstitution.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={selectedInstitution.status === "active" ? "success" : "outline"}>
                        {selectedInstitution.status === "active" ? "activa" : "eliminada"}
                      </Badge>
                      <Badge variant={selectedInstitution.imageUrl ? "secondary" : "outline"}>
                        {selectedInstitution.imageUrl ? "logo cargado" : "sin logo"}
                      </Badge>
                      {selectedInstitution.needsReview ? <Badge variant="outline">revisar</Badge> : null}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                    <p>Usuarios vinculados: {selectedInstitution.userCount}</p>
                    <p>Dispositivos vinculados: {selectedInstitution.deviceCount}</p>
                    <p>Grupos vinculados: {selectedInstitution.classGroupCount}</p>
                    <p>Estudiantes vinculados: {selectedInstitution.studentCount}</p>
                    <p>Creada: {formatDateTime(selectedInstitution.createdAt)}</p>
                    <p>Actualizada: {formatDateTime(selectedInstitution.updatedAt)}</p>
                  </div>
                </div>
              ) : null}

              <form className="space-y-5" onSubmit={handleSubmit}>
                <ImageUploadField
                  value={form.imageUrl}
                  file={imageFile}
                  onFileChange={setImageFile}
                  onRemoveCurrent={() => {
                    setImageFile(null);
                    updateFormField("imageUrl", "");
                  }}
                  disabled={!canSubmitForm || isSaving}
                  label="Logo o imagen institucional"
                  description="Subí el logo o una imagen de referencia de la institución. Se guarda con upload real al confirmar el formulario."
                />

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="name">Nombre</Label>
                    <Input id="name" disabled={!canSubmitForm} value={form.name} onChange={(event) => updateFormField("name", event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" disabled={!canSubmitForm} type="email" value={form.email} onChange={(event) => updateFormField("email", event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phoneNumber">Teléfono</Label>
                    <Input id="phoneNumber" disabled={!canSubmitForm} value={form.phoneNumber} onChange={(event) => updateFormField("phoneNumber", event.target.value)} />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="url">URL</Label>
                    <Input id="url" disabled={!canSubmitForm} value={form.url} onChange={(event) => updateFormField("url", event.target.value)} placeholder="https://..." />
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl bg-background/70 p-4">
                  <p className="text-sm font-medium text-foreground">Dirección</p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="addressFirstLine">Calle</Label>
                      <Input id="addressFirstLine" disabled={!canSubmitForm} value={form.addressFirstLine} onChange={(event) => updateFormField("addressFirstLine", event.target.value)} />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="addressSecondLine">Complemento</Label>
                      <Input id="addressSecondLine" disabled={!canSubmitForm} value={form.addressSecondLine} onChange={(event) => updateFormField("addressSecondLine", event.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city">Ciudad</Label>
                      <Input id="city" disabled={!canSubmitForm} value={form.city} onChange={(event) => updateFormField("city", event.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="countryCode">País (código)</Label>
                      <Input id="countryCode" disabled={!canSubmitForm} value={form.countryCode} onChange={(event) => updateFormField("countryCode", event.target.value)} placeholder="UY" maxLength={2} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">Departamento / estado</Label>
                      <Input id="state" disabled={!canSubmitForm} value={form.state} onChange={(event) => updateFormField("state", event.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="postalCode">Código postal</Label>
                      <Input id="postalCode" disabled={!canSubmitForm} value={form.postalCode} onChange={(event) => updateFormField("postalCode", event.target.value)} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={isSaving || !tokens?.accessToken || !canSubmitForm}>
                    {mode === "create" ? (canCreateInstitutions ? "Crear institución" : "Alta bloqueada") : canUpdateInstitutions ? "Guardar cambios" : "Edición bloqueada"}
                  </Button>
                  {mode === "create" ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMode("edit");
                        if (selectedInstitution) setForm(formFromInstitution(selectedInstitution));
                        setFeedback(null);
                      }}
                    >
                      Cancelar
                    </Button>
                  ) : canDeleteInstitutions ? (
                    <Button type="button" variant="destructive" disabled={isSaving || !selectedInstitution} onClick={() => setIsDeleteInstitutionDialogOpen(true)}>
                      <Trash2 className="size-4" />
                      Eliminar
                    </Button>
                  ) : (
                    <Badge variant="outline">Sin permiso para eliminar</Badge>
                  )}
                </div>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={isInstitutionScopedView ? (isDirectorView ? t.header.eyebrow.director : t.header.eyebrow.institutionAdmin) : t.header.eyebrow.superadmin}
        title={t.header.title}
        description={
          isInstitutionScopedView
            ? isDirectorView
              ? t.header.descriptionDirector(scopedInstitutionName || (language === "en" ? "the institution" : language === "pt" ? "a instituição" : "la institución"))
              : t.header.descriptionScoped(scopedInstitutionName || (language === "en" ? "the institution" : language === "pt" ? "a instituição" : "la institución"))
            : t.header.descriptionDefault
        }
        actions={canCreateInstitutions ? (
          <Button type="button" onClick={openCreateInstitutionForm}>
            <UserPlus className="size-4" />
            {t.header.newInstitution}
          </Button>
        ) : undefined}
      />

      {institutionsQuery.isLoading ? (
        <StatGrid>{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[74px] rounded-2xl" />)}</StatGrid>
      ) : (
        <StatGrid>
          <StatTile label={t.summaries.institutions} value={metrics.totalInstitutions} icon={Building2} onSelect={() => { setFocusFilter("all"); setQuery(""); }} isActive={focusFilter === "all" && !query.trim()} />
          <StatTile label={t.summaries.linkedUsers} value={metrics.totalUsersLinked} icon={Users} />
          <StatTile label={IL.boxes} value={metrics.totalDevicesLinked} icon={Smartphone} />
          <StatTile label={IL.incomplete} value={metrics.reviewInstitutions} icon={ShieldCheck} hint={IL.incompleteHint} onSelect={() => setFocusFilter(focusFilter === "review" ? "all" : "review")} isActive={focusFilter === "review"} />
        </StatGrid>
      )}

      <ListToolbar
        query={query}
        onQuery={setQuery}
        placeholder={t.map.searchPlaceholder}
        activeCount={(query.trim() ? 1 : 0) + (focusFilter !== "all" ? 1 : 0)}
        onClear={() => { setFocusFilter("all"); setQuery(""); }}
        extra={scopedInstitutionName ? <div className="flex flex-wrap gap-2"><Badge variant="outline">{t.header.activeInstitution(scopedInstitutionName)}</Badge></div> : undefined}
      >
        <ToolbarSelect<InstitutionFocusFilter>
          label={IL.show}
          value={focusFilter}
          onChange={setFocusFilter}
          options={[
            { value: "all", label: IL.focus.all },
            { value: "review", label: IL.incomplete },
            { value: "active_operation", label: IL.focus.active },
            { value: "no_users", label: IL.focus.noUsers },
            { value: "no_devices", label: IL.focus.noDevices },
            { value: "no_logo", label: IL.focus.noLogo },
          ]}
        />
      </ListToolbar>

      <div className="space-y-6">
        <div ref={resultsRef}>
          <ListCard
            title={isDirectorView ? t.map.titleDirector : IL.title}
            count={resultsText(language, filtered.length, metrics.totalInstitutions, IL.noun)}
            actions={selectedInstitution ? (
              <>
                <Button type="button" variant="outline" size="sm" onClick={openEditInstitutionForm} disabled={mode === "create"}>{t.map.editSelected}</Button>
                <Button type="button" variant="ghost" size="sm" onClick={clearInstitutionSelection}>{t.map.clearSelection}</Button>
              </>
            ) : undefined}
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
            {institutionsQuery.isLoading ? (
              <div className="p-6">
                <Skeleton className="h-72 w-full rounded-xl" />
              </div>
            ) : institutionsQuery.error ? (
              <div className="p-6 text-sm text-destructive">{getErrorMessage(institutionsQuery.error)}</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{IL.cols.institution}</TableHead>
                    <TableHead>{IL.cols.place}</TableHead>
                    <TableHead className="text-right">{t.map.users}</TableHead>
                    <TableHead className="text-right">{IL.boxes}</TableHead>
                    <TableHead>{t.map.state}</TableHead>
                    <TableHead>{IL.cols.data}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        {t.map.empty}
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagination.paginatedItems.map((item) => {
                      const active = mode === "edit" && selectedInstitution?.id === item.id;
                      const missing = [
                        !item.phoneNumber ? IL.missing.phone : null,
                        !item.address?.addressFirstLine ? IL.missing.address : null,
                        !item.url ? IL.missing.web : null,
                        !item.imageUrl ? IL.missing.logo : null,
                      ].filter(Boolean).join(", ");
                      const place = [item.city, item.country].filter(Boolean).join(", ");
                      return (
                        <TableRow key={item.id} className={cn("cursor-pointer", active && "bg-primary/8 hover:bg-primary/10")} onClick={() => selectInstitution(item)}>
                          <TableCell className="max-w-[300px]">
                            <NameCell leading={<InstitutionAvatar name={item.name} imageUrl={item.imageUrl} className="size-9 text-[11px]" />} title={item.name} subtitle={item.email} />
                          </TableCell>
                          <TableCell className="max-w-[220px]">
                            <NameCell title={place || <Muted>{t.map.noLocation}</Muted>} subtitle={item.phoneNumber || undefined} />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{item.userCount}</TableCell>
                          <TableCell className="text-right tabular-nums">{item.deviceCount}</TableCell>
                          <TableCell>
                            <StatusPill tone={item.status === "active" ? "success" : "neutral"}>{item.status === "active" ? IL.active : IL.deleted}</StatusPill>
                          </TableCell>
                          <TableCell>
                            {missing ? (
                              <>
                                <StatusPill tone="warning" title={missing}>{IL.incompleteShort}</StatusPill>
                                <p className="mt-1 max-w-[220px] truncate text-xs text-muted-foreground">{IL.missingPrefix} {missing}</p>
                              </>
                            ) : (
                              <StatusPill tone="success">{IL.complete}</StatusPill>
                            )}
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

        {selectedInstitution || mode === "create" ? renderInstitutionEditorPanel() : null}

        {selectedInstitution ? (
        <Card ref={detailRef} className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)]">
          <CardHeader>
            <CardTitle>{t.impact.title}</CardTitle>
            <CardDescription>
              {t.impact.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {!selectedInstitution ? (
              <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
                {t.impact.empty}
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-background/70 p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <InstitutionAvatar name={selectedInstitution.name} imageUrl={selectedInstitution.imageUrl} className="size-16 text-base" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">{selectedInstitution.name}</p>
                      <div className="mt-2 flex items-center gap-2 text-sm font-medium text-foreground">
                        <MapPin className="size-4 text-primary" />
                        <span className="min-w-0 truncate">{selectedInstitution.address?.addressFirstLine || t.impact.noAddress}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge variant={selectedInstitution.imageUrl ? "secondary" : "outline"}>
                      {selectedInstitution.imageUrl ? t.impact.loadedLogo : t.impact.pendingLogo}
                    </Badge>
                    {selectedInstitution.url ? (
                      <Badge variant="outline">
                        <Globe className="mr-1 size-3" />
                        {selectedInstitution.url}
                      </Badge>
                    ) : null}
                    {selectedInstitution.email ? (
                      <Badge variant="outline">
                        <Mail className="mr-1 size-3" />
                        {selectedInstitution.email}
                      </Badge>
                    ) : null}
                    {selectedInstitution.phoneNumber ? (
                      <Badge variant="outline">
                        <Phone className="mr-1 size-3" />
                        {selectedInstitution.phoneNumber}
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground">{t.impact.linkedUsers}</p>
                  <div className="mt-3 grid gap-3">
                    {previewUsers.length > 0 ? (
                      previewUsers.map((user) => (
                        <div key={user.id} className="rounded-2xl bg-background/70 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white text-xs font-semibold text-primary">
                                {user.imageUrl ? (
                                  <img src={user.imageUrl} alt={user.fullName} className="h-full w-full object-cover" />
                                ) : (
                                  user.fullName.slice(0, 1).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-foreground">{user.fullName}</p>
                                <p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p>
                              </div>
                            </div>
                            <Badge variant="secondary">{user.userType}</Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {user.roleCodes.map((roleCode) => (
                              <Badge key={roleCode} variant="outline">{roleCode}</Badge>
                            ))}
                            {user.updatedAt ? <Badge variant="outline">{t.impact.updatedPrefix} {formatDateTime(user.updatedAt)}</Badge> : null}
                          </div>
                        </div>
                      ))
                    ) : selectedInstitution.linkedUserNames.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedInstitution.linkedUserNames.slice(0, 8).map((name) => (
                          <Badge key={name} variant="secondary">{name}</Badge>
                        ))}
                      </div>
                    ) : (
                      <Badge variant="outline">{t.impact.noLinkedUsers}</Badge>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground">{t.impact.linkedDevices}</p>
                  <div className="mt-3 grid gap-3">
                    {previewDevices.length > 0 ? (
                      previewDevices.map((device) => (
                        <div key={device.id} className="rounded-2xl bg-background/70 p-3">
                          <p className="text-sm font-medium text-foreground">{device.name}</p>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline">{device.deviceId}</Badge>
                            {device.updatedAt ? <Badge variant="outline">{t.impact.updatedPrefix} {formatDateTime(device.updatedAt)}</Badge> : null}
                          </div>
                        </div>
                      ))
                    ) : selectedInstitution.linkedDeviceNames.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedInstitution.linkedDeviceNames.slice(0, 8).map((name) => (
                          <Badge key={name} variant="outline">{name}</Badge>
                        ))}
                      </div>
                    ) : (
                      <Badge variant="outline">{t.impact.noLinkedDevices}</Badge>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground">{t.impact.linkedGroups}</p>
                  <div className="mt-3 grid gap-3">
                    {previewClassGroups.length > 0 ? (
                      previewClassGroups.map((classGroup) => (
                        <div key={classGroup.id} className="rounded-2xl bg-background/70 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-foreground">{classGroup.name}</p>
                            <Badge variant="secondary">{classGroup.studentCount} {t.impact.students}</Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Badge variant="outline">{classGroup.code}</Badge>
                            {classGroup.updatedAt ? <Badge variant="outline">{t.impact.updatedPrefix} {formatDateTime(classGroup.updatedAt)}</Badge> : null}
                          </div>
                        </div>
                      ))
                    ) : (
                      <Badge variant="outline">{t.impact.noLinkedGroups}</Badge>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-background/70 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{t.impact.groups}</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">{selectedInstitution.classGroupCount}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t.impact.backendCount}</p>
                  </div>
                  <div className="rounded-2xl bg-background/70 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{t.impact.students}</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">{selectedInstitution.studentCount}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t.impact.institutionWeight}</p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
        ) : null}
      </div>

      <Card className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="size-5 text-primary" />
            {t.groups.title}
          </CardTitle>
          <CardDescription>
            {t.groups.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!selectedInstitution ? (
            <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
              {t.groups.empty}
            </div>
          ) : (
            <>
              <div className="rounded-[26px] border border-border/70 bg-background/65 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{t.groups.loadedGroups}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t.groups.loadedGroupsHint}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{selectedInstitution.classGroupCount} grupos</Badge>
                    {canDeleteClassGroups ? (
                      <Button type="button" size="sm" variant="destructive" onClick={() => setIsDeleteGroupDialogOpen(true)} disabled={!selectedGroup || deleteClassGroupMutation.isPending}>
                        <Trash2 className="size-4" />
                        {t.groups.deleteGroup}
                      </Button>
                    ) : null}
                    <Button type="button" size="sm" variant="ghost" onClick={clearGroupSelection} disabled={!selectedGroup}>
                      {t.groups.clearGroup}
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid gap-3">
                  {institutionClassGroupsQuery.isLoading ? (
                    Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-20 rounded-2xl" />)
                  ) : institutionClassGroups.length > 0 ? (
                    institutionClassGroups.map((group) => {
                      const preview = previewClassGroups.find((item) => item.id === group.id);
                      const count = preview?.studentCount ?? 0;
                      const isSelected = selectedGroup?.id === group.id;

                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => toggleGroupSelection(group.id)}
                          className={cn(
                            "rounded-2xl border p-4 text-left transition",
                            isSelected
                              ? "border-primary/40 bg-primary/8 shadow-[0_12px_28px_rgba(66,128,164,0.14)]"
                              : "border-border bg-white/85 hover:border-primary/30 hover:bg-primary/5",
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground">{group.name}</p>
                            <Badge variant={isSelected ? "secondary" : "outline"}>{count} perfiles</Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline">{group.code}</Badge>
                            {group.updatedAt ? <Badge variant="outline">act. {formatDateTime(group.updatedAt)}</Badge> : null}
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
                      Esta institución todavía no tiene grupos cargados. Podés crearlos abajo desde la carga por Excel.
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-[26px] border border-border/70 bg-background/65 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">Perfiles dentro del grupo</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {selectedGroup
                          ? `Grupo seleccionado: ${selectedGroup.name}. Elegí un estudiante para ver su detalle, partidas y rendimiento.`
                          : "Podés dejar el grupo sin selección o elegir uno para ver los perfiles cargados."}
                      </p>
                    </div>
                    {selectedGroup ? <Badge variant="secondary">{filteredStudentPerformanceRows.length} resultados</Badge> : null}
                  </div>

                  {selectedGroup ? (
                    <div className="mt-4 grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          value={studentSearchQuery}
                          onChange={(event) => setStudentSearchQuery(event.target.value)}
                          placeholder="Buscar estudiante por nombre o documento / ID"
                          className="pl-9"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant={studentVisibilityFilter === "with_games" ? "secondary" : "outline"} onClick={() => setStudentVisibilityFilter((current) => current === "with_games" ? null : "with_games")}>
                          Con partidas
                        </Button>
                        <Button type="button" size="sm" variant={studentVisibilityFilter === "without_games" ? "secondary" : "outline"} onClick={() => setStudentVisibilityFilter((current) => current === "without_games" ? null : "without_games")}>
                          Sin partidas
                        </Button>
                        <Button type="button" size="sm" variant={studentSort === "activity" ? "secondary" : "outline"} onClick={() => setStudentSort((current) => current === "activity" ? null : "activity")}>
                          Más actividad
                        </Button>
                        <Button type="button" size="sm" variant={studentSort === "name" ? "secondary" : "outline"} onClick={() => setStudentSort((current) => current === "name" ? null : "name")}>
                          A-Z
                        </Button>
                        <Button type="button" size="sm" variant={studentSort === "performance" ? "secondary" : "outline"} onClick={() => setStudentSort((current) => current === "performance" ? null : "performance")}>
                          Mejor rendimiento
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {!selectedGroup ? (
                    <div className="mt-4 rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
                      No hay un grupo seleccionado por ahora. Elegilo cuando quieras, o dejá esta vista vacía hasta pasar al detalle que necesites.
                    </div>
                  ) : studentsQuery.error ? (
                    <div className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                      No pude recuperar los estudiantes del grupo. {getErrorMessage(studentsQuery.error)}
                    </div>
                  ) : studentsQuery.isLoading ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-24 rounded-2xl" />)}
                    </div>
                  ) : filteredStudentPerformanceRows.length > 0 ? (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-border/70 bg-white/85">
                      <div className="hidden grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_120px_120px_110px] gap-3 border-b border-border/70 bg-muted/30 px-4 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground md:grid">
                        <p>Estudiante</p>
                        <p>Documento / ID</p>
                        <p>Partidas</p>
                        <p>Turnos</p>
                        <p>Acierto</p>
                      </div>
                      <div className="divide-y divide-border/70">
                        {filteredStudentPerformanceRows.map((entry) => {
                          const student = entry.student;

                          return (
                            <Link
                              key={student.id}
                              href={buildInstitutionStudentDetailHref({
                                institutionId: activeInstitutionId as string,
                                groupId: selectedGroup.id,
                                studentId: student.id,
                              })}
                              className="grid w-full gap-3 px-4 py-4 text-left transition hover:bg-primary/5 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_120px_120px_110px] md:items-center"
                            >
                              <div className="flex min-w-0 items-start gap-3">
                                <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-primary/10 font-semibold text-primary">
                                  {student.imageUrl ? (
                                    <img src={student.imageUrl} alt={student.fullName} className="h-full w-full object-cover" />
                                  ) : (
                                    <span>{getPersonInitials(student.fullName)}</span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="truncate text-sm font-semibold text-foreground">{student.fullName}</p>
                                    <Badge variant="outline">Ver ficha</Badge>
                                  </div>
                                  <p className="mt-1 text-xs text-muted-foreground">Última actividad: {formatDateTime(entry.lastParticipation)}</p>
                                  <p className="mt-1 text-xs text-muted-foreground">Abrir página interna del estudiante</p>
                                </div>
                              </div>
                              <div className="text-sm text-foreground">
                                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground md:hidden">Documento / ID</p>
                                <p className="font-medium">{student.fileNumber || "-"}</p>
                              </div>
                              <div className="text-sm text-foreground">
                                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground md:hidden">Partidas</p>
                                <p className="font-medium">{entry.gamesCount}</p>
                              </div>
                              <div className="text-sm text-foreground">
                                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground md:hidden">Turnos</p>
                                <p className="font-medium">{entry.turnsCount}</p>
                              </div>
                              <div className="text-sm text-foreground">
                                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground md:hidden">Acierto</p>
                                <Badge variant={entry.successRate >= 70 ? "success" : entry.successRate >= 40 ? "secondary" : "outline"}>{entry.successRate}%</Badge>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ) : selectedGroupStudents.length > 0 ? (
                    <div className="mt-4 rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
                      No encontré estudiantes que coincidan con la búsqueda o los filtros activos.
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
                      Este grupo todavía no tiene perfiles cargados. Cuando subas el Excel, van a aparecer acá.
                    </div>
                  )}
              </div>

            </>
          )}
        </CardContent>
      </Card>

      <StudentImportPanel
        token={tokens?.accessToken}
        institutionId={selectedInstitution?.id ?? null}
        institutionName={selectedInstitution?.name ?? null}
        user={currentUser}
      />

      <DeleteRecordDialog
        open={isDeleteInstitutionDialogOpen}
        onClose={() => setIsDeleteInstitutionDialogOpen(false)}
        onConfirm={handleDelete}
        isPending={deleteInstitutionMutation.isPending}
        title={selectedInstitution ? `Eliminar ${selectedInstitution.name}` : "Eliminar institución"}
        description={selectedInstitution
          ? "La institución seleccionada dejará de estar disponible en el módulo y en sus listados relacionados. Confirmá solo si querés ejecutar la eliminación real."
          : "Confirmá la eliminación de la institución seleccionada."}
        confirmLabel="Sí, eliminar institución"
      />

      <DeleteRecordDialog
        open={isDeleteGroupDialogOpen}
        onClose={() => setIsDeleteGroupDialogOpen(false)}
        onConfirm={handleDeleteSelectedGroup}
        isPending={deleteClassGroupMutation.isPending}
        title={selectedGroup ? `Eliminar grupo ${selectedGroup.name}` : "Eliminar grupo"}
        description={selectedGroup
          ? "El grupo seleccionado se quitará del detalle institucional y dejará de aparecer en este flujo. Confirmá solo si querés ejecutar la eliminación real."
          : "Confirmá la eliminación del grupo seleccionado."}
        confirmLabel="Sí, eliminar grupo"
      />
    </div>
  );
}
