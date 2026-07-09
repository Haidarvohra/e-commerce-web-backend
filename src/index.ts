import express from "express";
import cors from "cors";
import dotenv from "dotenv";

// Import routes
import authRouter from "./routes/auth";
import categoriesRouter from "./routes/categories";
import productsRouter from "./routes/products";
import bannersRouter from "./routes/banners";
import ordersRouter from "./routes/orders";
import searchRouter from "./routes/search";
import adminRouter from "./routes/admin";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: ["http://localhost:3000"],
  credentials: true
}));
app.use(express.json());

// Routes Registration
app.use("/api/auth", authRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/products", productsRouter);
app.use("/api/banners", bannersRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/search", searchRouter);
app.use("/api/admin", adminRouter);

// Health Check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

// Start Server
app.listen(PORT, () => {
  console.log(`Grocery Web Backend running on port ${PORT}`);
});
