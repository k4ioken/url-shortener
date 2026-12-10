import { Worker } from "bullmq"
import { queueConnection, redisEnabled } from "../config/redis"
import { logClickService } from "../services/url.service"

// Without Redis there is no queue: clicks are written directly (queues/click.queue)
const clickWorker = redisEnabled
  ? new Worker(
      "clickQueue",
      async (job) => {
        const { urlId, ip, userAgent, referrer } = job.data

        await logClickService(urlId, ip, userAgent, referrer)
      },
      {
        connection: queueConnection
      }
    )
  : null

// Connection problems are reported once by config/redis; avoid unhandled "error" events
clickWorker?.on("error", () => {})

export default clickWorker