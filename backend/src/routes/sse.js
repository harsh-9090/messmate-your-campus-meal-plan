import express from "express";
import jwt from "jsonwebtoken";
import { sseService } from "../services/sseService.js";
import { isTokenBlacklisted } from "../db/redis.js";

const router = express.Router();

router.get("/", async (req, res) => {
  const auth = req.headers.authorization;
  const queryToken = typeof req.query.token === "string" ? req.query.token : null;
  const token = auth?.startsWith("Bearer ") ? auth.slice(7) : queryToken;

  if (!token) {
    return res.status(401).json({ error: "Missing token" });
  }

  try {
    const user = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    if (!user || !["admin", "staff"].includes(user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const blacklisted = await isTokenBlacklisted(token);
    if (blacklisted) {
      return res.status(401).json({ error: "Token revoked" });
    }
    req.user = user;
    sseService.addClient(req, res);
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
});

export default router;
