import { Router } from "express";

const router = Router();

router.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "StudioSpace Backend API is running smoothly",
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

export default router;
