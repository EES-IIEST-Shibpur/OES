import { verifyToken } from "../services/token.service.js";
import User from "../modules/auth/auth.model.js";
import { getCookieOptions } from "../config/env.js";

const TOKEN_ERRORS = new Set(["TokenExpiredError", "JsonWebTokenError", "NotBeforeError"]);

// Drop the dead cookie as well: the Next.js middlewares treat any unexpired token as logged in,
// so leaving it in place bounces the user between /login and /dashboard.
const rejectSession = (res, body) => {
  res.clearCookie("accessToken", getCookieOptions({ includeMaxAge: false }));
  return res.status(401).json(body);
};

export const requireAuth = async (req, res, next) => {
  // Check for token in cookies first, fallback to Authorization header for backward compatibility
  let token = req.cookies?.accessToken;

  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    }
  }

  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const decoded = verifyToken(token, process.env.JWT_ACCESS_SECRET);

    const user = await User.findByPk(decoded.userId, {
      attributes: ["id", "role", "emailVerified", "passwordChangedAt", "activeSessionId"],
    });

    if (!user) {
      return rejectSession(res, { message: "User no longer exists" });
    }

    // Invalidate tokens issued before the most recent password change/reset
    if (user.passwordChangedAt && decoded.iat) {
      const changedAtSeconds = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000);
      if (decoded.iat + 1 < changedAtSeconds) {
        return rejectSession(res, {
          message: "Session expired due to password change. Please log in again.",
        });
      }
    }

    // Enforce single active session for students when a newer login exists
    if (
      user.role === "USER" &&
      user.activeSessionId &&
      decoded.sid &&
      decoded.sid !== user.activeSessionId
    ) {
      return rejectSession(res, {
        message: "Your account was signed in on another device. Please log in again.",
        code: "SESSION_REPLACED",
      });
    }

    req.user = {
      ...decoded,
      userId: user.id,
      role: user.role,
      emailVerified: user.emailVerified,
      sessionId: decoded.sid || null,
    };
    next();
  } catch (error) {
    if (TOKEN_ERRORS.has(error.name)) {
      return rejectSession(res, {
        message: error.name === "TokenExpiredError" ? "Token expired" : "Invalid token",
      });
    }

    // A database hiccup must not look like an expired session (clients log out on 401)
    console.error("Auth check failed:", error.message);
    return res.status(503).json({ message: "Unable to verify session. Please try again." });
  }
};

export const requireEmailVerified = (req, res, next) => {
  if (!req.user?.emailVerified) {
    return res.status(403).json({
      message: "Email not verified",
    });
  }

  next();
};