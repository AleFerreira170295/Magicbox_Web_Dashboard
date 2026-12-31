"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Phone, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { SectionHeader } from "@/components/section-header";
import { DeleteRecordDialog } from "@/components/delete-record-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListPaginationControls, useListPagination } from "@/components/ui/list-pagination-controls";
import { DateCell, ListCard, ListToolbar, Muted, NameCell, StatGrid, StatTile, StatusPill, ToolbarSelect, resultsText, roleLabel } from "@/components/list-kit";
import { Modal } from "@/components/ui/modal";
import { useNotifications } from "@/components/ui/notifications";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  createPermission as createPermissionRequest,
  deletePermission as deletePermissionRequest,
  useAccessActions,
  useAccessAuditEvents,
  useAccessFeatures,
  usePermissions,
} from "@/features/access-control/api";
import type { PermissionRecord } from "@/features/access-control/types";
import { useAuth } from "@/features/auth/auth-context";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import { useInstitutions } from "@/features/institutions/api";
import { createUser, deleteUser, updateUser, uploadUserImage, useUsers } from "@/features/users/api";
import type { CreateUserPayload, UpdateUserPayload, UserMutationPayload, UserRecord } from "@/features/users/types";
import { cn, formatDateTime, getErrorMessage } from "@/lib/utils";
import { useRevealOnChange } from "@/lib/use-reveal-on-change";

const userTypeOptions = [
  { value: "web", label: "Web" },
  { value: "mobile", label: "Mobile" },
  { value: "web|mobile", label: "Web + Mobile" },
] as const;

const actionOrder = ["read", "create", "update", "delete"];
const GLOBAL_SCOPE = "__global__";

const roleBundles = [
  {
    role: "admin",
    label: "Admin",
    hint: "Operación global: usuarios, permisos e instituciones.",
    permissionKeys: [
      "user:read",
      "user:create",
      "user:update",
      "user:delete",
      "access_control:read",
      "access_control:create",
      "access_control:update",
      "educational_center:read",
      "educational_center:create",
      "educational_center:update",
      "ble_device:read",
      "game_data:read",
    ],
  },
  {
    role: "director",
    label: "Director",
    hint: "Lectura institucional y seguimiento operativo.",
    permissionKeys: ["user:read", "educational_center:read", "ble_device:read", "game_data:read"],
  },
  {
    role: "teacher",
    label: "Docente",
    hint: "Seguimiento pedagógico y uso operativo básico.",
    permissionKeys: ["game_data:read", "ble_device:read"],
  },
  {
    role: "family",
    label: "Familia",
    hint: "Lectura acotada orientada a experiencia familiar.",
    permissionKeys: ["game_data:read"],
  },
  {
    role: "researcher",
    label: "Investigación",
    hint: "Consulta de datos con alcance controlado.",
    permissionKeys: ["game_data:read"],
  },
] as const;

const usersMessages: Record<AppLanguage, {
  header: {
    eyebrow: { default: string; scoped: string };
    title: string;
    descriptionDefault: string;
    descriptionScoped: (name: string) => string;
    searchPlaceholder: string;
    newUser: string;
    creationUnavailable: string;
    activeInstitution: (name: string) => string;
  };
  summary: {
    loadedUsers: string;
    withExplicitPermissions: string;
    adminProfiles: string;
    needsReview: string;
    withImage: string;
    viewAll: string;
    viewFocus: string;
    activeFocus: string;
  };
  filters: {
    institution: string;
    role: string;
    focus: string;
    all: string;
    withNotes: string;
    withAcl: string;
    withoutImage: string;
    withImage: string;
    withoutAcl: string;
    teachers: string;
    admins: string;
    clearFilters: string;
  };
  results: {
    title: string;
    summary: (filtered: number, total: number) => string;
    overview: string;
    clear: string;
    searchChip: (value: string) => string;
    institutionChip: (value: string) => string;
    roleChip: (value: string) => string;
    focusChip: (value: string) => string;
  };
  list: {
    title: string;
    description: string;
    user: string;
    roles: string;
    permissions: string;
    institution: string;
    state: string;
    updated: string;
    empty: string;
    noRole: string;
    explicitCount: (count: number) => string;
    noExplicitAcl: string;
    active: string;
    deleted: string;
    image: string;
    noImage: string;
    review: string;
  };
  side: {
    title: string;
    description: string;
    empty: string;
    editSelected: string;
    quickLinks: string;
    quickLinksHint: (name: string) => string;
    userDevices: string;
    uploadedGames: string;
  };
  editor: {
    createTitle: string;
    editTitle: string;
    modalCreateDescription: string;
    modalEditDescription: string;
  };
  deleteDialog: {
    title: string;
    titleWithName: (name: string) => string;
    description: string;
    descriptionWithSelection: string;
    confirm: string;
  };
}> = {
  es: {
    header: {
      eyebrow: { default: "Gobernanza", scoped: "Admin. institucional" },
      title: "Usuarios",
      descriptionDefault: "Gestioná usuarios, roles y permisos explícitos desde un solo lugar.",
      descriptionScoped: (name) => `Vista ajustada a ${name}. Los listados y acciones respetan el acceso disponible.`,
      searchPlaceholder: "Buscar por nombre, email, rol o permiso",
      newUser: "Nuevo usuario",
      creationUnavailable: "Alta no disponible",
      activeInstitution: (name) => `Institución activa: ${name}`,
    },
    summary: {
      loadedUsers: "Usuarios cargados",
      withExplicitPermissions: "Con permisos explícitos",
      adminProfiles: "Perfiles admin",
      needsReview: "Necesitan revisión",
      withImage: "Con imagen cargada",
      viewAll: "Ver todos",
      viewFocus: "Ver foco",
      activeFocus: "Foco activo",
    },
    filters: {
      institution: "Institución",
      role: "Rol",
      focus: "Enfoque",
      all: "Todos",
      withNotes: "Con observaciones",
      withAcl: "Con permisos especiales",
      withoutImage: "Sin imagen",
      withImage: "Con imagen",
      withoutAcl: "Sin permisos especiales",
      teachers: "Docentes",
      admins: "Admins",
      clearFilters: "Limpiar filtros",
    },
    results: {
      title: "Resultados",
      summary: (filtered, total) => `${filtered} de ${total} usuarios con el recorte actual.`,
      overview: "Vista general",
      clear: "Limpiar",
      searchChip: (value) => `Búsqueda · ${value}`,
      institutionChip: (value) => `Institución · ${value}`,
      roleChip: (value) => `Rol · ${value}`,
      focusChip: (value) => `Enfoque · ${value}`,
    },
    list: {
      title: "Padrón de usuarios",
      description: "Buscá, filtrá y seleccioná un usuario para editar sus datos o revisar su acceso.",
      user: "Usuario",
      roles: "Roles",
      permissions: "Permisos",
      institution: "Institución",
      state: "Estado",
      updated: "Actualizado",
      empty: "No hay usuarios para mostrar con los filtros actuales.",
      noRole: "sin rol",
      explicitCount: (count) => `${count} explícitos`,
      noExplicitAcl: "sin permisos especiales",
      active: "activo",
      deleted: "eliminado",
      image: "imagen",
      noImage: "sin imagen",
      review: "revisar",
    },
    side: {
      title: "Edición y alta",
      description: "Abrí el formulario sin perder de vista el padrón de usuarios.",
      empty: "Seleccioná un usuario de la tabla para editarlo o usá el alta rápida para crear uno nuevo sin perder contexto del padrón.",
      editSelected: "Editar seleccionado",
      quickLinks: "Cruces rápidos",
      quickLinksHint: (name) => `Abrí dispositivos y partidas ya filtrados por ${name} para seguir actividad y vínculos sin rehacer la búsqueda.`,
      userDevices: "Ver dispositivos del usuario",
      uploadedGames: "Ver partidas subidas",
    },
    editor: {
      createTitle: "Alta de usuario",
      editTitle: "Editar usuario",
      modalCreateDescription: "Completá el formulario sin salir del módulo.",
      modalEditDescription: "Ajustá datos base, vínculo institucional y contexto de acceso.",
    },
    deleteDialog: {
      title: "Eliminar usuario",
      titleWithName: (name) => `Eliminar a ${name}`,
      description: "Confirmá la eliminación del usuario seleccionado.",
      descriptionWithSelection: "Se va a borrar el usuario seleccionado y dejará de estar disponible en el padrón visible. Confirmá solo si querés ejecutar la eliminación real.",
      confirm: "Sí, eliminar usuario",
    },
  },
  en: {
    header: {
      eyebrow: { default: "Governance", scoped: "Institution admin" },
      title: "Users",
      descriptionDefault: "Manage users, roles, and explicit permissions from one place.",
      descriptionScoped: (name) => `View scoped to ${name}. Lists and actions respect the available access.`,
      searchPlaceholder: "Search by name, email, role, or permission",
      newUser: "New user",
      creationUnavailable: "Creation unavailable",
      activeInstitution: (name) => `Active institution: ${name}`,
    },
    summary: {
      loadedUsers: "Loaded users",
      withExplicitPermissions: "With explicit permissions",
      adminProfiles: "Admin profiles",
      needsReview: "Need review",
      withImage: "With profile image",
      viewAll: "View all",
      viewFocus: "View focus",
      activeFocus: "Active focus",
    },
    filters: {
      institution: "Institution",
      role: "Role",
      focus: "Focus",
      all: "All",
      withNotes: "With notes",
      withAcl: "With explicit ACL",
      withoutImage: "Without image",
      withImage: "With image",
      withoutAcl: "Without explicit ACL",
      teachers: "Teachers",
      admins: "Admins",
      clearFilters: "Clear filters",
    },
    results: {
      title: "Results",
      summary: (filtered, total) => `${filtered} of ${total} users match the current view.`,
      overview: "Overview",
      clear: "Clear",
      searchChip: (value) => `Search · ${value}`,
      institutionChip: (value) => `Institution · ${value}`,
      roleChip: (value) => `Role · ${value}`,
      focusChip: (value) => `Focus · ${value}`,
    },
    list: {
      title: "User roster",
      description: "Search, filter, and select a user to edit their data or review their access.",
      user: "User",
      roles: "Roles",
      permissions: "Permissions",
      institution: "Institution",
      state: "State",
      updated: "Updated",
      empty: "There are no users to show with the current filters.",
      noRole: "no role",
      explicitCount: (count) => `${count} explicit`,
      noExplicitAcl: "no explicit ACL",
      active: "active",
      deleted: "deleted",
      image: "image",
      noImage: "no image",
      review: "review",
    },
    side: {
      title: "Edit and create",
      description: "Open the form without losing sight of the user roster.",
      empty: "Select a user from the table to edit them, or use quick create to add one without losing roster context.",
      editSelected: "Edit selected",
      quickLinks: "Quick links",
      quickLinksHint: (name) => `Open devices and games already filtered by ${name} to follow activity and links without rebuilding the search.`,
      userDevices: "View user devices",
      uploadedGames: "View uploaded games",
    },
    editor: {
      createTitle: "Create user",
      editTitle: "Edit user",
      modalCreateDescription: "Complete the form without leaving the module.",
      modalEditDescription: "Adjust base data, institutional link, and access context.",
    },
    deleteDialog: {
      title: "Delete user",
      titleWithName: (name) => `Delete ${name}`,
      description: "Confirm deletion of the selected user.",
      descriptionWithSelection: "The selected user will be deleted and will no longer be available in the visible roster. Confirm only if you want to execute the real deletion.",
      confirm: "Yes, delete user",
    },
  },
  pt: {
    header: {
      eyebrow: { default: "Governança", scoped: "Admin. institucional" },
      title: "Usuários",
      descriptionDefault: "Gerencie usuários, papéis e permissões explícitas em um só lugar.",
      descriptionScoped: (name) => `Visão ajustada a ${name}. As listas e ações respeitam o acesso disponível.`,
      searchPlaceholder: "Buscar por nome, email, papel ou permissão",
      newUser: "Novo usuário",
      creationUnavailable: "Cadastro indisponível",
      activeInstitution: (name) => `Instituição ativa: ${name}`,
    },
    summary: {
      loadedUsers: "Usuários carregados",
      withExplicitPermissions: "Com permissões explícitas",
      adminProfiles: "Perfis admin",
      needsReview: "Precisam de revisão",
      withImage: "Com imagem carregada",
      viewAll: "Ver todos",
      viewFocus: "Ver foco",
      activeFocus: "Foco ativo",
    },
    filters: {
      institution: "Instituição",
      role: "Papel",
      focus: "Foco",
      all: "Todos",
      withNotes: "Com observações",
      withAcl: "Com permissões especiais",
      withoutImage: "Sem imagem",
      withImage: "Com imagem",
      withoutAcl: "Sem permissões especiais",
      teachers: "Docentes",
      admins: "Admins",
      clearFilters: "Limpar filtros",
    },
    results: {
      title: "Resultados",
      summary: (filtered, total) => `${filtered} de ${total} usuários com o recorte atual.`,
      overview: "Visão geral",
      clear: "Limpar",
      searchChip: (value) => `Busca · ${value}`,
      institutionChip: (value) => `Instituição · ${value}`,
      roleChip: (value) => `Papel · ${value}`,
      focusChip: (value) => `Foco · ${value}`,
    },
    list: {
      title: "Lista de usuários",
      description: "Busque, filtre e selecione um usuário para editar seus dados ou revisar seu acesso.",
      user: "Usuário",
      roles: "Papéis",
      permissions: "Permissões",
      institution: "Instituição",
      state: "Estado",
      updated: "Atualizado",
      empty: "Não há usuários para mostrar com os filtros atuais.",
      noRole: "sem papel",
      explicitCount: (count) => `${count} explícitas`,
      noExplicitAcl: "sem ACL explícita",
      active: "ativo",
      deleted: "excluído",
      image: "imagem",
      noImage: "sem imagem",
      review: "revisar",
    },
    side: {
      title: "Edição e cadastro",
      description: "Abra o formulário sem perder a lista de usuários de vista.",
      empty: "Selecione um usuário na tabela para editá-lo ou use o cadastro rápido para criar um novo sem perder o contexto da lista.",
      editSelected: "Editar selecionado",
      quickLinks: "Links rápidos",
      quickLinksHint: (name) => `Abra dispositivos e partidas já filtrados por ${name} para acompanhar atividade e vínculos sem refazer a busca.`,
      userDevices: "Ver dispositivos do usuário",
      uploadedGames: "Ver partidas enviadas",
    },
    editor: {
      createTitle: "Cadastro de usuário",
      editTitle: "Editar usuário",
      modalCreateDescription: "Complete o formulário sem sair do módulo.",
      modalEditDescription: "Ajuste dados base, vínculo institucional e contexto de acesso.",
    },
    deleteDialog: {
      title: "Excluir usuário",
      titleWithName: (name) => `Excluir ${name}`,
      description: "Confirme a exclusão do usuário selecionado.",
      descriptionWithSelection: "O usuário selecionado será excluído e deixará de estar disponível na lista visível. Confirme apenas se quiser executar a exclusão real.",
      confirm: "Sim, excluir usuário",
    },
  },
};

type FormMode = "create" | "edit";
type UsersFocusFilter = "all" | "review" | "no_image" | "with_image" | "no_acl" | "with_acl" | "teachers" | "admins";

type FeedbackState = {
  type: "success" | "error";
  message: string;
} | null;

type UserFormState = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  userType: CreateUserPayload["userType"];
  roles: string[];
  educationalCenterId: string;
  adminInstitutionIds: string[];
  imageUrl: string;
  addressFirstLine: string;
  addressSecondLine: string;
  countryCode: string;
  city: string;
  state: string;
  postalCode: string;
};

type EnrichedPermission = PermissionRecord & {
  key: string;
  featureCode: string;
  featureName: string;
  actionCode: string;
  actionName: string;
};

type UserRow = UserRecord & {
  explicitPermissions: EnrichedPermission[];
  explicitPermissionKeys: string[];
  inferredRoles: string[];
  needsReview: boolean;
};

function emptyFormState(): UserFormState {
  return {
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phoneNumber: "",
    userType: "web",
    roles: [],
    educationalCenterId: "",
    adminInstitutionIds: [],
    imageUrl: "",
    addressFirstLine: "",
    addressSecondLine: "",
    countryCode: "",
    city: "",
    state: "",
    postalCode: "",
  };
}

function formFromUser(user: UserRecord): UserFormState {
  return {
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email,
    password: "",
    phoneNumber: user.phoneNumber || "",
    userType: user.userType === "mobile" || user.userType === "web|mobile" ? user.userType : "web",
    roles: user.roles || [],
    educationalCenterId: user.educationalCenterId || "",
    adminInstitutionIds: user.institutionScopeIds || [],
    imageUrl: user.imageUrl || "",
    addressFirstLine: user.address?.addressFirstLine || "",
    addressSecondLine: user.address?.addressSecondLine || "",
    countryCode: user.address?.countryCode || "",
    city: user.address?.city || "",
    state: user.address?.state || "",
    postalCode: user.address?.postalCode || "",
  };
}

function buildPayload(form: UserFormState, mode: FormMode) {
  if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.phoneNumber.trim()) {
    return { error: "Completá nombre, apellido, email y teléfono." };
  }

  if (mode === "create" && form.password.trim().length < 8) {
    return { error: "La contraseña inicial debe tener al menos 8 caracteres." };
  }

  const addressTouched = [
    form.addressFirstLine,
    form.addressSecondLine,
    form.countryCode,
    form.city,
    form.state,
    form.postalCode,
  ].some((value) => value.trim().length > 0);

  if (addressTouched && (!form.addressFirstLine.trim() || !form.city.trim() || !form.countryCode.trim())) {
    return { error: "Si cargás dirección, completá al menos calle, ciudad y país." };
  }

  const roles = Array.from(new Set(form.roles)).sort();
  const adminInstitutionIds = Array.from(new Set(form.adminInstitutionIds.filter(Boolean))).sort();
  if (!roles.includes("admin") && adminInstitutionIds.length > 0) {
    return { error: "Solo los usuarios con rol admin pueden tener varias instituciones asignadas." };
  }

  const payload: UserMutationPayload = {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim().toLowerCase(),
    phoneNumber: form.phoneNumber.trim(),
    userType: form.userType,
    roles,
    educationalCenterId: form.educationalCenterId.trim() || null,
    adminInstitutionIds: roles.includes("admin") ? adminInstitutionIds : [],
    imageUrl: form.imageUrl.trim() || null,
    address: addressTouched
      ? {
          addressFirstLine: form.addressFirstLine.trim(),
          addressSecondLine: form.addressSecondLine.trim() || null,
          countryCode: form.countryCode.trim().toUpperCase(),
          city: form.city.trim(),
          state: form.state.trim() || null,
          postalCode: form.postalCode.trim() || null,
        }
      : null,
  };

  if (mode === "create") {
    return {
      payload: {
        ...payload,
        password: form.password,
      } as CreateUserPayload,
    };
  }

  return { payload: payload as UpdateUserPayload };
}

function getUserInitials(user: Pick<UserRecord, "firstName" | "lastName" | "fullName">) {
  const first = user.firstName?.trim()?.slice(0, 1) || "";
  const last = user.lastName?.trim()?.slice(0, 1) || "";
  const combined = `${first}${last}`.toUpperCase();
  if (combined) return combined;

  return user.fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("") || "US";
}

function buildUserRelationHref(pathname: string, user: Pick<UserRecord, "id" | "fullName">) {
  const params = new URLSearchParams({
    ownerUserId: user.id,
    ownerUserName: user.fullName,
  });
  return `${pathname}?${params.toString()}`;
}

function UserAvatar({
  user,
  className,
}: {
  user: Pick<UserRecord, "firstName" | "lastName" | "fullName" | "imageUrl">;
  className?: string;
}) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white font-semibold text-primary", className)}>
      {user.imageUrl ? (
        <img src={user.imageUrl} alt={user.fullName} className="h-full w-full object-cover" />
      ) : (
        <span>{getUserInitials(user)}</span>
      )}
    </div>
  );
}

function inferRoles(user: UserRecord, permissionKeys: string[]) {
  const roles = new Set(user.roles);
  const keySet = new Set(permissionKeys);
  const userType = (user.userType || "").toUpperCase();

  if (
    keySet.has("access_control:read") ||
    keySet.has("access_control:update") ||
    keySet.has("user:create") ||
    keySet.has("user:update") ||
    keySet.has("user:delete")
  ) {
    roles.add("admin");
  } else if (keySet.has("user:read") || keySet.has("educational_center:read")) {
    roles.add("director");
  }

  if (keySet.has("game_data:read") && userType.includes("WEB")) {
    roles.add("teacher");
  }

  if (keySet.has("game_data:read") && userType.includes("MOBILE")) {
    roles.add("family");
  }

  return Array.from(roles);
}

const usersListText: Record<AppLanguage, {
  users: string; teachers: string; admins: string; incomplete: string; incompleteShort: string; incompleteHint: string; complete: string;
  show: string; withSpecial: string; noun: string; role: string; data: string; active: string; deleted: string;
  special: (n: number) => string; missingPrefix: string; missing: { institution: string; phone: string; address: string };
}> = {
  es: {
    users: "Usuarios", teachers: "Docentes", admins: "Administradores", incomplete: "Datos incompletos", incompleteShort: "Incompletos", incompleteHint: "Falta institución, teléfono o dirección", complete: "Completos",
    show: "Ver", withSpecial: "Con permisos especiales", noun: "usuarios", role: "Rol", data: "Datos", active: "Activo", deleted: "Eliminado",
    special: (n) => (n === 1 ? "1 permiso especial" : `${n} permisos especiales`), missingPrefix: "Falta:", missing: { institution: "institución", phone: "teléfono", address: "dirección" },
  },
  en: {
    users: "Users", teachers: "Teachers", admins: "Administrators", incomplete: "Incomplete details", incompleteShort: "Incomplete", incompleteHint: "Missing institution, phone, or address", complete: "Complete",
    show: "Show", withSpecial: "With special permissions", noun: "users", role: "Role", data: "Details", active: "Active", deleted: "Deleted",
    special: (n) => (n === 1 ? "1 special permission" : `${n} special permissions`), missingPrefix: "Missing:", missing: { institution: "institution", phone: "phone", address: "address" },
  },
  pt: {
    users: "Usuários", teachers: "Professores", admins: "Administradores", incomplete: "Dados incompletos", incompleteShort: "Incompletos", incompleteHint: "Falta instituição, telefone ou endereço", complete: "Completos",
    show: "Ver", withSpecial: "Com permissões especiais", noun: "usuários", role: "Papel", data: "Dados", active: "Ativo", deleted: "Excluído",
    special: (n) => (n === 1 ? "1 permissão especial" : `${n} permissões especiais`), missingPrefix: "Falta:", missing: { institution: "instituição", phone: "telefone", address: "endereço" },
  },
};

function SelectField({
  value,
  onChange,
  children,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className="flex h-10 w-full rounded-lg border border-input bg-white px-3 py-2 text-sm text-foreground shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </select>
  );
}

export function UsersTable() {
  const { language } = useLanguage();
  const t = usersMessages[language];
  const UL = usersListText[language];
  const { notify } = useNotifications();
  const { tokens, user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const usersQuery = useUsers(tokens?.accessToken);
  const institutionsQuery = useInstitutions(tokens?.accessToken);
  const permissionsQuery = usePermissions(tokens?.accessToken);
  const actionsQuery = useAccessActions(tokens?.accessToken);
  const featuresQuery = useAccessFeatures(tokens?.accessToken);

  const [query, setQuery] = useState("");
  const [institutionFilter, setInstitutionFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [focusFilter, setFocusFilter] = useState<UsersFocusFilter>("all");
  // Al cambiar un filtro, la pantalla baja a los resultados.
  const resultsRef = useRevealOnChange<HTMLDivElement>([institutionFilter, roleFilter, focusFilter]);
  const [mode, setMode] = useState<FormMode>("edit");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  // Al elegir un elemento, la pantalla baja a su detalle.
  const detailRef = useRevealOnChange<HTMLDivElement>([selectedUserId], Boolean(selectedUserId));
  const [form, setForm] = useState<UserFormState>(emptyFormState);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [aclScope, setAclScope] = useState<string>(GLOBAL_SCOPE);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const auditEventsQuery = useAccessAuditEvents(tokens?.accessToken, selectedUserId || undefined, 20);

  function showFeedback(nextFeedback: FeedbackState) {
    setFeedback(nextFeedback);
    if (!nextFeedback) return;
    notify({
      tone: nextFeedback.type,
      message: nextFeedback.message,
    });
  }

  const rawUsers = useMemo(() => usersQuery.data?.data ?? [], [usersQuery.data?.data]);
  const institutions = useMemo(() => institutionsQuery.data?.data ?? [], [institutionsQuery.data?.data]);
  const permissions = useMemo(() => permissionsQuery.data?.data ?? [], [permissionsQuery.data?.data]);
  const actions = useMemo(() => actionsQuery.data?.data ?? [], [actionsQuery.data?.data]);
  const features = useMemo(() => featuresQuery.data?.data ?? [], [featuresQuery.data?.data]);

  const institutionsById = useMemo(
    () => new Map(institutions.map((institution) => [institution.id, institution.name])),
    [institutions],
  );

  const scopedInstitutionId = institutions.length === 1 ? institutions[0]?.id || null : null;
  const scopedInstitutionName = scopedInstitutionId ? institutionsById.get(scopedInstitutionId) || scopedInstitutionId : null;
  const isInstitutionAdminView = Boolean(scopedInstitutionId && currentUser?.educationalCenterId === scopedInstitutionId);
  const currentPermissionKeys = useMemo(() => new Set(currentUser?.permissions || []), [currentUser?.permissions]);
  const hasGlobalAdminRole = currentUser?.roles.includes("admin") || false;
  const hasResolvedCapabilities = hasGlobalAdminRole || currentPermissionKeys.size > 0;

  function hasAnyPermission(...keys: string[]) {
    if (hasGlobalAdminRole) return true;
    if (!hasResolvedCapabilities) return true;
    return keys.some((key) => currentPermissionKeys.has(key));
  }

  const canCreateUsers = hasAnyPermission("user:create");
  const canUpdateUsers = hasAnyPermission("user:update");
  const canDeleteUsers = hasAnyPermission("user:delete");
  const canReadAcl = hasAnyPermission("access_control:read", "access-control:read");
  const canManageAcl = hasAnyPermission(
    "access_control:create",
    "access_control:update",
    "access_control:delete",
    "access-control:create",
    "access-control:update",
    "access-control:delete",
  );
  const canApplyBundles = canUpdateUsers && canManageAcl;
  const canSubmitForm = mode === "create" ? canCreateUsers : canUpdateUsers;

  const actionsById = useMemo(() => new Map(actions.map((action) => [action.id, action])), [actions]);
  const featuresById = useMemo(() => new Map(features.map((feature) => [feature.id, feature])), [features]);
  const catalogByKey = useMemo(
    () =>
      new Map(
        features.flatMap((feature) =>
          actions.map((action) => [
            `${feature.code}:${action.code}`,
            { featureId: feature.id, actionId: action.id, featureName: feature.name, actionName: action.name },
          ]),
        ),
      ),
    [actions, features],
  );

  const enrichedPermissions = useMemo<EnrichedPermission[]>(() => {
    return permissions
      .map((permission) => {
        const feature = featuresById.get(permission.featureId);
        const action = actionsById.get(permission.actionId);
        if (!feature || !action) return null;
        return {
          ...permission,
          key: `${feature.code}:${action.code}`,
          featureCode: feature.code,
          featureName: feature.name,
          actionCode: action.code,
          actionName: action.name,
        };
      })
      .filter(Boolean) as EnrichedPermission[];
  }, [actionsById, featuresById, permissions]);

  const permissionsByUserId = useMemo(() => {
    const map = new Map<string, EnrichedPermission[]>();
    for (const permission of enrichedPermissions) {
      const current = map.get(permission.userId) || [];
      current.push(permission);
      map.set(permission.userId, current);
    }
    return map;
  }, [enrichedPermissions]);

  const users = useMemo<UserRow[]>(() => {
    return rawUsers.map((user) => {
      const explicitPermissions = permissionsByUserId.get(user.id) || [];
      const explicitPermissionKeys = Array.from(new Set(explicitPermissions.map((item) => item.key)));
      const inferredRoles = inferRoles(user, explicitPermissionKeys);
      const institutionScopeIds = user.institutionScopeIds || [];
      const hasInstitutionAccess = Boolean(user.educationalCenterId || institutionScopeIds.length > 0);
      const needsReview = !hasInstitutionAccess || !user.phoneNumber || !user.address;

      return {
        ...user,
        explicitPermissions,
        explicitPermissionKeys,
        inferredRoles,
        needsReview,
      };
    });
  }, [permissionsByUserId, rawUsers]);

  const selectedUser = useMemo(
    () => users.find((item) => item.id === selectedUserId) || null,
    [selectedUserId, users],
  );

  useEffect(() => {
    if (!scopedInstitutionId) return;
    setInstitutionFilter((current) => current || scopedInstitutionId);
    setAclScope((current) => (current === GLOBAL_SCOPE ? scopedInstitutionId : current || scopedInstitutionId));
    setForm((current) =>
      current.educationalCenterId
        ? current
        : {
            ...current,
            educationalCenterId: scopedInstitutionId,
          },
    );
  }, [scopedInstitutionId]);

  const availableRoles = useMemo(
    () => Array.from(new Set(users.flatMap((user) => user.inferredRoles))).sort(),
    [users],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return users.filter((item) => {
      const matchesQuery = !normalized ||
        [
          item.fullName,
          item.email,
          item.phoneNumber,
          item.userType,
          item.educationalCenterId,
          institutionsById.get(item.educationalCenterId || ""),
          (item.institutionScopeIds || []).map((scopeId) => institutionsById.get(scopeId) || scopeId).join(", "),
          item.inferredRoles.join(", "),
          item.explicitPermissionKeys.join(", "),
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalized));

      const matchesInstitution = !institutionFilter || item.educationalCenterId === institutionFilter || (item.institutionScopeIds || []).includes(institutionFilter);
      const matchesRole = !roleFilter || item.inferredRoles.includes(roleFilter);
      const matchesFocus = (() => {
        switch (focusFilter) {
          case "review":
            return item.needsReview;
          case "no_image":
            return !item.imageUrl;
          case "with_image":
            return Boolean(item.imageUrl);
          case "no_acl":
            return item.explicitPermissionKeys.length === 0;
          case "with_acl":
            return item.explicitPermissionKeys.length > 0;
          case "teachers":
            return item.inferredRoles.includes("teacher");
          case "admins":
            return item.inferredRoles.includes("admin") || item.inferredRoles.includes("institution-admin");
          default:
            return true;
        }
      })();

      return matchesQuery && matchesInstitution && matchesRole && matchesFocus;
    });
  }, [focusFilter, institutionFilter, institutionsById, query, roleFilter, users]);

  const pagination = useListPagination(filtered);

  const auditEventsPagination = useListPagination(auditEventsQuery.data || []);

  const metrics = useMemo(() => {
    const permissionedUsers = users.filter((item) => item.explicitPermissionKeys.length > 0).length;
    const adminLikeUsers = users.filter((item) => item.inferredRoles.includes("admin") || item.inferredRoles.includes("institution-admin")).length;
    const usersWithImage = users.filter((item) => Boolean(item.imageUrl)).length;
    const reviewUsers = users.filter((item) => item.needsReview).length;
    const usersWithoutAcl = users.filter((item) => item.explicitPermissionKeys.length === 0).length;
    const teacherUsers = users.filter((item) => item.inferredRoles.includes("teacher")).length;

    return {
      totalUsers: usersQuery.data?.total || users.length,
      permissionedUsers,
      adminLikeUsers,
      usersWithImage,
      reviewUsers,
      usersWithoutAcl,
      teacherUsers,
    };
  }, [users, usersQuery.data?.total]);

  const focusSegments = useMemo(
    () => [
      { key: "all" as const, label: t.filters.all, count: metrics.totalUsers },
      { key: "review" as const, label: t.filters.withNotes, count: metrics.reviewUsers },
      { key: "with_acl" as const, label: t.filters.withAcl, count: metrics.permissionedUsers },
      { key: "no_image" as const, label: t.filters.withoutImage, count: metrics.totalUsers - metrics.usersWithImage },
      { key: "with_image" as const, label: t.filters.withImage, count: metrics.usersWithImage },
      { key: "no_acl" as const, label: t.filters.withoutAcl, count: metrics.usersWithoutAcl },
      { key: "teachers" as const, label: t.filters.teachers, count: metrics.teacherUsers },
      { key: "admins" as const, label: t.filters.admins, count: metrics.adminLikeUsers },
    ],
    [metrics.adminLikeUsers, metrics.permissionedUsers, metrics.reviewUsers, metrics.teacherUsers, metrics.totalUsers, metrics.usersWithImage, metrics.usersWithoutAcl, t.filters.admins, t.filters.all, t.filters.teachers, t.filters.withAcl, t.filters.withImage, t.filters.withNotes, t.filters.withoutAcl, t.filters.withoutImage],
  );

  const activeFilterChips = useMemo(
    () => [
      query.trim() ? t.results.searchChip(query.trim()) : null,
      institutionFilter ? t.results.institutionChip(institutionsById.get(institutionFilter) || institutionFilter) : null,
      roleFilter ? t.results.roleChip(roleFilter) : null,
      focusFilter !== "all" ? t.results.focusChip(focusSegments.find((segment) => segment.key === focusFilter)?.label || focusFilter) : null,
    ].filter((value): value is string => Boolean(value)),
    [focusFilter, focusSegments, institutionFilter, institutionsById, query, roleFilter, t.results],
  );

  const permissionsByFeature = useMemo(() => {
    if (!selectedUser) return [] as Array<{ featureId: string; featureName: string; featureCode: string; actions: typeof actions }>;

    const sortedActions = [...actions].sort((left, right) => {
      const leftIndex = actionOrder.indexOf(left.code);
      const rightIndex = actionOrder.indexOf(right.code);
      return (leftIndex === -1 ? 999 : leftIndex) - (rightIndex === -1 ? 999 : rightIndex) || left.code.localeCompare(right.code);
    });

    return [...features]
      .sort((left, right) => left.code.localeCompare(right.code))
      .map((feature) => ({
        featureId: feature.id,
        featureName: feature.name,
        featureCode: feature.code,
        actions: sortedActions,
      }));
  }, [actions, features, selectedUser]);

  const createUserMutation = useMutation({
    mutationFn: async ({ payload, imageFile }: { payload: CreateUserPayload; imageFile: File | null }) => {
      const createdUser = await createUser(tokens?.accessToken as string, payload);
      if (!imageFile) return createdUser;

      const uploadResult = await uploadUserImage(tokens?.accessToken as string, createdUser.id, imageFile);
      return {
        ...createdUser,
        imageUrl: uploadResult.imageUrl,
      };
    },
    onSuccess: async (createdUser) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["access-audit-events"] }),
      ]);
      showFeedback({ type: "success", message: "Usuario creado correctamente." });
      setMode("edit");
      setSelectedUserId(createdUser.id);
      setForm(formFromUser(createdUser));
      setImageFile(null);
      setIsFormModalOpen(false);
    },
    onError: (error) => {
      showFeedback({ type: "error", message: getErrorMessage(error) });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ userId, payload, imageFile }: { userId: string; payload: UpdateUserPayload; imageFile?: File | null }) => {
      const updatedUser = await updateUser(tokens?.accessToken as string, userId, payload);
      if (!imageFile) return updatedUser;

      const uploadResult = await uploadUserImage(tokens?.accessToken as string, userId, imageFile);
      return {
        ...updatedUser,
        imageUrl: uploadResult.imageUrl,
      };
    },
    onSuccess: async (updatedUser) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["access-audit-events"] }),
      ]);
      showFeedback({ type: "success", message: "Usuario actualizado correctamente." });
      setSelectedUserId(updatedUser.id);
      setForm(formFromUser(updatedUser));
      setImageFile(null);
      setIsFormModalOpen(false);
    },
    onError: (error) => {
      showFeedback({ type: "error", message: getErrorMessage(error) });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: (userId: string) => deleteUser(tokens?.accessToken as string, userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      showFeedback({ type: "success", message: "Usuario eliminado correctamente." });
      setSelectedUserId(null);
      setMode("create");
      setForm(emptyFormState());
      setImageFile(null);
      setIsFormModalOpen(false);
    },
    onError: (error) => {
      showFeedback({ type: "error", message: getErrorMessage(error) });
    },
  });

  const isSaving = createUserMutation.isPending || updateUserMutation.isPending || deleteUserMutation.isPending || permissionBusy;
  const aclUnavailable = permissionsQuery.error || actionsQuery.error || featuresQuery.error;

  function updateFormField<K extends keyof UserFormState>(field: K, value: UserFormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleFormRole(role: string) {
    setForm((current) => ({
      ...current,
      roles: current.roles.includes(role)
        ? current.roles.filter((item) => item !== role)
        : [...current.roles, role].sort(),
      adminInstitutionIds: role === "admin" && current.roles.includes(role) ? [] : current.adminInstitutionIds,
    }));
  }

  async function persistUserRoles(user: UserRow, roles: string[]) {
    if (!tokens?.accessToken) return;
    if (!canUpdateUsers) {
      showFeedback({ type: "error", message: "Tu acceso actual no permite persistir roles de usuario." });
      return;
    }

    await updateUserMutation.mutateAsync({
      userId: user.id,
      payload: {
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email,
        phoneNumber: user.phoneNumber || "",
        userType: user.userType === "mobile" || user.userType === "web|mobile" ? user.userType : "web",
        roles,
        educationalCenterId: user.educationalCenterId || null,
        adminInstitutionIds: user.institutionScopeIds || [],
        imageUrl: user.imageUrl || null,
        address: user.address || null,
      },
    });
  }

  function resolveInstitutionLabel(user: UserRecord) {
    const labels = Array.from(new Set([user.educationalCenterId, ...(user.institutionScopeIds || [])].filter(Boolean) as string[]))
      .map((institutionId) => institutionsById.get(institutionId) || institutionId);
    if (labels.length === 0) return language === "en" ? "No institution" : language === "pt" ? "Sem instituição" : "Sin institución";
    return labels.join(", ");
  }

  function toggleAdminInstitution(institutionId: string) {
    setForm((current) => {
      const selected = current.adminInstitutionIds.includes(institutionId)
        ? current.adminInstitutionIds.filter((item) => item !== institutionId)
        : [...current.adminInstitutionIds, institutionId].sort();
      return { ...current, adminInstitutionIds: selected };
    });
  }

  function resolveScopeLabel(educationalCenterId?: string | null) {
    if (!educationalCenterId) return "Global";
    return institutionsById.get(educationalCenterId) || educationalCenterId;
  }

  function formatAuditEventLabel(eventType: string) {
    const labels: Record<string, string> = {
      "role.assigned": "Rol asignado",
      "role.removed": "Rol removido",
      "permission.created": "Permiso creado",
      "permission.updated": "Permiso actualizado",
      "permission.deleted": "Permiso eliminado",
      "permission.restored": "Permiso restaurado",
    };
    return labels[eventType] || eventType;
  }

  function selectUser(user: UserRow) {
    setMode("edit");
    setSelectedUserId(user.id);
    setAclScope(user.educationalCenterId || scopedInstitutionId || GLOBAL_SCOPE);
    setForm(formFromUser(user));
    setFeedback(null);
    setImageFile(null);
  }

  function resetFilters() {
    setInstitutionFilter(scopedInstitutionId || "");
    setRoleFilter("");
    setFocusFilter("all");
    setQuery("");
  }

  function openCreateUserForm() {
    setMode("create");
    setSelectedUserId(null);
    setAclScope(scopedInstitutionId || GLOBAL_SCOPE);
    setForm({
      ...emptyFormState(),
      educationalCenterId: scopedInstitutionId || "",
    });
    setFeedback(null);
    setImageFile(null);
    setIsFormModalOpen(true);
  }

  function openEditUserForm() {
    if (!selectedUser) return;
    setMode("edit");
    setSelectedUserId(selectedUser.id);
    setAclScope(selectedUser.educationalCenterId || scopedInstitutionId || GLOBAL_SCOPE);
    setForm(formFromUser(selectedUser));
    setFeedback(null);
    setImageFile(null);
    setIsFormModalOpen(true);
  }

  function closeUserForm() {
    setImageFile(null);
    setIsFormModalOpen(false);
  }

  function hasBundle(user: UserRow, bundle: (typeof roleBundles)[number], scope: string = GLOBAL_SCOPE) {
    const scopedKeys = new Set(
      user.explicitPermissions
        .filter((item) => (scope === GLOBAL_SCOPE ? !item.educationalCenterId : item.educationalCenterId === scope))
        .map((item) => item.key),
    );
    return user.roles.includes(bundle.role) && bundle.permissionKeys.every((key) => scopedKeys.has(key));
  }

  function getPermissionEntries(user: UserRow, featureCode: string, actionCode: string, scope: string = GLOBAL_SCOPE) {
    return user.explicitPermissions.filter(
      (item) =>
        item.featureCode === featureCode &&
        item.actionCode === actionCode &&
        (scope === GLOBAL_SCOPE ? !item.educationalCenterId : item.educationalCenterId === scope),
    );
  }

  async function refreshAclQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["access-permissions"] }),
      queryClient.invalidateQueries({ queryKey: ["access-audit-events"] }),
      queryClient.invalidateQueries({ queryKey: ["users"] }),
    ]);
  }

  async function togglePermission(user: UserRow, featureCode: string, actionCode: string, scope: string = GLOBAL_SCOPE) {
    if (!tokens?.accessToken) return;
    if (!canManageAcl) {
      showFeedback({ type: "error", message: "Tu acceso actual no permite editar permisos ACL." });
      return;
    }

    const permissionEntries = getPermissionEntries(user, featureCode, actionCode, scope);
    const catalogEntry = catalogByKey.get(`${featureCode}:${actionCode}`);
    if (!catalogEntry) {
      showFeedback({ type: "error", message: `No encontré el catálogo para ${featureCode}:${actionCode}.` });
      return;
    }

    setPermissionBusy(true);
    setFeedback(null);
    try {
      if (permissionEntries.length > 0) {
        for (const permission of permissionEntries) {
          await deletePermissionRequest(tokens.accessToken, permission.id);
        }
        showFeedback({ type: "success", message: `Permiso ${featureCode}:${actionCode} removido.` });
      } else {
        await createPermissionRequest(tokens.accessToken, {
          userId: user.id,
          featureId: catalogEntry.featureId,
          actionId: catalogEntry.actionId,
          educationalCenterId: scope === GLOBAL_SCOPE ? null : scope,
        });
        showFeedback({
          type: "success",
          message: `Permiso ${featureCode}:${actionCode} agregado en scope ${resolveScopeLabel(scope === GLOBAL_SCOPE ? null : scope)}.`,
        });
      }
      await refreshAclQueries();
    } catch (error) {
      showFeedback({ type: "error", message: getErrorMessage(error) });
    } finally {
      setPermissionBusy(false);
    }
  }

  async function applyBundle(user: UserRow, bundle: (typeof roleBundles)[number], scope: string = GLOBAL_SCOPE) {
    if (!tokens?.accessToken) return;
    if (!canApplyBundles) {
      showFeedback({ type: "error", message: "Necesitás permiso para actualizar usuarios y ACL antes de aplicar bundles." });
      return;
    }

    const scopedKeys = new Set(
      user.explicitPermissions
        .filter((item) => (scope === GLOBAL_SCOPE ? !item.educationalCenterId : item.educationalCenterId === scope))
        .map((item) => item.key),
    );
    const missingKeys = bundle.permissionKeys.filter((key) => !scopedKeys.has(key));
    const nextRoles = Array.from(new Set([...user.roles, bundle.role])).sort();
    if (missingKeys.length === 0 && user.roles.includes(bundle.role)) {
      showFeedback({ type: "success", message: `El bundle ${bundle.label} ya está completo.` });
      return;
    }

    setPermissionBusy(true);
    setFeedback(null);
    try {
      let applied = 0;
      for (const key of missingKeys) {
        const catalogEntry = catalogByKey.get(key);
        if (!catalogEntry) continue;
        await createPermissionRequest(tokens.accessToken, {
          userId: user.id,
          featureId: catalogEntry.featureId,
          actionId: catalogEntry.actionId,
          educationalCenterId: scope === GLOBAL_SCOPE ? null : scope,
        });
        applied += 1;
      }
      if (!user.roles.includes(bundle.role)) {
        await persistUserRoles(user, nextRoles);
        if (selectedUserId === user.id) {
          setForm((current) => ({ ...current, roles: nextRoles }));
        }
      }
      await refreshAclQueries();
      showFeedback({
        type: "success",
        message: `Bundle ${bundle.label} aplicado en ${resolveScopeLabel(scope === GLOBAL_SCOPE ? null : scope)}. Se agregaron ${applied} permisos base y se persistió el rol.`,
      });
    } catch (error) {
      showFeedback({ type: "error", message: getErrorMessage(error) });
    } finally {
      setPermissionBusy(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!canSubmitForm) {
      showFeedback({
        type: "error",
        message: mode === "create" ? "Tu acceso actual no permite crear usuarios." : "Tu acceso actual no permite editar usuarios.",
      });
      return;
    }

    const result = buildPayload(form, mode);
    if (!result.payload) {
      showFeedback({ type: "error", message: result.error || "No se pudo preparar el payload." });
      return;
    }

    if (mode === "create") {
      await createUserMutation.mutateAsync({
        payload: result.payload as CreateUserPayload,
        imageFile,
      });
      return;
    }

    if (!selectedUserId) {
      showFeedback({ type: "error", message: "Seleccioná un usuario para editar." });
      return;
    }

    await updateUserMutation.mutateAsync({
      userId: selectedUserId,
      payload: result.payload as UpdateUserPayload,
      imageFile,
    });
  }

  async function handleDelete() {
    if (!selectedUser) return;
    if (!canDeleteUsers) {
      showFeedback({ type: "error", message: "Tu acceso actual no permite eliminar usuarios." });
      return;
    }
    setFeedback(null);
    await deleteUserMutation.mutateAsync(selectedUser.id);
    setIsDeleteDialogOpen(false);
  }

  function renderUserEditorPanel() {
    return (
      <Card className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)]">
        <CardHeader>
          <CardTitle>{mode === "create" ? "Alta de usuario" : "Editar usuario"}</CardTitle>
          <CardDescription>
            {mode === "create"
              ? canCreateUsers
                ? "Completá los datos para crear el usuario."
                : "Tu perfil actual puede consultar usuarios, pero no dar de alta nuevos registros."
              : canUpdateUsers
                ? "Datos base del usuario, vínculo institucional y tipo de acceso."
                : "Vista de solo lectura para datos base del usuario y su contexto institucional."}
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

          {mode === "edit" && !selectedUser ? (
            <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
              Elegí un usuario de la tabla para editarlo o crear uno nuevo.
            </div>
          ) : (
            <>
              {mode === "edit" && selectedUser ? (
                <div className="rounded-2xl bg-background/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={selectedUser} className="size-12 text-xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{selectedUser.fullName}</p>
                        <p className="mt-1 truncate text-sm text-muted-foreground">{selectedUser.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={selectedUser.imageUrl ? "secondary" : "outline"}>
                        {selectedUser.imageUrl ? "imagen cargada" : "sin imagen"}
                      </Badge>
                      {selectedUser.inferredRoles.map((role) => (
                        <Badge key={role} variant={role === "admin" ? "warning" : "secondary"}>
                          {role}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                    <p>Creado: {formatDateTime(selectedUser.createdAt)}</p>
                    <p>Actualizado: {formatDateTime(selectedUser.updatedAt)}</p>
                    <p>Institución: {resolveInstitutionLabel(selectedUser)}</p>
                    <p>Permisos ACL: {selectedUser.explicitPermissionKeys.length}</p>
                  </div>
                </div>
              ) : null}

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">Nombre</Label>
                    <Input id="firstName" disabled={!canSubmitForm} value={form.firstName} onChange={(event) => updateFormField("firstName", event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Apellido</Label>
                    <Input id="lastName" disabled={!canSubmitForm} value={form.lastName} onChange={(event) => updateFormField("lastName", event.target.value)} />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" disabled={!canSubmitForm} type="email" value={form.email} onChange={(event) => updateFormField("email", event.target.value)} />
                  </div>
                  {mode === "create" ? (
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="password">Contraseña inicial</Label>
                      <Input id="password" disabled={!canSubmitForm} type="password" value={form.password} onChange={(event) => updateFormField("password", event.target.value)} />
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="phoneNumber">Teléfono</Label>
                    <Input id="phoneNumber" disabled={!canSubmitForm} value={form.phoneNumber} onChange={(event) => updateFormField("phoneNumber", event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="userType">Tipo de usuario</Label>
                    <SelectField disabled={!canSubmitForm} value={form.userType} onChange={(value) => updateFormField("userType", value as UserFormState["userType"])}>
                      {userTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label>Roles persistidos</Label>
                    <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-background/70 p-3">
                      {roleBundles.map((bundle) => {
                        const active = form.roles.includes(bundle.role);
                        return (
                          <Button
                            key={bundle.role}
                            type="button"
                            size="sm"
                            variant={active ? "default" : "outline"}
                            disabled={!canUpdateUsers}
                            onClick={() => toggleFormRole(bundle.role)}
                          >
                            {bundle.label}
                          </Button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      El rol define qué puede ver y hacer la persona. Más abajo podés ajustar permisos puntuales.
                    </p>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="educationalCenterId">Institución</Label>
                    <SelectField disabled={!canSubmitForm} value={form.educationalCenterId} onChange={(value) => updateFormField("educationalCenterId", value)}>
                      {!scopedInstitutionId ? <option value="">Sin institución</option> : null}
                      {institutions.map((institution) => (
                        <option key={institution.id} value={institution.id}>
                          {institution.name}
                        </option>
                      ))}
                    </SelectField>
                    <p className="text-xs text-muted-foreground">
                      {scopedInstitutionName
                        ? `En este modo, las altas y ediciones quedan ancladas a ${scopedInstitutionName}.`
                        : "Podés dejar el usuario sin institución o asignarlo explícitamente."}
                    </p>
                  </div>
                  {form.roles.includes("admin") ? (
                    <div className="space-y-2 md:col-span-2">
                      <Label>Instituciones asignadas al admin</Label>
                      <div className="grid max-h-48 gap-2 overflow-auto rounded-2xl border border-border bg-background/70 p-3 md:grid-cols-2">
                        {institutions.map((institution) => {
                          const checked = form.adminInstitutionIds.includes(institution.id);
                          return (
                            <label key={institution.id} className="flex items-center gap-2 text-sm text-foreground">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!canSubmitForm || Boolean(scopedInstitutionId)}
                                onChange={() => toggleAdminInstitution(institution.id)}
                              />
                              <span>{institution.name}</span>
                            </label>
                          );
                        })}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Si no seleccionás instituciones, el admin conserva alcance global de superadmin. Si seleccionás una o más, solo verá esas instituciones.
                      </p>
                    </div>
                  ) : null}
                  <ImageUploadField
                    value={form.imageUrl}
                    file={imageFile}
                    onFileChange={setImageFile}
                    onRemoveCurrent={() => {
                      updateFormField("imageUrl", "");
                      setImageFile(null);
                    }}
                    disabled={!canSubmitForm}
                  />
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
                    {mode === "create" ? (canCreateUsers ? "Crear usuario" : "Alta bloqueada") : canUpdateUsers ? "Guardar cambios" : "Edición bloqueada"}
                  </Button>
                  {mode === "create" ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMode("edit");
                        if (selectedUser) setForm(formFromUser(selectedUser));
                        setFeedback(null);
                        closeUserForm();
                      }}
                    >
                      Cancelar
                    </Button>
                  ) : canDeleteUsers ? (
                    <Button type="button" variant="destructive" disabled={isSaving || !selectedUser} onClick={() => setIsDeleteDialogOpen(true)}>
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
        eyebrow={isInstitutionAdminView ? t.header.eyebrow.scoped : t.header.eyebrow.default}
        title={t.header.title}
        description={
          isInstitutionAdminView
            ? t.header.descriptionScoped(scopedInstitutionName || (language === "en" ? "the institution" : language === "pt" ? "a instituição" : "la institución"))
            : t.header.descriptionDefault
        }
        actions={
          <div className="flex items-center gap-3">
            <Button
              type="button"
              disabled={!canCreateUsers}
              onClick={openCreateUserForm}
            >
              <UserPlus className="size-4" />
              {canCreateUsers ? t.header.newUser : t.header.creationUnavailable}
            </Button>
          </div>
        }
      />

      {usersQuery.isLoading ? (
        <StatGrid>{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[74px] rounded-2xl" />)}</StatGrid>
      ) : (
        <StatGrid>
          <StatTile label={UL.users} value={metrics.totalUsers} icon={Users} onSelect={resetFilters} isActive={activeFilterChips.length === 0} />
          <StatTile label={UL.teachers} value={metrics.teacherUsers} icon={Users} onSelect={() => setFocusFilter(focusFilter === "teachers" ? "all" : "teachers")} isActive={focusFilter === "teachers"} />
          <StatTile label={UL.admins} value={metrics.adminLikeUsers} icon={ShieldCheck} onSelect={() => setFocusFilter(focusFilter === "admins" ? "all" : "admins")} isActive={focusFilter === "admins"} />
          <StatTile label={UL.incomplete} value={metrics.reviewUsers} icon={Phone} hint={UL.incompleteHint} onSelect={() => setFocusFilter(focusFilter === "review" ? "all" : "review")} isActive={focusFilter === "review"} />
        </StatGrid>
      )}

      <ListToolbar
        query={query}
        onQuery={setQuery}
        placeholder={t.header.searchPlaceholder}
        activeCount={activeFilterChips.length}
        onClear={resetFilters}
        extra={scopedInstitutionName ? <div className="flex flex-wrap gap-2"><Badge variant="outline">{t.header.activeInstitution(scopedInstitutionName)}</Badge></div> : undefined}
      >
        <ToolbarSelect
          label={t.filters.institution}
          value={institutionFilter}
          onChange={setInstitutionFilter}
          options={[...(!scopedInstitutionId ? [{ value: "", label: t.filters.all }] : []), ...institutions.map((institution) => ({ value: institution.id, label: institution.name }))]}
        />
        <ToolbarSelect
          label={t.filters.role}
          value={roleFilter}
          onChange={setRoleFilter}
          options={[{ value: "", label: t.filters.all }, ...availableRoles.map((role) => ({ value: role, label: roleLabel(role, language) }))]}
        />
        <ToolbarSelect<UsersFocusFilter>
          label={UL.show}
          value={focusFilter}
          onChange={setFocusFilter}
          options={[
            { value: "all", label: t.filters.all },
            { value: "review", label: UL.incomplete },
            { value: "teachers", label: UL.teachers },
            { value: "admins", label: UL.admins },
            { value: "with_acl", label: UL.withSpecial },
            { value: "no_acl", label: t.filters.withoutAcl },
            { value: "no_image", label: t.filters.withoutImage },
          ]}
        />
      </ListToolbar>

      <div className="grid items-start gap-6 2xl:grid-cols-[1.25fr_0.95fr]">
        <div ref={resultsRef} className="min-w-0">
          <ListCard
            title={t.list.title}
            count={resultsText(language, filtered.length, metrics.totalUsers, UL.noun)}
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
            {usersQuery.isLoading ? (
              <div className="p-6">
                <Skeleton className="h-72 w-full rounded-xl" />
              </div>
            ) : usersQuery.error ? (
              <div className="p-6 text-sm text-destructive">{getErrorMessage(usersQuery.error)}</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t.list.user}</TableHead>
                    <TableHead>{UL.role}</TableHead>
                    <TableHead>{t.list.institution}</TableHead>
                    <TableHead>{t.list.state}</TableHead>
                    <TableHead>{UL.data}</TableHead>
                    <TableHead>{t.list.updated}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        {t.list.empty}
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagination.paginatedItems.map((item) => {
                      const active = mode === "edit" && selectedUserId === item.id;
                      const missing = [
                        !item.educationalCenterId ? UL.missing.institution : null,
                        !item.phoneNumber ? UL.missing.phone : null,
                        !item.address ? UL.missing.address : null,
                      ].filter(Boolean).join(", ");
                      return (
                        <TableRow key={item.id} className={cn("cursor-pointer", active && "bg-primary/8 hover:bg-primary/10")} onClick={() => selectUser(item)}>
                          <TableCell className="max-w-[280px]">
                            <NameCell leading={<UserAvatar user={item} className="size-9 text-[11px]" />} title={item.fullName} subtitle={item.email} />
                          </TableCell>
                          <TableCell>
                            <p className="whitespace-nowrap">{item.inferredRoles.length > 0 ? item.inferredRoles.map((role) => roleLabel(role, language)).join(" · ") : <Muted>{t.list.noRole}</Muted>}</p>
                            {item.explicitPermissionKeys.length > 0 ? <p className="whitespace-nowrap text-xs text-muted-foreground">{UL.special(item.explicitPermissionKeys.length)}</p> : null}
                          </TableCell>
                          <TableCell className="max-w-[220px]"><span className="block truncate">{resolveInstitutionLabel(item)}</span></TableCell>
                          <TableCell>
                            <StatusPill tone={item.status === "active" ? "success" : "neutral"}>{item.status === "active" ? UL.active : UL.deleted}</StatusPill>
                          </TableCell>
                          <TableCell>
                            {item.needsReview ? (
                              <StatusPill tone="warning" title={missing}>{UL.incompleteShort}</StatusPill>
                            ) : (
                              <StatusPill tone="success">{UL.complete}</StatusPill>
                            )}
                            {item.needsReview && missing ? <p className="mt-1 max-w-[180px] truncate text-xs text-muted-foreground">{UL.missingPrefix} {missing}</p> : null}
                          </TableCell>
                          <TableCell><DateCell value={item.updatedAt || item.createdAt} withTime={false} /></TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </ListCard>
        </div>

        <div className="contents">
          <div className={cn("hidden 2xl:block", isFormModalOpen && "2xl:hidden")}>{renderUserEditorPanel()}</div>

          {selectedUser ? (<>
          <Card ref={detailRef} className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)] 2xl:col-span-2">
            <CardHeader>
              <CardTitle>{t.side.quickLinks}</CardTitle>
              <CardDescription>
                {selectedUser ? t.side.quickLinksHint(selectedUser.fullName) : t.side.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Button type="button" onClick={openCreateUserForm} disabled={!canCreateUsers}>
                  <UserPlus className="size-4" />
                  {canCreateUsers ? t.header.newUser : t.header.creationUnavailable}
                </Button>
                <Button type="button" variant="outline" onClick={openEditUserForm} disabled={!selectedUser}>
                  {t.side.editSelected}
                </Button>
              </div>

              {selectedUser ? (
                <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={selectedUser} className="size-12 text-xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{selectedUser.fullName}</p>
                        <p className="mt-1 truncate text-sm text-muted-foreground">{selectedUser.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={selectedUser.imageUrl ? "secondary" : "outline"}>
                        {selectedUser.imageUrl ? "imagen cargada" : "sin imagen"}
                      </Badge>
                      {selectedUser.inferredRoles.map((role) => (
                        <Badge key={role} variant={role === "admin" ? "warning" : "secondary"}>{role}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link
                      href={buildUserRelationHref("/devices", selectedUser)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {t.side.userDevices}
                    </Link>
                    <Link
                      href={buildUserRelationHref("/games", selectedUser)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {t.side.uploadedGames}
                    </Link>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Modal
            open={isFormModalOpen}
            onClose={closeUserForm}
            title={mode === "create" ? t.editor.createTitle : t.editor.editTitle}
            description={mode === "create" ? t.editor.modalCreateDescription : t.editor.modalEditDescription}
            className="max-w-[1180px]"
            hideHeader
          >
            {renderUserEditorPanel()}
          </Modal>

          <DeleteRecordDialog
            open={isDeleteDialogOpen}
            onClose={() => setIsDeleteDialogOpen(false)}
            onConfirm={handleDelete}
            isPending={deleteUserMutation.isPending}
            title={selectedUser ? t.deleteDialog.titleWithName(selectedUser.fullName) : t.deleteDialog.title}
            description={selectedUser
              ? t.deleteDialog.descriptionWithSelection
              : t.deleteDialog.description}
            confirmLabel={t.deleteDialog.confirm}
          />

          <Card className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)] 2xl:col-span-2">
            <CardHeader>
              <CardTitle>Roles y permisos</CardTitle>
              <CardDescription>
                Revisá roles guardados, bundles disponibles y permisos explícitos del usuario seleccionado.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!selectedUser ? (
                <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
                  Seleccioná un usuario para revisar o ajustar sus permisos.
                </div>
              ) : !canReadAcl && !canManageAcl ? (
                <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
                  Tu acceso actual permite revisar el padrón, pero no abrir el detalle de permisos.
                </div>
              ) : aclUnavailable ? (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                  No pude cargar el catálogo de ACL completo. {getErrorMessage(permissionsQuery.error || actionsQuery.error || featuresQuery.error)}
                </div>
              ) : permissionsQuery.isLoading || actionsQuery.isLoading || featuresQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 rounded-2xl" />
                  <Skeleton className="h-56 rounded-2xl" />
                </div>
              ) : (
                <>
                  <div className="space-y-3 rounded-2xl bg-background/70 p-4">
                    <div className="grid gap-3 md:grid-cols-[1fr_220px] md:items-end">
                      <div>
                        <p className="text-sm font-medium text-foreground">Bundles disponibles</p>
                        <p className="text-sm text-muted-foreground">
                          Aplicar un bundle agrega permisos base dentro del scope elegido.
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Badge variant="outline">Bundle target: {resolveScopeLabel(aclScope === GLOBAL_SCOPE ? null : aclScope)}</Badge>
                          {isInstitutionAdminView ? <Badge variant="secondary">Alcance fijado por institución</Badge> : null}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Scope ACL</Label>
                        <SelectField disabled={!canManageAcl} value={aclScope} onChange={setAclScope}>
                          {!scopedInstitutionId ? <option value={GLOBAL_SCOPE}>Global</option> : null}
                          {institutions.map((institution) => (
                            <option key={institution.id} value={institution.id}>
                              {institution.name}
                            </option>
                          ))}
                        </SelectField>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {roleBundles.map((bundle) => (
                        <Button
                          key={bundle.role}
                          type="button"
                          size="sm"
                          variant={hasBundle(selectedUser, bundle, aclScope) ? "default" : "outline"}
                          disabled={permissionBusy || !canApplyBundles}
                          onClick={() => applyBundle(selectedUser, bundle, aclScope)}
                        >
                          {bundle.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-medium text-foreground">Permisos explícitos actuales</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedUser.explicitPermissions.length > 0 ? (
                        selectedUser.explicitPermissions.map((permission) => (
                          <Badge key={permission.id} variant="outline">
                            {permission.key} · {resolveScopeLabel(permission.educationalCenterId)}
                          </Badge>
                        ))
                      ) : (
                        <Badge variant="outline">sin permisos explícitos</Badge>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-medium text-foreground">Matriz ACL</p>
                    <div className="max-h-[420px] space-y-3 overflow-auto pr-1">
                      {permissionsByFeature.map((feature) => (
                        <div key={feature.featureId} className="rounded-2xl border border-border bg-white/80 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-foreground">{feature.featureName}</p>
                              <p className="text-xs text-muted-foreground">{feature.featureCode}</p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              {feature.actions.map((action) => {
                                const checked = getPermissionEntries(selectedUser, feature.featureCode, action.code, aclScope).length > 0;
                                return (
                                  <label key={action.id} className="inline-flex items-center gap-2 text-sm text-foreground">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={permissionBusy || !canManageAcl}
                                      onChange={() => togglePermission(selectedUser, feature.featureCode, action.code, aclScope)}
                                    />
                                    <span>{action.code}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card/95 shadow-[0_16px_40px_rgba(31,42,55,0.06)] 2xl:col-span-2">
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <CardTitle>Historial de acceso</CardTitle>
                  <CardDescription>
                    Últimos cambios de roles y permisos del usuario seleccionado.
                  </CardDescription>
                </div>
                <ListPaginationControls
                  pageSize={auditEventsPagination.pageSize}
                  setPageSize={auditEventsPagination.setPageSize}
                  currentPage={auditEventsPagination.currentPage}
                  totalPages={auditEventsPagination.totalPages}
                  totalItems={auditEventsPagination.totalItems}
                  paginationStart={auditEventsPagination.paginationStart}
                  paginationEnd={auditEventsPagination.paginationEnd}
                  goToPreviousPage={auditEventsPagination.goToPreviousPage}
                  goToNextPage={auditEventsPagination.goToNextPage}
                />
              </div>
            </CardHeader>
            <CardContent>
              {!selectedUser ? (
                <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
                  Seleccioná un usuario para revisar el historial de ACL.
                </div>
              ) : auditEventsQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                </div>
              ) : auditEventsQuery.error ? (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                  {getErrorMessage(auditEventsQuery.error)}
                </div>
              ) : !auditEventsQuery.data || auditEventsQuery.data.length === 0 ? (
                <div className="rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
                  Todavía no hay eventos auditados para este usuario.
                </div>
              ) : (
                <div className="max-h-[360px] space-y-3 overflow-auto pr-1">
                  {auditEventsPagination.paginatedItems.map((event) => (
                    <div key={event.id} className="rounded-2xl border border-border bg-white/80 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-foreground">{formatAuditEventLabel(event.eventType)}</p>
                          <p className="text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline">{event.entityType}</Badge>
                          <Badge variant="outline">{resolveScopeLabel(event.educationalCenterId)}</Badge>
                          {event.entityId ? <Badge variant="outline">{event.entityId}</Badge> : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          </>) : null}
        </div>
      </div>

    </div>
  );
}
