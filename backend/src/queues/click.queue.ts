import { Queue } from "bullmq"
import { queueConnection, isQueueReady, redisEnabled } from "../config/redis"
import { logClickService } from "../services/url.service"

export type ClickJob = {
  urlId: number
  ip: string | null
  userAgent: string | null
  referrer: string | null
}

// Not created without Redis: BullMQ would open the connection itself
const clickQueue = redisEnabled ? new Queue("clickQueue", { connection: queueConnection }) : null
clickQueue?.on("error", () => {}) // reported once by config/redis

const logDirect = (click: ClickJob) =>
  logClickService(click.urlId, click.ip ?? undefined, click.userAgent ?? undefined, click.referrer ?? undefined).catch(
    (err) => console.error("Failed to log click:", err)
  )

/**
 * Records a click without delaying the redirect. Goes through the queue when Redis
 * is up and writes straight to Postgres when it isn't, so clicks aren't lost.
 */
export const recordClick = (click: ClickJob) => {
  if (!clickQueue || !isQueueReady()) {
    void logDirect(click)
    return
  }
  clickQueue.add("log-click", click).catch(() => void logDirect(click))
}

export default clickQueue
