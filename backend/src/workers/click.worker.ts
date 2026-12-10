import { Worker } from "bullmq"
import { queueConnection } from "../config/redis"
import { logClickService } from "../services/url.service"

const clickWorker = new Worker(
  "clickQueue",
  async (job) => {
    const { urlId, ip, userAgent, referrer } = job.data

    await logClickService(urlId, ip, userAgent, referrer)
  },
  {
    connection: queueConnection
  }
)

// Connection problems are reported once by config/redis; avoid unhandled "error" events
clickWorker.on("error", () => {})

export default clickWorker