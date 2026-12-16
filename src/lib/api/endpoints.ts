export const apiEndpoints = {
  identity: {
    login: "/identity/login",
    register: "/identity/register",
    me: "/identity/me",
    logout: "/identity/logout",
    refresh: "/identity/refresh-token",
    forgotPassword: "/identity/forgot-password",
    verifyOtp: "/identity/verify-otp-code",
    resetPassword: "/identity/reset-password",
    changeMyPassword: "/identity/me/password",
  },
  auth: {
    login: "/auth/login",
    me: "/auth/me",
    logout: "/auth/logout",
    refresh: "/auth/refresh-token",
  },
  users: {
    list: "/user",
    me: "/user/me",
    meAvatar: "/user/me/avatar",
    byId: (id: string) => `/user/${id}`,
  },
  institutions: {
    list: "/educational-center",
    byId: (id: string) => `/educational-center/${id}`,
    imageById: (id: string) => `/educational-center/${id}/image`,
  },
  classGroups: {
    list: "/class-group/",
    byId: (id: string) => `/class-group/${id}`,
    importStudents: (id: string) => `/class-group/${id}/students/import`,
  },
  students: {
    list: "/student/",
    byId: (id: string) => `/student/${id}`,
  },
  features: {
    list: "/feature",
    byId: (id: string) => `/feature/${id}`,
  },
  accessControl: {
    actions: "/access-control/action",
    actionById: (id: string) => `/access-control/action/${id}`,
    permissions: "/access-control/permission",
    permissionById: (id: string) => `/access-control/permission/${id}`,
    auditEvents: "/access-control/audit-event",
  },
  devices: {
    list: "/ble-device",
    byId: (id: string) => `/ble-device/${id}`,
    byDeviceId: (deviceId: string) => `/ble-device/device-id/${deviceId}`,
  },
  games: {
    list: "/game-data/",
    batch: "/game-data/batch",
    byId: (id: string) => `/game-data/${id}`,
    playerById: (gameId: string, playerId: string) => `/game-data/${gameId}/players/${playerId}`,
  },
  evaluations: {
    list: "/evaluation/",
    byId: (id: string) => `/evaluation/${id}`,
    results: (id: string) => `/evaluation/${id}/results`,
  },
  profiles: {
    list: "/home/profiles",
    overview: "/home/profiles/overview",
    byId: (id: string) => `/home/profiles/${id}`,
    bindingById: (id: string) => `/home/profile-bindings/${id}`,
  },
  settings: {
    otaRelease: "/system/ota/release",
    otaReleaseLegacy: "/home/ota/release",
    otaReleases: "/system/ota/releases",
    otaReleaseActivate: (id: string) => `/system/ota/releases/${id}/activate`,
  },
  dashboard: {
    systemSummary: "/system/dashboard/summary",
  },
  syncs: {
    list: "/sync-sessions",
    byId: (id: string) => `/sync-sessions/${id}`,
    rawById: (id: string) => `/sync-sessions/${id}/raw`,
    legacyList: "/home/sessions/history",
  },
  ingestion: {
    rawSyncs: "/ingestion/raw-syncs",
    rawSyncById: (id: string) => `/ingestion/raw-syncs/${id}`,
  },
  analytics: {
    teacherDashboard: "/analytics/teacher/dashboard",
  },
  support: {
    config: "/support/config",
    tickets: "/support/tickets",
    ticketById: (id: number | string) => `/support/tickets/${id}`,
    messages: (id: number | string) => `/support/tickets/${id}/messages`,
  },
  exports: {
    rawSyncs: "/exports/raw-syncs",
    games: "/exports/games",
    analytics: "/exports/analytics",
  },
} as const;
