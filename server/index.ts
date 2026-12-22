import express from "express"
import { fileURLToPath } from "node:url"
import app from "../api/usage.ts"

app.use(express.static(fileURLToPath(new URL("../frontend/dist/", import.meta.url))))

const port = Number(process.env.PORT ?? 3000)
app.listen(port, () => console.log(`ServicePulse running at http://localhost:${port}`))
