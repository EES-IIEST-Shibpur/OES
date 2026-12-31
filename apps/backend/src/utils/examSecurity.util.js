import crypto from "crypto";

/**
 * Extract client IP address from request (supports reverse proxies).
 */
export function getClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim().slice(0, 100);
  }
  const raw = req.ip || req.socket?.remoteAddress || null;
  return raw ? String(raw).slice(0, 100) : null;
}

/**
 * Extract User-Agent header safely capped at 512 chars.
 */
export function getUserAgent(req) {
  const ua = req.headers?.["user-agent"];
  return typeof ua === "string" && ua.trim().length > 0
    ? ua.trim().slice(0, 512)
    : null;
}

/**
 * Deterministic Fisher-Yates shuffle driven by a SHA-256 seed string.
 * Ensures the same attempt always sees the same order across refreshes,
 * while different attempts receive different question and option orders.
 */
export function seededShuffle(items, seed) {
  if (!Array.isArray(items) || items.length <= 1) {
    return Array.isArray(items) ? [...items] : [];
  }

  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const hash = crypto
      .createHash("sha256")
      .update(`${seed}:${i}`)
      .digest();
    const randomUint = hash.readUInt32BE(0);
    const j = randomUint % (i + 1);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}
