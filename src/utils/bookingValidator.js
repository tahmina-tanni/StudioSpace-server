import { ObjectId } from "mongodb";

// Server-controlled fields that must never be supplied by client
export const DISALLOWED_BOOKING_CLIENT_FIELDS = [
  "_id",
  "id",
  "guestId",
  "guestName",
  "guestEmail",
  "hostId",
  "studioTitle",
  "hourlyRate",
  "durationHours",
  "totalAmount",
  "status",
  "createdAt",
  "updatedAt"
];

/**
 * Validates whether an incoming value is a valid 24-character hexadecimal MongoDB ObjectId string.
 * @param {string} id
 * @returns {boolean}
 */
export function isValidObjectId(id) {
  return typeof id === "string" && ObjectId.isValid(id) && new ObjectId(id).toString() === id;
}

/**
 * Strict ISO 8601 regex pattern:
 * - Requires full date: YYYY-MM-DD
 * - Requires time delimiter 'T'
 * - Requires time: HH:mm:ss with optional milliseconds .sss
 * - Requires explicit timezone: 'Z' or [+-]HH:mm
 */
// Exported for testing and runtime inspection
export const STRICT_ISO_8601_REGEX =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-](0\d|1\d|2[0-3]):[0-5]\d)$/;

/**
 * Validates whether a value is a strict ISO 8601 string with explicit timezone,
 * and verifies that it represents a real, non-normalized calendar date.
 * @param {any} val
 * @returns {{ valid: boolean, date: Date | null }}
 */
export function parseStrictIso8601(val) {
  if (typeof val !== "string") {
    return { valid: false, date: null };
  }

  const trimmed = val.trim();
  if (!STRICT_ISO_8601_REGEX.test(trimmed)) {
    return { valid: false, date: null };
  }

  const parsedDate = new Date(trimmed);
  if (isNaN(parsedDate.getTime())) {
    return { valid: false, date: null };
  }

  // Verify that the calendar date wasn't normalized (e.g. Feb 31 becoming Mar 3)
  const [datePart] = trimmed.split("T");
  const [yearStr, monthStr, dayStr] = datePart.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  // Days in month check (including leap years)
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonths = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  if (day > daysInMonths[month - 1]) {
    return { valid: false, date: null };
  }

  return { valid: true, date: parsedDate };
}

/**
 * Validates booking creation payload.
 * @param {object} data
 * @returns {{ isValid: boolean, errors: object, sanitizedData: object }}
 */
export function validateBookingInput(data) {
  const errors = {};
  const sanitizedData = {};

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      isValid: false,
      errors: { body: "Request body must be a valid JSON object." },
      sanitizedData: {}
    };
  }

  // 1. Detect and reject forbidden client-supplied identity or privilege fields
  for (const field of DISALLOWED_BOOKING_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      errors[field] = `Field '${field}' is server-controlled and cannot be supplied by the client.`;
    }
  }

  // 2. Validate studioId
  if (!data.studioId) {
    errors.studioId = "studioId is required.";
  } else if (!isValidObjectId(data.studioId)) {
    errors.studioId = "Invalid studioId format. Must be a 24-character hexadecimal ObjectId.";
  } else {
    sanitizedData.studioId = new ObjectId(data.studioId);
  }

  // 3. Strict ISO 8601 validation for startTime
  let startTimestamp = null;
  if (!data.startTime) {
    errors.startTime = "startTime is required.";
  } else {
    const { valid, date } = parseStrictIso8601(data.startTime);
    if (!valid || !date) {
      errors.startTime =
        "startTime must be a valid ISO 8601 string with an explicit timezone (e.g. '2026-12-01T14:00:00Z' or '2026-12-01T14:00:00+06:00').";
    } else {
      startTimestamp = date;
      sanitizedData.startTime = date;
    }
  }

  // 4. Strict ISO 8601 validation for endTime
  let endTimestamp = null;
  if (!data.endTime) {
    errors.endTime = "endTime is required.";
  } else {
    const { valid, date } = parseStrictIso8601(data.endTime);
    if (!valid || !date) {
      errors.endTime =
        "endTime must be a valid ISO 8601 string with an explicit timezone (e.g. '2026-12-01T16:00:00Z' or '2026-12-01T16:00:00+06:00').";
    } else {
      endTimestamp = date;
      sanitizedData.endTime = date;
    }
  }

  // 5. Verify endTime > startTime and calculate duration
  if (startTimestamp && endTimestamp) {
    const diffMs = endTimestamp.getTime() - startTimestamp.getTime();
    if (diffMs <= 0) {
      errors.endTime = "endTime must be later than startTime.";
    } else {
      const durationHours = diffMs / (1000 * 60 * 60);
      if (durationHours <= 0) {
        errors.duration = "Booking duration must be greater than zero.";
      } else {
        // Round to 2 decimal places
        sanitizedData.durationHours = Math.round(durationHours * 100) / 100;
      }
    }
  }

  // 6. Optional notes
  if (Object.prototype.hasOwnProperty.call(data, "notes")) {
    if (typeof data.notes !== "string") {
      errors.notes = "Notes must be a string.";
    } else {
      sanitizedData.notes = data.notes.trim();
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData
  };
}
