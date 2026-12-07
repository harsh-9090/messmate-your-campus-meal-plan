import { Router } from "express";
import { format, addDays, addMonths, differenceInCalendarDays, parseISO } from "date-fns";
import { verifyToken, requireRole } from "../middleware/authMiddleware.js";
import { query } from "../db/index.js";
import { toCsv } from "../services/reportService.js";
import { getCache, setCache } from "../db/redis.js";
import { notifyExpiringSoon } from "../services/notificationService.js";
import { toISTDateStr, getISTDateStr } from "../services/qrService.js";

const getISTDate = () => {
  const now = new Date();
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  return new Date(utc + (3600000 * 5.5)); // Force UTC+5.30 (Indian Standard Time)
};

const router = Router();
router.use(verifyToken, requireRole("admin"));

router.get("/overview", async (_req, res, next) => {
  try {
    const todayStr = getISTDateStr();
    const cacheKey = `messmate:report:overview:${todayStr}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const [summaryRes, byPlanRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*) FILTER (WHERE is_left IS FALSE OR is_left IS NULL)::int AS total_members,
           COUNT(*) FILTER (WHERE (is_left IS FALSE OR is_left IS NULL) AND sub_is_paid = TRUE AND sub_end_date >= $1::date)::int AS active_paid,
           COUNT(*) FILTER (WHERE (is_left IS FALSE OR is_left IS NULL) AND sub_end_date < $1::date)::int AS expired,
           COUNT(*) FILTER (WHERE (is_left IS FALSE OR is_left IS NULL) AND sub_is_paid = FALSE)::int AS unpaid_count,
           COALESCE(SUM(CASE WHEN (is_left IS FALSE OR is_left IS NULL) AND sub_is_paid = TRUE AND sub_end_date >= $1::date THEN sub_price_per_month ELSE 0 END), 0)::int AS active_revenue,
           COALESCE(SUM(CASE WHEN (is_left IS FALSE OR is_left IS NULL) AND sub_is_paid = FALSE THEN sub_price_per_month ELSE 0 END), 0)::int AS unpaid_dues
         FROM members
         WHERE role = 'member'`,
        [todayStr]
      ),
      query(
        `SELECT
           COALESCE(sub_plan_id, 'custom') AS plan_id,
           COALESCE(sub_plan_label, 'Custom') AS plan_label,
           COUNT(*)::int AS count
         FROM members
         WHERE role = 'member' AND (is_left IS FALSE OR is_left IS NULL)
         GROUP BY COALESCE(sub_plan_id, 'custom'), COALESCE(sub_plan_label, 'Custom')
         ORDER BY count DESC`
      ),
    ]);

    const s = summaryRes.rows[0];
    const result = {
      totalMembers: s.total_members,
      activePaid: s.active_paid,
      expired: s.expired,
      unpaidCount: s.unpaid_count,
      activeRevenue: s.active_revenue,
      unpaidDues: s.unpaid_dues,
      byPlan: byPlanRes.rows.map((r) => ({
        planId: r.plan_id,
        planLabel: r.plan_label,
        count: r.count,
      })),
    };

    await setCache(cacheKey, result, 60, "report:overview"); // 1 min, tracked in group
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/stats", async (_req, res, next) => {
  try {
    const todayStr = getISTDateStr();
    const cacheKey = `messmate:report:stats:${todayStr}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const { rows } = await query(`
      WITH ist_today AS (
        SELECT CURRENT_DATE as today
      )
      SELECT 
        -- Counts
        (SELECT COUNT(*)::int FROM members WHERE role = 'member' AND created_at::date = (SELECT today FROM ist_today)) as new_members,
        (SELECT COUNT(*)::int FROM members WHERE role = 'member' AND sub_renewed_at::date = (SELECT today FROM ist_today) AND sub_renewal_count > 0) as renewed_members,
        (SELECT COUNT(*)::int FROM members WHERE role = 'member' AND sub_end_date = (SELECT today FROM ist_today)) as expired_members,
        (SELECT COALESCE(SUM(amount), 0)::int FROM payments WHERE created_at::date = (SELECT today FROM ist_today)) +
        (SELECT COALESCE(SUM(price), 0)::int FROM guest_passes WHERE status IN ('active', 'used', 'expired') AND updated_at::date = (SELECT today FROM ist_today)) as collection,
        
        -- Details (as JSON arrays)
        (SELECT COALESCE(json_agg(m.*), '[]') FROM members m WHERE role = 'member' AND created_at::date = (SELECT today FROM ist_today)) as new_list,
        (SELECT COALESCE(json_agg(m.*), '[]') FROM members m WHERE role = 'member' AND sub_renewed_at::date = (SELECT today FROM ist_today) AND sub_renewal_count > 0) as renewed_list,
        (SELECT COALESCE(json_agg(m.*), '[]') FROM members m WHERE role = 'member' AND sub_end_date = (SELECT today FROM ist_today)) as expired_list
    `);
    
    const { rowToMember, stripPassword } = await import("../db/index.js");
    const data = rows[0];
    
    // Transform raw DB rows to Member objects
    data.new_list = data.new_list.map(r => stripPassword(rowToMember(r)));
    data.renewed_list = data.renewed_list.map(r => stripPassword(rowToMember(r)));
    data.expired_list = data.expired_list.map(r => stripPassword(rowToMember(r)));
    
    await setCache(cacheKey, data, 30, "report:stats"); // 30s, tracked in group
    res.json(data);
  } catch (e) { next(e); }
});

router.get("/daily", async (req, res, next) => {
  try {
    const today = format(getISTDate(), "yyyy-MM-dd");
    const date = req.query.date || today;
    
    const cacheKey = `messmate:report:daily:${date}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const [usage, logs] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(CASE WHEN used_breakfast THEN 1 ELSE 0 END),0)::int AS b,
           COALESCE(SUM(CASE WHEN used_lunch     THEN 1 ELSE 0 END),0)::int AS l,
           COALESCE(SUM(CASE WHEN used_dinner    THEN 1 ELSE 0 END),0)::int AS d
         FROM meal_usage WHERE date = $1`,
        [date]
      ),
      query(
        `SELECT status, denial_code, COUNT(*)::int AS c
         FROM scan_logs WHERE date = $1 GROUP BY status, denial_code`,
        [date]
      ),
    ]);
    const u = usage.rows[0];
    let allowed = 0, denied = 0;
    const denialBreakdown = {};
    for (const r of logs.rows) {
      if (r.status === "allowed") allowed += r.c;
      else { denied += r.c; if (r.denial_code) denialBreakdown[r.denial_code] = (denialBreakdown[r.denial_code] || 0) + r.c; }
    }
    const result = {
      date,
      meals: { Breakfast: u.b, Lunch: u.l, Dinner: u.d },
      allowed, denied, total: allowed + denied, denialBreakdown,
    };
    
    // Cache for 5 mins if today, else 24 hours for past dates
    const ttl = date === today ? 300 : 86400;
    await setCache(cacheKey, result, ttl);
    
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/daily-trend", async (req, res, next) => {
  try {
    const daysCount = parseInt(req.query.days || "7", 10);
    const cacheKey = `messmate:report:daily-trend:${daysCount}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const days = Array.from({ length: daysCount }, (_, i) => format(addDays(getISTDate(), -daysCount + 1 + i), "yyyy-MM-dd"));
    
    const { rows } = await query(
      `SELECT date,
              COALESCE(SUM(CASE WHEN used_breakfast THEN 1 ELSE 0 END),0)::int AS b,
              COALESCE(SUM(CASE WHEN used_lunch     THEN 1 ELSE 0 END),0)::int AS l,
              COALESCE(SUM(CASE WHEN used_dinner    THEN 1 ELSE 0 END),0)::int AS d
         FROM meal_usage 
         WHERE date = ANY($1::date[]) 
         GROUP BY date
         ORDER BY date ASC`,
      [days]
    );

    const byDateMap = new Map(rows.map((u) => [
      toISTDateStr(u.date), 
      { Breakfast: u.b, Lunch: u.l, Dinner: u.d }
    ]));

    const result = days.map((d) => {
      const counts = byDateMap.get(d) || { Breakfast: 0, Lunch: 0, Dinner: 0 };
      return {
        date: d,
        Breakfast: counts.Breakfast,
        Lunch: counts.Lunch,
        Dinner: counts.Dinner
      };
    });

    await setCache(cacheKey, result, 300); // 5 min cache
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/weekly", async (_req, res, next) => {
  try {
    const cacheKey = "messmate:report:weekly";
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const days = Array.from({ length: 7 }, (_, i) => format(addDays(getISTDate(), -6 + i), "yyyy-MM-dd"));
    const { rows: usage } = await query(
      `SELECT date,
              SUM(CASE WHEN used_breakfast THEN 1 ELSE 0 END +
                  CASE WHEN used_lunch     THEN 1 ELSE 0 END +
                  CASE WHEN used_dinner    THEN 1 ELSE 0 END)::int AS meals
         FROM meal_usage WHERE date = ANY($1::date[]) GROUP BY date`,
      [days]
    );
    const byDateMap = new Map(usage.map((u) => [toISTDateStr(u.date), u.meals]));
    const byDate = days.map((d) => ({ date: d, meals: byDateMap.get(d) || 0 }));
    const { rows: subRev } = await query(
      `SELECT COALESCE(SUM(sub_price_per_month),0)::int AS r
         FROM members
         WHERE role = 'member' AND is_active = TRUE AND sub_is_paid = TRUE
           AND sub_end_date >= CURRENT_DATE`
    );
    const { rows: gpRev } = await query(
      `SELECT COALESCE(SUM(price),0)::int AS r
         FROM guest_passes
         WHERE status IN ('active', 'used', 'expired')`
    );
    const result = { days: byDate, estimatedMonthlyRevenue: subRev[0].r + gpRev[0].r };
    await setCache(cacheKey, result, 600); // 10 min
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/monthly", async (req, res, next) => {
  try {
    const month = req.query.month || format(getISTDate(), "yyyy-MM");
    const cacheKey = `messmate:report:monthly:${month}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const monthStart = `${month}-01`;
    const nextMonthStart = format(addMonths(parseISO(monthStart), 1), "yyyy-MM-dd");

    const { rows } = await query(
      `SELECT 
         COUNT(DISTINCT date)::int AS days,
         COALESCE(SUM(CASE WHEN used_breakfast THEN 1 ELSE 0 END),0)::int AS b,
         COALESCE(SUM(CASE WHEN used_lunch     THEN 1 ELSE 0 END),0)::int AS l,
         COALESCE(SUM(CASE WHEN used_dinner    THEN 1 ELSE 0 END),0)::int AS d
       FROM meal_usage WHERE date >= $1::date AND date < $2::date`,
      [monthStart, nextMonthStart]
    );
    const u = rows[0];
    const result = {
      month,
      days: u.days,
      meals: { Breakfast: u.b, Lunch: u.l, Dinner: u.d },
      totalMeals: u.b + u.l + u.d
    };
    await setCache(cacheKey, result, 86400); // 24 hours
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/yearly", async (req, res, next) => {
  try {
    const year = req.query.year || format(getISTDate(), "yyyy");
    const cacheKey = `messmate:report:yearly:${year}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;

    const { rows } = await query(
      `SELECT 
         COUNT(DISTINCT date)::int AS days,
         COALESCE(SUM(CASE WHEN used_breakfast THEN 1 ELSE 0 END),0)::int AS b,
         COALESCE(SUM(CASE WHEN used_lunch     THEN 1 ELSE 0 END),0)::int AS l,
         COALESCE(SUM(CASE WHEN used_dinner    THEN 1 ELSE 0 END),0)::int AS d
       FROM meal_usage WHERE date >= $1::date AND date < $2::date`,
      [yearStart, nextYearStart]
    );
    const u = rows[0];
    const result = {
      year,
      days: u.days,
      meals: { Breakfast: u.b, Lunch: u.l, Dinner: u.d },
      totalMeals: u.b + u.l + u.d
    };
    await setCache(cacheKey, result, 86400); // 24 hours
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/expiring", async (req, res, next) => {
  try {
    const days = parseInt(req.query.days || "7", 10);
    const cacheKey = `messmate:report:expiring:${days}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const { rows } = await query(
      `SELECT * FROM members
         WHERE role = 'member' AND is_active = TRUE
           AND sub_end_date >= CURRENT_DATE
           AND sub_end_date <= CURRENT_DATE + ($1 || ' days')::interval`,
      [days]
    );
    const { rowToMember, stripPassword } = await import("../db/index.js");
    const result = rows.map((r) => stripPassword(rowToMember(r)));
    await setCache(cacheKey, result, 600, "report:expiring"); // 10 min, tracked in group
    res.json(result);
  } catch (e) { next(e); }
});

router.post("/expiring/remind-bulk", async (req, res, next) => {
  try {
    const { memberIds } = req.body;
    if (!memberIds || !Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ error: "Invalid or empty memberIds array" });
    }

    // Fetch members that exist in the provided IDs
    const { rows } = await query(
      `SELECT * FROM members WHERE member_id = ANY($1::text[])`,
      [memberIds]
    );

    let notifiedCount = 0;
    const todayStr = getISTDateStr();

    for (const row of rows) {
      if (row.sub_end_date && row.email) {
        const endStr = toISTDateStr(row.sub_end_date);
        const daysLeft = endStr ? differenceInCalendarDays(parseISO(endStr), parseISO(todayStr)) : 0;
        await notifyExpiringSoon(
          { memberId: row.member_id, name: row.name, email: row.email },
          daysLeft
        );
        notifiedCount++;
      }
    }

    res.json({ ok: true, notifiedCount });
  } catch (e) {
    next(e);
  }
});

router.get("/denials", async (req, res, next) => {
  try {
    const date = req.query.date || format(getISTDate(), "yyyy-MM-dd");
    const cacheKey = `messmate:scan:denials:${date}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const { rows } = await query(
      `SELECT denial_code, COUNT(*)::int AS c
         FROM scan_logs WHERE date = $1 AND status = 'denied'
         GROUP BY denial_code`,
      [date]
    );
    const grouped = {};
    let total = 0;
    for (const r of rows) { grouped[r.denial_code || "UNKNOWN"] = r.c; total += r.c; }
    const result = { date, total, breakdown: grouped };
    await setCache(cacheKey, result, 120, "report:finance"); // 2 min, tracked in group
    res.json(result);
  } catch (e) { next(e); }
});

router.get("/export", async (req, res, next) => {
  try {
    const { type = "daily", format: fmt = "csv" } = req.query;
    let rowsOut = [];
    if (type === "daily") {
      const date = req.query.date || format(getISTDate(), "yyyy-MM-dd");
      const { rows } = await query(
        `SELECT date, ts, member_id, member_name, meal, status, denial_code, denial_reason
           FROM scan_logs WHERE date = $1 ORDER BY ts ASC`,
        [date]
      );
      rowsOut = rows.map((l) => ({
        date: toISTDateStr(l.date),
        time: l.ts,
        memberId: l.member_id,
        memberName: l.member_name,
        meal: l.meal,
        status: l.status,
        code: l.denial_code || "",
        reason: l.denial_reason || "",
      }));
    }
    if (fmt === "csv") {
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="messmate-${type}.csv"`);
      return res.send(toCsv(rowsOut));
    }
    res.json(rowsOut);
  } catch (e) { next(e); }
});

router.get("/finance", requireRole("admin"), async (req, res, next) => {
  try {
    const { period = "all", date = "" } = req.query; // period: day, month, year, all
    const cacheKey = `messmate:report:finance:${period}:${date || "all"}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    let where = "";
    const params = [];

    if (period === "day" && date) {
      const nextDay = format(addDays(parseISO(date), 1), "yyyy-MM-dd");
      params.push(`${date}T00:00:00+05:30`, `${nextDay}T00:00:00+05:30`);
      where = `WHERE created_at >= $1::timestamptz AND created_at < $2::timestamptz`;
    } else if (period === "month" && date) {
      const monthStart = `${date}-01`;
      const nextMonth = format(addMonths(parseISO(monthStart), 1), "yyyy-MM-dd");
      params.push(`${monthStart}T00:00:00+05:30`, `${nextMonth}T00:00:00+05:30`);
      where = `WHERE created_at >= $1::timestamptz AND created_at < $2::timestamptz`;
    } else if (period === "year" && date) {
      params.push(`${date}-01-01T00:00:00+05:30`, `${Number(date) + 1}-01-01T00:00:00+05:30`);
      where = `WHERE created_at >= $1::timestamptz AND created_at < $2::timestamptz`;
    }

    // Grouping dimension for the trend chart depending on period
    let trendGroupBy = "TO_CHAR(date_trunc('day', created_at), 'YYYY-MM-DD')";
    if (period === "all" || period === "year") {
      trendGroupBy = "TO_CHAR(date_trunc('month', created_at), 'Mon YYYY')";
    }

    const [
      { rows: summary },
      { rows: monthly },
      { rows: renewalsTrend },
      { rows: methods },
      { rows: plans },
    ] = await Promise.all([
      query(`
        WITH unified_payments AS (
          SELECT amount, type, created_at FROM payments
          UNION ALL
          SELECT price as amount, 'guest_pass' as type, updated_at as created_at FROM guest_passes WHERE status IN ('active', 'used', 'expired')
        )
        SELECT 
          COALESCE(SUM(amount)::int, 0) as total_revenue,
          (SELECT COALESCE(SUM(sub_price_per_month - sub_amount_paid)::int, 0) FROM members WHERE role = 'member' AND sub_price_per_month > sub_amount_paid) +
          (SELECT COALESCE(SUM(price), 0)::int FROM guest_passes WHERE status = 'pending_approval') as total_dues,
          COUNT(*)::int as tx_count,
          SUM(CASE WHEN type = 'renewal' THEN 1 ELSE 0 END)::int as total_renewals
        FROM unified_payments
        ${where}
      `, params),
      query(`
        WITH unified_payments AS (
          SELECT amount, created_at FROM payments
          UNION ALL
          SELECT price as amount, updated_at as created_at FROM guest_passes WHERE status IN ('active', 'used', 'expired')
        )
        SELECT 
          TO_CHAR(date_trunc('month', created_at), 'Mon YYYY') as month,
          SUM(amount)::int as revenue
        FROM unified_payments
        ${where}
        GROUP BY 1
        ORDER BY MIN(created_at) DESC
        LIMIT 12
      `, params),
      query(`
        SELECT 
          ${trendGroupBy} as period_label,
          COUNT(*)::int as renewals_count,
          SUM(amount)::int as renewals_revenue
        FROM payments
        WHERE type = 'renewal' ${where ? 'AND ' + where.substring(6) : ''}
        GROUP BY 1
        ORDER BY MIN(created_at) DESC
        LIMIT 30
      `, params),
      query(`
        WITH unified_methods AS (
          SELECT method, amount, created_at FROM payments
          UNION ALL
          SELECT 'Cash' as method, price as amount, updated_at as created_at FROM guest_passes WHERE status IN ('active', 'used', 'expired')
        )
        SELECT method as name, SUM(amount)::int as value
        FROM unified_methods
        ${where}
        GROUP BY 1
        ORDER BY value DESC
      `, params),
      query(`
        WITH unified_plans AS (
          SELECT 
            COALESCE(p.label, 'Custom') as name, 
            pay.amount,
            pay.created_at,
            (SELECT COUNT(*)::int FROM members m WHERE (m.sub_plan_id = pay.plan_id OR (m.sub_plan_id IS NULL AND pay.plan_id IS NULL)) AND m.is_active = TRUE) as members
          FROM payments pay
          LEFT JOIN plans p ON pay.plan_id = p.plan_id
          UNION ALL
          SELECT 
            'Guest Pass' as name, 
            price as amount, 
            updated_at as created_at,
            (SELECT COUNT(*)::int FROM guest_passes WHERE status IN ('active', 'used', 'expired')) as members
          FROM guest_passes 
          WHERE status IN ('active', 'used', 'expired')
        )
        SELECT name, SUM(amount)::int as value, MAX(members)::int as members
        FROM unified_plans
        ${where}
        GROUP BY 1
        ORDER BY value DESC
      `, params),
    ]);

    const result = {
      summary: summary[0],
      monthly: monthly.reverse(),
      methods,
      plans,
      renewals_trend: renewalsTrend.reverse(),
    };
    await setCache(cacheKey, result, 120, "report:finance"); // 2 min, tracked in group
    res.json(result);
  } catch (e) { next(e); }
});

export default router;
