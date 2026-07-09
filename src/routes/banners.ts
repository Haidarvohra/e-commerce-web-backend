import { Router, Request, Response } from "express";
import crypto from "crypto";
import { query } from "../config/db";
import { authorizeAdmin } from "../middlewares/auth";

const router = Router();

// 1. GET /api/banners (Public endpoint, gets active banners)
router.get("/", async (req: Request, res: Response) => {
  const activeOnly = req.query.active === "true";

  try {
    let sql = 'SELECT * FROM "OfferBanner"';
    const params: any[] = [];

    if (activeOnly) {
      sql += ' WHERE active = true';
    }
    sql += ' ORDER BY "createdAt" DESC';

    const result = await query(sql, params);
    return res.json(result.rows);
  } catch (error: any) {
    console.error("GET /api/banners error:", error);
    return res.status(500).json({ error: "Failed to fetch banners" });
  }
});

// 2. GET /api/admin/banners (Admin panel, gets all banners)
router.get("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM "OfferBanner" ORDER BY "createdAt" DESC');
    return res.json(result.rows);
  } catch (error: any) {
    console.error("GET /api/admin/banners error:", error);
    return res.status(500).json({ error: "Failed to fetch admin banners" });
  }
});

// 3. POST /api/admin/banners (Create a banner)
router.post("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  const { title, image, link, active } = req.body;

  if (!title || !image) {
    return res.status(400).json({ error: "Title and image are required" });
  }

  try {
    const id = "ban_" + crypto.randomUUID().replace(/-/g, "").substring(0, 16);
    const now = new Date();
    const isOptionActive = active !== false;

    const insertSql = `
      INSERT INTO "OfferBanner" (id, title, image, link, active, "createdAt")
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const result = await query(insertSql, [id, title, image, link || null, isOptionActive, now]);

    return res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("POST /api/admin/banners error:", error);
    return res.status(500).json({ error: error.message || "Failed to create banner" });
  }
});

// 4. PUT /api/admin/banners/:id/toggle (Toggle active status)
router.put("/admin/:id/toggle", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const { active } = req.body;

  if (active === undefined) {
    return res.status(400).json({ error: "Active state is required" });
  }

  try {
    const updateSql = `
      UPDATE "OfferBanner"
      SET active = $1
      WHERE id = $2
      RETURNING *
    `;
    const result = await query(updateSql, [active === true, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Banner not found" });
    }

    return res.json(result.rows[0]);
  } catch (error: any) {
    console.error("PUT /api/admin/banners/:id/toggle error:", error);
    return res.status(500).json({ error: error.message || "Failed to toggle banner" });
  }
});

// 5. DELETE /api/admin/banners/:id (Delete banner)
router.delete("/admin/:id", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const result = await query('DELETE FROM "OfferBanner" WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Banner not found" });
    }

    return res.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/banners error:", error);
    return res.status(500).json({ error: error.message || "Failed to delete banner" });
  }
});

export default router;
