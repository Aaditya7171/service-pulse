import express from "express"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { cleanData } from "../server/cleanData.ts"

// The local server and Vercel use the same Express route and in-memory snapshot.
const source = join(process.cwd(), "service-usage.json")
const usage = cleanData(JSON.parse(readFileSync(source, "utf8")))

const app = express()
app.get("/api/usage", (_req, res) => res.json(usage))

export default app
