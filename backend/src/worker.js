import { Worker } from "bullmq";
import Redis from "ioredis";
import { executeNotificationJob } from "./queues/jobRunner.js";

let worker;

export function startWorker() {
  if (worker) return worker;

  const connection = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: null, // Required by BullMQ
  });

  console.log("[WORKER] Starting background job consumer...");

  worker = new Worker(
    "notifications",
    async (job) => {
      const { name, data } = job;
      console.log(`[WORKER] Processing job ${job.id}: ${name}`);
      await executeNotificationJob(name, data);
    },
    {
      connection,
      concurrency: 5,
      drainDelay: 300000,
      stalledInterval: 300000,
      metrics: { maxDataPoints: 0 },
    }
  );

  worker.on("completed", (job) => {
    console.log(`[WORKER] Job ${job.id} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[WORKER] Job ${job.id} failed:`, err.message);
  });

  return worker;
}

// Support running directly as a standalone process (production isolation)
if (import.meta.url === `file://${process.argv[1]}` || process.env.RUN_STANDALONE_WORKER === "true") {
  startWorker();
}
