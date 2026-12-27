import { Router } from "express";
import { body, validationResult } from "express-validator";
import { format } from "date-fns";
import { verifyToken, requireRole } from "../middleware/authMiddleware.js";
import { scanLimiter } from "../middleware/rateLimiter.js";
import { verifyQRToken, getISTDateStr, toISTDateStr } from "../services/qrService.js";
import { query, rowToMember, stripPassword, withTx } from "../db/index.js";
import { validateAndRecord } from "../services/scanValidator.js";

import { getCache, setCache, delCache } from "../db/redis.js";
import { getHolidaysForDate } from "../services/dataCacheService.js";
import { sseService } from "../services/sseService.js";

const router = Router();
router.use(verifyToken);

async function getBlockedHolidayReason(todayStr, meal) {
  const holidays = await getHolidaysForDate(todayStr);
  const match = holidays.find((h) =>
    (meal === "Breakfast" && h.block_breakfast) ||
    (meal === "Lunch" && h.block_lunch) ||
    (meal === "Dinner" && h.block_dinner)
  );
  return match ? match.content : null;
}

// GET /scan/lookup - staff/admin only
router.get("/lookup", requireRole("staff", "admin"), async (req, res, next) => {
  try {
    const { query: searchVal } = req.query;
    if (!searchVal) return res.status(400).json({ error: "Search query is required" });

    // Search by member_id (exact match) or mobile (exact match)
    const { rows } = await query(
      `SELECT * FROM members 
       WHERE role = 'member' AND is_active = TRUE AND (member_id = $1 OR mobile = $1)`,
      [searchVal.trim()]
    );
    if (!rows[0]) return res.status(404).json({ error: "No active member found with this ID or contact number" });
    
    const member = rowToMember(rows[0]);
    res.json(stripPassword(member));
  } catch (e) { next(e); }
});

// POST /scan/manual - staff/admin only
router.post("/manual", requireRole("staff", "admin"),
  body("memberId").isString().notEmpty(),
  body("meal").isIn(["Breakfast", "Lunch", "Dinner"]),
  async (req, res, next) => {
    try {
      const errs = validationResult(req);
      if (!errs.isEmpty()) return res.status(400).json({ error: "Invalid input", details: errs.array() });

      const { memberId, meal } = req.body;

      // Check if today is a scheduled active holiday and blocks this specific meal
      const todayStr = getISTDateStr();
      const holidayContent = await getBlockedHolidayReason(todayStr, meal);
      if (holidayContent !== null) {
        const reason = `Mess is closed today for ${meal}: ${holidayContent}`;
        await query(
          `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
           VALUES ($1, $2, $3, $4, NOW(), 'denied', 'MESS_CLOSED', $5, $6)`,
          [memberId, null, meal, todayStr, reason, req.user.sub]
        );
        return res.status(200).json({
          status: "denied",
          code: "MESS_CLOSED",
          reason,
          meal,
          member: { memberId }
        });
      }

      const { rows } = await query(
        `SELECT * FROM members WHERE member_id = $1 AND is_active = TRUE`,
        [memberId]
      );
      if (!rows[0]) return res.status(404).json({ error: "Active member not found" });

      const member = rowToMember(rows[0]);
      
      const result = await validateAndRecord({
        member,
        meal,
        scannedBy: req.user.sub,
        deviceInfo: `${req.headers["user-agent"] || ""} (Manual Check-in)`,
      });
      res.json(result);
    } catch (e) { next(e); }
  });

// POST /scan/validate  - staff/admin only
router.post("/validate",
  requireRole("staff", "admin"),
  scanLimiter,
  body("qrToken").isString().notEmpty(),
  body("meal").isIn(["Breakfast", "Lunch", "Dinner"]),
  async (req, res, next) => {
    try {
      const errs = validationResult(req);
      if (!errs.isEmpty()) return res.status(400).json({ error: "Invalid input", details: errs.array() });
      const { qrToken, meal } = req.body;

      // Check if today is a scheduled active holiday and blocks this specific meal
      const todayStr = getISTDateStr();
      const holidayContent = await getBlockedHolidayReason(todayStr, meal);
      if (holidayContent !== null) {
        const reason = `Mess is closed today for ${meal}: ${holidayContent}`;
        let memberId = null;
        let memberName = null;
        try {
          const decoded = await verifyQRToken(qrToken, meal);
          if (decoded) {
            memberId = decoded.userId;
            const mRes = await query(`SELECT name FROM members WHERE member_id = $1`, [memberId]);
            memberName = mRes.rows[0]?.name || null;
          }
        } catch {}

        await query(
          `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
           VALUES ($1, $2, $3, $4, NOW(), 'denied', 'MESS_CLOSED', $5, $6)`,
          [memberId, memberName, meal, todayStr, reason, req.user.sub]
        );
        return res.status(200).json({
          status: "denied",
          code: "MESS_CLOSED",
          reason,
          meal,
          member: memberId ? { memberId, name: memberName } : null
        });
      }

      if (qrToken.startsWith("gp_")) {
        const gpRes = await query(
          `SELECT gp.*, m.name as host_name 
           FROM guest_passes gp 
           JOIN members m ON gp.member_id = m.member_id 
           WHERE gp.qr_token = $1`,
          [qrToken]
        );
        if (gpRes.rows.length === 0) {
          await query(
            `INSERT INTO scan_logs (meal, date, ts, status, denial_code, denial_reason, scanned_by)
             VALUES ($1, $2, NOW(), 'denied', 'INVALID_TOKEN', 'Guest pass not found', $3)`,
            [meal, todayStr, req.user.sub]
          );
          return res.status(200).json({ status: "denied", code: "INVALID_TOKEN", reason: "Guest pass not found", meal });
        }
        
        const gp = gpRes.rows[0];
        const hostInfo = { memberId: gp.member_id, name: `${gp.guest_name || 'Guest'} (Host: ${gp.host_name})` };
        
        if (gp.status === 'pending_approval') {
          const reason = "Guest pass is pending counter payment/approval";
          await query(
            `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
             VALUES ($1, $2, $3, $4, NOW(), 'denied', 'PENDING_APPROVAL', $5, $6)`,
            [gp.member_id, hostInfo.name, meal, todayStr, reason, req.user.sub]
          );
          return res.status(200).json({ status: "denied", code: "PENDING_APPROVAL", reason, meal, member: hostInfo });
        }
        
        if (gp.status === 'used') {
          const reason = "Guest pass has already been used";
          await query(
            `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
             VALUES ($1, $2, $3, $4, NOW(), 'denied', 'ALREADY_USED', $5, $6)`,
            [gp.member_id, hostInfo.name, meal, todayStr, reason, req.user.sub]
          );
          return res.status(200).json({ status: "denied", code: "ALREADY_USED", reason, meal, member: hostInfo });
        }

        if (gp.status === 'expired') {
          const reason = "Guest pass has expired";
          await query(
            `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
             VALUES ($1, $2, $3, $4, NOW(), 'denied', 'EXPIRED', $5, $6)`,
            [gp.member_id, hostInfo.name, meal, todayStr, reason, req.user.sub]
          );
          return res.status(200).json({ status: "denied", code: "EXPIRED", reason, meal, member: hostInfo });
        }

        const gpDateStr = toISTDateStr(gp.date);
        if (gpDateStr !== todayStr) {
          const reason = `Guest pass is for date ${gpDateStr} but today is ${todayStr}`;
          await query(
            `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
             VALUES ($1, $2, $3, $4, NOW(), 'denied', 'WRONG_DATE', $5, $6)`,
            [gp.member_id, hostInfo.name, meal, todayStr, reason, req.user.sub]
          );
          return res.status(200).json({ status: "denied", code: "WRONG_DATE", reason, meal, member: hostInfo });
        }

        if (gp.meal !== meal) {
          const reason = `Guest pass is for ${gp.meal} but scanned during ${meal}`;
          await query(
            `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
             VALUES ($1, $2, $3, $4, NOW(), 'denied', 'WRONG_MEAL', $5, $6)`,
            [gp.member_id, hostInfo.name, meal, todayStr, reason, req.user.sub]
          );
          return res.status(200).json({ status: "denied", code: "WRONG_MEAL", reason, meal, member: hostInfo });
        }

        await query(
          `UPDATE guest_passes SET status = 'used', updated_at = NOW() WHERE id = $1`,
          [gp.id]
        );

        await query(
          `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, scanned_by)
           VALUES ($1, $2, $3, $4, NOW(), 'allowed', $5)`,
          [gp.member_id, hostInfo.name, meal, todayStr, req.user.sub]
        );
        sseService.broadcast("scan_recorded", { meal, status: "allowed", isGuestPass: true });

        return res.status(200).json({
          status: "allowed",
          meal,
          member: hostInfo,
          isGuestPass: true,
          guestName: gp.guest_name || "Guest"
        });
      }

      const decoded = await verifyQRToken(qrToken, meal);
      if (!decoded) {
        await query(
          `INSERT INTO scan_logs (meal, date, ts, status, denial_code, denial_reason, scanned_by)
           VALUES ($1, $2, NOW(), 'denied', 'INVALID_TOKEN', 'Invalid or expired QR code', $3)`,
          [meal, todayStr, req.user.sub]
        );
        return res.status(200).json({ status: "denied", code: "INVALID_TOKEN", reason: "Invalid or expired QR code", meal });
      }

      const memberId = decoded.userId;
      let member = await getCache(`messmate:member:${memberId}`);
      let subscription = await getCache(`messmate:member:${memberId}:subscription`);
      
      if (!member || !subscription) {
        const { rows } = await query(
          `SELECT * FROM members WHERE member_id = $1 AND is_active = TRUE`,
          [memberId]
        );
        member = rowToMember(rows[0]);
        if (member) {
          subscription = member.subscription;
          await setCache(`messmate:member:${memberId}`, member, 600); // 10 min
          await setCache(`messmate:member:${memberId}:subscription`, subscription, 300); // 5 min
        }
      } else {
        member.subscription = subscription;
      }

      if (decoded.isMismatch) {
        const reason = `It is currently the ${meal} window, but this QR code is for ${decoded.tokenMeal}`;
        await query(
          `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by)
           VALUES ($1, $2, $3, $4, NOW(), 'denied', 'WRONG_MEAL_QR', $5, $6)`,
          [memberId, member ? member.name : null, meal, todayStr, reason, req.user.sub]
        );
        return res.status(200).json({
          status: "denied",
          code: "WRONG_MEAL_QR",
          reason,
          meal,
          member: member ? { memberId: member.memberId, name: member.name } : null
        });
      }

      const result = await validateAndRecord({
        member, meal, scannedBy: req.user.sub, deviceInfo: req.headers["user-agent"],
      });
      res.json(result);
    } catch (e) { next(e); }
  });

// GET /scan/sync-data - fetch offline sync payload
router.get("/sync-data", requireRole("staff", "admin"), async (req, res, next) => {
  try {
    const todayStr = getISTDateStr();

    // 1. Get active members
    const { rows: memberRows } = await query(`SELECT * FROM members WHERE is_active = TRUE`);
    const members = memberRows.map(rowToMember).map(m => ({
      memberId: m.memberId,
      name: m.name,
      createdAt: m.createdAt,
      subscription: {
        meals: m.subscription.meals,
        isPaid: m.subscription.isPaid,
        startDate: toISTDateStr(m.subscription.startDate),
        endDate: toISTDateStr(m.subscription.endDate),
        dietType: m.subscription.dietType || 'Veg',
        dueAmount: m.subscription.dueAmount,
        amountPaid: m.subscription.amountPaid,
        planLabel: m.subscription.planLabel
      }
    }));

    // 2. Get today's usage
    const { rows: usage } = await query(
      `SELECT member_id as "memberId", used_breakfast as "usedBreakfast", used_lunch as "usedLunch", used_dinner as "usedDinner" 
       FROM meal_usage WHERE date = $1`,
      [todayStr]
    );

    // 3. Get today's skips
    const { rows: skips } = await query(
      `SELECT member_id as "memberId", meal FROM meal_skips WHERE skip_date = $1`,
      [todayStr]
    );

    // 4. Get today's holidays
    const { rows: holidays } = await query(
      `SELECT content, block_breakfast as "blockBreakfast", block_lunch as "blockLunch", block_dinner as "blockDinner" 
       FROM dashboard_notifications WHERE type = 'holiday' AND holiday_date = $1 AND is_active = TRUE`,
      [todayStr]
    );

    // 5. Get today's active guest passes
    const { rows: guestPasses } = await query(
      `SELECT gp.qr_token as "qrToken", gp.meal, gp.member_id as "memberId", m.name as "hostName", gp.guest_name as "guestName" 
       FROM guest_passes gp 
       JOIN members m ON gp.member_id = m.member_id 
       WHERE gp.date = $1 AND gp.status = 'active'`,
      [todayStr]
    );

    res.json({ members, usage, skips, holidays, guestPasses });
  } catch (e) {
    next(e);
  }
});

// POST /scan/bulk-sync - push offline logs
router.post("/bulk-sync", requireRole("staff", "admin"), async (req, res, next) => {
  try {
    const { logs } = req.body;
    if (!Array.isArray(logs) || logs.length === 0) {
      return res.json({ syncedIds: [] });
    }

    const syncedIds = [];
    
    // Process logs sequentially to maintain consistency
    for (const log of logs) {
      const { id, memberId, memberName, meal, status, code, reason, timestamp, dietServed, isGuestPass, guestToken } = log;
      const dateStr = toISTDateStr(timestamp);

      await withTx(async (client) => {
        // 1. Insert scan log
        await client.query(
          `INSERT INTO scan_logs (member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by, device_info, diet_served)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [memberId || null, memberName || null, meal, dateStr, new Date(timestamp), status, code || null, reason || null, req.user.sub, "Offline Scanner", dietServed || null]
        );

        // 2. If allowed, update usage
        if (status === "allowed" && memberId) {
          if (isGuestPass && guestToken) {
            await client.query(`UPDATE guest_passes SET status = 'used', updated_at = NOW() WHERE qr_token = $1`, [guestToken]);
          } else {
            const col = meal === "Breakfast" ? "used_breakfast" : meal === "Lunch" ? "used_lunch" : "used_dinner";
            await client.query(
              `INSERT INTO meal_usage (member_id, date, ${col}, used_count, updated_at) 
               VALUES ($1, $2, TRUE, 1, NOW())
               ON CONFLICT (member_id, date) DO UPDATE 
               SET ${col} = TRUE, used_count = meal_usage.used_count + CASE WHEN meal_usage.${col} = FALSE THEN 1 ELSE 0 END, updated_at = NOW()`,
              [memberId, dateStr]
            );
          }
        }
      });

      // Clear caches for this specific member/date to keep server fresh
      await delCache([
        `messmate:scan:log:${dateStr}`,
        `messmate:scan:log:${dateStr}:${memberId}`,
        `messmate:scan:log:recent:${memberId}`,
        `messmate:usage:${memberId}:${dateStr}`,
        `messmate:usage:summary:${dateStr}`,
        `messmate:report:daily:${dateStr}`,
        ...(status === "allowed"
          ? [
              `messmate:member:${memberId}:wrapped`,
              `messmate:ratings:status:${memberId}:${dateStr}`,
            ]
          : []),
        ...(status === "denied" ? [`messmate:scan:denials:${dateStr}`] : [])
      ]);

      syncedIds.push(id); // Use the client-generated ID
    }

    res.json({ syncedIds });
  } catch (e) {
    next(e);
  }
});

// GET /scan/logs?date=&memberId=&status=&code=&limit=&page=
// admin/staff: full feed; member: only their own
router.get("/logs", async (req, res, next) => {
  try {
    const { date, memberId, status, code, limit = 100, page = 1 } = req.query;
    
    // Cache first-page simple requests AND student home's recent-14 logs query
    const parsedPage = parseInt(page, 10) || 1;
    const parsedLimit = parseInt(limit, 10) || 100;
    const isCacheableDate = parsedPage === 1 && parsedLimit === 100 && !status && !code && date;
    const isCacheableMemberRecent =
      req.user.role === "member" && parsedPage === 1 && parsedLimit === 14 && !date && !status && !code;
    let cacheKey = null;
    if (isCacheableDate) {
      if (req.user.role === "member") cacheKey = `messmate:scan:log:${date}:${req.user.sub}`;
      else if (memberId) cacheKey = `messmate:scan:log:${date}:${memberId}`;
      else cacheKey = `messmate:scan:log:${date}`;
    } else if (isCacheableMemberRecent) {
      cacheKey = `messmate:scan:log:recent:${req.user.sub}`;
    }
    if (cacheKey) {
      const cached = await getCache(cacheKey);
      if (cached) return res.json(cached);
    }

    const where = [];
    const params = [];
    const role = req.user.role;
    if (role === "member") { params.push(req.user.sub); where.push(`member_id = $${params.length}`); }
    else if (memberId)     { params.push(memberId);     where.push(`member_id = $${params.length}`); }
    if (date)   { params.push(date);   where.push(`date = $${params.length}`); }
    if (status) { params.push(status); where.push(`status = $${params.length}`); }
    if (code)   { params.push(code);   where.push(`denial_code = $${params.length}`); }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const lim = Math.min(parseInt(limit, 10) || 100, 500);
    const pg = parseInt(page, 10) || 1;
    const offset = (pg - 1) * lim;
    params.push(lim, offset);

    const { rows } = await query(
      `SELECT id, member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by
         FROM scan_logs ${whereSql}
         ORDER BY ts DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    
    const result = rows.map((l) => ({
      id: String(l.id),
      memberId: l.member_id ?? "",
      memberName: l.member_name ?? "Unknown",
      meal: l.meal,
      date: toISTDateStr(l.date),
      timestamp: l.ts,
      status: l.status,
      denialCode: l.denial_code ?? undefined,
      denialReason: l.denial_reason ?? undefined,
      scannedBy: l.scanned_by ?? "",
    }));
    
    if (cacheKey) {
      await setCache(cacheKey, result, 120); // 2 min
    }
    
    res.json(result);
  } catch (e) { next(e); }
});

export default router;
