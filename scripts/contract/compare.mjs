import { ENDPOINTS } from "./endpoints.mjs"
import { canonicalize, request, resolveContext } from "./lib.mjs"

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

const portA = parseOption(process.argv.slice(2), "a", 3001)
const portB = parseOption(process.argv.slice(2), "b", 3002)
const onlyArg = parseOption(process.argv.slice(2), "only", "")
const onlyNames = onlyArg === "" ? null : new Set(onlyArg.split(","))
const endpoints = ENDPOINTS.filter((endpoint) => onlyNames === null || onlyNames.has(endpoint.name))
const baseUrlA = `http://localhost:${portA}`
const baseUrlB = `http://localhost:${portB}`

const ctx = await resolveContext(baseUrlA).catch(() => resolveContext(baseUrlB))

let passed = 0
const failed = []
for (const endpoint of endpoints) {
  let resultA
  let resultB
  try {
    resultA = await request(baseUrlA, endpoint, ctx)
  } catch (error) {
    failed.push({ name: endpoint.name, reason: `source unreachable: ${error.message}` })
    console.log(`FAIL ${endpoint.name} (source unreachable)`)
    continue
  }
  try {
    resultB = await request(baseUrlB, endpoint, ctx)
  } catch (error) {
    failed.push({ name: endpoint.name, reason: `target unreachable: ${error.message}` })
    console.log(`FAIL ${endpoint.name} (target unreachable)`)
    continue
  }
  const canonicalA = canonicalize(resultA.body, endpoint.shapeOnly === true)
  const canonicalB = canonicalize(resultB.body, endpoint.shapeOnly === true)
  const sameStatus = resultA.status === resultB.status
  const sameBody = JSON.stringify(canonicalA) === JSON.stringify(canonicalB)
  if (sameStatus && sameBody) {
    passed += 1
    console.log(`PASS ${endpoint.name} (${resultA.status})`)
  } else {
    const reason = sameStatus ? "body differs" : `status ${resultA.status} vs ${resultB.status}`
    failed.push({ name: endpoint.name, reason })
    console.log(`FAIL ${endpoint.name} (${reason})`)
    if (sameStatus) {
      console.log(firstDifference(canonicalA, canonicalB))
    }
  }
}

console.log(`\n${passed}/${endpoints.length} endpoints match between ${baseUrlA} and ${baseUrlB}`)
if (failed.length > 0) {
  console.log(`failed: ${failed.map((item) => item.name).join(", ")}`)
  process.exit(1)
}
