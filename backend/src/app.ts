import express from "express"
import cors from "cors"
import urlRoutes from "./routes/url.routes"
import authRoutes from "./routes/auth.routes"

const app = express()

const corsOptions = {
  origin: process.env.CORS_ORIGIN || "http://localhost:3000",
  credentials: true,
}

app.use(cors(corsOptions))
app.use(express.json({ limit: "10kb" }))

app.get("/", (req, res) => {
  res.send("URL Shortener API is running")
})

app.use("/auth", authRoutes)
app.use("/", urlRoutes)

export default app