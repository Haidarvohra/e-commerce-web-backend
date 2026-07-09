import { Router, Request, Response } from "express";
import crypto from "crypto";
import { query } from "../config/db";
import { authorizeAdmin } from "../middlewares/auth";

const router = Router();

// Helper to slugify names
function slugify(text: string) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/[^\w\-]+/g, "") // Remove all non-word chars
    .replace(/\-\-+/g, "-") // Replace multiple - with single -
}

// 1. GET /api/categories (Active categories)
router.get("/", async (req: Request, res: Response) => {
  const includeProductsCount = req.query.includeProductsCount === "true";

  try {
    if (includeProductsCount) {
      const sql = `
        SELECT c.*, COUNT(p.id)::int as "productsCount"
        FROM "Category" c
        LEFT JOIN "Product" p ON p."categoryId" = c.id AND p.active = true
        WHERE c.status = 'ACTIVE'
        GROUP BY c.id
        ORDER BY c.name ASC
      `;
      const result = await query(sql);
      const mapped = result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        image: row.image,
        status: row.status,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        _count: {
          products: row.productsCount,
        },
      }));
      return res.json(mapped);
    } else {
      const result = await query(
        'SELECT * FROM "Category" WHERE status = $1 ORDER BY name ASC',
        ["ACTIVE"]
      );
      return res.json(result.rows);
    }
  } catch (error: any) {
    console.error("GET /api/categories error:", error);
    return res.status(500).json({ error: "Failed to fetch categories" });
  }
});

// 2. GET /api/categories/slugs (Category slugs for site maps / static paths)
router.get("/slugs", async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT slug FROM "Category"');
    return res.json(result.rows);
  } catch (error: any) {
    console.error("GET /api/categories/slugs error:", error);
    return res.status(500).json({ error: "Failed to fetch category slugs" });
  }
});

// 3. GET /api/admin/categories (Admin list, includes all categories)
router.get("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM "Category" ORDER BY name ASC');
    return res.json(result.rows);
  } catch (error: any) {
    console.error("GET /api/admin/categories error:", error);
    return res.status(500).json({ error: "Failed to fetch admin categories" });
  }
});

// 4. POST /api/admin/categories (Create category)
router.post("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  const { name, image, status } = req.body;

  if (!name || !image) {
    return res.status(400).json({ error: "Name and image are required" });
  }

  const slug = slugify(name);

  try {
    // Check if category name slug exists
    const existing = await query('SELECT id FROM "Category" WHERE slug = $1', [slug]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "A category with this name already exists" });
    }

    const id = "cat_" + crypto.randomUUID().replace(/-/g, "").substring(0, 16);
    const catStatus = status || "ACTIVE";
    const now = new Date();

    const insertSql = `
      INSERT INTO "Category" (id, name, slug, image, status, "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const result = await query(insertSql, [id, name, slug, image, catStatus, now, now]);

    return res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("POST /api/admin/categories error:", error);
    return res.status(500).json({ error: error.message || "Failed to create category" });
  }
});

// 5. PUT /api/admin/categories/:id (Update category)
router.put("/admin/:id", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, image, status } = req.body;

  if (!name || !image) {
    return res.status(400).json({ error: "Name and image are required" });
  }

  const slug = slugify(name);

  try {
    // Check if another category has the same slug
    const existing = await query(
      'SELECT id FROM "Category" WHERE slug = $1 AND id <> $2',
      [slug, id]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "Another category with this name already exists" });
    }

    const now = new Date();
    const updateSql = `
      UPDATE "Category"
      SET name = $1, slug = $2, image = $3, status = $4, "updatedAt" = $5
      WHERE id = $6
      RETURNING *
    `;
    const result = await query(updateSql, [name, slug, image, status || "ACTIVE", now, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Category not found" });
    }

    return res.json(result.rows[0]);
  } catch (error: any) {
    console.error("PUT /api/admin/categories error:", error);
    return res.status(500).json({ error: error.message || "Failed to update category" });
  }
});

// 6. DELETE /api/admin/categories/:id (Delete category)
router.delete("/admin/:id", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    // Check if category contains products
    const checkProducts = await query('SELECT COUNT(*)::int as count FROM "Product" WHERE "categoryId" = $1', [id]);
    if (checkProducts.rows[0].count > 0) {
      return res.status(400).json({
        error: "Cannot delete category containing products. Reassign or delete products first.",
      });
    }

    const result = await query('DELETE FROM "Category" WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Category not found" });
    }

    return res.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/categories error:", error);
    return res.status(500).json({ error: error.message || "Failed to delete category" });
  }
});

export default router;
