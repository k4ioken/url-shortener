import dotenv from "dotenv"
dotenv.config()

import app from "./app"
import pool, { initDb } from "./config/db"
import "./workers/click.worker"

const PORT = process.env.PORT || 5000

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set")
  process.exit(1)
}

const startServer = async () => {
  try {
    await pool.query("SELECT 1")
    console.log("Database connected successfully")
    
    // Initialize indexes
    await initDb()

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
    })
  } catch (error) {
    console.error("Failed to connect to database", error)
    process.exit(1)
  }
}

startServer()