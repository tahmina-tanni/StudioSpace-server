/**
 * studioValidator.js
 * Comprehensive validation and sanitization utility for StudioSpace studio records.
 * Uses native JavaScript and strict type/range checks.
 */

export const ALLOWED_STUDIO_CATEGORIES = [
  "Photo Studios",
  "Sound Stages",
  "Podcast Rooms",
  "Music Suites",
  "Art Workshops"
];

// Privileged and server-controlled fields that must never be accepted from client input
export const DISALLOWED_CLIENT_FIELDS = [
  "hostId",
  "hostName",
  "hostEmail",
  "userId",
  "role",
  "rating",
  "reviewsCount",
  "badge",
  "createdAt",
  "updatedAt",
  "_id",
  "id"
];

/**
 * Validates whether a string is a valid HTTP or HTTPS URL.
 * @param {string} urlString
 * @returns {boolean}
 */
export function isValidUrl(urlString) {
  if (typeof urlString !== "string") return false;
  try {
    const parsed = new URL(urlString.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates request payload for creating or updating a studio.
 * @param {object} data - Client payload
 * @param {boolean} isPartial - If true (e.g. PATCH), only validates provided fields
 * @returns {{ isValid: boolean, errors: object, sanitizedData: object }}
 */
export function validateStudioInput(data, isPartial = false) {
  const errors = {};
  const sanitizedData = {};

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      isValid: false,
      errors: { body: "Request body must be a valid JSON object." },
      sanitizedData: {}
    };
  }

  // 1. Detect and reject forbidden client-supplied ownership or privilege fields
  for (const field of DISALLOWED_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      errors[field] = `Field '${field}' is server-controlled and cannot be supplied by the client.`;
    }
  }

  // 2. Title validation
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "title")) {
    if (data.title === undefined || data.title === null) {
      errors.title = "Studio title is required.";
    } else if (typeof data.title !== "string") {
      errors.title = "Studio title must be a string.";
    } else {
      const trimmed = data.title.trim();
      if (trimmed.length < 5) {
        errors.title = "Studio title must be at least 5 characters.";
      } else {
        sanitizedData.title = trimmed;
      }
    }
  }

  // 3. Category validation
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "category")) {
    if (!data.category) {
      errors.category = "Studio category is required.";
    } else if (typeof data.category !== "string") {
      errors.category = "Studio category must be a string.";
    } else if (!ALLOWED_STUDIO_CATEGORIES.includes(data.category.trim())) {
      errors.category = `Invalid category. Must be one of: ${ALLOWED_STUDIO_CATEGORIES.join(", ")}.`;
    } else {
      sanitizedData.category = data.category.trim();
    }
  }

  // 4. Location validation
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "location")) {
    if (data.location === undefined || data.location === null) {
      errors.location = "Studio location is required.";
    } else if (typeof data.location !== "string") {
      errors.location = "Studio location must be a string.";
    } else {
      const trimmed = data.location.trim();
      if (trimmed.length < 4) {
        errors.location = "Studio location must be at least 4 characters.";
      } else {
        sanitizedData.location = trimmed;
      }
    }
  }

  // 5. Hourly Rate validation (finite positive number > 0)
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "hourlyRate")) {
    if (data.hourlyRate === undefined || data.hourlyRate === null || data.hourlyRate === "") {
      errors.hourlyRate = "Hourly rate is required.";
    } else {
      const num = Number(data.hourlyRate);
      if (!Number.isFinite(num) || num <= 0) {
        errors.hourlyRate = "Hourly rate must be a finite positive number greater than 0.";
      } else {
        sanitizedData.hourlyRate = Math.round(num * 100) / 100; // Round to 2 decimal places
      }
    }
  }

  // 6. Security Deposit validation (finite non-negative number >= 0)
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "securityDeposit")) {
    if (data.securityDeposit === undefined || data.securityDeposit === null || data.securityDeposit === "") {
      errors.securityDeposit = "Security deposit is required.";
    } else {
      const num = Number(data.securityDeposit);
      if (!Number.isFinite(num) || num < 0) {
        errors.securityDeposit = "Security deposit must be a finite non-negative number (0 or higher).";
      } else {
        sanitizedData.securityDeposit = Math.round(num * 100) / 100;
      }
    }
  }

  // 7. Capacity validation (positive integer >= 1)
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "capacity")) {
    if (data.capacity === undefined || data.capacity === null || data.capacity === "") {
      errors.capacity = "Studio capacity is required.";
    } else {
      const num = Number(data.capacity);
      if (!Number.isInteger(num) || num <= 0) {
        errors.capacity = "Studio capacity must be a positive whole integer (1 or higher).";
      } else {
        sanitizedData.capacity = num;
      }
    }
  }

  // 8. Image URL validation (valid HTTP/HTTPS)
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "imageUrl")) {
    if (!data.imageUrl) {
      errors.imageUrl = "Main image URL is required.";
    } else if (!isValidUrl(data.imageUrl)) {
      errors.imageUrl = "Main image URL must be a valid HTTP or HTTPS web address.";
    } else {
      sanitizedData.imageUrl = data.imageUrl.trim();
    }
  }

  // 9. Overview validation (minimum 30 characters)
  if (!isPartial || Object.prototype.hasOwnProperty.call(data, "overview")) {
    if (data.overview === undefined || data.overview === null) {
      errors.overview = "Studio overview is required.";
    } else if (typeof data.overview !== "string") {
      errors.overview = "Studio overview must be a string.";
    } else {
      const trimmed = data.overview.trim();
      if (trimmed.length < 30) {
        errors.overview = `Studio overview must be at least 30 characters (currently ${trimmed.length}).`;
      } else {
        sanitizedData.overview = trimmed;
      }
    }
  }

  // 10. Features validation (optional array of non-empty strings)
  if (Object.prototype.hasOwnProperty.call(data, "features")) {
    if (!Array.isArray(data.features)) {
      errors.features = "Features must be an array of amenity strings.";
    } else {
      const validFeatures = [];
      let hasInvalidFeature = false;

      for (const item of data.features) {
        if (typeof item !== "string" || !item.trim()) {
          hasInvalidFeature = true;
          break;
        }
        validFeatures.push(item.trim());
      }

      if (hasInvalidFeature) {
        errors.features = "All features in the list must be non-empty strings.";
      } else {
        // Remove duplicates
        sanitizedData.features = Array.from(new Set(validFeatures));
      }
    }
  } else if (!isPartial) {
    sanitizedData.features = [];
  }

  // 11. Gallery Images validation (optional array of valid HTTP/HTTPS URLs)
  if (Object.prototype.hasOwnProperty.call(data, "galleryImages")) {
    if (!Array.isArray(data.galleryImages)) {
      errors.galleryImages = "galleryImages must be an array of image URLs.";
    } else if (data.galleryImages.length > 8) {
      errors.galleryImages = "galleryImages cannot contain more than 8 URLs.";
    } else {
      const validGallery = [];
      let hasInvalidUrl = false;

      for (const urlItem of data.galleryImages) {
        if (!isValidUrl(urlItem)) {
          hasInvalidUrl = true;
          break;
        }
        validGallery.push(urlItem.trim());
      }

      if (hasInvalidUrl) {
        errors.galleryImages = "All galleryImages entries must be valid HTTP or HTTPS URLs.";
      } else {
        sanitizedData.galleryImages = Array.from(new Set(validGallery));
      }
    }
  } else if (!isPartial) {
    sanitizedData.galleryImages = [];
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData
  };
}

/**
 * Escapes characters with special meaning in RegExp to prevent injection.
 * @param {string} str
 * @returns {string}
 */
export function escapeRegex(str) {
  if (typeof str !== "string") return "";
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
