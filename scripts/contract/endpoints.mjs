const MISSING_ID = "zzz-nonexistent"

const READ_ONLY = "GET"

const INVALID_PROBE = "invalidError"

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

export const ENDPOINTS = [
  { name: "health", method: READ_ONLY, path: "/health" },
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
  { name: "auth-admin-forbidden", method: READ_ONLY, path: "/api/v1/auth/admin" },
  { name: "auth-login-invalid", method: "POST", path: "/api/v1/auth/login", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "auth-register-invalid", method: "POST", path: "/api/v1/auth/register", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "auth-refresh-invalid", method: "POST", path: "/api/v1/auth/refresh", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "auth-forgot-password-invalid", method: "POST", path: "/api/v1/auth/forgot-password", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "auth-reset-password-invalid", method: "POST", path: "/api/v1/auth/reset-password", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "auth-logout", method: "POST", path: "/api/v1/auth/logout", body: {} },
  { name: "csrf-token", method: READ_ONLY, path: "/api/v1/csrf/token", shapeOnly: true },
  { name: "devices-create-invalid", method: "POST", path: "/api/v1/devices", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "devices-update-invalid", method: "PATCH", path: `/api/v1/devices/${MISSING_ID}`, body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "devices-delete-missing", method: "DELETE", path: `/api/v1/devices/${MISSING_ID}`, anonymous: true, expect: INVALID_PROBE },
  { name: "metrics-create-invalid", method: "POST", path: metricCreate, body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "alerts-create-invalid", method: "POST", path: alertCreate, body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "alerts-acknowledge-invalid", method: "POST", path: alertAcknowledge, body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "alerts-acknowledge-bulk-invalid", method: "POST", path: "/api/v1/devices/alerts/acknowledge/bulk", body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "alerts-resolve-invalid", method: "POST", path: alertResolve, body: {}, anonymous: true, expect: INVALID_PROBE },
  { name: "alerts-resolve-bulk-invalid", method: "POST", path: "/api/v1/devices/alerts/resolve/bulk", body: {}, anonymous: true, expect: INVALID_PROBE },
]
