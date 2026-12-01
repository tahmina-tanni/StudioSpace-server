import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import {
  validateStudioInput,
  escapeRegex,
  ALLOWED_STUDIO_CATEGORIES
} from "../utils/studioValidator.js";

const COLLECTION_NAME = "studios";

/**
 * Validates whether an incoming value is a valid 24-character hexadecimal MongoDB ObjectId string.
 * @param {string} id
 * @returns {boolean}
 */
function isValidObjectId(id) {
  return typeof id === "string" && ObjectId.isValid(id) && new ObjectId(id).toString() === id;
}

/**
 * 1. createStudio
 * POST /api/studios
 * Authenticated host creates a studio.
 */
export async function createStudio(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    // Validate body
    const { isValid, errors, sanitizedData } = validateStudioInput(req.body, false);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Studio validation failed.",
        errors
      });
    }

    const now = new Date();

    // Fix 1: Do NOT automatically assign badge: "Verified Space". New studios start unbadged.
    // Host identity is strictly assigned from verified session.
    const newStudio = {
      ...sanitizedData,
      hostId: req.user.id,
      hostName: req.user.name || "Studio Host",
      hostEmail: req.user.email || "",
      rating: 0,
      reviewsCount: 0,
      createdAt: now,
      updatedAt: now
    };

    const db = await getDB();
    const result = await db.collection(COLLECTION_NAME).insertOne(newStudio);

    // Return created studio without exposing private hostEmail
    const { hostEmail: _privateEmail, ...publicCreatedStudio } = newStudio;

    return res.status(201).json({
      success: true,
      message: "Studio listing created successfully.",
      data: {
        _id: result.insertedId,
        ...publicCreatedStudio
      }
    });
  } catch (err) {
    console.error("Error creating studio:", err);
    return next(err);
  }
}

/**
 * 2. getAllStudios
 * GET /api/studios
 * Public endpoint to retrieve studios with optional category, search, and validated price range filters.
 */
export async function getAllStudios(req, res, next) {
  try {
    const { category, search, minPrice, maxPrice, limit } = req.query;
    const filter = {};

    // Category filter validation
    if (category !== undefined && category !== "") {
      if (typeof category !== "string" || !ALLOWED_STUDIO_CATEGORIES.includes(category.trim())) {
        return res.status(400).json({
          success: false,
          message: `Invalid category filter. Allowed categories: ${ALLOWED_STUDIO_CATEGORIES.join(", ")}`
        });
      }
      filter.category = category.trim();
    }

    // Keyword search filter across title and location
    if (search !== undefined && search !== "") {
      if (typeof search !== "string") {
        return res.status(400).json({
          success: false,
          message: "Search query must be a string."
        });
      }
      const trimmedSearch = search.trim();
      if (trimmedSearch.length > 0) {
        const escaped = escapeRegex(trimmedSearch);
        filter.$or = [
          { title: { $regex: escaped, $options: "i" } },
          { location: { $regex: escaped, $options: "i" } }
        ];
      }
    }

    // Fix 3: Strict Price Range Filter Validation (reject negatives, invalid numbers, and minPrice > maxPrice)
    let parsedMin = null;
    let parsedMax = null;

    if (minPrice !== undefined && minPrice !== "") {
      const min = Number(minPrice);
      if (!Number.isFinite(min) || min < 0) {
        return res.status(400).json({
          success: false,
          message: "minPrice must be a finite non-negative number."
        });
      }
      parsedMin = min;
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      const max = Number(maxPrice);
      if (!Number.isFinite(max) || max < 0) {
        return res.status(400).json({
          success: false,
          message: "maxPrice must be a finite non-negative number."
        });
      }
      parsedMax = max;
    }

    if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
      return res.status(400).json({
        success: false,
        message: "minPrice cannot be greater than maxPrice."
      });
    }

    if (parsedMin !== null || parsedMax !== null) {
      filter.hourlyRate = {};
      if (parsedMin !== null) filter.hourlyRate.$gte = parsedMin;
      if (parsedMax !== null) filter.hourlyRate.$lte = parsedMax;
    }

    // Optional limit query parameter (e.g. ?limit=6 for Featured Studios)
    let parsedLimit = null;
    if (limit !== undefined && limit !== "") {
      const numLimit = Number(limit);
      if (!Number.isInteger(numLimit) || numLimit < 1 || numLimit > 50) {
        return res.status(400).json({
          success: false,
          message: "limit must be a whole integer between 1 and 50."
        });
      }
      parsedLimit = numLimit;
    }

    const db = await getDB();

    // Fix 2: Exclude hostEmail from public listing response
    let cursor = db
      .collection(COLLECTION_NAME)
      .find(filter, { projection: { hostEmail: 0 } })
      .sort({ createdAt: -1 });

    if (parsedLimit !== null) {
      cursor = cursor.limit(parsedLimit);
    }

    const studios = await cursor.toArray();

    return res.status(200).json({
      success: true,
      count: studios.length,
      data: studios
    });
  } catch (err) {
    console.error("Error retrieving studios:", err);
    return next(err);
  }
}

/**
 * 3. getMyListings
 * GET /api/studios/my-listings
 * Retrieves only studios belonging to the authenticated host.
 */
export async function getMyListings(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Active authenticated session required."
      });
    }

    const db = await getDB();
    const myListings = await db
      .collection(COLLECTION_NAME)
      .find({ hostId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      count: myListings.length,
      data: myListings
    });
  } catch (err) {
    console.error("Error retrieving user listings:", err);
    return next(err);
  }
}

/**
 * 4. getStudioById
 * GET /api/studios/:id
 * Public endpoint to retrieve a single studio by MongoDB ObjectId.
 */
export async function getStudioById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid studio ID format."
      });
    }

    const db = await getDB();
    // Fix 2: Exclude hostEmail from public single studio response
    const studio = await db
      .collection(COLLECTION_NAME)
      .findOne({ _id: new ObjectId(id) }, { projection: { hostEmail: 0 } });

    if (!studio) {
      return res.status(404).json({
        success: false,
        message: "Studio not found."
      });
    }

    return res.status(200).json({
      success: true,
      data: studio
    });
  } catch (err) {
    console.error("Error retrieving studio by ID:", err);
    return next(err);
  }
}

/**
 * 5. updateStudio
 * PATCH /api/studios/:id
 * Only the authenticated owner can update their studio listing.
 */
export async function updateStudio(req, res, next) {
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
        message: "Invalid studio ID format."
      });
    }

    const db = await getDB();
    const objectId = new ObjectId(id);

    // Fetch existing record to verify existence and check ownership
    const existingStudio = await db.collection(COLLECTION_NAME).findOne({ _id: objectId });

    if (!existingStudio) {
      return res.status(404).json({
        success: false,
        message: "Studio not found."
      });
    }

    // Strict ownership verification: authenticated user ID must match studio.hostId
    if (existingStudio.hostId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to modify this studio listing."
      });
    }

    // Validate incoming update payload (partial = true)
    const { isValid, errors, sanitizedData } = validateStudioInput(req.body, true);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Studio update validation failed.",
        errors
      });
    }

    if (Object.keys(sanitizedData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid editable fields provided for update."
      });
    }

    const updateDoc = {
      ...sanitizedData,
      updatedAt: new Date()
    };

    const updateResult = await db.collection(COLLECTION_NAME).findOneAndUpdate(
      { _id: objectId },
      { $set: updateDoc },
      { returnDocument: "after", projection: { hostEmail: 0 } }
    );

    return res.status(200).json({
      success: true,
      message: "Studio listing updated successfully.",
      data: updateResult
    });
  } catch (err) {
    console.error("Error updating studio:", err);
    return next(err);
  }
}

/**
 * 6. deleteStudio
 * DELETE /api/studios/:id
 * Only the authenticated owner can delete their studio listing.
 */
export async function deleteStudio(req, res, next) {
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
        message: "Invalid studio ID format."
      });
    }

    const db = await getDB();
    const objectId = new ObjectId(id);

    // Fetch existing record to verify existence and check ownership
    const existingStudio = await db.collection(COLLECTION_NAME).findOne({ _id: objectId });

    if (!existingStudio) {
      return res.status(404).json({
        success: false,
        message: "Studio not found."
      });
    }

    // Strict ownership verification: authenticated user ID must match studio.hostId
    if (existingStudio.hostId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to delete this studio listing."
      });
    }

    await db.collection(COLLECTION_NAME).deleteOne({ _id: objectId });

    return res.status(200).json({
      success: true,
      message: "Studio listing deleted successfully."
    });
  } catch (err) {
    console.error("Error deleting studio:", err);
    return next(err);
  }
}
