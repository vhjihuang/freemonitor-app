import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { ENDPOINTS } from "./endpoints.mjs"
import { canonicalize, request, resolveContext } from "./lib.mjs"

const BASELINE_PATH = new URL("./baseline.json", import.meta.url).pathname

function parseOption(argv, name, fallback) {
  const index = argv.indexOf(`--${name}`)
  if (index === -1) {
    return fallback
  }
  return argv[index + 1]
}

function firstDifference(a, b) {
  const textA = JSON.stringify(a, null, 1)
  const textB = JSON.stringify(b, null, 1)
  let cursor = 0
  while (cursor < textA.length && cursor < textB.length && textA[cursor] === textB[cursor]) {
    cursor += 1
  }
  return textA.slice(Math.max(0, cursor - 80), cursor + 80)
}

const REJECTED_STATUS = new Set([400, 401, 403, 404, 409, 422, 429])

function matchesExpectation(result, endpoint, expected) {
  if (endpoint.expect === "invalidError") {
    const isRejected = REJECTED_STATUS.has(result.status)
    const isStandardError = result.body !== null
      && typeof result.body === "object"
      && result.body.success === false
    return isRejected && isStandardError
  }
  if (expected === undefined) {
    return false
  }
  return result.status === expected.status
    && JSON.stringify(canonicalize(result.body, endpoint.shapeOnly === true)) === JSON.stringify(expected.body)
}

const port = parseOption(process.argv.slice(2), "port", 3002)
const isRecord = process.argv.includes("--record")
const onlyArg = parseOption(process.argv.slice(2), "only", "")
const onlyNames = onlyArg === "" ? null : new Set(onlyArg.split(","))
const endpoints = ENDPOINTS.filter((endpoint) => onlyNames === null || onlyNames.has(endpoint.name))
const baseUrl = `http://localhost:${port}`

const ctx = await resolveContext(baseUrl)

let passed = 0
const failed = []
const baseline = {}
const fileBaseline = existsSync(BASELINE_PATH)
  ? JSON.parse(readFileSync(BASELINE_PATH, "utf8"))
  : null
for (const endpoint of endpoints) {
  let result
  try {
    result = await request(baseUrl, endpoint, ctx)
  } catch (error) {
    failed.push({ name: endpoint.name, reason: `unreachable: ${error.message}` })
    console.log(`FAIL ${endpoint.name} (unreachable)`)
    continue
  }
  const expected = fileBaseline?.[endpoint.name]
  const canonical = canonicalize(result.body, endpoint.shapeOnly === true)
  if (isRecord) {
    baseline[endpoint.name] = { status: result.status, body: canonical }
    passed += 1
    continue
  }
  if (matchesExpectation(result, endpoint, expected)) {
    passed += 1
    console.log(`PASS ${endpoint.name} (${result.status})`)
  } else {
    const reason = expected === undefined
      ? "missing in baseline"
      : `status ${result.status} vs ${expected.status}`
    failed.push({ name: endpoint.name, reason })
    console.log(`FAIL ${endpoint.name} (${reason})`)
    if (expected !== undefined && result.status === expected.status) {
      console.log(firstDifference(canonical, expected.body))
    }
  }
}

if (isRecord) {
  writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + "\n")
  console.log(`\nrecorded ${passed}/${endpoints.length} endpoints into baseline.json`)
} else {
  console.log(`\n${passed}/${endpoints.length} endpoints match the baseline from ${baseUrl}`)
}
if (failed.length > 0) {
  console.log(`failed: ${failed.map((item) => item.name).join(", ")}`)
  process.exit(1)
}
