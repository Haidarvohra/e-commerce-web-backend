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

// 1. GET /api/products (Public listing with filtering)
router.get("/", async (req: Request, res: Response) => {
  const featured = req.query.featured === "true";
  const latest = req.query.latest === "true";
  const categorySlug = req.query.category as string;
  const categoryId = req.query.categoryId as string;
  const search = req.query.search as string;
  const take = parseInt(req.query.take as string) || null;
  const skip = parseInt(req.query.skip as string) || null;

  try {
    let sql = `
      SELECT p.*, c.name as "categoryName", c.slug as "categorySlug"
      FROM "Product" p
      JOIN "Category" c ON p."categoryId" = c.id
      WHERE p.active = true
    `;

    const params: any[] = [];
    let paramCounter = 1;

    if (featured) {
      sql += ` AND p.featured = true`;
    }

    if (categorySlug) {
      sql += ` AND c.slug = $${paramCounter}`;
      params.push(categorySlug);
      paramCounter++;
    }

    if (categoryId) {
      sql += ` AND p."categoryId" = $${paramCounter}`;
      params.push(categoryId);
      paramCounter++;
    }

    if (search && search.trim() !== "") {
      sql += ` AND (p.name ILIKE $${paramCounter} OR p.description ILIKE $${paramCounter})`;
      params.push(`%${search}%`);
      paramCounter++;
    }

    if (latest) {
      sql += ` ORDER BY p."createdAt" DESC`;
    } else {
      sql += ` ORDER BY p.name ASC`;
    }

    if (take !== null) {
      sql += ` LIMIT $${paramCounter}`;
      params.push(take);
      paramCounter++;
    }

    if (skip !== null) {
      sql += ` OFFSET $${paramCounter}`;
      params.push(skip);
      paramCounter++;
    }

    const result = await query(sql, params);
    const mapped = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      categoryId: row.categoryId,
      unit: row.unit,
      price: row.price,
      discountPrice: row.discountPrice,
      quantity: row.quantity,
      sku: row.sku,
      images: row.images,
      featured: row.featured,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      category: {
        name: row.categoryName,
        slug: row.categorySlug,
      },
    }));

    return res.json(mapped);
  } catch (error: any) {
    console.error("GET /api/products error:", error);
    return res.status(500).json({ error: "Failed to fetch products" });
  }
});

// 2. GET /api/products/slugs (Fetch all active product slugs)
router.get("/slugs", async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT slug FROM "Product" WHERE active = true');
    return res.json(result.rows);
  } catch (error: any) {
    console.error("GET /api/products/slugs error:", error);
    return res.status(500).json({ error: "Failed to fetch product slugs" });
  }
});

// 3. GET /api/products/by-slug/:slug (Fetch active product details by slug)
router.get("/by-slug/:slug", async (req: Request, res: Response) => {
  const { slug } = req.params;

  try {
    const sql = `
      SELECT p.*, c.name as "categoryName", c.slug as "categorySlug"
      FROM "Product" p
      JOIN "Category" c ON p."categoryId" = c.id
      WHERE p.slug = $1 AND p.active = true
    `;
    const result = await query(sql, [slug]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    const row = result.rows[0];
    const formatted = {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      categoryId: row.categoryId,
      unit: row.unit,
      price: row.price,
      discountPrice: row.discountPrice,
      quantity: row.quantity,
      sku: row.sku,
      images: row.images,
      featured: row.featured,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      category: {
        name: row.categoryName,
        slug: row.categorySlug,
      },
    };

    return res.json(formatted);
  } catch (error: any) {
    console.error("GET /api/products/by-slug error:", error);
    return res.status(500).json({ error: "Failed to fetch product details" });
  }
});

// 4. GET /api/products/:productId/related (Fetch related products)
router.get("/:productId/related", async (req: Request, res: Response) => {
  const { productId } = req.params;
  const categoryId = req.query.categoryId as string;
  const take = parseInt(req.query.take as string) || 4;

  if (!categoryId) {
    return res.status(400).json({ error: "categoryId is required" });
  }

  try {
    const sql = `
      SELECT p.*, c.name as "categoryName", c.slug as "categorySlug"
      FROM "Product" p
      JOIN "Category" c ON p."categoryId" = c.id
      WHERE p."categoryId" = $1 AND p.id <> $2 AND p.active = true
      LIMIT $3
    `;
    const result = await query(sql, [categoryId, productId, take]);
    const mapped = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      categoryId: row.categoryId,
      unit: row.unit,
      price: row.price,
      discountPrice: row.discountPrice,
      quantity: row.quantity,
      sku: row.sku,
      images: row.images,
      featured: row.featured,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      category: {
        name: row.categoryName,
        slug: row.categorySlug,
      },
    }));

    return res.json(mapped);
  } catch (error: any) {
    console.error("GET related products error:", error);
    return res.status(500).json({ error: "Failed to fetch related products" });
  }
});

// 5. GET /api/admin/products/count (Fetch count of products with optional filter)
router.get("/admin/count", authorizeAdmin, async (req: Request, res: Response) => {
  const active = req.query.active === "true";
  const categorySlug = req.query.category as string;
  const categoryId = req.query.categoryId as string;
  const search = req.query.search as string;
  const lowStock = req.query.lowStock === "true";

  try {
    let sql = `
      SELECT COUNT(p.id)::int as count
      FROM "Product" p
      JOIN "Category" c ON p."categoryId" = c.id
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramCounter = 1;

    if (req.query.active !== undefined) {
      sql += ` AND p.active = $${paramCounter}`;
      params.push(active);
      paramCounter++;
    }

    if (lowStock) {
      sql += ` AND p.quantity <= 5`;
    }

    if (categorySlug) {
      sql += ` AND c.slug = $${paramCounter}`;
      params.push(categorySlug);
      paramCounter++;
    }

    if (categoryId) {
      sql += ` AND p."categoryId" = $${paramCounter}`;
      params.push(categoryId);
      paramCounter++;
    }

    if (search && search.trim() !== "") {
      sql += ` AND (p.name ILIKE $${paramCounter} OR p.description ILIKE $${paramCounter})`;
      params.push(`%${search}%`);
      paramCounter++;
    }

    const result = await query(sql, params);
    return res.json({ count: result.rows[0].count });
  } catch (error: any) {
    console.error("GET /api/admin/products/count error:", error);
    return res.status(500).json({ error: "Failed to fetch product count" });
  }
});

// 6. GET /api/admin/products (Admin listing with filters and pagination)
router.get("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  const categorySlug = req.query.category as string;
  const categoryId = req.query.categoryId as string;
  const search = req.query.search as string;
  const take = parseInt(req.query.take as string) || null;
  const skip = parseInt(req.query.skip as string) || null;

  try {
    let sql = `
      SELECT p.*, c.name as "categoryName"
      FROM "Product" p
      JOIN "Category" c ON p."categoryId" = c.id
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramCounter = 1;

    if (categorySlug) {
      sql += ` AND c.slug = $${paramCounter}`;
      params.push(categorySlug);
      paramCounter++;
    }

    if (categoryId) {
      sql += ` AND p."categoryId" = $${paramCounter}`;
      params.push(categoryId);
      paramCounter++;
    }

    if (search && search.trim() !== "") {
      sql += ` AND (p.name ILIKE $${paramCounter} OR p.sku ILIKE $${paramCounter})`;
      params.push(`%${search}%`);
      paramCounter++;
    }

    sql += ` ORDER BY p.name ASC`;

    if (take !== null) {
      sql += ` LIMIT $${paramCounter}`;
      params.push(take);
      paramCounter++;
    }

    if (skip !== null) {
      sql += ` OFFSET $${paramCounter}`;
      params.push(skip);
      paramCounter++;
    }

    const result = await query(sql, params);
    const mapped = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      categoryId: row.categoryId,
      unit: row.unit,
      price: row.price,
      discountPrice: row.discountPrice,
      quantity: row.quantity,
      sku: row.sku,
      images: row.images,
      featured: row.featured,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      category: {
        name: row.categoryName,
      },
    }));

    return res.json(mapped);
  } catch (error: any) {
    console.error("GET /api/admin/products error:", error);
    return res.status(500).json({ error: "Failed to fetch admin products" });
  }
});

// 7. GET /api/admin/products/:id (Get details of product for editing)
router.get("/admin/:id", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const sql = `
      SELECT p.*, c.name as "categoryName"
      FROM "Product" p
      JOIN "Category" c ON p."categoryId" = c.id
      WHERE p.id = $1
    `;
    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    const row = result.rows[0];
    const formatted = {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      categoryId: row.categoryId,
      unit: row.unit,
      price: row.price,
      discountPrice: row.discountPrice,
      quantity: row.quantity,
      sku: row.sku,
      images: row.images,
      featured: row.featured,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      category: {
        name: row.categoryName,
      },
    };

    return res.json(formatted);
  } catch (error: any) {
    console.error("GET /api/admin/products/:id error:", error);
    return res.status(500).json({ error: "Failed to fetch product" });
  }
});

// 8. POST /api/admin/products (Create product)
router.post("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  const {
    name,
    description,
    categoryId,
    unit,
    price,
    discountPrice,
    quantity,
    sku,
    images,
    featured,
    active,
  } = req.body;

  if (!name || !categoryId || !unit || price === undefined || quantity === undefined || !sku || !images) {
    return res.status(400).json({ error: "Required fields are missing" });
  }

  const slug = slugify(name);

  try {
    // Check if slug or SKU already exists
    const existingSlug = await query('SELECT id FROM "Product" WHERE slug = $1', [slug]);
    if (existingSlug.rows.length > 0) {
      return res.status(400).json({ error: "A product with this name already exists" });
    }

    const existingSku = await query('SELECT id FROM "Product" WHERE sku = $1', [sku]);
    if (existingSku.rows.length > 0) {
      return res.status(400).json({ error: "A product with this SKU already exists" });
    }

    const id = "prod_" + crypto.randomUUID().replace(/-/g, "").substring(0, 16);
    const now = new Date();

    const insertSql = `
      INSERT INTO "Product" (
        id, name, slug, description, "categoryId", unit, price,
        "discountPrice", quantity, sku, images, featured, active, "createdAt", "updatedAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `;

    const result = await query(insertSql, [
      id,
      name,
      slug,
      description || null,
      categoryId,
      unit,
      parseFloat(price),
      discountPrice !== undefined && discountPrice !== null ? parseFloat(discountPrice) : null,
      parseInt(quantity),
      sku,
      images,
      featured === true,
      active !== false,
      now,
      now,
    ]);

    return res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("POST /api/admin/products error:", error);
    return res.status(500).json({ error: error.message || "Failed to create product" });
  }
});

// 9. PUT /api/admin/products/:id (Update product)
router.put("/admin/:id", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    name,
    description,
    categoryId,
    unit,
    price,
    discountPrice,
    quantity,
    sku,
    images,
    featured,
    active,
  } = req.body;

  if (!name || !categoryId || !unit || price === undefined || quantity === undefined || !sku || !images) {
    return res.status(400).json({ error: "Required fields are missing" });
  }

  const slug = slugify(name);

  try {
    // Check if another product has the same slug
    const existingSlug = await query(
      'SELECT id FROM "Product" WHERE slug = $1 AND id <> $2',
      [slug, id]
    );
    if (existingSlug.rows.length > 0) {
      return res.status(400).json({ error: "Another product with this name already exists" });
    }

    // Check if another product has the same SKU
    const existingSku = await query(
      'SELECT id FROM "Product" WHERE sku = $1 AND id <> $2',
      [sku, id]
    );
    if (existingSku.rows.length > 0) {
      return res.status(400).json({ error: "Another product with this SKU already exists" });
    }

    const now = new Date();
    const updateSql = `
      UPDATE "Product"
      SET name = $1, slug = $2, description = $3, "categoryId" = $4, unit = $5,
          price = $6, "discountPrice" = $7, quantity = $8, sku = $9, images = $10,
          featured = $11, active = $12, "updatedAt" = $13
      WHERE id = $14
      RETURNING *
    `;

    const result = await query(updateSql, [
      name,
      slug,
      description || null,
      categoryId,
      unit,
      parseFloat(price),
      discountPrice !== undefined && discountPrice !== null ? parseFloat(discountPrice) : null,
      parseInt(quantity),
      sku,
      images,
      featured === true,
      active === true,
      now,
      id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    return res.json(result.rows[0]);
  } catch (error: any) {
    console.error("PUT /api/admin/products error:", error);
    return res.status(500).json({ error: error.message || "Failed to update product" });
  }
});

// 10. DELETE /api/admin/products/:id (Delete product)
router.delete("/admin/:id", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const result = await query('DELETE FROM "Product" WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }
    return res.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/products error:", error);
    return res.status(500).json({ error: error.message || "Failed to delete product" });
  }
});

export default router;
