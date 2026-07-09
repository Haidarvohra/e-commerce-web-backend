import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_jwt_key_987654321";
const API_KEY = process.env.API_KEY || "super_secret_api_key_123";

export interface AuthenticatedRequest extends Request {
  user?: any;
}

export function authorizeAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  // 1. Allow calls with the shared API Key (used by Next.js Server Components / Actions)
  const apiKey = req.headers["x-api-key"];
  if (apiKey && apiKey === API_KEY) {
    return next();
  }

  // 2. Otherwise, check for standard Bearer Token
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized. Missing token or API key." });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Unauthorized. Invalid token." });
  }
}
