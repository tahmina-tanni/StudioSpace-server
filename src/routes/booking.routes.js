import { Router } from "express";
import { requireAuth, requireFreshAuth } from "../middlewares/auth.middleware.js";
import {
  createBooking,
  getMyBookings,
  cancelBooking,
  getHostBookings,
  confirmBooking
} from "../controllers/booking.controller.js";

const router = Router();

/**
 * Booking Routes Configuration
 *
 * Route Order Specification:
 * - Specific user bookings: GET /my-bookings (MUST be before any dynamic /:id)
 * - Specific host bookings: GET /host-bookings (MUST be before any dynamic /:id)
 * - Booking creation: POST / (Protected by requireFreshAuth)
 * - Booking cancellation: PATCH /:id/cancel (Protected by requireFreshAuth)
 * - Host booking confirmation: PATCH /:id/confirm (Protected by requireFreshAuth)
 */

router.get("/my-bookings", requireAuth, getMyBookings);
router.get("/host-bookings", requireAuth, getHostBookings);
router.post("/", requireFreshAuth, createBooking);
router.patch("/:id/cancel", requireFreshAuth, cancelBooking);
router.patch("/:id/confirm", requireFreshAuth, confirmBooking);

export default router;
