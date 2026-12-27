import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import compression from "compression";

import authRoutes from "./routes/auth.js";
import memberRoutes from "./routes/members.js";
import qrRoutes from "./routes/qr.js";
import scanRoutes from "./routes/scan.js";
import usageRoutes from "./routes/usage.js";
import reportRoutes from "./routes/reports.js";
import configRoutes from "./routes/config.js";
import paymentRoutes from "./routes/payments.js";
import staffRoutes from "./routes/staff.js";
import cronRoutes from "./routes/cron.js";
import menuRoutes from "./routes/menus.js";
import notificationRoutes from "./routes/notifications.js";
import skipRoutes from "./routes/skips.js";
import ratingsRoutes from "./routes/ratings.js";
import guestPassRoutes from "./routes/guestPasses.js";
import pushRoutes from "./routes/push.js";
import sseRoutes from "./routes/sse.js";
import renewalRoutes from "./routes/renewals.js";
import bootstrapRoutes from "./routes/bootstrap.js";
import { errorHandler } from "./middleware/errorHandler.js";

export const app = express();

app.use(helmet());
app.use(compression({ threshold: 4096 }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") ?? "*", credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(
  process.env.NODE_ENV === "production"
    ? morgan("tiny", { skip: (req, res) => req.path === "/health" || (req.method === "GET" && res.statusCode < 400) })
    : morgan("dev")
);

app.get("/health", (_req, res) => res.json({ ok: true, service: "messmate-api", time: new Date().toISOString() }));

const v1 = express.Router();
v1.use("/auth", authRoutes);
v1.use("/members", memberRoutes);
v1.use("/qr", qrRoutes);
v1.use("/scan", scanRoutes);
v1.use("/usage", usageRoutes);
v1.use("/reports", reportRoutes);
v1.use("/config", configRoutes);
v1.use("/payments", paymentRoutes);
v1.use("/staff", staffRoutes);
v1.use("/cron", cronRoutes);
v1.use("/menus", menuRoutes);
v1.use("/notifications", notificationRoutes);
v1.use("/skips", skipRoutes);
v1.use("/ratings", ratingsRoutes);
v1.use("/guest-passes", guestPassRoutes);
v1.use("/push", pushRoutes);
v1.use("/stream", sseRoutes);
v1.use("/renewals", renewalRoutes);
v1.use("/member", bootstrapRoutes);
app.use("/api/v1", v1);

app.use(errorHandler);
