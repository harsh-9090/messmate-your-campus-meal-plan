import { Router } from "express";
import bcrypt from "bcrypt";
import { format, differenceInCalendarDays, addDays, parseISO } from "date-fns";
import { body, validationResult } from "express-validator";
import { query, rowToMember, stripPassword, withTx } from "../db/index.js";
import { verifyToken, requireRole } from "../middleware/authMiddleware.js";
import { getCache, setCache, delCache, delByPattern, invalidateReportCaches } from "../db/redis.js";
import { nextMemberId } from "../services/memberIdService.js";
import { getISTDate, getISTDateStr, toISTDateStr } from "../services/qrService.js";
import { queueEmailJob } from "../queues/notificationQueue.js";
import { calculateAbsenceCredits } from "../services/absenceService.js";
import { sseService } from "../services/sseService.js";
import { v2 as cloudinary } from "cloudinary";

if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({ 
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
    api_key: process.env.CLOUDINARY_API_KEY, 
    api_secret: process.env.CLOUDINARY_API_SECRET 
  });
}

const router = Router();
router.use(verifyToken);

const fmtDate = (d) => format(d, "yyyy-MM-dd");

// Get birthdays today (admin)
router.get("/birthdays/today", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT * FROM members 
       WHERE EXTRACT(MONTH FROM dob::date) = EXTRACT(MONTH FROM CURRENT_DATE) 
         AND EXTRACT(DAY FROM dob::date) = EXTRACT(DAY FROM CURRENT_DATE)
         AND is_active = TRUE`
    );
    res.json(rows.map(rowToMember).map(stripPassword));
  } catch (err) {
    next(err);
  }
});

// list (admin)
router.get("/", requireRole("admin"), async (req, res, next) => {
  try {
    const { search = "", status, planId, page = 1, limit = 20, sortBy = "created_at", sortOrder = "desc" } = req.query;
    const cacheKey = `messmate:member:list:${page}:${limit}:${search}:${status || "all"}:${planId || "all"}:${sortBy}:${sortOrder}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const where = [`role = 'member'`];
    if (status === "pending") {
      where.push(`is_active = FALSE AND (is_left IS FALSE OR is_left IS NULL)`);
    } else if (status === "left") {
      where.push(`is_left = TRUE`);
    } else if (!status || status === "all") {
      // "all" status: show all members, including members who have left the mess
    } else {
      // Default: show only active current members for other filters (expired, unpaid, etc)
      where.push(`is_active = TRUE AND (is_left IS FALSE OR is_left IS NULL)`);
    }

    const params = [];
    if (search) {
      params.push(`%${search}%`);
      where.push(`(name ILIKE $${params.length} OR member_id ILIKE $${params.length})`);
    }
    if (planId && planId !== "all") {
      params.push(planId);
      where.push(`sub_plan_id = $${params.length}`);
    }
    const today = getISTDateStr();
    if (status === "expired") { params.push(today); where.push(`sub_end_date < $${params.length}::date`); }
    if (status === "unpaid") where.push(`sub_is_paid = FALSE`);
    if (status === "active") { params.push(today); where.push(`sub_is_paid = TRUE AND sub_end_date >= $${params.length}::date`); }

    const whereSql = `WHERE ${where.join(" AND ")}`;
    const lim = parseInt(limit, 10), pg = parseInt(page, 10);
    const offset = (pg - 1) * lim;
    params.push(lim, offset);

    // Sorting logic
    let orderSql = "ORDER BY created_at DESC"; // Default: newly joined first
    if (sortBy === "member_id") {
      const order = sortOrder === "desc" ? "DESC" : "ASC";
      orderSql = `ORDER BY member_id ${order}`;
    } else if (sortBy === "expiry_date" || sortBy === "sub_end_date") {
      const order = sortOrder === "asc" ? "ASC" : "DESC";
      orderSql = `ORDER BY sub_end_date ${order} NULLS LAST, member_id DESC`;
    } else if (sortBy === "created_at") {
      const order = sortOrder === "asc" ? "ASC" : "DESC";
      orderSql = `ORDER BY created_at ${order}`;
    }

    console.log("[DEBUG] Members List Query:", { whereSql, orderSql, params });

    const [items, total] = await Promise.all([
      query(`SELECT * FROM members ${whereSql} ${orderSql} LIMIT $${params.length - 1} OFFSET $${params.length}`, params),
      query(`SELECT COUNT(*)::int AS c FROM members ${whereSql}`, params.slice(0, -2)),
    ]);
    const result = {
      items: items.rows.map((r) => stripPassword(rowToMember(r))),
      total: total.rows[0].c, page: pg, limit: lim,
    };
    await setCache(cacheKey, result, 120, "member:list"); // 2 min, tracked in group
    res.json(result);
  } catch (e) { next(e); }
});

// dues (admin) - lightweight list for Dues PDF export
router.get("/dues", requireRole("admin"), async (_req, res, next) => {
  try {
    const today = getISTDateStr();
    const { rows } = await query(
      `SELECT member_id, name, is_left, sub_plan_label, sub_end_date, sub_is_paid, sub_price_per_month, sub_amount_paid
       FROM members
       WHERE role = 'member'
         AND (is_left IS FALSE OR is_left IS NULL)
         AND (
           sub_end_date < $1::date
           OR sub_is_paid = FALSE
           OR COALESCE(sub_amount_paid, 0) < COALESCE(sub_price_per_month, 0)
         )
       ORDER BY GREATEST(0, COALESCE(sub_price_per_month, 0) - COALESCE(sub_amount_paid, 0)) DESC, name ASC`,
      [today]
    );
    res.json(
      rows.map((r) => ({
        memberId: r.member_id,
        name: r.name,
        isLeft: Boolean(r.is_left),
        subscription: {
          planLabel: r.sub_plan_label,
          endDate: toISTDateStr(r.sub_end_date),
          isPaid: r.sub_is_paid,
          pricePerMonth: r.sub_price_per_month || 0,
          amountPaid: r.sub_amount_paid || 0,
          dueAmount: Math.max(0, (r.sub_price_per_month || 0) - (r.sub_amount_paid || 0)),
        },
      }))
    );
  } catch (e) {
    next(e);
  }
});

// export (admin)
router.get("/export", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT * FROM members WHERE role = 'member' ORDER BY name ASC`);
    
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=messmate_members.csv");

    const headers = [
      "Member ID", "Name", "Email", "Mobile", "Status", "Meal Plan",
      "Allowed Meals", "Start Date", "End Date", "Price", "Paid Amount",
      "Due Amount", "Payment Status"
    ];
    
    const escapeCsv = (str) => `"${String(str || "").replace(/"/g, '""')}"`;

    const csvLines = [headers.map(escapeCsv).join(",")];

    for (const r of rows) {
      const m = rowToMember(r);
      const status = m.isLeft ? "Left Mess" : (m.isActive ? "Active" : "Inactive");
      const mealsStr = m.subscription.meals.join(" & ");
      
      const startDate = toISTDateStr(m.subscription.startDate) || "N/A";
      const endDate = toISTDateStr(m.subscription.endDate) || "N/A";
      
      const paymentStatus = m.subscription.isPaid 
        ? "Paid" 
        : (m.subscription.amountPaid > 0 ? "Partially Paid" : "Unpaid");

      csvLines.push([
        m.memberId,
        m.name,
        m.email,
        m.mobile || "N/A",
        status,
        m.subscription.planLabel || "N/A",
        mealsStr || "N/A",
        startDate,
        endDate,
        m.subscription.pricePerMonth || 0,
        m.subscription.amountPaid || 0,
        m.subscription.dueAmount || 0,
        paymentStatus
      ].map(escapeCsv).join(","));
    }

    res.send(csvLines.join("\n"));
  } catch (e) {
    next(e);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (req.user.role !== "admin" && req.user.sub !== req.params.id)
      return res.status(403).json({ error: "Forbidden" });
    
    const cacheKey = `messmate:member:${req.params.id}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const { rows } = await query(`SELECT * FROM members WHERE member_id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    
    const result = stripPassword(rowToMember(rows[0]));
    await setCache(cacheKey, result, 600); // 10 min
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/:id/absence-credits", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT sub_start_date, sub_end_date FROM members WHERE member_id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "Member not found" });

    const { sub_start_date, sub_end_date } = rows[0];
    const credits = await calculateAbsenceCredits(req.params.id, sub_start_date, sub_end_date);
    res.json(credits);
  } catch (e) { next(e); }
});

router.get("/:id/history", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, plan_id, plan_label, meals, start_date, end_date, price_per_month, amount_paid, is_paid, paid_at, renewed_at, status, created_at, diet_type
       FROM subscriptions 
       WHERE member_id = $1 
       ORDER BY start_date DESC, created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.get("/:id/wrapped", async (req, res, next) => {
  try {
    if (req.user.role !== "admin" && req.user.sub !== req.params.id) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { rows: meals } = await query(
      `SELECT count(*) as total, meal FROM scan_logs 
       WHERE member_id = $1 AND status = 'allowed' 
       GROUP BY meal`,
      [req.params.id]
    );

    let totalMeals = 0;
    let favoriteMeal = "None";
    let maxCount = 0;

    meals.forEach(m => {
      const cnt = parseInt(m.total, 10);
      totalMeals += cnt;
      if (cnt > maxCount) {
        maxCount = cnt;
        favoriteMeal = m.meal;
      }
    });

    const { rows: subs } = await query(
      `SELECT sum(amount_paid) as total_paid FROM subscriptions WHERE member_id = $1`,
      [req.params.id]
    );
    const totalPaid = parseInt(subs[0]?.total_paid || 0, 10);
    
    const outOfPocket = totalMeals * 120;
    const savings = Math.max(0, outOfPocket - totalPaid);

    const { rows: days } = await query(
      `SELECT count(DISTINCT date) as days FROM scan_logs WHERE member_id = $1 AND status = 'allowed'`,
      [req.params.id]
    );
    const uniqueDays = parseInt(days[0]?.days || 0, 10);

    res.json({
      totalMeals,
      favoriteMeal,
      savings,
      uniqueDays
    });
  } catch (e) {
    next(e);
  }
});

router.post("/",
  requireRole("admin"),
  body("name").isString().trim().notEmpty(),
  body("email").isEmail(),
  body("college").isString().trim().notEmpty(),
  body("dob").isString().trim().notEmpty(),
  body("password")
    .isString()
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .withMessage("Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"),
  body("planId").isString(),
  body("meals").isArray({ min: 1 }),
  body("startDate").optional().isISO8601(),
  async (req, res, next) => {
    try {
      const errs = validationResult(req);
      if (!errs.isEmpty()) return res.status(400).json({ error: "Invalid input", details: errs.array() });
      const { name, email, password, mobile = null, college, dob, planId, meals, startDate, amountPaid = 0, paymentMethod = "Cash", role = "member" } = req.body;

      const plan = (await query(`SELECT * FROM plans WHERE plan_id = $1`, [planId])).rows[0];
      const start = parseISO(toISTDateStr(startDate) || getISTDateStr());
      const duration = plan?.duration_months ?? 1;
      const end = addDays(start, duration * 30 - 1);
      const id = await nextMemberId();
      const hash = await bcrypt.hash(password, 12);

      const pricePerMonth = plan?.price_per_month ?? 0;
      const isPaid = amountPaid >= pricePerMonth && pricePerMonth > 0;

      const m = await withTx(async (client) => {
        const { rows } = await client.query(
          `INSERT INTO members
           (member_id, name, email, mobile, college, dob, password_hash, role, is_active,
            sub_plan_id, sub_plan_label, sub_meals, sub_start_date, sub_end_date,
            sub_is_paid, sub_paid_at, sub_price_per_month, sub_amount_paid, sub_renewal_count, sub_diet_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9,$10,$11,$12,$13,$14,$15,$16,$17,0,$18)
           RETURNING *`,
          [id, name, email, mobile, college, dob, hash, role,
            planId, plan?.label ?? "Custom", meals, fmtDate(start), fmtDate(end),
            isPaid, isPaid ? new Date() : null, pricePerMonth, amountPaid, plan?.diet_type || 'Veg']
        );

        await client.query(
          `INSERT INTO subscriptions (
            member_id, plan_id, plan_label, meals, start_date, end_date,
            price_per_month, amount_paid, is_paid, paid_at, status, diet_type
          )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active', $11)`,
          [id, planId, plan?.label ?? "Custom", meals, fmtDate(start), fmtDate(end),
            pricePerMonth, amountPaid, isPaid, isPaid ? new Date() : null, plan?.diet_type || 'Veg']
        );
        return rows[0];
      });
      
      await delByPattern("member:list");
      await delByPattern("headcount");
      await invalidateReportCaches();
      sseService.broadcast("member_created", { memberId: id });
      
      if (amountPaid > 0) {
        await query(
          `INSERT INTO payments (member_id, member_name, member_mobile, amount, method, type, plan_id) VALUES ($1,$2,$3,$4,$5,'initial',$6)`,
          [id, name, mobile, amountPaid, paymentMethod, planId]
        );
      }

      const memberObj = rowToMember(m);
      if (role === "member") {
        queueEmailJob("activation", {
          member: memberObj,
          planDetails: {
            label: memberObj.subscription.planLabel,
            meals: memberObj.subscription.meals,
            startDate: memberObj.subscription.startDate,
            endDate: memberObj.subscription.endDate,
            price: memberObj.subscription.pricePerMonth,
            amountPaid: memberObj.subscription.amountPaid,
            dueAmount: memberObj.subscription.dueAmount,
          }
        });

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await setCache(`messmate:member:${id}:email-otp`, otp, 300); // 5 minutes TTL
        queueEmailJob("otp", { member: memberObj, otp });
      }

      res.status(201).json(stripPassword(memberObj));
    } catch (e) { next(e); }
  });

router.put("/bulk-left", requireRole("admin"), async (req, res, next) => {
  try {
    const { memberIds = [], reason = "" } = req.body || {};
    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ error: "memberIds must be a non-empty array" });
    }

    const today = fmtDate(getISTDate());

    // Update only members whose meal plan has expired and who have not already left
    const { rows } = await query(
      `UPDATE members
       SET is_left = TRUE, left_at = CURRENT_TIMESTAMP, left_reason = $2, is_active = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE member_id = ANY($1::text[])
         AND (sub_end_date IS NULL OR sub_end_date < $3::date)
         AND (is_left IS FALSE OR is_left IS NULL)
       RETURNING member_id`,
      [memberIds, reason, today]
    );

    const affectedIds = rows.map((r) => r.member_id);

    if (affectedIds.length > 0) {
      const keysToDel = [];
      for (const id of affectedIds) {
        keysToDel.push(`messmate:member:${id}`);
        keysToDel.push(`messmate:member:${id}:subscription`);
      }
      await delCache(keysToDel);
      await delByPattern("member:list");
      await delByPattern("headcount");
      await invalidateReportCaches();
    }

    res.json({ ok: true, count: affectedIds.length, affectedIds });
  } catch (e) {
    next(e);
  }
});

router.put("/:id",
  requireRole("admin"),
  body("name").optional().isString().trim().notEmpty(),
  body("email").optional().isEmail(),
  body("college").optional().isString().trim().notEmpty(),
  body("dob").optional().isString().trim().notEmpty(),
  body("password")
    .optional()
    .isString()
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .withMessage("Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"),
  async (req, res, next) => {
    try {
      const errs = validationResult(req);
      if (!errs.isEmpty()) return res.status(400).json({ error: "Invalid input", details: errs.array() });

      const existingRes = await query("SELECT email, email_verified, role FROM members WHERE member_id = $1", [req.params.id]);
      if (!existingRes.rows[0]) return res.status(404).json({ error: "Not found" });
      const existing = existingRes.rows[0];

      // Role escalation guard: only admin can modify or assign roles
      if ("role" in req.body && req.user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden: Only administrators can modify roles" });
      }

      const allowed = { name: "name", email: "email", mobile: "mobile", college: "college", dob: "dob", role: "role", photoUrl: "photo_url" };
      const sets = [];
      const params = [];
      let emailChanged = false;

      if (req.body.email && req.body.email.trim().toLowerCase() !== (existing.email || "").trim().toLowerCase()) {
        emailChanged = true;
        
        const { otp } = req.body;
        if (!otp) {
          return res.status(400).json({ requiresOtp: true, error: "OTP is required to change email" });
        }
        
        const targetEmail = req.body.email.trim().toLowerCase();
        const cachedOtp = await getCache(`messmate:email-change-otp:${targetEmail}`);
        if (!cachedOtp || cachedOtp !== otp.trim()) {
          return res.status(400).json({ error: "Invalid or expired OTP for email change" });
        }
        
        // Clear OTP since it's used
        await delCache(`messmate:email-change-otp:${targetEmail}`);
      }

      for (const [k, col] of Object.entries(allowed)) {
        if (k in req.body) {
          params.push(req.body[k]);
          sets.push(`${col} = $${params.length}`);
        }
      }
      if (req.body.password) {
        params.push(await bcrypt.hash(req.body.password, 12));
        sets.push(`password_hash = $${params.length}`);
      }

      if (emailChanged) {
        sets.push(`email_verified = TRUE`);
      }

      if (!sets.length) return res.status(400).json({ error: "No updatable fields" });
      sets.push(`updated_at = NOW()`);
      params.push(req.params.id);
      const { rows } = await query(
        `UPDATE members SET ${sets.join(", ")} WHERE member_id = $${params.length} RETURNING *`,
        params
      );
      if (!rows[0]) return res.status(404).json({ error: "Not found" });

      const updatedMember = rows[0];

      await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`]);
      await delByPattern("member:list");
      await delByPattern("headcount");
      await invalidateReportCaches();
      
      res.json(stripPassword(rowToMember(rows[0])));
  } catch (e) { next(e); }
});

router.delete("/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT photo_url FROM members WHERE member_id = $1`, [req.params.id]);
    const member = rows[0];

    if (member && member.photo_url && process.env.CLOUDINARY_CLOUD_NAME) {
      try {
        const matches = member.photo_url.match(/\/v\d+\/(.+)\.[a-z]+$/i);
        if (matches && matches[1]) {
          await cloudinary.uploader.destroy(matches[1]);
        }
      } catch (err) {
        console.error("Failed to delete image from Cloudinary:", err);
      }
    }

    await query(`DELETE FROM members WHERE member_id = $1`, [req.params.id]);
    
    await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`]);
    await delByPattern("member:list");
    await delByPattern("report:expiring");
    
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.put("/:id/left", requireRole("admin"), async (req, res, next) => {
  try {
    const { reason = "" } = req.body || {};
    const check = await query(`SELECT sub_end_date FROM members WHERE member_id = $1`, [req.params.id]);
    if (!check.rows[0]) return res.status(404).json({ error: "Member not found" });

    const today = fmtDate(getISTDate());
    const endDate = toISTDateStr(check.rows[0].sub_end_date);
    if (endDate && endDate >= today) {
      return res.status(400).json({ error: "Cannot mark member as left while their plan is still active. Only expired members can be marked as left mess." });
    }

    const { rows } = await query(
      `UPDATE members
       SET is_left = TRUE, left_at = CURRENT_TIMESTAMP, left_reason = $2, is_active = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE member_id = $1
       RETURNING *`,
      [req.params.id, reason]
    );
    if (!rows[0]) return res.status(404).json({ error: "Member not found" });

    await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`]);
    await delByPattern("member:list");
    await delByPattern("report:expiring");

    res.json(stripPassword(rowToMember(rows[0])));
  } catch (e) { next(e); }
});

router.put("/:id/reactivate", requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE members
       SET is_left = FALSE, left_at = NULL, left_reason = NULL, is_active = TRUE, updated_at = CURRENT_TIMESTAMP
       WHERE member_id = $1
       RETURNING *`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Member not found" });

    await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`]);
    await delByPattern("member:list");
    await delByPattern("report:expiring");

    res.json(stripPassword(rowToMember(rows[0])));
  } catch (e) { next(e); }
});

router.put("/:id/renew", requireRole("admin"), async (req, res, next) => {
  try {
    const today = getISTDate();
    const { planId = null, amountPaid = 0, paymentMethod = "Cash", applyAbsenceCredits = false, startDate } = req.body;
    
    // Fetch current member sub dates and target plan
    const currentMember = (await query(`SELECT sub_plan_id, sub_start_date, sub_end_date FROM members WHERE member_id = $1`, [req.params.id])).rows[0];
    if (!currentMember) return res.status(404).json({ error: "Member not found" });

    // Validate days left before renewing
    const todayStr = getISTDateStr();
    const currentEndStr = toISTDateStr(currentMember.sub_end_date);
    if (currentEndStr) {
      const daysLeft = differenceInCalendarDays(parseISO(currentEndStr), parseISO(todayStr));
      if (daysLeft > 2) {
        return res.status(400).json({ error: "Cannot renew plan early. You can only renew when the plan is expired or within 2 days of expiration." });
      }
    }

    const targetPlanId = planId || currentMember?.sub_plan_id;
    const plan = (await query(`SELECT * FROM plans WHERE plan_id = $1`, [targetPlanId])).rows[0];
    
    const duration = plan?.duration_months ?? 1;
    const price = plan?.price_per_month ?? 0;

    let credits = 0;
    if (applyAbsenceCredits && currentMember?.sub_start_date && currentMember?.sub_end_date) {
      const calc = await calculateAbsenceCredits(req.params.id, currentMember.sub_start_date, currentMember.sub_end_date);
      credits = calc.totalCreditDays;
    }

    let cycleStart = parseISO(todayStr);
    if (currentEndStr && currentEndStr >= todayStr) {
      cycleStart = addDays(parseISO(currentEndStr), 1);
    }
    if (startDate) {
      cycleStart = parseISO(toISTDateStr(startDate) || todayStr);
    }
    const end = addDays(cycleStart, (duration * 30 - 1) + credits);
    const isPaid = amountPaid >= price && price > 0;

    const updatedMember = await withTx(async (client) => {
      // 1. Mark previous active/pending subscriptions of this member as expired
      await client.query(
        `UPDATE subscriptions 
         SET status = 'expired', updated_at = NOW() 
         WHERE member_id = $1 AND status IN ('active', 'pending')`,
        [req.params.id]
      );

      // 2. Insert new active subscription record
      await client.query(
        `INSERT INTO subscriptions (
          member_id, plan_id, plan_label, meals, start_date, end_date,
          price_per_month, amount_paid, is_paid, paid_at, status, renewed_at, diet_type
        )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $9 THEN NOW() ELSE NULL END, 'active', NOW(), $10)`,
        [req.params.id, plan?.plan_id, plan?.label, plan?.meals || "{}", fmtDate(cycleStart), fmtDate(end), price, amountPaid, isPaid, plan?.diet_type || 'Veg']
      );

      // 3. Update non-trigger member fields (trg_sync_member_subscription already synced sub_* columns)
      const { rows } = await client.query(
        `UPDATE members SET 
           sub_renewal_count = sub_renewal_count + 1,
           is_active = TRUE,
           updated_at = NOW()
         WHERE member_id = $1 RETURNING *`,
        [req.params.id]
      );
      return rows[0];
    });
    if (!updatedMember) return res.status(404).json({ error: "Not found" });

    if (amountPaid > 0) {
      await query(
        `INSERT INTO payments (member_id, member_name, member_mobile, amount, method, type, plan_id) VALUES ($1,$2,$3,$4,$5,'renewal',$6)`,
        [req.params.id, updatedMember.name, updatedMember.mobile, amountPaid, paymentMethod, plan?.plan_id]
      );
    }
    
    await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`, `messmate:report:weekly`]);
    await delByPattern("member:list");
    await delByPattern("report:expiring");

    // Dispatch plan activation email asynchronously via queue
    if (updatedMember.email_verified === false) {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      await setCache(`messmate:member:${updatedMember.member_id}:email-otp`, otp, 300);
      queueEmailJob("otp", {
        member: { memberId: updatedMember.member_id, name: updatedMember.name, email: updatedMember.email },
        otp
      });
    }

    queueEmailJob("activation", {
      member: { memberId: updatedMember.member_id, name: updatedMember.name, email: updatedMember.email },
      planDetails: {
        label: updatedMember.sub_plan_label,
        meals: updatedMember.sub_meals,
        startDate: toISTDateStr(updatedMember.sub_start_date) || "",
        endDate: toISTDateStr(updatedMember.sub_end_date) || "",
        price: updatedMember.sub_price_per_month,
        amountPaid: updatedMember.sub_amount_paid,
        dueAmount: Math.max(0, updatedMember.sub_price_per_month - updatedMember.sub_amount_paid)
      }
    });
    
    res.json(rowToMember(updatedMember).subscription);
  } catch (e) { next(e); }
});

router.put("/:id/payment", requireRole("admin"),
  body("amountPaid").isNumeric(),
  async (req, res, next) => {
    try {
      const { amountPaid, paymentMethod = "Cash" } = req.body;
      const updatedMember = await withTx(async (client) => {
        // trg_sync_member_subscription automatically syncs sub_amount_paid, sub_is_paid, sub_paid_at
        const subUpd = await client.query(
          `UPDATE subscriptions SET
             amount_paid = amount_paid + $1,
             is_paid = (amount_paid + $1) >= price_per_month AND price_per_month > 0,
             paid_at = CASE WHEN (amount_paid + $1) >= price_per_month AND price_per_month > 0 THEN NOW() ELSE paid_at END,
             status = CASE WHEN status = 'pending' THEN 'active' ELSE status END,
             updated_at = NOW()
           WHERE member_id = $2 AND status IN ('active', 'pending')`,
          [amountPaid, req.params.id]
        );
        if (subUpd.rowCount === 0) {
          // Fallback if member has no active/pending subscription row
          const { rows } = await client.query(
            `UPDATE members SET 
               sub_amount_paid = sub_amount_paid + $1,
               sub_is_paid = (sub_amount_paid + $1) >= sub_price_per_month AND sub_price_per_month > 0,
               sub_paid_at = CASE WHEN (sub_amount_paid + $1) >= sub_price_per_month AND sub_price_per_month > 0 THEN NOW() ELSE sub_paid_at END,
               is_active = TRUE,
               updated_at = NOW()
             WHERE member_id = $2 RETURNING *`,
            [amountPaid, req.params.id]
          );
          return rows[0];
        }
        const { rows } = await client.query(
          `UPDATE members SET is_active = TRUE, updated_at = NOW() WHERE member_id = $1 RETURNING *`,
          [req.params.id]
        );
        return rows[0];
      });
      if (!updatedMember) return res.status(404).json({ error: "Not found" });

      const oldAmountPaid = updatedMember.sub_amount_paid - amountPaid;
      const paymentType = (oldAmountPaid <= 0 && updatedMember.sub_renewal_count === 0) ? "initial" : "top-up";

      await query(
        `INSERT INTO payments (member_id, member_name, member_mobile, amount, method, type, plan_id) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [req.params.id, updatedMember.name, updatedMember.mobile, amountPaid, paymentMethod, paymentType, updatedMember.sub_plan_id]
      );
      
      await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`]);
      await delByPattern("member:list");
      await delByPattern("headcount");
      await invalidateReportCaches();

      // Dispatch plan activation email asynchronously via queue
      if (updatedMember.email_verified === false) {
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await setCache(`messmate:member:${updatedMember.member_id}:email-otp`, otp, 300);
        queueEmailJob("otp", {
          member: { memberId: updatedMember.member_id, name: updatedMember.name, email: updatedMember.email },
          otp
        });
      }

      queueEmailJob("activation", {
        member: { memberId: updatedMember.member_id, name: updatedMember.name, email: updatedMember.email },
        planDetails: {
          label: updatedMember.sub_plan_label,
          meals: updatedMember.sub_meals,
          startDate: toISTDateStr(updatedMember.sub_start_date) || "",
          endDate: toISTDateStr(updatedMember.sub_end_date) || "",
          price: updatedMember.sub_price_per_month,
          amountPaid: updatedMember.sub_amount_paid,
          dueAmount: Math.max(0, updatedMember.sub_price_per_month - updatedMember.sub_amount_paid)
        }
      });
      
      res.json(rowToMember(updatedMember).subscription);
    } catch (e) { next(e); }
  });

router.put("/:id/plan", requireRole("admin"), async (req, res, next) => {
  try {
    const { planId, meals, startDate } = req.body;
    const plan = (await query(`SELECT * FROM plans WHERE plan_id = $1`, [planId])).rows[0];
    const current = (await query(`SELECT * FROM members WHERE member_id = $1`, [req.params.id])).rows[0];
    if (!current) return res.status(404).json({ error: "Not found" });

    const newMeals = meals ?? plan?.meals ?? current.sub_meals;
    const newStartStr = startDate ? toISTDateStr(startDate) : toISTDateStr(current.sub_start_date);
    const newEndStr = startDate
      ? fmtDate(addDays(parseISO(newStartStr), (plan?.duration_months ?? 1) * 30 - 1))
      : toISTDateStr(current.sub_end_date);
    const newPrice = plan?.price_per_month ?? current.sub_price_per_month;
    const newPaid = current.sub_amount_paid >= newPrice && newPrice > 0;

    const { rows } = await withTx(async (client) => {
      // trg_sync_member_subscription automatically syncs sub_* columns on members
      await client.query(
        `UPDATE subscriptions SET
           plan_id = $1, plan_label = $2, meals = $3,
           price_per_month = $4, start_date = $5, end_date = $6,
           is_paid = $7, updated_at = NOW()
         WHERE member_id = $8 AND status IN ('active', 'pending')`,
        [planId, plan?.label ?? "Custom", newMeals,
         newPrice,
         newStartStr,
         newEndStr,
         newPaid, req.params.id]
      );

      return client.query(
        `UPDATE members SET updated_at = NOW() WHERE member_id = $1 RETURNING *`,
        [req.params.id]
      );
    });
    
    await delCache([`messmate:member:${req.params.id}`, `messmate:member:${req.params.id}:subscription`]);
    await delByPattern("member:list");
    await delByPattern("report:expiring");
    
    res.json(rowToMember(rows[0]).subscription);
  } catch (e) { next(e); }
});

export default router;
