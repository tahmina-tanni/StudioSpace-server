import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import {
  validateBookingInput,
  isValidObjectId
} from "../utils/bookingValidator.js";

const BOOKINGS_COLLECTION = "bookings";
const STUDIOS_COLLECTION = "studios";

let indexesEnsured = false;

/**
 * Ensures required indexes on bookings collection.
 * Called lazily when database is initialized.
 */
export async function ensureBookingIndexes() {
  if (indexesEnsured) return;
  try {
    const db = await getDB();
    const bookings = db.collection(BOOKINGS_COLLECTION);

    // 1. Overlap query index for fast conflict checking on confirmed bookings
    await bookings.createIndex(
      { studioId: 1, status: 1, startTime: 1, endTime: 1 },
      { name: "idx_booking_overlap" }
    );

    // 2. Guest listing index for fast retrieval of guest booking history
    await bookings.createIndex(
      { guestId: 1, createdAt: -1 },
      { name: "idx_booking_guest_history" }
    );

    indexesEnsured = true;
  } catch (err) {
    // If index creation encounters non-fatal issue, log without crashing
    console.warn("Notice: Booking index initialization:", err.message);
  }
}

/**
 * 1. createBooking
 * POST /api/bookings
 * Protected by requireFreshAuth
 */
export async function createBooking(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    // Validate request payload
    const { isValid, errors, sanitizedData } = validateBookingInput(req.body);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Booking validation failed.",
        errors
      });
    }

    const db = await getDB();
    await ensureBookingIndexes();

    // Fetch target studio
    const studio = await db.collection(STUDIOS_COLLECTION).findOne({
      _id: sanitizedData.studioId
    });

    if (!studio) {
      return res.status(404).json({
        success: false,
        message: "Studio not found."
      });
    }

    // Calculate total amount based on studio's hourlyRate and duration
    const hourlyRate = Number(studio.hourlyRate);
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
      return res.status(500).json({
        success: false,
        message: "Unable to calculate booking price due to invalid studio rate configuration."
      });
    }

    const durationHours = sanitizedData.durationHours;
    const totalAmount = Math.round(hourlyRate * durationHours * 100) / 100;

    // Check for overlapping "Confirmed" booking for the same studio
    // Standard overlap condition: requestedStart < existingEnd && requestedEnd > existingStart
    const conflictingBooking = await db.collection(BOOKINGS_COLLECTION).findOne({
      studioId: sanitizedData.studioId,
      status: "Confirmed",
      startTime: { $lt: sanitizedData.endTime },
      endTime: { $gt: sanitizedData.startTime }
    });

    if (conflictingBooking) {
      return res.status(409).json({
        success: false,
        message: "Conflict: This studio already has a confirmed booking that overlaps with the requested time interval."
      });
    }

    const now = new Date();

    // Build booking document strictly with server-derived identities, duration, price and status
    const newBooking = {
      studioId: sanitizedData.studioId,
      studioTitle: studio.title || "Studio",
      guestId: req.user.id,
      guestName: req.user.name || "Studio Guest",
      guestEmail: req.user.email || "",
      hostId: studio.hostId,
      startTime: sanitizedData.startTime,
      endTime: sanitizedData.endTime,
      durationHours: durationHours,
      totalAmount: totalAmount,
      status: "Pending", // Always starts as Pending
      ...(sanitizedData.notes ? { notes: sanitizedData.notes } : {}),
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection(BOOKINGS_COLLECTION).insertOne(newBooking);

    return res.status(201).json({
      success: true,
      message: "Studio booking created successfully with Pending status.",
      data: {
        _id: result.insertedId,
        ...newBooking
      }
    });
  } catch (err) {
    console.error("Error creating booking:", err);
    return next(err);
  }
}

/**
 * 2. getMyBookings
 * GET /api/bookings/my-bookings
 * Protected by requireAuth
 */
export async function getMyBookings(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    const db = await getDB();
    await ensureBookingIndexes();

    // Query strictly for authenticated guest's bookings, newest first
    const bookings = await db
      .collection(BOOKINGS_COLLECTION)
      .find({ guestId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings
    });
  } catch (err) {
    console.error("Error retrieving user bookings:", err);
    return next(err);
  }
}

/**
 * 3. cancelBooking
 * PATCH /api/bookings/:id/cancel
 * Protected by requireFreshAuth
 */
export async function cancelBooking(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID format."
      });
    }

    const db = await getDB();
    const objectId = new ObjectId(id);
    const now = new Date();

    // 1. Atomic conditional update enforcing _id, guestId, and status: "Pending" simultaneously
    const updatedBooking = await db.collection(BOOKINGS_COLLECTION).findOneAndUpdate(
      {
        _id: objectId,
        guestId: req.user.id,
        status: "Pending"
      },
      {
        $set: {
          status: "Cancelled",
          updatedAt: now
        }
      },
      { returnDocument: "after" }
    );

    // If atomic update matched and updated the document, return HTTP 200 immediately
    if (updatedBooking) {
      return res.status(200).json({
        success: true,
        message: "Booking has been cancelled successfully.",
        data: updatedBooking
      });
    }

    // 2. If atomic update returned null, perform minimal safe lookup to determine exact rejection reason
    const existingBooking = await db.collection(BOOKINGS_COLLECTION).findOne({ _id: objectId });

    if (!existingBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found."
      });
    }

    if (existingBooking.guestId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to cancel this booking."
      });
    }

    // Booking exists and belongs to the user, but status is not "Pending"
    return res.status(400).json({
      success: false,
      message: `Cannot cancel booking with status '${existingBooking.status}'. Only 'Pending' bookings can be cancelled.`
    });
  } catch (err) {
    console.error("Error cancelling booking:", err);
    return next(err);
  }
}

/**
 * 4. getHostBookings
 * GET /api/bookings/host-bookings
 * Protected by requireAuth — retrieves bookings for studios owned by the authenticated host.
 */
export async function getHostBookings(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    const db = await getDB();
    await ensureBookingIndexes();

    const bookings = await db
      .collection(BOOKINGS_COLLECTION)
      .find({ hostId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings
    });
  } catch (err) {
    console.error("Error retrieving host bookings:", err);
    return next(err);
  }
}

/**
 * 5. confirmBooking
 * PATCH /api/bookings/:id/confirm
 * Protected by requireFreshAuth — only the studio host can confirm a Pending booking.
 * Prevents overlapping Confirmed bookings for the same studio.
 */
export async function confirmBooking(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID format."
      });
    }

    const db = await getDB();
    await ensureBookingIndexes();
    const objectId = new ObjectId(id);

    const existingBooking = await db.collection(BOOKINGS_COLLECTION).findOne({ _id: objectId });

    if (!existingBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found."
      });
    }

    if (existingBooking.hostId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Only the studio host can confirm this booking."
      });
    }

    if (existingBooking.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot confirm booking with status '${existingBooking.status}'. Only 'Pending' bookings can be confirmed.`
      });
    }

    // Check for overlapping Confirmed booking for the same studio
    const conflictingBooking = await db.collection(BOOKINGS_COLLECTION).findOne({
      _id: { $ne: objectId },
      studioId: existingBooking.studioId,
      status: "Confirmed",
      startTime: { $lt: existingBooking.endTime },
      endTime: { $gt: existingBooking.startTime }
    });

    if (conflictingBooking) {
      return res.status(409).json({
        success: false,
        message: "Conflict: Another confirmed booking already overlaps with this time slot."
      });
    }

    const now = new Date();
    const confirmedBooking = await db.collection(BOOKINGS_COLLECTION).findOneAndUpdate(
      {
        _id: objectId,
        hostId: req.user.id,
        status: "Pending"
      },
      {
        $set: {
          status: "Confirmed",
          updatedAt: now
        }
      },
      { returnDocument: "after" }
    );

    if (!confirmedBooking) {
      return res.status(409).json({
        success: false,
        message: "Booking status changed concurrently and could not be confirmed."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Booking confirmed successfully.",
      data: confirmedBooking
    });
  } catch (err) {
    console.error("Error confirming booking:", err);
    return next(err);
  }
}
