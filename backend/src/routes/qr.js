import { Router } from "express";
import { verifyToken, requireRole } from "../middleware/authMiddleware.js";
import { qrLimiter } from "../middleware/rateLimiter.js";
import { buildQrTokenPayload } from "../services/dataCacheService.js";

const router = Router();
router.use(verifyToken, requireRole("member"), qrLimiter);

router.get("/token", async (req, res, next) => {
  try {
    const { status, body } = await buildQrTokenPayload(req.user.sub);
    res.status(status).json(body);
  } catch (e) {
    next(e);
  }
});

export default router;
