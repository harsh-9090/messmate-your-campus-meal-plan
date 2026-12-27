import { Queue } from "bullmq";
import Redis from "ioredis";
import { runInlineWithRetry } from "./jobRunner.js";

const useBullMQ = process.env.USE_BULLMQ === "true";

let bullQueue = null;

function getBullQueue() {
  if (!bullQueue) {
    const connection = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
      maxRetriesPerRequest: null, // Required by BullMQ
    });
    bullQueue = new Queue("notifications", {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    });
  }
  return bullQueue;
}

export const notificationQueue = useBullMQ ? getBullQueue() : null;

export async function queueEmailJob(type, emailData) {
  const payload = { type, ...emailData };
  if (!useBullMQ) {
    runInlineWithRetry("send-email", payload);
    return;
  }
  try {
    await getBullQueue().add("send-email", payload);
    console.log(`[QUEUE] Queued email job of type: ${type} for ${emailData.email || emailData.to}`);
  } catch (err) {
    console.error(`[QUEUE-ERROR] Failed to queue email job:`, err.message);
  }
}

export async function queuePushJob(type, pushData) {
  const payload = { type, ...pushData };
  if (!useBullMQ) {
    runInlineWithRetry("send-push", payload);
    return;
  }
  try {
    await getBullQueue().add("send-push", payload);
    console.log(`[QUEUE] Queued push job of type: ${type}`);
  } catch (err) {
    console.error(`[QUEUE-ERROR] Failed to queue push job:`, err.message);
  }
}
