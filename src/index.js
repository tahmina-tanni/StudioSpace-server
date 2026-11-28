import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { toNodeHandler } from "better-auth/node";
import healthRoutes from "./routes/health.routes.js";
import studioRoutes from "./routes/studio.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import { connectDB, closeDB } from "./config/db.js";
import { getAuth } from "./config/auth.js";

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";

// CORS Configuration - must be before any route or handler
app.use(cors({
  origin: CLIENT_URL,
  credentials: true
}));

// Better Auth Node Handler mounted at /api/auth/*splat (BEFORE express.json() as required by Better Auth)
app.all("/api/auth/*splat", async (req, res, next) => {
  try {
    const auth = await getAuth();
    return toNodeHandler(auth)(req, res);
  } catch (err) {
    next(err);
  }
});

// JSON Body Parser for application routes
app.use(express.json());

// Application Routes
app.use("/api", healthRoutes);
app.use("/api/studios", studioRoutes);
app.use("/api/bookings", bookingRoutes);

// 404 Handler for undefined routes
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Resource not found: ${req.method} ${req.originalUrl}`
  });
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error("Global Error Caught:", err);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack })
  });
});

// Start Server function
let server;

async function startServer() {
  try {
    await connectDB();
  } catch (err) {
    console.warn("⚠️ Continuing server startup without active MongoDB connection (DB will connect once available).");
  }

  server = app.listen(PORT, () => {
    console.log(`🚀 StudioSpace Server running on port ${PORT}`);
    console.log(`🌐 Allowed CORS Origin: ${CLIENT_URL}`);
  });
}

// Graceful Shutdown
function handleShutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      console.log("HTTP server closed.");
      await closeDB();
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

// In Vercel serverless mode (VERCEL=1), skip traditional server startup:
// - Do not call connectDB() at module import time (getDB() lazy-connects on first request).
// - Do not call app.listen() (Vercel handles port binding internally).
// - Do not register SIGINT/SIGTERM handlers (Vercel freezes processes without signals).
// In local development, preserve the full startup and graceful shutdown behavior.
if (process.env.VERCEL !== "1") {
  process.on("SIGINT", () => handleShutdown("SIGINT"));
  process.on("SIGTERM", () => handleShutdown("SIGTERM"));
  startServer();
}

export default app;
