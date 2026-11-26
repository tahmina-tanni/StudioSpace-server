import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Public health check route
router.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "StudioSpace Backend API is running smoothly",
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Protected test endpoint to verify authenticated sessions & cookies
router.get("/test/protected", requireAuth, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Access granted to protected endpoint",
    user: {
      id: req.user.id,
      email: req.user.email,
      name: req.user.name,
      role: req.user.role
    }
  });
});

export default router;
