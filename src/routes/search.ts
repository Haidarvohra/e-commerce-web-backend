import { Router, Request, Response } from "express";
import { query } from "../config/db";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const q = (req.query.q as string) || "";

  if (!q.trim()) {
    return res.json({ products: [], categories: [] });
  }

  try {
    // 1. Fetch matching active products (limit 5)
    const productsSql = `
      SELECT id, name, slug, unit, price, "discountPrice", images
      FROM "Product"
      WHERE active = true AND (name ILIKE $1 OR description ILIKE $1)
      LIMIT 5
    `;
    const productsRes = await query(productsSql, [`%${q}%`]);

    // 2. Fetch matching active categories (limit 3)
    const categoriesSql = `
      SELECT id, name, slug
      FROM "Category"
      WHERE status = 'ACTIVE' AND name ILIKE $1
      LIMIT 3
    `;
    const categoriesRes = await query(categoriesSql, [`%${q}%`]);

    return res.json({
      products: productsRes.rows,
      categories: categoriesRes.rows,
    });
  } catch (error: any) {
    console.error("GET /api/search error:", error);
    return res.status(500).json({ error: "Failed to perform search" });
  }
});

export default router;
