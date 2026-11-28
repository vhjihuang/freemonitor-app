const MISSING_ID = "zzz-nonexistent"

const READ_ONLY = "GET"

function deviceDetail(ctx) {
  return `/api/v1/devices/${ctx.deviceId}`
}

function metricCreate(ctx) {
  return `/api/v1/devices/${MISSING_ID}/metrics`
}

function alertCreate(ctx) {
  return `/api/v1/devices/${MISSING_ID}/alerts`
}

function alertAcknowledge(ctx) {
  return `/api/v1/devices/alerts/${MISSING_ID}/acknowledge`
}

function alertResolve(ctx) {
  return `/api/v1/devices/alerts/${MISSING_ID}/resolve`
}

function sessionDelete(ctx) {
  return `/api/v1/auth/sessions/${MISSING_ID}`
}

export const ENDPOINTS = [
  { name: "app-hello", method: READ_ONLY, path: "/api/v1/api/v1" },
  { name: "app-health", method: READ_ONLY, path: "/api/v1/api/v1/health" },
  { name: "health-db-fields", method: READ_ONLY, path: "/api/v1/api/v1/health/db-fields" },
  { name: "health-live", method: READ_ONLY, path: "/api/v1/api/v1/health/live" },
  { name: "health-ready", method: READ_ONLY, path: "/api/v1/api/v1/health/ready" },
  { name: "devices-list", method: READ_ONLY, path: "/api/v1/devices?page=1&limit=5" },
  { name: "devices-cursor", method: READ_ONLY, path: "/api/v1/devices/cursor?limit=5" },
  { name: "devices-detail", method: READ_ONLY, path: deviceDetail },
  { name: "devices-not-found", method: READ_ONLY, path: `/api/v1/devices/${MISSING_ID}` },
  { name: "alerts-list", method: READ_ONLY, path: "/api/v1/devices/alerts/list?page=1&limit=5" },
  { name: "alerts-cursor", method: READ_ONLY, path: "/api/v1/devices/alerts/cursor?limit=5" },
  { name: "alerts-recent", method: READ_ONLY, path: "/api/v1/devices/alerts/recent?limit=5" },
  { name: "metrics-list", method: READ_ONLY, path: "/api/v1/devices/metrics/list?page=1&limit=5" },
  { name: "metrics-cursor", method: READ_ONLY, path: "/api/v1/devices/metrics/cursor?limit=5" },
  { name: "dashboard-stats", method: READ_ONLY, path: "/api/v1/dashboard/stats" },
  { name: "dashboard-trend", method: READ_ONLY, path: "/api/v1/dashboard/trend", shapeOnly: true },
  { name: "dashboard-health", method: READ_ONLY, path: "/api/v1/dashboard/health", shapeOnly: true },
  { name: "auth-profile", method: READ_ONLY, path: "/api/v1/auth/profile", shapeOnly: true },
  { name: "auth-sessions", method: READ_ONLY, path: "/api/v1/auth/sessions" },
  { name: "auth-admin", method: READ_ONLY, path: "/api/v1/auth/admin" },
  { name: "auth-user", method: READ_ONLY, path: "/api/v1/auth/user", shapeOnly: true },
  { name: "csrf-token", method: READ_ONLY, path: "/api/v1/csrf/token", shapeOnly: true },
  { name: "dev-status", method: READ_ONLY, path: "/api/v1/api/v1/development/status" },
  { name: "dev-validate-config", method: READ_ONLY, path: "/api/v1/api/v1/development/validate-config" },
  { name: "dev-memory-usage", method: READ_ONLY, path: "/api/v1/api/v1/development/memory-usage", shapeOnly: true },
  { name: "devices-create-invalid", method: "POST", path: "/api/v1/devices", body: {} },
  { name: "devices-update-invalid", method: "PATCH", path: `/api/v1/devices/${MISSING_ID}`, body: {} },
  { name: "devices-delete-missing", method: "DELETE", path: `/api/v1/devices/${MISSING_ID}` },
  { name: "metrics-create-invalid", method: "POST", path: metricCreate, body: {} },
  { name: "alerts-create-invalid", method: "POST", path: alertCreate, body: {} },
  { name: "alerts-acknowledge-invalid", method: "POST", path: alertAcknowledge, body: {} },
  { name: "alerts-acknowledge-bulk-invalid", method: "POST", path: "/api/v1/devices/alerts/acknowledge/bulk", body: {} },
  { name: "alerts-resolve-invalid", method: "POST", path: alertResolve, body: {} },
  { name: "alerts-resolve-bulk-invalid", method: "POST", path: "/api/v1/devices/alerts/resolve/bulk", body: {} },
  { name: "auth-login-invalid", method: "POST", path: "/api/v1/auth/login", body: {} },
  { name: "auth-register-invalid", method: "POST", path: "/api/v1/auth/register", body: {} },
  { name: "auth-refresh-invalid", method: "POST", path: "/api/v1/auth/refresh", body: {} },
  { name: "auth-forgot-password-invalid", method: "POST", path: "/api/v1/auth/forgot-password", body: {} },
  { name: "auth-reset-password-invalid", method: "POST", path: "/api/v1/auth/reset-password", body: {} },
  { name: "auth-logout", method: "POST", path: "/api/v1/auth/logout", body: {} },
  { name: "auth-session-delete-missing", method: "DELETE", path: sessionDelete },
  { name: "dev-performance-snapshot-invalid", method: "POST", path: "/api/v1/api/v1/development/performance-snapshot", body: {} },
  { name: "dev-test-logging-invalid", method: "POST", path: "/api/v1/api/v1/development/test-logging", body: {} },
]
