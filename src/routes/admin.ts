import { Router, Request, Response } from "express";
import { query } from "../config/db";
import { authorizeAdmin } from "../middlewares/auth";

const router = Router();

// Apply auth middleware to all admin utility routes
router.use(authorizeAdmin);

// 1. GET /api/admin/customers (Customer Directory with order totals)
router.get("/customers", async (req: Request, res: Response) => {
  const search = (req.query.search as string) || "";

  try {
    let sql = `
      SELECT c.*, o.id as "orderId", o."totalAmount" as "orderTotalAmount"
      FROM "Customer" c
      LEFT JOIN "Order" o ON o."customerId" = c.id
    `;
    const params: any[] = [];

    if (search.trim() !== "") {
      sql += ` WHERE c.name ILIKE $1 OR c.mobile ILIKE $1`;
      params.push(`%${search}%`);
    }

    sql += ` ORDER BY c.name ASC`;

    const result = await query(sql, params);
    
    // Group rows by customer ID in JS to return the exact structure expected by the frontend
    const customersMap: { [key: string]: any } = {};

    for (const row of result.rows) {
      if (!customersMap[row.id]) {
        customersMap[row.id] = {
          id: row.id,
          name: row.name,
          mobile: row.mobile,
          address: row.address,
          city: row.city,
          pinCode: row.pinCode,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          orders: [],
        };
      }
      
      if (row.orderId) {
        customersMap[row.id].orders.push({
          totalAmount: row.orderTotalAmount,
        });
      }
    }

    const customersList = Object.values(customersMap);
    return res.json(customersList);
  } catch (error: any) {
    console.error("GET /api/admin/customers error:", error);
    return res.status(500).json({ error: "Failed to fetch customers" });
  }
});

// 2. GET /api/admin/notifications (Real-time pending order notifications)
router.get("/notifications", async (req: Request, res: Response) => {
  try {
    // Fetch recent pending orders
    const pendingOrdersSql = `
      SELECT o.id, o."totalAmount", o."createdAt", c.name as "customerName"
      FROM "Order" o
      JOIN "Customer" c ON o."customerId" = c.id
      WHERE o.status = 'PENDING'
      ORDER BY o."createdAt" DESC
      LIMIT 5
    `;
    const pendingOrdersRes = await query(pendingOrdersSql);

    // Count total pending orders
    const countRes = await query(`SELECT COUNT(*)::int as count FROM "Order" WHERE status = 'PENDING'`);
    const count = countRes.rows[0].count;

    const formattedOrders = pendingOrdersRes.rows.map((order) => ({
      id: order.id,
      customerName: order.customerName,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
    }));

    return res.json({
      count,
      orders: formattedOrders,
    });
  } catch (error: any) {
    console.error("GET /api/admin/notifications error:", error);
    return res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

// 3. GET /api/admin/stats (Count statistics for dashboard)
router.get("/stats", async (req: Request, res: Response) => {
  try {
    const productsRes = await query('SELECT COUNT(*)::int as count FROM "Product"');
    const categoriesRes = await query('SELECT COUNT(*)::int as count FROM "Category"');
    const ordersRes = await query('SELECT COUNT(*)::int as count FROM "Order"');
    const customersRes = await query('SELECT COUNT(*)::int as count FROM "Customer"');

    return res.json({
      productsCount: productsRes.rows[0].count,
      categoriesCount: categoriesRes.rows[0].count,
      ordersCount: ordersRes.rows[0].count,
      customersCount: customersRes.rows[0].count,
    });
  } catch (error: any) {
    console.error("GET /api/admin/stats error:", error);
    return res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// 4. GET /api/admin/dashboard/revenue (Total dashboard revenue)
router.get("/dashboard/revenue", async (req: Request, res: Response) => {
  try {
    const result = await query(`SELECT COALESCE(SUM("totalAmount")::float, 0.0) as sum FROM "Order"`);
    return res.json({ totalAmount: result.rows[0].sum });
  } catch (error: any) {
    console.error("GET /api/admin/dashboard/revenue error:", error);
    return res.status(500).json({ error: "Failed to fetch total revenue" });
  }
});

// 5. GET /api/admin/dashboard/recent-orders (Recent 5 orders)
router.get("/dashboard/recent-orders", async (req: Request, res: Response) => {
  try {
    const sql = `
      SELECT o.*, c.name as "customerName", c.mobile as "customerMobile"
      FROM "Order" o
      JOIN "Customer" c ON o."customerId" = c.id
      ORDER BY o."createdAt" DESC
      LIMIT 5
    `;
    const result = await query(sql);
    
    const formatted = result.rows.map((row) => ({
      id: row.id,
      customerId: row.customerId,
      totalAmount: row.totalAmount,
      status: row.status,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      customer: {
        name: row.customerName,
        mobile: row.customerMobile,
      },
    }));

    return res.json(formatted);
  } catch (error: any) {
    console.error("GET /api/admin/dashboard/recent-orders error:", error);
    return res.status(500).json({ error: "Failed to fetch recent orders" });
  }
});

// 6. GET /api/admin/dashboard/orders-chart (Orders in the last 7 days)
router.get("/dashboard/orders-chart", async (req: Request, res: Response) => {
  const days = parseInt(req.query.days as string) || 7;

  try {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const sql = `
      SELECT "totalAmount", "createdAt"
      FROM "Order"
      WHERE "createdAt" >= $1
      ORDER BY "createdAt" ASC
    `;
    const result = await query(sql, [cutoffDate]);
    return res.json(result.rows);
  } catch (error: any) {
    console.error("GET /api/admin/dashboard/orders-chart error:", error);
    return res.status(500).json({ error: "Failed to fetch orders chart data" });
  }
});

export default router;
