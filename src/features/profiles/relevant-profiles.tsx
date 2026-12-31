"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreditCard, GraduationCap, Trash2, UserRound, Users } from "lucide-react";
import { DeleteRecordDialog } from "@/components/delete-record-dialog";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { ListPaginationControls, useListPagination } from "@/components/ui/list-pagination-controls";
import { DateCell, ListCard, ListToolbar, Muted, NameCell, StatGrid, StatTile, StatusPill, ToolbarSelect, resultsText } from "@/components/list-kit";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-context";
import { hasAnyUserPermission, isAdminSession } from "@/features/auth/permission-contract";
import { useClassGroups } from "@/features/class-groups/api";
import { useGames } from "@/features/games/api";
import { useInstitutions } from "@/features/institutions/api";
import { deleteHomeProfile, useProfilesOverview } from "@/features/profiles/api";
import { buildProfileDetailHref } from "@/features/profiles/profile-route";
import { deleteStudent, useStudents } from "@/features/students/api";
import { cn, getErrorMessage } from "@/lib/utils";
import { useRevealOnChange } from "@/lib/use-reveal-on-change";
import { ListEmptyState } from "@/components/list-empty-state";

type ProfilesFocusFilter = "all" | "no_avatar" | "no_cards" | "no_sessions" | "no_owner" | "institution_linked";
type RelevantEntityKind = "home-profile" | "student";

type RelevantEntity = {
  id: string;
  entityId: string;
  kind: RelevantEntityKind;
  displayName: string;
  avatarUrl?: string | null;
  age?: number | null;
  ageCategory?: string | null;
  isActive: boolean;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  educationalCenterId?: string | null;
  educationalCenterName?: string | null;
  bindingCount: number;
  activeBindingCount: number;
  cardUids: string[];
  boundDevices: { id: string; deviceId?: string | null; name?: string | null }[];
  sessionCount: number;
  lastSessionAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  deletedAt?: string | null;
  fileNumber?: string | null;
  secondName?: string | null;
  secondLastName?: string | null;
  birthDate?: string | null;
  classGroupId?: string | null;
  classGroupName?: string | null;
};


function getProfileInitials(displayName: string) {
  return (
    displayName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.slice(0, 1).toUpperCase())
      .join("") || "PR"
  );
}

function ProfileAvatar({
  profile,
  className,
}: {
  profile: { displayName: string; avatarUrl?: string | null };
  className?: string;
}) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white font-semibold text-primary", className)}>
      {profile.avatarUrl ? (
        <img src={profile.avatarUrl} alt={profile.displayName} className="h-full w-full object-cover" />
      ) : (
        <span>{getProfileInitials(profile.displayName)}</span>
      )}
    </div>
  );
}

export function RelevantProfiles() {
  const { tokens, user: currentUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const institutionIdFromUrl = searchParams.get("institutionId") || "";
  const [query, setQuery] = useState("");
  const [institutionFilter, setInstitutionFilter] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<"all" | "active" | "inactive">("all");
  const [focusFilter, setFocusFilter] = useState<ProfilesFocusFilter>("all");
  // Al cambiar un filtro, la pantalla baja a los resultados.
  const resultsRef = useRevealOnChange<HTMLDivElement>([institutionFilter, activityFilter, focusFilter]);
  const [selectedEntityIds, setSelectedEntityIds] = useState<Set<string>>(new Set());
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const queryClient = useQueryClient();

  const profilesQuery = useProfilesOverview(tokens?.accessToken);
  const institutionsQuery = useInstitutions(tokens?.accessToken);
  const profiles = useMemo(() => profilesQuery.data || [], [profilesQuery.data]);
  const institutionsData = useMemo(() => institutionsQuery.data?.data ?? [], [institutionsQuery.data?.data]);
  const isDirectorView = currentUser?.roles.includes("director") || false;
  const isScopedActor = Boolean(currentUser?.roles.includes("institution-admin") || currentUser?.roles.includes("director"));

  const institutionOptions = useMemo(() => {
    const map = new Map<string, string>();

    for (const institution of institutionsData) {
      if (institution.id && institution.name) {
        map.set(institution.id, institution.name);
      }
    }

    for (const profile of profiles) {
      if (profile.educationalCenterId && profile.educationalCenterName) {
        map.set(profile.educationalCenterId, profile.educationalCenterName);
      }
    }

    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [institutionsData, profiles]);

  const scopedInstitutionId = isScopedActor
    ? currentUser?.educationalCenterId || null
    : institutionOptions.length === 1
      ? institutionOptions[0]?.id || null
      : null;
  const selectedInstitutionFilter = institutionFilter ?? institutionIdFromUrl;
  const effectiveInstitutionFilter = selectedInstitutionFilter || scopedInstitutionId || null;
  const scopedInstitutionName = scopedInstitutionId
    ? institutionOptions.find((institution) => institution.id === scopedInstitutionId)?.name || null
    : null;
  const isInstitutionScopedView = Boolean(scopedInstitutionId && isScopedActor);

  const classGroupsQuery = useClassGroups(tokens?.accessToken, effectiveInstitutionFilter);
  const studentsQuery = useStudents(tokens?.accessToken, {
    institutionId: effectiveInstitutionFilter,
    page: 1,
    limit: 100,
    sortBy: "updated_at",
    order: "desc",
  });
  const gamesQuery = useGames(tokens?.accessToken, {
    institutionId: effectiveInstitutionFilter,
    page: 1,
    limit: 100,
    sortBy: "created_at",
    order: "desc",
  });

  const classGroups = useMemo(() => classGroupsQuery.data?.data ?? [], [classGroupsQuery.data?.data]);
  const students = useMemo(() => studentsQuery.data?.data ?? [], [studentsQuery.data?.data]);
  const games = useMemo(() => gamesQuery.data?.data ?? [], [gamesQuery.data?.data]);

  const institutionNameById = useMemo(() => new Map(institutionOptions.map((institution) => [institution.id, institution.name])), [institutionOptions]);
  const classGroupById = useMemo(() => new Map(classGroups.map((group) => [group.id, group])), [classGroups]);

  const studentMetrics = useMemo(() => {
    const metrics = new Map<string, { sessionCount: number; lastSessionAt: string | null }>();

    for (const game of games) {
      const studentIds = new Set<string>();
      for (const player of game.players) {
        if (player.studentId) studentIds.add(player.studentId);
      }
      for (const turn of game.turns) {
        if (turn.studentId) studentIds.add(turn.studentId);
      }

      const gameTimestamp = game.startDate || game.updatedAt || game.createdAt || null;
      for (const studentId of studentIds) {
        const current = metrics.get(studentId) ?? { sessionCount: 0, lastSessionAt: null };
        current.sessionCount += 1;
        if (gameTimestamp && (!current.lastSessionAt || new Date(gameTimestamp).getTime() > new Date(current.lastSessionAt).getTime())) {
          current.lastSessionAt = gameTimestamp;
        }
        metrics.set(studentId, current);
      }
    }

    return metrics;
  }, [games]);

  const studentEntities = useMemo<RelevantEntity[]>(() => {
    return students.map((student) => {
      const classGroup = classGroupById.get(student.classGroupId);
      const educationalCenterId = classGroup?.educationalCenterId || effectiveInstitutionFilter || null;
      const metrics = studentMetrics.get(student.id);

      return {
        id: `student:${student.id}`,
        entityId: student.id,
        kind: "student",
        displayName: student.fullName,
        avatarUrl: student.imageUrl,
        age: null,
        ageCategory: "Estudiante",
        isActive: !student.deletedAt,
        userId: null,
        userName: null,
        userEmail: null,
        educationalCenterId,
        educationalCenterName: educationalCenterId ? institutionNameById.get(educationalCenterId) || null : null,
        bindingCount: 0,
        activeBindingCount: 0,
        cardUids: [],
        boundDevices: [],
        sessionCount: metrics?.sessionCount ?? 0,
        lastSessionAt: metrics?.lastSessionAt ?? null,
        createdAt: student.createdAt,
        updatedAt: student.updatedAt,
        deletedAt: student.deletedAt,
        fileNumber: student.fileNumber,
        secondName: student.secondName,
        secondLastName: student.secondLastName,
        birthDate: student.birthDate,
        classGroupId: student.classGroupId,
        classGroupName: classGroup?.name || null,
      };
    });
  }, [classGroupById, effectiveInstitutionFilter, institutionNameById, studentMetrics, students]);

  const homeProfileEntities = useMemo<RelevantEntity[]>(() => {
    return profiles.map((profile) => ({
      id: `profile:${profile.id}`,
      entityId: profile.id,
      kind: "home-profile",
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      age: profile.age,
      ageCategory: profile.ageCategory,
      isActive: profile.isActive,
      userId: profile.userId,
      userName: profile.userName,
      userEmail: profile.userEmail,
      educationalCenterId: profile.educationalCenterId,
      educationalCenterName: profile.educationalCenterName,
      bindingCount: profile.bindingCount,
      activeBindingCount: profile.activeBindingCount,
      cardUids: profile.cardUids,
      boundDevices: profile.boundDevices,
      sessionCount: profile.sessionCount,
      lastSessionAt: profile.lastSessionAt,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
      deletedAt: profile.deletedAt,
      fileNumber: null,
      secondName: null,
      secondLastName: null,
      birthDate: null,
      classGroupId: null,
      classGroupName: null,
    }));
  }, [profiles]);

  const entities = useMemo(() => [...homeProfileEntities, ...studentEntities], [homeProfileEntities, studentEntities]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return entities.filter((entity) => {
      if (effectiveInstitutionFilter && entity.educationalCenterId !== effectiveInstitutionFilter) return false;
      if (activityFilter === "active" && !entity.isActive) return false;
      if (activityFilter === "inactive" && entity.isActive) return false;

      const matchesFocus = (() => {
        switch (focusFilter) {
          case "no_avatar":
            return !entity.avatarUrl;
          case "no_cards":
            return entity.kind === "home-profile" && entity.activeBindingCount === 0;
          case "no_sessions":
            return entity.sessionCount === 0;
          case "no_owner":
            return entity.kind === "home-profile" ? !(entity.userId || entity.userName || entity.userEmail) : false;
          case "institution_linked":
            return Boolean(entity.educationalCenterId);
          default:
            return true;
        }
      })();

      if (!matchesFocus) return false;
      if (!normalized) return true;

      return [
        entity.displayName,
        entity.userName,
        entity.userEmail,
        entity.educationalCenterName,
        entity.fileNumber,
        entity.secondName,
        entity.secondLastName,
        entity.birthDate,
        entity.classGroupName,
        ...entity.cardUids,
        ...entity.boundDevices.map((device) => device.name || device.deviceId || device.id),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized));
    });
  }, [activityFilter, effectiveInstitutionFilter, entities, focusFilter, query]);

  const pagination = useListPagination(filtered);
  const paginatedFiltered = pagination.paginatedItems;
  const visibleSelectableIds = useMemo(() => paginatedFiltered.map((entity) => entity.id), [paginatedFiltered]);
  const selectedEntities = useMemo(
    () => entities.filter((entity) => selectedEntityIds.has(entity.id)),
    [entities, selectedEntityIds],
  );
  const selectedDeletableEntities = useMemo(() => {
    return selectedEntities.filter((entity) => {
      if (entity.kind === "student") {
        return isAdminSession(currentUser) || hasAnyUserPermission(currentUser, "student:delete");
      }

      return (
        isAdminSession(currentUser) ||
        hasAnyUserPermission(currentUser, "profile:delete", "home_profile:delete") ||
        Boolean(entity.userId && entity.userId === currentUser?.id)
      );
    });
  }, [currentUser, selectedEntities]);
  const allVisibleSelected = visibleSelectableIds.length > 0 && visibleSelectableIds.every((id) => selectedEntityIds.has(id));
  const someVisibleSelected = visibleSelectableIds.some((id) => selectedEntityIds.has(id));

  const metrics = useMemo(() => {
    const activeProfiles = entities.filter((profile) => profile.isActive).length;
    const withAvatars = entities.filter((profile) => Boolean(profile.avatarUrl)).length;
    const withBindings = homeProfileEntities.filter((profile) => profile.activeBindingCount > 0).length;
    const withSessions = entities.filter((profile) => profile.sessionCount > 0).length;
    const institutionLinked = entities.filter((profile) => Boolean(profile.educationalCenterId)).length;
    const profilesWithoutCards = homeProfileEntities.filter((profile) => profile.activeBindingCount === 0).length;
    const profilesWithoutSessions = entities.filter((profile) => profile.sessionCount === 0).length;
    const profilesWithoutOwner = homeProfileEntities.filter((profile) => !(profile.userId || profile.userName || profile.userEmail)).length;
    const studentsCount = studentEntities.length;
    const homeProfilesCount = homeProfileEntities.length;

    return {
      total: entities.length,
      activeProfiles,
      withAvatars,
      withBindings,
      withSessions,
      institutionLinked,
      profilesWithoutCards,
      profilesWithoutSessions,
      profilesWithoutOwner,
      studentsCount,
      homeProfilesCount,
    };
  }, [entities, homeProfileEntities, studentEntities]);


  const hasAnyError = profilesQuery.error || institutionsQuery.error || classGroupsQuery.error || studentsQuery.error || gamesQuery.error;
  const isLoading = profilesQuery.isLoading || institutionsQuery.isLoading || classGroupsQuery.isLoading || studentsQuery.isLoading || gamesQuery.isLoading;
  const deleteSelectedMutation = useMutation({
    mutationFn: async () => {
      if (!tokens?.accessToken) throw new Error("No hay sesión activa.");
      if (selectedDeletableEntities.length === 0) throw new Error("No hay registros seleccionados con permiso de borrado.");

      for (const entity of selectedDeletableEntities) {
        if (entity.kind === "student") {
          await deleteStudent(tokens.accessToken, entity.entityId);
        } else {
          await deleteHomeProfile(tokens.accessToken, entity.entityId);
        }
      }
    },
    onSuccess: async () => {
      setSelectedEntityIds(new Set());
      setIsDeleteDialogOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["profiles-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["students"] }),
      ]);
    },
  });

  function toggleEntitySelection(entityId: string) {
    setSelectedEntityIds((current) => {
      const next = new Set(current);
      if (next.has(entityId)) {
        next.delete(entityId);
      } else {
        next.add(entityId);
      }
      return next;
    });
  }

  function toggleVisibleSelection() {
    setSelectedEntityIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        for (const id of visibleSelectableIds) next.delete(id);
      } else {
        for (const id of visibleSelectableIds) next.add(id);
      }
      return next;
    });
  }

  async function confirmDeleteSelected() {
    await deleteSelectedMutation.mutateAsync();
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={isInstitutionScopedView ? (isDirectorView ? "Dirección" : "Admin. institucional") : "Jugadores"}
        title="Perfiles"
        description={
          isInstitutionScopedView
            ? `Los jugadores de ${scopedInstitutionName}: estudiantes de sus grupos y perfiles de familia vinculados.`
            : "Quiénes juegan con las cajas: perfiles de familias y estudiantes de las instituciones."
        }
      />

      {isLoading ? (
        <StatGrid>{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[74px] rounded-2xl" />)}</StatGrid>
      ) : (
        <StatGrid>
          <StatTile label="Perfiles" value={metrics.total} icon={Users} hint={`${metrics.activeProfiles} activos`} onSelect={() => { setFocusFilter("all"); setQuery(""); setActivityFilter("all"); }} isActive={focusFilter === "all" && !query.trim() && activityFilter === "all"} />
          <StatTile label="Familias" value={metrics.homeProfilesCount} icon={UserRound} />
          <StatTile label="Estudiantes" value={metrics.studentsCount} icon={GraduationCap} onSelect={() => setFocusFilter(focusFilter === "institution_linked" ? "all" : "institution_linked")} isActive={focusFilter === "institution_linked"} />
          <StatTile label="Con tarjeta" value={metrics.withBindings} icon={CreditCard} hint={`${metrics.withSessions} con partidas`} />
        </StatGrid>
      )}

      <ListToolbar
        query={query}
        onQuery={setQuery}
        placeholder="Buscar por nombre, responsable, institución, grupo o tarjeta"
        activeCount={(query.trim() ? 1 : 0) + (focusFilter !== "all" ? 1 : 0) + (activityFilter !== "all" ? 1 : 0) + (institutionFilter ? 1 : 0)}
        onClear={() => { setQuery(""); setFocusFilter("all"); setActivityFilter("all"); setInstitutionFilter(""); }}
      >
        <ToolbarSelect
          label="Institución"
          value={selectedInstitutionFilter || scopedInstitutionId || ""}
          onChange={setInstitutionFilter}
          disabled={Boolean(scopedInstitutionId)}
          options={[{ value: "", label: "Todas las instituciones" }, ...institutionOptions.map((institution) => ({ value: institution.id, label: institution.name }))]}
        />
        <ToolbarSelect<"all" | "active" | "inactive">
          label="Estado"
          value={activityFilter}
          onChange={setActivityFilter}
          options={[{ value: "all", label: "Todos" }, { value: "active", label: "Activos" }, { value: "inactive", label: "Inactivos" }]}
        />
        <ToolbarSelect<ProfilesFocusFilter>
          label="Ver"
          value={focusFilter}
          onChange={setFocusFilter}
          options={[
            { value: "all", label: "Todos" },
            { value: "institution_linked", label: "Estudiantes" },
            { value: "no_cards", label: "Familias sin tarjeta" },
            { value: "no_sessions", label: "Sin partidas" },
            { value: "no_owner", label: "Sin responsable" },
            { value: "no_avatar", label: "Sin foto" },
          ]}
        />
      </ListToolbar>

      <div ref={resultsRef}>
        <ListCard
          title={isDirectorView ? "Perfiles para seguimiento" : "Todos los perfiles"}
          count={resultsText("es", filtered.length, metrics.total, "perfiles")}
          actions={selectedEntityIds.size > 0 ? (
            <>
              <span className="text-sm text-muted-foreground">
                {selectedEntityIds.size} seleccionado{selectedEntityIds.size === 1 ? "" : "s"}
                {selectedEntityIds.size > selectedDeletableEntities.length ? ` · ${selectedEntityIds.size - selectedDeletableEntities.length} sin permiso para borrar` : ""}
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedEntityIds(new Set())}>Quitar selección</Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={selectedDeletableEntities.length === 0 || deleteSelectedMutation.isPending}
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                <Trash2 className="size-4" />
                Borrar
              </Button>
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
              summaryTestId="profiles-pagination-summary"
              controlsTestId="profiles-pagination-controls"
            />
          ) : undefined}
        >
          {isLoading ? (
            <div className="p-6">
              <Skeleton className="h-72 w-full rounded-xl" />
            </div>
          ) : hasAnyError ? (
            <div className="p-6 text-sm text-destructive">{getErrorMessage(hasAnyError)}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Seleccionar lista visible"
                      checked={allVisibleSelected}
                      ref={(input) => {
                        if (input) input.indeterminate = someVisibleSelected && !allVisibleSelected;
                      }}
                      onChange={toggleVisibleSelection}
                      disabled={visibleSelectableIds.length === 0}
                    />
                  </TableHead>
                  <TableHead>Jugador</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Grupo o responsable</TableHead>
                  <TableHead>Institución</TableHead>
                  <TableHead className="text-right">Tarjetas</TableHead>
                  <TableHead className="text-right">Partidas</TableHead>
                  <TableHead>Última vez</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="p-0">
                      <ListEmptyState
                        screen="profiles"
                        filtered={entities.length > 0}
                        onClearFilters={() => { setQuery(""); setFocusFilter("all"); setActivityFilter("all"); }}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedFiltered.map((profile) => {
                    const detailHref = buildProfileDetailHref({
                      kind: profile.kind,
                      entityId: profile.entityId,
                      institutionId: profile.educationalCenterId,
                      classGroupId: profile.classGroupId,
                    });
                    const isStudent = profile.kind === "student";
                    const sub = isStudent ? (profile.fileNumber ? `Documento ${profile.fileNumber}` : undefined) : profile.ageCategory || undefined;

                    return (
                      <TableRow
                        key={profile.id}
                        className={cn("cursor-pointer", selectedEntityIds.has(profile.id) && "bg-primary/8 hover:bg-primary/10")}
                        onClick={() => router.push(detailHref)}
                      >
                        <TableCell onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar ${profile.displayName}`}
                            checked={selectedEntityIds.has(profile.id)}
                            onChange={() => toggleEntitySelection(profile.id)}
                          />
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          <NameCell
                            leading={<ProfileAvatar profile={profile} className="size-9 text-[11px]" />}
                            title={
                              <Link href={detailHref} className="transition hover:text-primary" onClick={(event) => event.stopPropagation()}>
                                {profile.displayName}
                              </Link>
                            }
                            subtitle={sub}
                          />
                        </TableCell>
                        <TableCell>
                          <StatusPill tone={isStudent ? "info" : "neutral"}>{isStudent ? "Estudiante" : "Familia"}</StatusPill>
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          {isStudent ? (
                            <NameCell title={profile.classGroupName || <Muted>Sin grupo</Muted>} subtitle="Grupo" />
                          ) : (
                            <NameCell title={profile.userName || <Muted>Sin responsable</Muted>} subtitle={profile.userEmail || undefined} />
                          )}
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          <span className="block truncate">{profile.educationalCenterName || <Muted>—</Muted>}</span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{profile.activeBindingCount}</TableCell>
                        <TableCell className="text-right tabular-nums">{profile.sessionCount}</TableCell>
                        <TableCell>{profile.lastSessionAt ? <DateCell value={profile.lastSessionAt} withTime={false} /> : <Muted>Nunca</Muted>}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </ListCard>
      </div>

      <DeleteRecordDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={confirmDeleteSelected}
        isPending={deleteSelectedMutation.isPending}
        title={`Eliminar ${selectedDeletableEntities.length} registro${selectedDeletableEntities.length === 1 ? "" : "s"}`}
        description="Se van a borrar los perfiles y estudiantes seleccionados para los que tu usuario tiene permiso. Esta acción impacta directamente en el listado visible."
        confirmLabel="Sí, borrar seleccionados"
      />
    </div>
  );
}
