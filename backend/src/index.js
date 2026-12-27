import "dotenv/config";
import "./config/validateEnv.js";
import { app } from "./app.js";
import { connectRedis } from "./db/redis.js";
import { migrate } from "./db/migrate.js";
import { startCron } from "./cron/dailyJobs.js";
import { startWorker } from "./worker.js";

const PORT = process.env.PORT || 4000;

(async () => {
  try {
    await connectRedis();
    if (process.env.RUN_MIGRATIONS_ON_BOOT === "true") {
      await migrate();
    }
    startCron();

    // Start BullMQ Worker only when explicitly enabled (avoids extra Redis connections & polling on free tier)
    if (process.env.USE_BULLMQ === "true" && (process.env.NODE_ENV !== "production" || process.env.RUN_WORKER === "true")) {
      startWorker();
    }

    app.listen(PORT, () => console.log(`✓ Mom's Kitchen API listening on http://localhost:${PORT}`));
  } catch (err) {
    console.error("✗ Startup failed:", err);
    process.exit(1);
  }
})();

