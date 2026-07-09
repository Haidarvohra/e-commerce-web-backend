import { Router, Request, Response } from "express";
import crypto from "crypto";
import { pool, query } from "../config/db";
import { authorizeAdmin } from "../middlewares/auth";

const router = Router();

// 1. POST /api/orders (Place an order - uses a Transaction)
router.post("/", async (req: Request, res: Response) => {
  const { name, mobile, address, city, pinCode, notes, items } = req.body;

  if (!name || !mobile || !address || !city || !pinCode || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Required order details are missing" });
  }

  // Basic validation checks matching frontend zod schemas
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return res.status(400).json({ error: "Invalid mobile number. Must be a 10-digit Indian number." });
  }
  if (!/^\d{6}$/.test(pinCode)) {
    return res.status(400).json({ error: "Pin code must be exactly 6 digits." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const now = new Date();

    // A. Create or update customer details based on mobile number
    let customerId = "";
    const customerRes = await client.query('SELECT * FROM "Customer" WHERE mobile = $1', [mobile]);

    if (customerRes.rows.length === 0) {
      customerId = "cust_" + crypto.randomUUID().replace(/-/g, "").substring(0, 16);
      const insertCustomerSql = `
        INSERT INTO "Customer" (id, name, mobile, address, city, "pinCode", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `;
      await client.query(insertCustomerSql, [customerId, name, mobile, address, city, pinCode, now, now]);
    } else {
      const customer = customerRes.rows[0];
      customerId = customer.id;
      const updateCustomerSql = `
        UPDATE "Customer"
        SET name = $1, address = $2, city = $3, "pinCode" = $4, "updatedAt" = $5
        WHERE id = $6
      `;
      await client.query(updateCustomerSql, [name, address, city, pinCode, now, customerId]);
    }

    // B. Validate inventory levels and deduct stock
    let calculatedSubtotal = 0;
    const resolvedItems = [];

    for (const item of items) {
      // Lock product row for update to prevent race conditions in concurrent orders
      const productRes = await client.query(
        'SELECT * FROM "Product" WHERE id = $1 FOR UPDATE',
        [item.productId]
      );

      if (productRes.rows.length === 0) {
        throw new Error(`Product with ID ${item.productId} was not found.`);
      }

      const product = productRes.rows[0];

      if (product.quantity < item.quantity) {
        throw new Error(
          `Insufficient stock for "${product.name}". Only ${product.quantity} units are available, but you requested ${item.quantity}.`
        );
      }

      // Deduct inventory
      const updateProductSql = `
        UPDATE "Product"
        SET quantity = quantity - $1, "updatedAt" = $2
        WHERE id = $3
      `;
      await client.query(updateProductSql, [item.quantity, now, item.productId]);

      const effectivePrice = product.discountPrice !== null ? product.discountPrice : product.price;
      calculatedSubtotal += effectivePrice * item.quantity;

      resolvedItems.push({
        productId: item.productId,
        quantity: item.quantity,
        price: effectivePrice,
      });
    }

    // C. Calculate final totals including delivery charge
    const deliveryCharge = calculatedSubtotal >= 250 ? 0 : 29;
    const totalAmount = calculatedSubtotal + deliveryCharge;

    // D. Create the order
    const orderId = "ord_" + crypto.randomUUID().replace(/-/g, "").substring(0, 16);
    const insertOrderSql = `
      INSERT INTO "Order" (id, "customerId", "totalAmount", status, notes, "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `;
    await client.query(insertOrderSql, [orderId, customerId, totalAmount, "PENDING", notes || null, now, now]);

    // E. Create order items
    const insertItemSql = `
      INSERT INTO "OrderItem" (id, "orderId", "productId", quantity, price)
      VALUES ($1, $2, $3, $4, $5)
    `;
    for (const item of resolvedItems) {
      const orderItemId = "item_" + crypto.randomUUID().replace(/-/g, "").substring(0, 16);
      await client.query(insertItemSql, [orderItemId, orderId, item.productId, item.quantity, item.price]);
    }

    await client.query("COMMIT");
    return res.status(201).json({ success: true, orderId });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Order creation transaction failed:", error);
    return res.status(400).json({ error: error.message || "Failed to place order" });
  } finally {
    client.release();
  }
});

// 2. GET /api/admin/orders (Admin list, includes customer and items)
router.get("/admin", authorizeAdmin, async (req: Request, res: Response) => {
  try {
    // A. Fetch orders with their customer details
    const ordersSql = `
      SELECT o.*,
             c.name as "customerName",
             c.mobile as "customerMobile",
             c.address as "customerAddress",
             c.city as "customerCity",
             c."pinCode" as "customerPinCode"
      FROM "Order" o
      JOIN "Customer" c ON o."customerId" = c.id
      ORDER BY o."createdAt" DESC
    `;
    const ordersResult = await query(ordersSql);
    const orders = ordersResult.rows;

    if (orders.length === 0) {
      return res.json([]);
    }

    // B. Fetch all order items and their products for these orders in one query
    const orderIds = orders.map((o) => o.id);
    const itemsSql = `
      SELECT oi.*, p.name as "productName", p.unit as "productUnit", p.sku as "productSku"
      FROM "OrderItem" oi
      JOIN "Product" p ON oi."productId" = p.id
      WHERE oi."orderId" = ANY($1)
    `;
    const itemsResult = await query(itemsSql, [orderIds]);
    const items = itemsResult.rows;

    // C. Map items to their respective orders
    const ordersMap = orders.map((order) => {
      const orderItems = items
        .filter((item) => item.orderId === order.id)
        .map((item) => ({
          id: item.id,
          orderId: item.orderId,
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          product: {
            name: item.productName,
            unit: item.productUnit,
            sku: item.productSku,
          },
        }));

      return {
        id: order.id,
        customerId: order.customerId,
        totalAmount: order.totalAmount,
        status: order.status,
        notes: order.notes,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        customer: {
          id: order.customerId,
          name: order.customerName,
          mobile: order.customerMobile,
          address: order.customerAddress,
          city: order.customerCity,
          pinCode: order.customerPinCode,
        },
        items: orderItems,
      };
    });

    return res.json(ordersMap);
  } catch (error: any) {
    console.error("GET /api/admin/orders error:", error);
    return res.status(500).json({ error: "Failed to fetch orders" });
  }
});

// 3. PUT /api/admin/orders/:id/status (Update status of order)
router.put("/admin/:id/status", authorizeAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ["PENDING", "ACCEPTED", "PROCESSING", "DELIVERED", "CANCELLED"];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid status value" });
  }

  try {
    const now = new Date();
    const updateSql = `
      UPDATE "Order"
      SET status = $1, "updatedAt" = $2
      WHERE id = $3
      RETURNING *
    `;
    const result = await query(updateSql, [status, now, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Order not found" });
    }

    return res.json({ success: true, order: result.rows[0] });
  } catch (error: any) {
    console.error("PUT /api/admin/orders/:id/status error:", error);
    return res.status(500).json({ error: "Failed to update order status" });
  }
});

export default router;
