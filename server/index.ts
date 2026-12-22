import express from "express"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { cleanData } from "./cleanData.ts"

const source = new URL("../service-usage.json", import.meta.url)
const usage = cleanData(JSON.parse(readFileSync(source, "utf8")))

const app = express()
app.get("/api/usage", (_req, res) => res.json(usage))
app.use(express.static(fileURLToPath(new URL("../frontend/dist/", import.meta.url))))

const port = Number(process.env.PORT ?? 3000)
app.listen(port, () => console.log(`ServicePulse running at http://localhost:${port}`))
