import { mkdirSync, writeFileSync } from "node:fs"
import { ENDPOINTS } from "./endpoints.mjs"
import { canonicalize, request, resolveContext } from "./lib.mjs"

function parsePort(argv) {
  const index = argv.indexOf("--port")
  if (index === -1) {
    return 3001
  }
  return Number(argv[index + 1])
}

const port = parsePort(process.argv.slice(2))
const baseUrl = `http://localhost:${port}`
const outputDir = "/tmp/contract-snapshots"

const ctx = await resolveContext(baseUrl)
mkdirSync(outputDir, { recursive: true })

let failures = 0
for (const endpoint of ENDPOINTS) {
  try {
    const result = await request(baseUrl, endpoint, ctx)
    const canonical = canonicalize(result.body, endpoint.shapeOnly === true)
    const record = {
      name: endpoint.name,
      method: endpoint.method,
      status: result.status,
      body: canonical,
    }
    writeFileSync(`${outputDir}/${endpoint.name}.json`, `${JSON.stringify(record, null, 2)}\n`)
  } catch (error) {
    failures += 1
    console.log(`ERROR ${endpoint.name}: ${error.message}`)
  }
}

console.log(`captured ${ENDPOINTS.length - failures}/${ENDPOINTS.length} endpoints from ${baseUrl} into ${outputDir}`)
if (failures > 0) {
  process.exit(1)
}
