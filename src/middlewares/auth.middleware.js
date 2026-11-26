import { getAuth } from "../config/auth.js";
import { fromNodeHeaders } from "better-auth/node";

/**
 * requireAuth Middleware
 * Authenticates requests against Better Auth session or JWT bearer token / HttpOnly cookies.
 * Attaches user and session to req.user and req.session.
 */
export async function requireAuth(req, res, next) {
  try {
    const auth = getAuth();

    // 1. First attempt: Standard Better Auth session authentication (reads signed session cookie)
    const sessionData = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers)
    });

    if (sessionData && sessionData.user) {
      req.user = sessionData.user;
      req.session = sessionData.session;
      return next();
    }

    // 2. Second attempt: Check for JWT in Authorization Bearer header or custom jwt cookie
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    } else if (req.headers.cookie) {
      // Look for custom JWT cookie if passed
      const match = req.headers.cookie.match(/studiospace\.token=([^;]+)/);
      if (match) {
        token = match[1];
      }
    }

    if (token && auth.api.verifyJWT) {
      try {
        const decoded = await auth.api.verifyJWT({ token });
        if (decoded && decoded.sub) {
          req.user = {
            id: decoded.sub,
            email: decoded.email,
            name: decoded.name,
            role: decoded.role || "user"
          };
          return next();
        }
      } catch (jwtErr) {
        // Fall through to 401
      }
    }

    return res.status(401).json({
      success: false,
      message: "Unauthorized: Active session or valid token required"
    });
  } catch (error) {
    console.error("requireAuth middleware error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal authentication verification error"
    });
  }
}

/**
 * requireRole Middleware
 * Verifies that the authenticated user possesses the required role(s).
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: User not authenticated"
      });
    }

    const userRole = req.user.role || "user";
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted to [${allowedRoles.join(", ")}] roles`
      });
    }

    next();
  };
}
