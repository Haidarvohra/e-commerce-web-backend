import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../config/db";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "super_secret_jwt_key_987654321";

router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const result = await query('SELECT * FROM "Admin" WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const admin = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, admin.password);

    if (!isPasswordValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, role: admin.role },
      JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      user: {
        id: admin.id,
        email: admin.email,
        name: "Admin",
        role: admin.role,
      },
      token,
    });
  } catch (error: any) {
    console.error("Login route error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
