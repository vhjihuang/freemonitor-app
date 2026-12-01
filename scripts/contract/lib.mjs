const VOLATILE_KEYS = new Set([
  "timestamp",
  "traceId",
  "executionTime",
  "requestTime",
  "durationMs",
  "responseTime",
  "latencyMs",
  "time",
  "stack",
  "lastUpdated",
])

function stripVolatile(value) {
  if (Array.isArray(value)) {
    return value.map(stripVolatile)
  }
  if (value !== null && typeof value === "object") {
    const result = {}
    for (const [key, child] of Object.entries(value)) {
      if (VOLATILE_KEYS.has(key)) {
        continue
      }
      result[key] = stripVolatile(child)
    }
    return result
  }
  return value
}

function sortDeep(value) {
  if (Array.isArray(value)) {
    return value.map(sortDeep)
  }
  if (value !== null && typeof value === "object") {
    const result = {}
    for (const key of Object.keys(value).sort()) {
      result[key] = sortDeep(value[key])
    }
    return result
  }
  return value
}

function toShape(value) {
  if (Array.isArray(value)) {
    return value.length === 0 ? [] : [toShape(value[0])]
  }
  if (value !== null && typeof value === "object") {
    const result = {}
    for (const key of Object.keys(value).sort()) {
      result[key] = toShape(value[key])
    }
    return result
  }
  if (value === null) {
    return "null"
  }
  return typeof value
}

export function canonicalize(payload, shapeOnly) {
  const cleaned = stripVolatile(payload)
  return shapeOnly ? toShape(cleaned) : sortDeep(cleaned)
}

const SESSION = { cookie: null }

async function ensureSession(baseUrl) {
  if (SESSION.cookie) {
    return
  }
  const email = process.env.CONTRACT_EMAIL
  const password = process.env.CONTRACT_PASSWORD
  if (!email || !password) {
    return
  }
  const response = await fetch(baseUrl + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  const cookies = response.headers.getSetCookie()
  SESSION.cookie = cookies.map((item) => item.split(";")[0]).join("; ") || null
}

export async function request(baseUrl, endpoint, ctx) {
  await ensureSession(baseUrl)
  const path = typeof endpoint.path === "function" ? endpoint.path(ctx) : endpoint.path
  const headers = {}
  if (endpoint.body !== undefined) {
    headers["content-type"] = "application/json"
  }
  if (SESSION.cookie && !endpoint.anonymous) {
    headers.cookie = SESSION.cookie
  }
  const response = await fetch(baseUrl + path, {
    method: endpoint.method,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    body: endpoint.body === undefined ? undefined : JSON.stringify(endpoint.body),
  })
  const text = await response.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  return { status: response.status, body }
}

export async function resolveContext(baseUrl) {
  const devices = await request(baseUrl, { method: "GET", path: "/api/v1/devices?page=1&limit=1" })
  const deviceList = Array.isArray(devices.body) ? devices.body : devices.body?.data
  const deviceId = deviceList?.[0]?.id
  if (!deviceId) {
    throw new Error(`cannot resolve a device id from ${baseUrl}`)
  }
  const alerts = await request(baseUrl, { method: "GET", path: "/api/v1/devices/alerts/list?page=1&limit=1" })
  const alertList = Array.isArray(alerts.body) ? alerts.body : alerts.body?.data
  return { deviceId, alertId: alertList?.[0]?.id ?? null }
}
