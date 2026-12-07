import { Router } from "express";
import { query } from "../db/index.js";
import { verifyToken, requireRole } from "../middleware/authMiddleware.js";
import { toISTDateStr } from "../services/qrService.js";
import { getCache, setCache, delByPattern } from "../db/redis.js";

const router = Router();
router.use(verifyToken);

// GET /menus -> fetch menus by date or range
router.get("/", async (req, res, next) => {
  try {
    const { date, startDate, endDate } = req.query;
    const cacheKey = `messmate:menus:${date || `${startDate || "all"}:${endDate || "all"}`}`;
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);
    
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
    
    const result = rows.map(r => ({
      id: r.id,
      date: toISTDateStr(r.date),
      meal: r.meal,
      dietType: r.diet_type,
      items: r.items,
      notes: r.notes || "",
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
    await setCache(cacheKey, result, 1800, "menus"); // 30 min, tracked in group
    res.json(result);
  } catch (e) { next(e); }
});

// POST /menus -> upsert a menu for a specific date and meal (Admin only)
router.post("/", requireRole("admin"), async (req, res, next) => {
  try {
    const { date, meal, dietType = 'Veg', items, notes = "" } = req.body;
    
    if (!date || !meal || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "date, meal, and non-empty items array are required" });
    }
    
    if (!['Breakfast', 'Lunch', 'Dinner'].includes(meal)) {
      return res.status(400).json({ error: "Invalid meal type" });
    }
    
    const { rows } = await query(`
      INSERT INTO menus (date, meal, diet_type, items, notes, updated_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      ON CONFLICT (date, meal, diet_type)
      DO UPDATE SET items = EXCLUDED.items, notes = EXCLUDED.notes, updated_at = NOW()
      RETURNING *
    `, [date, meal, dietType, items, notes]);
    
    await delByPattern("menus");
    const r = rows[0];
    res.json({
      id: r.id,
      date: toISTDateStr(r.date),
      meal: r.meal,
      dietType: r.diet_type,
      items: r.items,
      notes: r.notes || "",
      createdAt: r.created_at,
      updatedAt: r.updated_at
    });
  } catch (e) { next(e); }
});

// DELETE /menus/:id -> delete a menu (Admin only)
router.delete("/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rowCount } = await query(`DELETE FROM menus WHERE id = $1`, [id]);
    if (rowCount === 0) {
      return res.status(404).json({ error: "Menu not found" });
    }
    await delByPattern("menus");
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
