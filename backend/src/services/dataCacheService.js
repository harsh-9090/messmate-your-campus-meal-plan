import { format, subDays } from "date-fns";
import { query, rowToMember, stripPassword } from "../db/index.js";
import { getCache, setCache, delCache, delByPattern } from "../db/redis.js";
import { l1Get, l1Set, l1Del, l1DelPrefix } from "../utils/l1Cache.js";
import { generateQRToken, getISTDate, getISTDateStr, toISTDateStr } from "./qrService.js";

const fmtDate = (d) => format(d, "yyyy-MM-dd");

// ─── Public / Global Hot Data (L1 RAM -> Redis -> DB) ──────────────────────

export async function getActivePlans() {
  const l1Key = "plan:list";
  const fromL1 = l1Get(l1Key);
  if (fromL1 !== undefined) return fromL1;

  const redisKey = "messmate:plan:list";
  const cached = await getCache(redisKey);
  if (cached) {
    l1Set(l1Key, cached, 10 * 60_000);
    return cached;
  }

  const { rows } = await query(`SELECT * FROM plans WHERE is_active = TRUE ORDER BY price_per_month DESC`);
  const result = rows.map((p) => ({
    planId: p.plan_id,
    label: p.label,
    meals: p.meals,
    pricePerMonth: p.price_per_month,
    durationMonths: p.duration_months,
    isActive: p.is_active,
    dietType: p.diet_type,
  }));
  await setCache(redisKey, result, 1800);
  l1Set(l1Key, result, 10 * 60_000);
  return result;
}

export async function getActiveWindows() {
  const l1Key = "window:list";
  const fromL1 = l1Get(l1Key);
  if (fromL1 !== undefined) return fromL1;

  const redisKey = "messmate:window:list";
  const cached = await getCache(redisKey);
  if (cached) {
    l1Set(l1Key, cached, 10 * 60_000);
    return cached;
  }

  const { rows } = await query(`SELECT * FROM meal_windows WHERE is_active = TRUE ORDER BY start_time ASC`);
  const result = rows.map((w) => ({
    meal: w.meal,
    startTime: w.start_time,
    endTime: w.end_time,
    isActive: w.is_active,
    guestPrice: w.guest_price,
  }));
  await setCache(redisKey, result, 1800);
  l1Set(l1Key, result, 10 * 60_000);
  return result;
}

export async function getBrandConfig() {
  const l1Key = "brand:config";
  const fromL1 = l1Get(l1Key);
  if (fromL1 !== undefined) return fromL1;

  const redisKey = "messmate:brand:config";
  const cached = await getCache(redisKey);
  if (cached) {
    l1Set(l1Key, cached, 15 * 60_000);
    return cached;
  }

  const { rows } = await query(`SELECT value FROM system_settings WHERE key = 'brand_config'`);
  const result = rows[0]?.value || {
    contactNumber: "",
    address: "",
    openingHours: "",
    facebookUrl: "",
    instagramUrl: "",
  };
  await setCache(redisKey, result, 3600);
  l1Set(l1Key, result, 15 * 60_000);
  return result;
}

export async function getMenus({ date, startDate, endDate } = {}) {
  const suffix = date || `${startDate || "all"}:${endDate || "all"}`;
  const l1Key = `menus:${suffix}`;
  const fromL1 = l1Get(l1Key);
  if (fromL1 !== undefined) return fromL1;

  const redisKey = `messmate:menus:${suffix}`;
  const cached = await getCache(redisKey);
  if (cached) {
    l1Set(l1Key, cached, 5 * 60_000);
    return cached;
  }

  let sql = "SELECT * FROM menus";
  const params = [];
  if (date) {
    params.push(date);
    sql += ` WHERE date = $${params.length}`;
  } else if (startDate && endDate) {
    params.push(startDate, endDate);
    sql += ` WHERE date BETWEEN $1 AND $2`;
  }
  sql += " ORDER BY date ASC, CASE meal WHEN 'Breakfast' THEN 1 WHEN 'Lunch' THEN 2 WHEN 'Dinner' THEN 3 END";

  const { rows } = await query(sql, params);
  const result = rows.map((r) => ({
    id: r.id,
    date: toISTDateStr(r.date),
    meal: r.meal,
    dietType: r.diet_type,
    items: r.items,
    notes: r.notes || "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  await setCache(redisKey, result, 1800, "menus");
  l1Set(l1Key, result, 5 * 60_000);
  return result;
}

export async function getActiveNotifications() {
  const l1Key = "notifications:active";
  const fromL1 = l1Get(l1Key);
  if (fromL1 !== undefined) return fromL1;

  const redisKey = "messmate:notifications:active";
  const cached = await getCache(redisKey);
  if (cached) {
    l1Set(l1Key, cached, 2 * 60_000);
    return cached;
  }

  const { rows } = await query(
    `SELECT id, title, content, type, holiday_date, start_time, end_time, is_active,
            block_breakfast, block_lunch, block_dinner, created_at, updated_at
     FROM dashboard_notifications
     WHERE is_active = TRUE
       AND NOW() BETWEEN start_time AND end_time
     ORDER BY start_time ASC`
  );
  const result = rows.map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content,
    type: r.type,
    holidayDate: r.holiday_date ? toISTDateStr(r.holiday_date) : null,
    startTime: r.start_time,
    endTime: r.end_time,
    isActive: r.is_active,
    blockBreakfast: r.block_breakfast,
    blockLunch: r.block_lunch,
    blockDinner: r.block_dinner,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  await setCache(redisKey, result, 300);
  l1Set(l1Key, result, 2 * 60_000);
  return result;
}

export async function getHolidaysForDate(dateStr) {
  const l1Key = `holidays:${dateStr}`;
  const fromL1 = l1Get(l1Key);
  if (fromL1 !== undefined) return fromL1;

  const redisKey = `messmate:holidays:${dateStr}`;
  const cached = await getCache(redisKey);
  if (cached) {
    l1Set(l1Key, cached, 5 * 60_000);
    return cached;
  }

  const { rows } = await query(
    `SELECT content, block_breakfast, block_lunch, block_dinner
     FROM dashboard_notifications
     WHERE type = 'holiday' AND holiday_date = $1 AND is_active = TRUE`,
    [dateStr]
  );
  await setCache(redisKey, rows, 600);
  l1Set(l1Key, rows, 5 * 60_000);
  return rows;
}

// ─── Member-Specific Cached Data (Redis -> DB) ──────────────────────────────

export async function getMemberByIdCached(memberId) {
  const cacheKey = `messmate:member:${memberId}`;
  const cached = await getCache(cacheKey);
  if (cached) return stripPassword(cached);

  const { rows } = await query(`SELECT * FROM members WHERE member_id = $1`, [memberId]);
  if (!rows[0]) return null;
  const result = stripPassword(rowToMember(rows[0]));
  await setCache(cacheKey, result, 600);
  return result;
}

export async function getMemberSkipsRange(memberId, startDate, endDate) {
  const cacheKey = `messmate:skips:list:${memberId}:${startDate}:${endDate}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const { rows } = await query(
    `SELECT id, skip_date, meal, created_at
     FROM meal_skips
     WHERE member_id = $1 AND skip_date BETWEEN $2 AND $3
     ORDER BY skip_date ASC, CASE meal WHEN 'Breakfast' THEN 1 WHEN 'Lunch' THEN 2 WHEN 'Dinner' THEN 3 END`,
    [memberId, startDate, endDate]
  );
  const result = rows.map((r) => ({
    id: r.id,
    date: r.skip_date instanceof Date ? toISTDateStr(r.skip_date) : r.skip_date,
    meal: r.meal,
    createdAt: r.created_at,
  }));
  await setCache(cacheKey, result, 600, `skips:${memberId}`);
  return result;
}

export async function getMemberSkippedMealsForDate(memberId, dateStr) {
  const skipCacheKey = `messmate:skips:${memberId}:${dateStr}`;
  const cached = await getCache(skipCacheKey);
  if (cached) return cached;

  const { rows } = await query(
    `SELECT meal FROM meal_skips WHERE member_id = $1 AND skip_date = $2`,
    [memberId, dateStr]
  );
  const list = rows.map((r) => r.meal);
  await setCache(skipCacheKey, list, 600);
  return list;
}

export async function getMemberRecentLogs(memberId, limit = 14) {
  const isDefault = limit === 14;
  const cacheKey = isDefault ? `messmate:scan:log:recent:${memberId}` : null;
  if (cacheKey) {
    const cached = await getCache(cacheKey);
    if (cached) return cached;
  }

  const { rows } = await query(
    `SELECT id, member_id, member_name, meal, date, ts, status, denial_code, denial_reason, scanned_by
     FROM scan_logs
     WHERE member_id = $1
     ORDER BY ts DESC
     LIMIT $2`,
    [memberId, limit]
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
  if (cacheKey) await setCache(cacheKey, result, 120);
  return result;
}

export async function getMemberWrappedStats(memberId) {
  const cacheKey = `messmate:member:${memberId}:wrapped`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const [{ rows: meals }, { rows: subs }, { rows: days }] = await Promise.all([
    query(
      `SELECT count(*) as total, meal FROM scan_logs
       WHERE member_id = $1 AND status = 'allowed'
       GROUP BY meal`,
      [memberId]
    ),
    query(`SELECT sum(amount_paid) as total_paid FROM subscriptions WHERE member_id = $1`, [memberId]),
    query(`SELECT count(DISTINCT date) as days FROM scan_logs WHERE member_id = $1 AND status = 'allowed'`, [memberId]),
  ]);

  let totalMeals = 0;
  let favoriteMeal = "None";
  let maxCount = 0;
  meals.forEach((m) => {
    const cnt = parseInt(m.total, 10);
    totalMeals += cnt;
    if (cnt > maxCount) {
      maxCount = cnt;
      favoriteMeal = m.meal;
    }
  });

  const totalPaid = parseInt(subs[0]?.total_paid || 0, 10);
  const outOfPocket = totalMeals * 120;
  const savings = Math.max(0, outOfPocket - totalPaid);
  const uniqueDays = parseInt(days[0]?.days || 0, 10);

  const result = { totalMeals, favoriteMeal, savings, uniqueDays };
  await setCache(cacheKey, result, 3600);
  return result;
}

export async function getMemberUnratedMeals(memberId) {
  const today = getISTDate();
  const todayStr = fmtDate(today);
  const yesterdayStr = fmtDate(subDays(today, 1));
  const cacheKey = `messmate:ratings:status:${memberId}:${todayStr}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const [{ rows: usageRows }, { rows: ratingRows }, menuRows] = await Promise.all([
    query(
      `SELECT date, used_breakfast, used_lunch, used_dinner FROM meal_usage
       WHERE member_id = $1 AND date BETWEEN $2::date AND $3::date`,
      [memberId, yesterdayStr, todayStr]
    ),
    query(
      `SELECT DISTINCT date, meal FROM menu_item_ratings
       WHERE member_id = $1 AND date BETWEEN $2::date AND $3::date`,
      [memberId, yesterdayStr, todayStr]
    ),
    getMenus({ startDate: yesterdayStr, endDate: todayStr }),
  ]);

  const ratedKeys = new Set(ratingRows.map((r) => `${toISTDateStr(r.date)}:${r.meal}`));
  const menusMap = {};
  menuRows.forEach((r) => {
    menusMap[`${r.date}:${r.meal}`] = r.items;
  });

  const unrated = [];
  usageRows.forEach((row) => {
    const dStr = toISTDateStr(row.date);
    const meals = [
      { name: "Breakfast", eaten: row.used_breakfast },
      { name: "Lunch", eaten: row.used_lunch },
      { name: "Dinner", eaten: row.used_dinner },
    ];
    meals.forEach((m) => {
      if (m.eaten) {
        const key = `${dStr}:${m.name}`;
        if (!ratedKeys.has(key) && menusMap[key]) {
          unrated.push({ date: dStr, meal: m.name, items: menusMap[key] });
        }
      }
    });
  });

  await setCache(cacheKey, unrated, 300);
  return unrated;
}

export async function getMemberPendingRenewal(memberId) {
  const cacheKey = `messmate:renewal:my:${memberId}`;
  const cached = await getCache(cacheKey);
  if (cached && typeof cached === "object" && "found" in cached) {
    return cached.value;
  }

  const { rows } = await query(
    `SELECT r.*, p.label as plan_label, p.price_per_month
     FROM renewal_requests r
     JOIN plans p ON r.plan_id = p.plan_id
     WHERE r.member_id = $1 AND r.status = 'pending'
     ORDER BY r.created_at DESC LIMIT 1`,
    [memberId]
  );
  const result = rows[0] || null;
  // Wrap in object so Redis JSON null doesn't look like a cache miss
  await setCache(cacheKey, { found: Boolean(result), value: result }, 300);
  return result;
}

export async function buildQrTokenPayload(memberId, memberObj = null, preloadedSkippedList = null) {
  const member = memberObj ?? (await getMemberByIdCached(memberId));
  if (!member || !member.isActive) {
    return { status: 404, body: { error: "No active subscription found" } };
  }

  const allowedMeals = member.subscription?.meals || [];
  const todayStr = getISTDateStr();

  const [holidayRows, skippedList] = await Promise.all([
    getHolidaysForDate(todayStr),
    preloadedSkippedList ? Promise.resolve(preloadedSkippedList) : getMemberSkippedMealsForDate(memberId, todayStr),
  ]);

  const blockedMeals = new Set();
  let holidayReason = "Mess is closed";
  for (const row of holidayRows) {
    holidayReason = row.content;
    if (row.block_breakfast) blockedMeals.add("Breakfast");
    if (row.block_lunch) blockedMeals.add("Lunch");
    if (row.block_dinner) blockedMeals.add("Dinner");
  }
  const skippedMeals = new Set(skippedList);

  if (allowedMeals.length > 0 && allowedMeals.every((m) => blockedMeals.has(m))) {
    return { status: 403, body: { error: "MESS_CLOSED", reason: holidayReason } };
  }

  const tokens = {};
  for (const meal of ["Breakfast", "Lunch", "Dinner"]) {
    if (allowedMeals.includes(meal) && !blockedMeals.has(meal) && !skippedMeals.has(meal)) {
      tokens[meal] = generateQRToken(memberId, meal).token;
    }
  }

  return {
    status: 200,
    body: {
      tokens,
      blockedMeals: Array.from(blockedMeals),
      skippedMeals: Array.from(skippedMeals),
      holidayReason,
      date: todayStr,
    },
  };
}

// ─── L1 + Redis Invalidation Helpers ────────────────────────────────────────

export async function invalidatePlansCache(planId = null) {
  l1Del("plan:list");
  const keys = ["messmate:plan:list"];
  if (planId) keys.push(`messmate:plan:${planId}`);
  await delCache(keys);
}

export async function invalidateWindowsCache(meal = null) {
  l1Del("window:list");
  const keys = ["messmate:window:list"];
  if (meal) keys.push(`messmate:window:${meal}`);
  await delCache(keys);
}

export async function invalidateBrandCache() {
  l1Del("brand:config");
  await delCache("messmate:brand:config");
}

export async function invalidateMenusCache() {
  l1DelPrefix("menus:");
  await delByPattern("menus");
}

export async function invalidateNotificationsAndHolidaysCache(holidayDates = []) {
  const todayStr = getISTDateStr();
  const uniqueDates = Array.from(new Set([todayStr, ...holidayDates.filter(Boolean)]));
  l1Del("notifications:active");
  uniqueDates.forEach((d) => l1Del(`holidays:${d}`));
  await delCache([
    "messmate:notifications:active",
    ...uniqueDates.map((d) => `messmate:holidays:${d}`),
  ]);
}
