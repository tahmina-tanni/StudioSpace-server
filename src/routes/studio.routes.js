import { Router } from "express";
import { requireAuth, requireFreshAuth } from "../middlewares/auth.middleware.js";
import {
  createStudio,
  getAllStudios,
  getMyListings,
  getStudioById,
  updateStudio,
  deleteStudio
} from "../controllers/studio.controller.js";

const router = Router();

/**
 * Studio Routes Configuration
 *
 * Route Order Specification:
 * - Public list: GET /
 * - Authenticated user listings: GET /my-listings (registered before /:id)
 * - Public single item: GET /:id
 * - Authenticated creation: POST / (requires fresh database-backed session)
 * - Authenticated owner update: PATCH /:id (requires fresh database-backed session)
 * - Authenticated owner deletion: DELETE /:id (requires fresh database-backed session)
 */

// Public routes
router.get("/", getAllStudios);
router.get("/my-listings", requireAuth, getMyListings);
router.get("/:id", getStudioById);

// Protected mutation routes (require fresh database session validation)
router.post("/", requireFreshAuth, createStudio);
router.patch("/:id", requireFreshAuth, updateStudio);
router.delete("/:id", requireFreshAuth, deleteStudio);

export default router;
