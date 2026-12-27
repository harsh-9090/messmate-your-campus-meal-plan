import { Router } from "express";
import { addDays, format } from "date-fns";
import { verifyToken } from "../middleware/authMiddleware.js";
import { getISTDate, getISTDateStr } from "../services/qrService.js";
import {
  getMemberByIdCached,
  getActiveWindows,
  getBrandConfig,
  getMenus,
  getActiveNotifications,
  getMemberSkipsRange,
  getMemberRecentLogs,
  getMemberUnratedMeals,
  getMemberPendingRenewal,
  getMemberWrappedStats,
  buildQrTokenPayload,
} from "../services/dataCacheService.js";

const router = Router();
router.use(verifyToken);

// GET /api/v1/member/bootstrap
// Returns all initial Student Portal data in a single HTTP request (L1 + Redis backed).
router.get("/bootstrap", async (req, res, next) => {
  try {
    const memberId = req.user.sub;
    const istNow = getISTDate();
    const todayStr = getISTDateStr();
    const endDateStr = format(addDays(istNow, 30), "yyyy-MM-dd");

    // Fetch independent pieces in parallel (global config/menu/notices resolve from L1 RAM)
    const [
      member,
      windows,
      brandConfig,
      menus,
      notifications,
      skips,
      recentLogs,
      unratedMeals,
      pendingRenewal,
      wrapped,
    ] = await Promise.all([
      getMemberByIdCached(memberId),
      getActiveWindows(),
      getBrandConfig(),
      getMenus({ date: todayStr }),
      getActiveNotifications(),
      req.user.role === "member" ? getMemberSkipsRange(memberId, todayStr, endDateStr) : Promise.resolve([]),
      getMemberRecentLogs(memberId, 14),
      getMemberUnratedMeals(memberId),
      getMemberPendingRenewal(memberId),
      getMemberWrappedStats(memberId),
    ]);

    if (!member) {
      return res.status(404).json({ error: "Member not found" });
    }

    // Build QR payload reusing the already-fetched member & today's skips (zero extra DB hits)
    let qr = null;
    if (req.user.role === "member") {
      const skippedMealsToday = skips.filter((s) => s.date === todayStr).map((s) => s.meal);
      const qrResult = await buildQrTokenPayload(memberId, member, skippedMealsToday);
      qr = {
        status: qrResult.status,
        ...(qrResult.status === 200 ? { data: qrResult.body } : { error: qrResult.body }),
      };
    }

    res.json({
      date: todayStr,
      member,
      windows,
      brandConfig,
      menus,
      notifications,
      skips,
      recentLogs,
      unratedMeals,
      pendingRenewal,
      wrapped,
      qr,
    });
  } catch (e) {
    next(e);
  }
});

export default router;
